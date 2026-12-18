"""HTTP endpoint for three-day spending forecasts."""

from __future__ import annotations

import datetime as dt  # noqa: TC003
from typing import Annotated

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import Field

from common import ContractModel, ErrorResponse
from predict.schema import Snapshot  # noqa: TC001
from predict.service import (
    ForecastState,
    predict_snapshot,
)

router = APIRouter(prefix="/v1", tags=["forecast"])


class ForecastResponse(ContractModel):
    """Three-day spending forecast for one project."""

    project: str
    cutoff: dt.date
    forecast: Annotated[float, Field(ge=0)]
    limit: Annotated[float, Field(gt=0)]
    alert: bool
    version: str


def _model_unavailable_response(
    message: str,
) -> JSONResponse:
    body = ErrorResponse.model_validate(
        {
            "error": {
                "code": "MODEL_UNAVAILABLE",
                "message": message,
                "field": "body",
            }
        }
    )
    return JSONResponse(
        status_code=503,
        content=body.model_dump(),
    )


@router.post(
    "/forecast",
    response_model=ForecastResponse,
    summary="Forecast three-day project spending",
    description=(
        "Validates project spending history through "
        "cutoff and returns the three-day spending "
        "forecast in IDR alongside the 3-day allocation "
        "limit and short-term review alert."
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
        503: {
            "model": ErrorResponse,
            "description": (
                "Forecast model bundle is missing or "
                "corrupted."
            ),
        },
    },
)
async def forecast(
    request: Request,
    payload: Snapshot,
) -> ForecastResponse | JSONResponse:
    """Serve one three-day spending forecast."""
    state: ForecastState | None = getattr(
        request.app.state,
        "forecast_state",
        None,
    )
    if state is None or not state.ready:
        msg = (
            state.error
            if state is not None and state.error is not None
            else "Forecast model is unavailable"
        )
        return _model_unavailable_response(msg)

    amount, limit, alert, version = predict_snapshot(
        state,
        payload,
    )
    return ForecastResponse(
        project=payload.project,
        cutoff=payload.cutoff,
        forecast=amount,
        limit=limit,
        alert=alert,
        version=version,
    )
