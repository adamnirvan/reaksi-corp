import logging

from fastapi import APIRouter

from common import ErrorResponse
from insight import schemas
from insight.errors import GenaiError
from insight.fallback import fallback_sections
from insight.genai import ask_genai
from insight.task import insight_task

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1", tags=["insights"])


@router.post(
    "/insights",
    summary="Write a spending summary",
    description=(
        "Writes an Indonesian spending summary for one "
        "project period. A language model writes it when "
        "available. Every number in an answer is checked "
        "against request fields, and a rule-based fallback "
        "summary is returned when that model fails, times "
        "out or fails this check."
    ),
    responses={
        400: {
            "model": ErrorResponse,
            "description": (
                "Server cannot read request body."
            ),
        },
        413: {
            "model": ErrorResponse,
            "description": (
                "Request body is larger than 16 KiB."
            ),
        },
        422: {
            "model": ErrorResponse,
            "description": (
                "Request is invalid. `field` names first "
                "problem field."
            ),
        },
    },
)
async def insights(
    payload: schemas.InsightRequest,
) -> schemas.InsightResponse:
    try:
        sections, model = await ask_genai(
            payload, insight_task
        )
        return schemas.InsightResponse(
            source="LLM",
            sections=sections,
            text=sections.display_text(),
            model=model,
        )
    except GenaiError as error:
        logger.warning(
            "Failed to get a Gemini insight: %s",
            error,
            exc_info=error if error.unexpected else None,
        )

    sections = fallback_sections(payload)
    return schemas.InsightResponse(
        source="FALLBACK",
        sections=sections,
        text=sections.display_text(),
        model=None,
    )
