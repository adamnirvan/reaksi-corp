import asyncio
from typing import Any, Self

import pytest

from insight import config, genai
from insight.schemas import InsightRequest
from tests.conftest import (
    FakeOutcome,
    Install,
    api_error,
    payload_for,
    post_insights,
)

_MODEL_CHAIN = ("model-a", "model-b", "model-c")
_CANCEL_AFTER_SECONDS = 0.1
_PENDING_CALL_SECONDS = 5.0


def test_insights_model_chain_timeout(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    monkeypatch.setattr(config, "LLM_TIMEOUT_SECONDS", 0.2)
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(
                answer=llm_answer, delay=1
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "failed: TimeoutError" in caplog.text
    assert "fallback skipped: not retryable" in caplog.text


def test_insights_low_remaining_time(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    assert config.FALLBACK_MIN_REMAINING_SECONDS == 3.0
    monkeypatch.setattr(config, "LLM_TIMEOUT_SECONDS", 0.6)
    monkeypatch.setattr(
        config, "FALLBACK_MIN_REMAINING_SECONDS", 0.5
    )
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(503), delay=0.2
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "failed: InternalServerError 503" in caplog.text
    assert "fallback skipped:" in caplog.text
    assert "s remaining" in caplog.text


def test_insights_shared_deadline(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    monkeypatch.setattr(config, "LLM_TIMEOUT_SECONDS", 0.6)
    monkeypatch.setattr(
        config, "FALLBACK_MIN_REMAINING_SECONDS", 0.1
    )
    calls = fake_genai(
        models=_MODEL_CHAIN[:2],
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(503), delay=0.3
            ),
            "model-b": FakeOutcome(
                answer=llm_answer, delay=0.5
            ),
        },
    )
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 2
    assert (
        "failed: InternalServerError 503; fallback failed:"
        " TimeoutError" in caplog.text
    )


def test_ask_genai_cancellation_closes_client(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODELS", "model-a,model-b")
    events: list[str] = []

    class PendingClient:
        def __init__(self, **_kwargs: Any) -> None:
            self.aio = self
            self.interactions = self

        def __enter__(self) -> Self:
            return self

        def __exit__(self, *_: object) -> None:
            events.append("closed")

        async def __aenter__(self) -> Self:
            return self

        async def __aexit__(self, *_: object) -> None:
            events.append("async closed")

        async def create(self, **kwargs: Any) -> None:
            events.append(f"create {kwargs['model']}")
            await asyncio.sleep(_PENDING_CALL_SECONDS)

    monkeypatch.setattr(
        genai.genai, "Client", PendingClient
    )
    payload = InsightRequest.model_validate(
        payload_for("BAHAYA")
    )

    async def cancel_midway() -> None:
        task = asyncio.create_task(genai.ask_genai(payload))
        await asyncio.sleep(_CANCEL_AFTER_SECONDS)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(cancel_midway())
    assert events == [
        "create model-a",
        "async closed",
        "closed",
    ]
