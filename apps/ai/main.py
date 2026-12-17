from typing import Literal

import fastapi
from fastapi import exception_handlers, responses
from fastapi.exceptions import RequestValidationError
from scalar_fastapi import get_scalar_api_reference
from starlette.exceptions import HTTPException

import common
from insight import body_limit, router

app = fastapi.FastAPI(
    title="Artificial Intelligence Services",
    docs_url="/docs/",
    redoc_url=None,
)
app.add_middleware(body_limit.RequestBodyLimit)
app.include_router(router.router)


class HealthResponse(common.ContractModel):
    status: Literal["ok"]


def invalid_input_response(
    message: str, field: str, *, status_code: int = 422
) -> responses.JSONResponse:
    body = common.ErrorResponse(
        error=common.ApiError(
            code="INVALID_INPUT",
            message=message,
            field=field,
        )
    )
    return responses.JSONResponse(
        status_code=status_code,
        content=body.model_dump(),
    )


@app.exception_handler(RequestValidationError)
async def invalid_input(
    _: fastapi.Request, exc: RequestValidationError
) -> responses.JSONResponse:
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


@app.exception_handler(HTTPException)
async def unreadable_body(
    req: fastapi.Request, exc: HTTPException
) -> responses.Response:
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
        "Returns ok when this process answers requests. "
        "It does not check external services."
    ),
)
async def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.get("/scdocs/", include_in_schema=False)
async def docs() -> responses.HTMLResponse:
    return get_scalar_api_reference(
        openapi_url=app.openapi_url,
        title=app.title,
    )
