from typing import Any

import pytest

from insight import config
from tests.conftest import (
    FakeOutcome,
    Install,
    api_error,
    post_insights,
)

_MODEL_CHAIN = ("model-a", "model-b", "model-c")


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
