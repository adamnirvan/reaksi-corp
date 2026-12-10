from typing import Any

import pytest

from tests.conftest import (
    FakeOutcome,
    Install,
    api_error,
    post_insights,
)

_MODEL_CHAIN = ("model-a", "model-b", "model-c")


def test_insights_first_model_succeeds(
    fake_genai: Install, llm_answer: dict[str, Any]
):
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(answer=llm_answer)
        },
    )
    body = post_insights()
    assert body["source"] == "LLM"
    assert body["model"] == "model-a"
    assert len(calls) == 1


def test_insights_third_model_succeeds(
    fake_genai: Install, llm_answer: dict[str, Any]
):
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(503), delay=0.1
            ),
            "model-b": FakeOutcome(failure=api_error(404)),
            "model-c": FakeOutcome(answer=llm_answer),
        },
    )
    body = post_insights()
    assert body["source"] == "LLM"
    assert body["model"] == "model-c"
    called_models = [
        request["model"] for _, request in calls
    ]
    assert called_models == list(_MODEL_CHAIN)
    for options, request in calls:
        http_options = options["http_options"]
        assert http_options.timeout == 10_000
        assert http_options.retry_options.attempts == 1
        assert request["store"] is False


@pytest.mark.parametrize(
    "status_code", [404, 429, 500, 502, 503, 529]
)
def test_insights_retryable_status(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    status_code: int,
):
    calls = fake_genai(
        models=_MODEL_CHAIN[:2],
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(status_code)
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post_insights()["model"] == "model-b"
    assert len(calls) == 2


def test_insights_all_models_fail(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(failure=api_error(503)),
            "model-b": FakeOutcome(failure=api_error(404)),
            "model-c": FakeOutcome(failure=api_error(529)),
        },
    )
    body = post_insights()
    assert len(calls) == 3
    assert body["source"] == "FALLBACK"
    assert body["model"] is None
    assert (
        "failed: InternalServerError 503;"
        " fallback failed: NotFoundError 404;"
        " fallback failed: "
    ) in caplog.text
    assert "529" in caplog.text


def test_insights_single_model_fails(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_genai(failure=api_error(503))
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "failed: InternalServerError 503" in caplog.text
    assert "fallback" not in caplog.text.lower()


def test_insights_repeated_model_names(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_genai(
        models=("model-a", "model-a"),
        failure=api_error(503),
    )
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "fallback" not in caplog.text.lower()


def test_insights_number_mismatch_stops_chain(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
):
    bad_answer = {
        **llm_answer,
        "recommendations": [
            *llm_answer["recommendations"],
            "Batasi belanja hingga Rp1.750.001.",
        ],
    }
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(answer=bad_answer),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "number mismatch" in caplog.text
    assert "fallback skipped: not retryable" in caplog.text


@pytest.mark.parametrize(
    "outcome",
    [
        FakeOutcome(failure=api_error(504)),
        FakeOutcome(failure=api_error(400)),
        FakeOutcome(answer={"periodSummary": "Ringkasan"}),
    ],
)
def test_insights_non_retryable_failure(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
    outcome: FakeOutcome,
):
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": outcome,
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "fallback skipped: not retryable" in caplog.text


def test_insights_incomplete_interaction(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(
                answer=llm_answer, status="incomplete"
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert (
        "status: incomplete; fallback skipped:"
        " not retryable" in caplog.text
    )
