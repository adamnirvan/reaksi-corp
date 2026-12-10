import asyncio
import math
import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from string import Template
from typing import TYPE_CHECKING, Self, cast

from google import genai
from google.genai import types
from pydantic import ValidationError

if TYPE_CHECKING:
    from google.genai.interactions import Model

from insight.numbers import numbers_match
from insight.schemas import (
    InsightRequest,
    InsightResponse,
    InsightSections,
)
from insight.wording import WARNINGS

LLM_TIMEOUT = 10.0
MIN_SERVER_DEADLINE_MS = 10_000
FALLBACK_MIN_REMAINING_SECONDS = 3.0
MAX_OUTPUT_TOKENS = 2048
FALLBACK_STATUS_CODES = frozenset(
    {404, 429, 500, 502, 503, 529}
)
PROGRAMMING_ERRORS = (
    TypeError,
    AttributeError,
    LookupError,
)
PROMPT_DIR = Path(__file__).with_name("prompts")
HTTP_OPTIONS = types.HttpOptions(
    timeout=MIN_SERVER_DEADLINE_MS,
    retry_options=types.HttpRetryOptions(attempts=1),
)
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
    def __init__(
        self,
        message: str,
        *,
        retryable: bool = False,
        unexpected: bool = False,
    ) -> None:
        super().__init__(message)
        self.retryable = retryable
        self.unexpected = unexpected


@dataclass(frozen=True, slots=True)
class GeminiSettings:
    api_key: str = field(repr=False)
    models: tuple[str, ...]

    @classmethod
    def from_env(cls) -> Self:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        names = (
            name.strip()
            for name in os.getenv(
                "GEMINI_MODELS", ""
            ).split(",")
        )
        models = tuple(dict.fromkeys(n for n in names if n))
        missing = [
            name
            for name, value in (
                ("GEMINI_API_KEY", api_key),
                ("GEMINI_MODELS", models),
            )
            if not value
        ]
        if missing:
            raise InsightUnavailable(
                f"missing settings: {', '.join(missing)}"
            )
        return cls(api_key=api_key, models=models)


def status_code(error: Exception) -> int | None:
    for attribute in ("status_code", "code"):
        value = getattr(error, attribute, None)
        if type(value) is int:
            return value
    return None


def failure_reason(error: Exception) -> str:
    code = status_code(error)
    name = type(error).__name__
    return name if code is None else f"{name} {code}"


async def _request_text(
    api_key: str,
    model: str,
    contents: str,
    deadline: float,
) -> str:
    try:
        async with asyncio.timeout_at(deadline):
            with genai.Client(
                api_key=api_key,
                enterprise=False,
                http_options=HTTP_OPTIONS,
            ) as sdk:
                async with sdk.aio as client:
                    interaction = await (
                        client.interactions.create(
                            model=cast("Model", model),
                            input=contents,
                            system_instruction=(
                                SYSTEM_PROMPT
                            ),
                            response_format={
                                "type": "text",
                                "mime_type": (
                                    "application/json"
                                ),
                                "schema": RESPONSE_SCHEMA,
                            },
                            generation_config={
                                "max_output_tokens": (
                                    MAX_OUTPUT_TOKENS
                                ),
                            },
                            store=False,
                        )
                    )
    except Exception as error:
        raise InsightUnavailable(
            f"failed: {failure_reason(error)}",
            retryable=(
                status_code(error) in FALLBACK_STATUS_CODES
            ),
            unexpected=isinstance(
                error, PROGRAMMING_ERRORS
            ),
        ) from error
    if interaction.status != "completed":
        raise InsightUnavailable(
            f"status: {interaction.status}"
        )
    return interaction.output_text or ""


async def _try_model(
    api_key: str,
    model: str,
    contents: str,
    payload_data: Mapping[str, object],
    deadline: float,
) -> InsightResponse:
    raw = await _request_text(
        api_key, model, contents, deadline
    )
    try:
        sections = InsightSections.model_validate_json(raw)
    except ValidationError as error:
        raise InsightUnavailable(
            f"failed: {failure_reason(error)}"
        ) from error
    text = sections.display_text()
    if not numbers_match(text, payload_data):
        raise InsightUnavailable("number mismatch")
    return InsightResponse(
        source="LLM",
        sections=sections,
        text=text,
        model=model,
    )


def _skip_reason(
    error: InsightUnavailable, remaining: float
) -> str | None:
    if not error.retryable:
        return "not retryable"
    if remaining < FALLBACK_MIN_REMAINING_SECONDS:
        floored = (
            math.floor(max(0.0, remaining) * 100) / 100
        )
        return f"{floored:.2f}s remaining"
    return None


async def gemini_insight(
    payload: InsightRequest,
) -> InsightResponse:
    settings = GeminiSettings.from_env()
    contents = payload.model_dump_json()
    payload_data = payload.model_dump()
    loop = asyncio.get_running_loop()
    deadline = loop.time() + LLM_TIMEOUT
    errors: list[InsightUnavailable] = []
    skipped: str | None = None
    for index, model in enumerate(settings.models):
        try:
            return await _try_model(
                settings.api_key,
                model,
                contents,
                payload_data,
                deadline,
            )
        except InsightUnavailable as error:
            errors.append(error)
        if index + 1 == len(settings.models):
            break
        skipped = _skip_reason(
            errors[-1], deadline - loop.time()
        )
        if skipped is not None:
            break
    parts = [
        f"fallback {error}" if index else str(error)
        for index, error in enumerate(errors)
    ]
    if skipped is not None:
        parts.append(f"fallback skipped: {skipped}")
    raise InsightUnavailable(
        "; ".join(parts), unexpected=errors[-1].unexpected
    ) from errors[-1]
