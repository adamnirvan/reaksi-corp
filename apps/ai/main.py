from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from common import ApiError, ErrorResponse
from insight.router import router as insight_router
from predict.router import MODEL_VERSION
from predict.router import router as predict_router

app = FastAPI(title="Reaksi AI Service")
app.include_router(insight_router)
app.include_router(predict_router)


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
    response = ErrorResponse(
        error=ApiError(
            code="INVALID_INPUT",
            message=error["msg"],
            field=field or "body",
        )
    )
    return JSONResponse(
        status_code=422, content=response.model_dump()
    )


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "modelVersion": MODEL_VERSION}
