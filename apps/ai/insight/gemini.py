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
FALLBACK_STATUS_CODES = frozenset({404, 429, 500, 502, 503})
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
    def __init__(
        self, message: str, *, retryable: bool = False
    ) -> None:
        super().__init__(message)
        self.retryable = retryable


@dataclass(frozen=True, slots=True)
class GeminiSettings:
    api_key: str = field(repr=False)
    model: str
    fallback_model: str | None = None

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
        fallback_raw = os.getenv(
            "GEMINI_FALLBACK_MODEL", ""
        ).strip()
        fallback_model = (
            fallback_raw
            if fallback_raw and fallback_raw != model
            else None
        )
        return cls(
            api_key=api_key,
            model=model,
            fallback_model=fallback_model,
        )


def status_code(error: Exception) -> int | None:
    for attribute in ("status_code", "code"):
        value = getattr(error, attribute, None)
        if isinstance(value, int):
            return value
    return None


def failure_reason(error: Exception) -> str:
    code = status_code(error)
    name = type(error).__name__
    return name if code is None else f"{name} {code}"


def _timeout_ms(seconds: float) -> int:
    return max(MIN_SERVER_DEADLINE_MS, int(seconds * 1000))


async def _request_text(
    api_key: str,
    model: str,
    contents: str,
    deadline: float,
    timeout_seconds: float,
) -> str:
    options = types.HttpOptions(
        timeout=_timeout_ms(timeout_seconds),
        retry_options=types.HttpRetryOptions(attempts=1),
    )
    try:
        async with asyncio.timeout_at(deadline):
            with genai.Client(
                api_key=api_key,
                enterprise=False,
                http_options=options,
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
            return interaction.output_text or ""
    except Exception as error:
        retryable = (
            status_code(error) in FALLBACK_STATUS_CODES
        )
        raise InsightUnavailable(
            f"failed: {failure_reason(error)}",
            retryable=retryable,
        ) from error


async def _try_model(
    api_key: str,
    model: str,
    contents: str,
    payload_data: Mapping[str, object],
    deadline: float,
    timeout_seconds: float,
) -> InsightResponse:
    raw = await _request_text(
        api_key, model, contents, deadline, timeout_seconds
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


async def gemini_insight(
    payload: InsightRequest,
) -> InsightResponse:
    settings = GeminiSettings.from_env()
    contents = payload.model_dump_json()
    payload_data = payload.model_dump()
    loop = asyncio.get_running_loop()
    deadline = loop.time() + LLM_TIMEOUT
    try:
        return await _try_model(
            settings.api_key,
            settings.model,
            contents,
            payload_data,
            deadline,
            LLM_TIMEOUT,
        )
    except InsightUnavailable as first_error:
        if settings.fallback_model is None:
            raise
        remaining = deadline - loop.time()
        if not first_error.retryable:
            raise InsightUnavailable(
                f"{first_error}; fallback skipped:"
                " not retryable"
            ) from first_error
        if remaining < FALLBACK_MIN_REMAINING_SECONDS:
            floored = (
                math.floor(max(0.0, remaining) * 100) / 100
            )
            raise InsightUnavailable(
                f"{first_error}; fallback skipped:"
                f" {floored:.2f}s remaining"
            ) from first_error
        try:
            return await _try_model(
                settings.api_key,
                settings.fallback_model,
                contents,
                payload_data,
                deadline,
                remaining,
            )
        except InsightUnavailable as second_error:
            raise InsightUnavailable(
                f"{first_error}; fallback {second_error}"
            ) from second_error
