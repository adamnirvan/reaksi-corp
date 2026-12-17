from __future__ import annotations

from typing import TYPE_CHECKING

from starlette.exceptions import HTTPException

if TYPE_CHECKING:
    from starlette import types

MAX_REQUEST_BODY_BYTES = 16 * 1024


class RequestBodyLimit:
    def __init__(self, app: types.ASGIApp) -> None:
        self.app = app

    async def __call__(
        self,
        scope: types.Scope,
        receive: types.Receive,
        send: types.Send,
    ) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        received_bytes = 0

        async def receive_limited() -> types.Message:
            nonlocal received_bytes
            message = await receive()
            if message["type"] == "http.request":
                received_bytes += len(
                    message.get("body", b"")
                )
                if received_bytes > MAX_REQUEST_BODY_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail="Request body is too large",
                    )
            return message

        await self.app(scope, receive_limited, send)
