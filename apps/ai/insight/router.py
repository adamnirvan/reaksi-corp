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
    responses={
        413: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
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
