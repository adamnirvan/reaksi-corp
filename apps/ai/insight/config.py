import os
from dataclasses import dataclass, field
from typing import Self

from google.genai import types

LLM_TIMEOUT_SECONDS = 10.0
MIN_SERVER_DEADLINE_MS = 10_000
FALLBACK_MIN_REMAINING_SECONDS = 3.0
MAX_OUTPUT_TOKENS = 2048
FALLBACK_STATUS_CODES: frozenset[int] = frozenset(
    {404, 429, 500, 502, 503, 529}
)
HTTP_OPTIONS = types.HttpOptions(
    timeout=MIN_SERVER_DEADLINE_MS,
    retry_options=types.HttpRetryOptions(attempts=1),
)


class GenaiError(Exception):
    def __init__(
        self,
        message: str,
        *,
        retryable: bool = False,
        unexpected: bool = False,
    ) -> None:
        super().__init__(message)
        self.retryable = retryable
        self.unexpected = unexpected


@dataclass(frozen=True, slots=True)
class GenaiSettings:
    api_key: str = field(repr=False)
    models: tuple[str, ...]

    @classmethod
    def from_env(cls) -> Self:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        names = (
            name.strip()
            for name in os.getenv(
                "GEMINI_MODELS", ""
            ).split(",")
        )
        models = tuple(dict.fromkeys(n for n in names if n))
        missing = [
            name
            for name, value in (
                ("GEMINI_API_KEY", api_key),
                ("GEMINI_MODELS", models),
            )
            if not value
        ]
        if missing:
            raise GenaiError(
                f"missing settings: {', '.join(missing)}"
            )
        return cls(api_key=api_key, models=models)
