import asyncio
import os
from dataclasses import dataclass, field
from pathlib import Path
from string import Template
from typing import Self

from google import genai
from google.genai import types
from pydantic import ValidationError

from insight.numbers import numbers_match
from insight.schemas import (
    InsightRequest,
    InsightResponse,
    InsightSections,
)
from insight.wording import WARNINGS

LLM_TIMEOUT = 10.0
PROMPT_DIR = Path(__file__).with_name("prompts")
RESPONSE_SCHEMA = InsightSections.model_json_schema()
SYSTEM_PROMPT = Template(
    (PROMPT_DIR / "template.txt").read_text(
        encoding="utf-8"
    )
).substitute(
    warnings="\n".join(
        f"- {code}: {text}"
        for code, text in WARNINGS.items()
    ),
    examples=(PROMPT_DIR / "examples.txt").read_text(
        encoding="utf-8"
    ),
)


class InsightUnavailable(Exception):
    pass


@dataclass(frozen=True, slots=True)
class GeminiSettings:
    api_key: str = field(repr=False)
    model: str

    @classmethod
    def from_env(cls) -> Self:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        model = os.getenv("GEMINI_MODEL", "").strip()
        missing = [
            name
            for name, value in (
                ("GEMINI_API_KEY", api_key),
                ("GEMINI_MODEL", model),
            )
            if not value
        ]
        if missing:
            raise InsightUnavailable(
                f"missing settings: {', '.join(missing)}"
            )
        return cls(api_key=api_key, model=model)


def failure_reason(error: Exception) -> str:
    code = getattr(error, "code", None)
    name = type(error).__name__
    return (
        f"{name} {code}" if isinstance(code, int) else name
    )


async def _request_text(
    settings: GeminiSettings, contents: str
) -> str:
    options = types.HttpOptions(
        timeout=int(LLM_TIMEOUT * 1000),
        retry_options=types.HttpRetryOptions(attempts=1),
    )
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_PROMPT,
        response_mime_type="application/json",
        response_json_schema=RESPONSE_SCHEMA,
        max_output_tokens=2048,
    )
    try:
        async with asyncio.timeout(LLM_TIMEOUT):
            with genai.Client(
                api_key=settings.api_key,
                enterprise=False,
                http_options=options,
            ) as sdk:
                async with sdk.aio as client:
                    response = await (
                        client.models.generate_content(
                            model=settings.model,
                            contents=contents,
                            config=config,
                        )
                    )
            return response.text or ""
    except Exception as error:
        raise InsightUnavailable(
            f"failed: {failure_reason(error)}"
        ) from error


async def gemini_insight(
    payload: InsightRequest,
) -> InsightResponse:
    settings = GeminiSettings.from_env()
    raw = await _request_text(
        settings, payload.model_dump_json()
    )
    try:
        sections = InsightSections.model_validate_json(raw)
    except ValidationError as error:
        raise InsightUnavailable(
            f"failed: {failure_reason(error)}"
        ) from error
    text = sections.display_text()
    if not numbers_match(text, payload.model_dump()):
        raise InsightUnavailable("number mismatch")
    return InsightResponse(
        source="LLM",
        sections=sections,
        text=text,
        model=settings.model,
    )
