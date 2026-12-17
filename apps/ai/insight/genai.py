from __future__ import annotations

import asyncio
import math
from typing import TYPE_CHECKING, cast

from google import genai
from pydantic import ValidationError

from insight import config
from insight.errors import GenaiError
from insight.numbers import find_mismatch

if TYPE_CHECKING:
    from google.genai.interactions import Model

    from insight import schemas
    from insight.task import GenaiTask


def status_code(error: Exception) -> int | None:
    for attribute in ("status_code", "code"):
        value = getattr(error, attribute, None)
        if type(value) is int:
            return value
    return None


def error_label(error: Exception) -> str:
    code = status_code(error)
    name = type(error).__name__
    return name if code is None else f"{name} {code}"


async def _call_api(
    api_key: str,
    model: str,
    body: str,
    task: GenaiTask,
    deadline: float,
) -> str:
    schema = task.sections.model_json_schema()
    try:
        async with asyncio.timeout_at(deadline):
            with genai.Client(
                api_key=api_key,
                enterprise=False,
                http_options=config.http_options,
            ) as sdk:
                async with sdk.aio as client:
                    interaction = await (
                        client.interactions.create(
                            model=cast("Model", model),
                            input=body,
                            system_instruction=(
                                task.system_prompt
                            ),
                            response_format={
                                "type": "text",
                                "mime_type": (
                                    "application/json"
                                ),
                                "schema": schema,
                            },
                            generation_config={
                                "max_output_tokens": (
                                    config.max_output_tokens
                                ),
                            },
                            store=False,
                        )
                    )
    except Exception as error:
        raise GenaiError(
            f"Failed to call model: {error_label(error)}",
            retryable=(
                status_code(error)
                in config.fallback_status_codes
            ),
            unexpected=isinstance(
                error,
                (TypeError, AttributeError, LookupError),
            ),
        ) from error
    if interaction.status != "completed":
        raise GenaiError(
            f"Interaction status: {interaction.status}"
        )
    return interaction.output_text or ""


async def ask_genai(
    payload: schemas.InsightRequest, task: GenaiTask
) -> tuple[schemas.InsightSections, str]:
    settings = config.GenaiSettings.from_env()
    body = payload.model_dump_json()
    loop = asyncio.get_running_loop()
    deadline = loop.time() + config.llm_timeout_sec
    errors: list[GenaiError] = []
    skipped: str | None = None
    for index, model in enumerate(settings.models):
        try:
            output_text = await _call_api(
                settings.api_key,
                model,
                body,
                task,
                deadline,
            )
            try:
                sections = (
                    task.sections.model_validate_json(
                        output_text
                    )
                )
            except ValidationError as error:
                raise GenaiError(
                    "Failed to parse answer: "
                    f"{error_label(error)}"
                ) from error
            mismatch = find_mismatch(
                sections,
                payload.model_dump(),
                task.section_fields,
            )
            if mismatch is not None:
                raise GenaiError(
                    f"Number check failed: {mismatch}"
                )
            return sections, model
        except GenaiError as error:
            errors.append(error)
            if index + 1 == len(settings.models):
                break
            if not error.retryable:
                skipped = "not retryable"
                break
            remaining = deadline - loop.time()
            if (
                remaining
                < config.fallback_min_remaining_sec
            ):
                floored = (
                    math.floor(max(0.0, remaining) * 100)
                    / 100
                )
                skipped = f"{floored:.2f}s remaining"
                break
    parts = [
        f"Fallback: {error}" if index else str(error)
        for index, error in enumerate(errors)
    ]
    if skipped is not None:
        parts.append(f"Fallback skipped: {skipped}")
    raise GenaiError(
        "; ".join(parts), unexpected=errors[-1].unexpected
    ) from errors[-1]
