from fastapi import APIRouter
from fastapi.responses import JSONResponse

from common import ApiError, ErrorResponse
from predict.schemas import PredictRequest, PredictResponse

MODEL_VERSION = "stub"
STUB_RISK_SCORE = 0.27
STUB_OVERBUDGET = False

router = APIRouter()


@router.post(
    "/v1/predict",
    response_model=PredictResponse,
    responses={
        422: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def predict(
    payload: PredictRequest,
) -> PredictResponse | JSONResponse:
    if not payload.days:
        error = ErrorResponse(
            error=ApiError(
                code="INSUFFICIENT_DATA",
                message="days tidak boleh kosong",
                field="days",
            )
        )
        return JSONResponse(
            status_code=422, content=error.model_dump()
        )
    return PredictResponse(
        projectId=payload.projectId,
        dayIndex=payload.days[-1].dayIndex,
        riskScore=STUB_RISK_SCORE,
        predictedOverbudget=STUB_OVERBUDGET,
        modelVersion=MODEL_VERSION,
    )
