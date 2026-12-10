import asyncio
from types import SimpleNamespace
from typing import Any

import httpx2
import pytest
from fastapi.testclient import TestClient
from google.genai import _interactions

from insight import gemini
from main import app
from tests.conftest import (
    FakeOutcome,
    Install,
    payload_for,
)

client = TestClient(app)

CHAIN = ("model-a", "model-b", "model-c")


def api_error(status_code: int) -> _interactions.APIError:
    response = httpx2.Response(
        status_code,
        request=httpx2.Request(
            "POST", "https://example.com"
        ),
    )
    return _interactions.APIError.generate(
        status_code=status_code,
        body={},
        message=None,
        response=response,
    )


def post() -> dict[str, Any]:
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    return response.json()


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("a", ("a",)),
        (" a , b ", ("a", "b")),
        ("a,,b,", ("a", "b")),
        ("a,b,a", ("a", "b")),
        ("b,a,b,a", ("b", "a")),
    ],
)
def test_settings_parse_models(
    monkeypatch: pytest.MonkeyPatch,
    raw: str,
    expected: tuple[str, ...],
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODELS", raw)
    settings = gemini.GeminiSettings.from_env()
    assert settings.models == expected


@pytest.mark.parametrize("raw", [None, "", " , ,"])
def test_settings_without_models_are_missing(
    monkeypatch: pytest.MonkeyPatch, raw: str | None
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    if raw is not None:
        monkeypatch.setenv("GEMINI_MODELS", raw)
    with pytest.raises(
        gemini.InsightUnavailable,
        match=r"missing settings: GEMINI_MODELS$",
    ):
        gemini.GeminiSettings.from_env()


def test_missing_key_and_models_are_listed_together():
    with pytest.raises(
        gemini.InsightUnavailable,
        match="GEMINI_API_KEY, GEMINI_MODELS",
    ):
        gemini.GeminiSettings.from_env()


def test_first_model_answers_with_one_call(
    fake_gemini: Install, llm_answer: dict[str, Any]
):
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": FakeOutcome(answer=llm_answer)
        },
    )
    body = post()
    assert body["source"] == "LLM"
    assert body["model"] == "model-a"
    assert len(calls) == 1


def test_third_model_answers_after_503_and_404(
    fake_gemini: Install, llm_answer: dict[str, Any]
):
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(503), delay=0.1
            ),
            "model-b": FakeOutcome(failure=api_error(404)),
            "model-c": FakeOutcome(answer=llm_answer),
        },
    )
    body = post()
    assert body["source"] == "LLM"
    assert body["model"] == "model-c"
    assert [req["model"] for _, req in calls] == list(CHAIN)
    for options, request in calls:
        http = options["http_options"]
        assert http.timeout == 10_000
        assert http.retry_options.attempts == 1
        assert request["store"] is False


@pytest.mark.parametrize(
    "status_code", [404, 429, 500, 502, 503, 529]
)
def test_next_model_answers_on_retryable_status(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    status_code: int,
):
    calls = fake_gemini(
        models=CHAIN[:2],
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(status_code)
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post()["model"] == "model-b"
    assert len(calls) == 2


def test_all_models_failing_report_every_reason(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": FakeOutcome(failure=api_error(503)),
            "model-b": FakeOutcome(failure=api_error(404)),
            "model-c": FakeOutcome(failure=api_error(529)),
        },
    )
    body = post()
    assert len(calls) == 3
    assert body["source"] == "FALLBACK"
    assert body["model"] is None
    assert (
        "failed: InternalServerError 503;"
        " fallback failed: NotFoundError 404;"
        " fallback failed: "
    ) in caplog.text
    assert "529" in caplog.text


