import asyncio
import math
from collections.abc import Mapping
from dataclasses import dataclass
from typing import TYPE_CHECKING, cast

from google import genai
from pydantic import BaseModel, ValidationError

if TYPE_CHECKING:
    from google.genai.interactions import Model

from insight import config
from insight.errors import GenaiError
from insight.numbers import find_mismatch


@dataclass(frozen=True)
class GenaiTask[Sections: BaseModel]:
    sections: type[Sections]
    system_prompt: str
    section_fields: Mapping[str, tuple[str, ...]]


@dataclass(frozen=True)
class GenaiAnswer[Sections: BaseModel]:
    sections: Sections
    model: str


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


BUG_ERRORS = (
    TypeError,
    AttributeError,
    LookupError,
)


async def _call_api[Sections: BaseModel](
    api_key: str,
    model: str,
    body: str,
    task: GenaiTask[Sections],
    deadline: float,
) -> str:
    schema = task.sections.model_json_schema()
    try:
        async with asyncio.timeout_at(deadline):
            with genai.Client(
                api_key=api_key,
                enterprise=False,
                http_options=config.HTTP_OPTIONS,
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
                                    config.MAX_OUTPUT_TOKENS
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
                in config.FALLBACK_STATUS_CODES
            ),
            unexpected=isinstance(error, BUG_ERRORS),
        ) from error
    if interaction.status != "completed":
        raise GenaiError(
            f"Interaction status: {interaction.status}"
        )
    return interaction.output_text or ""


async def _ask_model[Sections: BaseModel](
    api_key: str,
    model: str,
    body: str,
    data: Mapping[str, object],
    task: GenaiTask[Sections],
    deadline: float,
) -> GenaiAnswer[Sections]:
    output_text = await _call_api(
        api_key, model, body, task, deadline
    )
    try:
        sections = task.sections.model_validate_json(
            output_text
        )
    except ValidationError as error:
        raise GenaiError(
            f"Failed to parse answer: {error_label(error)}"
        ) from error
    mismatch = find_mismatch(
        sections, data, task.section_fields
    )
    if mismatch is not None:
        raise GenaiError(f"Number check failed: {mismatch}")
    return GenaiAnswer(sections=sections, model=model)


def _skip_reason(
    error: GenaiError, remaining: float
) -> str | None:
    if not error.retryable:
        return "not retryable"
    if remaining < config.FALLBACK_MIN_REMAINING_SECONDS:
        floored = (
            math.floor(max(0.0, remaining) * 100) / 100
        )
        return f"{floored:.2f}s remaining"
    return None


async def ask_genai[Sections: BaseModel](
    payload: BaseModel,
    task: GenaiTask[Sections],
) -> GenaiAnswer[Sections]:
    settings = config.GenaiSettings.from_env()
    body = payload.model_dump_json()
    data = payload.model_dump()
    loop = asyncio.get_running_loop()
    deadline = loop.time() + config.LLM_TIMEOUT_SECONDS
    errors: list[GenaiError] = []
    skipped: str | None = None
    for index, model in enumerate(settings.models):
        try:
            return await _ask_model(
                settings.api_key,
                model,
                body,
                data,
                task,
                deadline,
            )
        except GenaiError as error:
            errors.append(error)
        if index + 1 == len(settings.models):
            break
        skipped = _skip_reason(
            errors[-1], deadline - loop.time()
        )
        if skipped is not None:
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
