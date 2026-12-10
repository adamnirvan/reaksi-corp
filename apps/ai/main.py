from typing import Literal

from fastapi import FastAPI, Request
from fastapi.exception_handlers import (
    http_exception_handler,
)
from fastapi.exceptions import RequestValidationError
from fastapi.responses import (
    HTMLResponse,
    JSONResponse,
    Response,
)
from scalar_fastapi import get_scalar_api_reference
from starlette.exceptions import (
    HTTPException as StarletteHTTPException,
)

from common import ApiError, ContractModel, ErrorResponse
from insight.body_limit import RequestBodyLimit
from insight.router import router as insight_router

app = FastAPI(
    title="Artificial Intelligence Services",
    docs_url=None,
    redoc_url=None,
)
app.add_middleware(RequestBodyLimit)
app.include_router(insight_router)


class HealthResponse(ContractModel):
    status: Literal["ok"]


def invalid_input_response(
    message: str, field: str, *, status_code: int = 422
) -> JSONResponse:
    response = ErrorResponse(
        error=ApiError(
            code="INVALID_INPUT",
            message=message,
            field=field,
        )
    )
    return JSONResponse(
        status_code=status_code,
        content=response.model_dump(),
    )


@app.exception_handler(RequestValidationError)
async def invalid_input(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    error = exc.errors()[0]
    field = ""
    if error["type"] != "json_invalid":
        for part in error["loc"][1:]:
            if isinstance(part, int):
                field += f"[{part}]"
            else:
                field = f"{field}.{part}" if field else part
    return invalid_input_response(
        error["msg"], field or "body"
    )


@app.exception_handler(StarletteHTTPException)
async def unreadable_body(
    request: Request, exc: StarletteHTTPException
) -> Response:
    if exc.status_code == 400:
        return invalid_input_response(exc.detail, "body")
    if exc.status_code == 413:
        return invalid_input_response(
            exc.detail, "body", status_code=413
        )
    return await http_exception_handler(request, exc)


@app.get(
    "/health",
    summary="Check that service is running",
    description=(
        "Returns ok when this process answers requests. "
        "It does not check external services."
    ),
)
async def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.get("/docs", include_in_schema=False)
async def docs() -> HTMLResponse:
    return get_scalar_api_reference(
        openapi_url=app.openapi_url,
        title=app.title,
    )
