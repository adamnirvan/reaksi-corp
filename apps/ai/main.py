from fastapi import FastAPI, Request
from fastapi.exception_handlers import (
    http_exception_handler,
)
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import (
    HTTPException as StarletteHTTPException,
)

from common import ApiError, ErrorResponse
from insight.router import router as insight_router
from predict.router import MODEL_VERSION
from predict.router import router as predict_router

app = FastAPI(title="AI Svc")
app.include_router(insight_router)
app.include_router(predict_router)


def invalid_input_response(
    message: str, field: str
) -> JSONResponse:
    response = ErrorResponse(
        error=ApiError(
            code="INVALID_INPUT",
            message=message,
            field=field,
        )
    )
    return JSONResponse(
        status_code=422,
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
    return await http_exception_handler(request, exc)


@app.get("/health")
async def health() -> dict[str, str]:
    return {
        "status": "ok",
        "modelVersion": MODEL_VERSION,
    }
