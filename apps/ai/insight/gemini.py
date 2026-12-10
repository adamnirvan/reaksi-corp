import asyncio
import logging
import os
from pathlib import Path
from string import Template

from google import genai
from google.genai import types

from insight.numbers import numbers_match
from insight.schemas import (
    InsightRequest,
    InsightResponse,
    InsightSections,
)

LLM_TIMEOUT = 10.0
PROMPT_DIR = Path(__file__).with_name("prompts")
SYSTEM_PROMPT = Template(
    (PROMPT_DIR / "template.txt").read_text(
        encoding="utf-8"
    )
).substitute(
    examples=(PROMPT_DIR / "examples.txt").read_text(
        encoding="utf-8"
    )
)
logger = logging.getLogger(__name__)


def failure_reason(error: Exception) -> str:
    code = getattr(error, "code", None)
    name = type(error).__name__
    return (
        f"{name} {code}" if isinstance(code, int) else name
    )


async def gemini_insight(
    payload: InsightRequest,
) -> InsightResponse | None:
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
        logger.warning(
            "Gemini skipped, missing settings: %s",
            ", ".join(missing),
        )
        return None

    loop = asyncio.get_running_loop()
    deadline = loop.time() + LLM_TIMEOUT
    try:
        async with asyncio.timeout_at(deadline):
            options = types.HttpOptions(
                timeout=int(LLM_TIMEOUT * 1000),
                retry_options=types.HttpRetryOptions(
                    attempts=1
                ),
            )
            with genai.Client(
                api_key=api_key,
                enterprise=False,
                http_options=options,
            ) as sdk:
                async with sdk.aio as client:
                    generate = (
                        client.models.generate_content
                    )
                    response = await generate(
                        model=model,
                        contents=payload.model_dump_json(),
                        config=types.GenerateContentConfig(
                            system_instruction=SYSTEM_PROMPT,
                            response_mime_type="application/json",
                            response_json_schema=InsightSections.model_json_schema(),
                            max_output_tokens=2048,
                        ),
                    )
            sections = InsightSections.model_validate_json(
                response.text or ""
            )
            text = sections.display_text()
            if not numbers_match(
                text, payload.model_dump()
            ):
                logger.warning(
                    "Gemini rejected: number mismatch"
                )
                return None
            if loop.time() >= deadline:
                logger.warning(
                    "Gemini rejected: deadline passed"
                )
                return None
            return InsightResponse(
                source="LLM",
                sections=sections,
                text=text,
                model=model,
            )
    except Exception as error:
        logger.warning(
            "Gemini insight failed: %s",
            failure_reason(error),
        )
        return None
