import logging

from fastapi import APIRouter

from common import ErrorResponse
from insight.errors import GenaiError
from insight.fallback import fallback_sections
from insight.genai import ask_genai
from insight.schemas import InsightRequest, InsightResponse
from insight.task import INSIGHT_TASK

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
    payload: InsightRequest,
) -> InsightResponse:
    try:
        answer = await ask_genai(payload, INSIGHT_TASK)
        return InsightResponse(
            source="LLM",
            sections=answer.sections,
            text=answer.sections.display_text(),
            model=answer.model,
        )
    except GenaiError as error:
        logger.warning(
            "Failed to get a Gemini insight: %s",
            error,
            exc_info=error if error.unexpected else None,
        )

    sections = fallback_sections(payload)
    return InsightResponse(
        source="FALLBACK",
        sections=sections,
        text=sections.display_text(),
        model=None,
    )
