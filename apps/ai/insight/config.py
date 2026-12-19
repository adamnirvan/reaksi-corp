import dataclasses
import os
import typing

import google.genai.types

from insight.errors import GenaiError

llm_timeout_sec = 10.0
min_server_deadline_ms = 10_000
fallback_min_remaining_sec = 3.0
max_output_tokens = 2048
fallback_status_codes: frozenset[int] = frozenset(
    {404, 429, 500, 502, 503, 529}
)
http_options = google.genai.types.HttpOptions(
    timeout=min_server_deadline_ms,
    retry_options=google.genai.types.HttpRetryOptions(
        attempts=1
    ),
)


@dataclasses.dataclass(frozen=True, slots=True)
class GenaiSettings:
    api_key: str = dataclasses.field(repr=False)
    models: tuple[str, ...]

    @classmethod
    def from_env(cls) -> typing.Self:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        names = os.getenv("GEMINI_MODELS", "").split(",")
        models = tuple(
            dict.fromkeys(
                name
                for name in map(str.strip, names)
                if name
            )
        )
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
                f"Missing settings: {', '.join(missing)}"
            )
        return cls(api_key=api_key, models=models)
