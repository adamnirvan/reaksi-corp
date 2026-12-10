from fastapi import APIRouter

from common import ErrorResponse
from insight.fallback import fallback_sections
from insight.gemini import gemini_insight
from insight.schemas import InsightRequest, InsightResponse

router = APIRouter()


@router.post(
    "/v1/insights",
    responses={
        422: {
            "model": ErrorResponse,
        }
    },
)
async def insights(
    payload: InsightRequest,
) -> InsightResponse:
    result = await gemini_insight(payload)
    if result is not None:
        return result

    sections = fallback_sections(payload)
    return InsightResponse(
        source="FALLBACK",
        sections=sections,
        text=sections.display_text(),
        model=None,
    )