def test_single_model_failure_reads_as_before(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_gemini(failure=api_error(503))
    assert post()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "failed: InternalServerError 503" in caplog.text
    assert "fallback" not in caplog.text.lower()


def test_repeated_model_names_make_one_call(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_gemini(
        models=("model-a", "model-a"),
        failure=api_error(503),
    )
    assert post()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "fallback" not in caplog.text.lower()


def test_timeout_stops_the_chain(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    monkeypatch.setattr(gemini, "LLM_TIMEOUT", 0.2)
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": FakeOutcome(
                answer=llm_answer, delay=1
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "failed: TimeoutError" in caplog.text
    assert "fallback skipped: not retryable" in caplog.text


def test_low_remaining_budget_skips_next_model(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    assert gemini.FALLBACK_MIN_REMAINING_SECONDS == 3.0
    monkeypatch.setattr(gemini, "LLM_TIMEOUT", 0.6)
    monkeypatch.setattr(
        gemini, "FALLBACK_MIN_REMAINING_SECONDS", 0.5
    )
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(503), delay=0.2
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "failed: InternalServerError 503" in caplog.text
    assert "fallback skipped:" in caplog.text
    assert "s remaining" in caplog.text


def test_shared_deadline_caps_later_attempt(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    monkeypatch.setattr(gemini, "LLM_TIMEOUT", 0.6)
    monkeypatch.setattr(
        gemini, "FALLBACK_MIN_REMAINING_SECONDS", 0.1
    )
    calls = fake_gemini(
        models=CHAIN[:2],
        by_model={
            "model-a": FakeOutcome(
                failure=api_error(503), delay=0.3
            ),
            "model-b": FakeOutcome(
                answer=llm_answer, delay=0.5
            ),
        },
    )
    assert post()["source"] == "FALLBACK"
    assert len(calls) == 2
    assert (
        "failed: InternalServerError 503; fallback failed:"
        " TimeoutError" in caplog.text
    )


def test_number_mismatch_stops_the_chain(
    fake_gemini: Install,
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
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": FakeOutcome(answer=bad_answer),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post()["source"] == "FALLBACK"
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
def test_non_retryable_failure_stops_the_chain(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
    outcome: FakeOutcome,
):
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": outcome,
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "fallback skipped: not retryable" in caplog.text


def test_incomplete_interaction_is_not_retryable(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_gemini(
        models=CHAIN,
        by_model={
            "model-a": FakeOutcome(
                answer=llm_answer, status="incomplete"
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert post()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert (
        "status: incomplete; fallback skipped:"
        " not retryable" in caplog.text
    )


def test_unexpected_error_logs_the_traceback(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
):
    fake_gemini(failure=TypeError("changed signature"))
    assert post()["source"] == "FALLBACK"
    (record,) = caplog.records
    assert isinstance(record.exc_info, tuple)
    final = record.exc_info[1]
    assert final is not None
    inner = final.__cause__
    assert inner is not None
    assert isinstance(inner.__cause__, TypeError)


@pytest.mark.parametrize(
    "failure",
    [api_error(503), TimeoutError(), RuntimeError()],
)
def test_expected_failures_log_no_traceback(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
    failure: Exception,
):
    fake_gemini(failure=failure)
    assert post()["source"] == "FALLBACK"
    (record,) = caplog.records
    assert record.exc_info is None


@pytest.mark.parametrize(
    ("failure", "expected_retryable"),
    [
        (api_error(503), True),
        (api_error(404), True),
        (api_error(429), True),
        (api_error(529), True),
        (api_error(504), False),
        (api_error(400), False),
        (
            _interactions.APITimeoutError(
                request=httpx2.Request(
                    "POST", "https://example.com"
                )
            ),
            False,
        ),
        (RuntimeError(), False),
        (TimeoutError(), False),
    ],
)
def test_request_text_sets_retryable_flag(
    fake_gemini: Install,
    failure: Exception,
    expected_retryable: bool,
):
    assert not gemini.InsightUnavailable(
        "default"
    ).retryable
    fake_gemini(failure=failure)

    async def call() -> str:
        deadline = asyncio.get_running_loop().time() + 1.0
        return await gemini._request_text(
            "fake-key", "fake-model", "{}", deadline
        )

    with pytest.raises(
        gemini.InsightUnavailable
    ) as exc_info:
        asyncio.run(call())
    assert exc_info.value.retryable is expected_retryable


@pytest.mark.parametrize(
    ("attributes", "expected"),
    [
        ({"status_code": 503}, 503),
        ({"code": 429}, 429),
        ({"status_code": None, "code": 404}, 404),
        ({"status_code": True}, None),
        ({"code": True}, None),
        ({"status_code": "503"}, None),
        ({}, None),
    ],
)
def test_status_code_reads_integers_only(
    attributes: dict[str, object], expected: int | None
):
    error = SimpleNamespace(**attributes)
    assert gemini.status_code(error) == expected  # type: ignore[arg-type]


def test_http_deadline_is_the_server_minimum():
    assert gemini.HTTP_OPTIONS.timeout == 10_000
    assert gemini.HTTP_OPTIONS.retry_options is not None
    assert gemini.HTTP_OPTIONS.retry_options.attempts == 1
