import collections.abc
import contextlib
import typing

import fastapi
import fastapi.exception_handlers as exception_handlers
import fastapi.exceptions
import fastapi.responses
import starlette.exceptions
from scalar_fastapi import get_scalar_api_reference

import common
from analyze.router import router as analyze_router
from insight import body_limit, router
from predict.router import router as forecast_router
from predict.service import (
    ForecastState,
    load_forecast_state,
)


@contextlib.asynccontextmanager
async def lifespan(
    app: fastapi.FastAPI,
) -> collections.abc.AsyncGenerator[None]:
    """Load the forecast model once at startup."""
    app.state.forecast_state = load_forecast_state()
    yield


app = fastapi.FastAPI(
    title="Artificial Intelligence Services",
    docs_url="/docs/",
    redoc_url=None,
    lifespan=lifespan,
)
app.add_middleware(body_limit.RequestBodyLimit)
app.include_router(router.router)
app.include_router(forecast_router)
app.include_router(analyze_router)


class HealthResponse(common.ContractModel):
    status: typing.Literal["ok"]
    forecast_model: typing.Literal["ready", "unavailable"]


def invalid_input_response(
    message: str, field: str, *, status_code: int = 422
) -> fastapi.responses.JSONResponse:
    body = common.ErrorResponse(
        error=common.ApiError(
            code="INVALID_INPUT",
            message=message,
            field=field,
        )
    )
    return fastapi.responses.JSONResponse(
        status_code=status_code,
        content=body.model_dump(),
    )


@app.exception_handler(
    fastapi.exceptions.RequestValidationError
)
async def invalid_input(
    _: fastapi.Request,
    exc: fastapi.exceptions.RequestValidationError,
) -> fastapi.responses.JSONResponse:
    err = exc.errors()[0]
    if err["type"] == "json_invalid":
        return invalid_input_response(err["msg"], "body")

    field = ""
    for part in err["loc"][1:]:
        if isinstance(part, int):
            field += f"[{part}]"
        else:
            field = f"{field}.{part}" if field else part
    return invalid_input_response(
        err["msg"], field or "body"
    )


@app.exception_handler(starlette.exceptions.HTTPException)
async def unreadable_body(
    req: fastapi.Request,
    exc: starlette.exceptions.HTTPException,
) -> fastapi.responses.Response:
    if exc.status_code == 400:
        return invalid_input_response(exc.detail, "body")
    if exc.status_code == 413:
        return invalid_input_response(
            exc.detail, "body", status_code=413
        )
    return await exception_handlers.http_exception_handler(
        req, exc
    )


@app.get(
    "/health",
    summary="Check that service is running",
    description=(
        "Returns ok when this process answers requests "
        "and reports whether the forecast model is ready."
    ),
)
async def health(req: fastapi.Request) -> HealthResponse:
    state: ForecastState | None = getattr(
        req.app.state,
        "forecast_state",
        None,
    )
    model_status: typing.Literal["ready", "unavailable"] = (
        "ready"
        if state is not None and state.ready
        else "unavailable"
    )
    return HealthResponse(
        status="ok",
        forecast_model=model_status,
    )


@app.get("/scdocs/", include_in_schema=False)
async def docs() -> fastapi.responses.HTMLResponse:
    return get_scalar_api_reference(
        openapi_url=app.openapi_url,
        title=app.title,
    )
