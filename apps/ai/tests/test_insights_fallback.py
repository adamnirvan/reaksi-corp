import asyncio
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


@pytest.mark.parametrize(
    ("raw_fallback", "expected"),
    [
        (None, None),
        ("", None),
        ("  ", None),
        ("fake-model", None),
        (" fake-model ", None),
        ("fallback-model", "fallback-model"),
    ],
)
def test_settings_from_env_loads_fallback_model(
    monkeypatch: pytest.MonkeyPatch,
    raw_fallback: str | None,
    expected: str | None,
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODEL", "fake-model")
    if raw_fallback is not None:
        monkeypatch.setenv(
            "GEMINI_FALLBACK_MODEL", raw_fallback
        )
    settings = gemini.GeminiSettings.from_env()
    assert settings.fallback_model == expected


def test_fallback_model_succeeds_after_503(
    fake_gemini: Install, llm_answer: dict[str, Any]
):
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(
                failure=api_error(503),
                delay=0.05,
            ),
            "fallback-model": FakeOutcome(
                answer=llm_answer
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "LLM"
    assert body["model"] == "fallback-model"
    assert len(calls) == 2
    assert [req["model"] for _, req in calls] == [
        "fake-model",
        "fallback-model",
    ]
    first_http = calls[0][0]["http_options"]
    second_http = calls[1][0]["http_options"]
    assert first_http.timeout == 10_000
    assert second_http.timeout == 10_000
    assert first_http.retry_options.attempts == 1
    assert second_http.retry_options.attempts == 1


@pytest.mark.parametrize(
    "status_code",
    [404, 429, 500, 502],
)
def test_fallback_model_succeeds_on_retryable_status(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    status_code: int,
):
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(
                failure=api_error(status_code)
            ),
            "fallback-model": FakeOutcome(
                answer=llm_answer
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "LLM"
    assert body["model"] == "fallback-model"
    assert len(calls) == 2


def test_store_is_false_on_primary_and_fallback_calls(
    fake_gemini: Install, llm_answer: dict[str, Any]
):
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(
                failure=api_error(503)
            ),
            "fallback-model": FakeOutcome(
                answer=llm_answer
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    assert len(calls) == 2
    assert all(req["store"] is False for _, req in calls)


def test_primary_timeout_skips_fallback_model(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    monkeypatch.setattr(gemini, "LLM_TIMEOUT", 0.05)
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(
                answer=llm_answer, delay=1
            ),
            "fallback-model": FakeOutcome(
                answer=llm_answer
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "failed: TimeoutError" in caplog.text
    assert "fallback skipped:" in caplog.text


def test_503_with_low_remaining_budget_skips_fallback(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    assert gemini.FALLBACK_MIN_REMAINING_SECONDS == 3.0
    monkeypatch.setattr(gemini, "LLM_TIMEOUT", 0.2)
    monkeypatch.setattr(
        gemini, "FALLBACK_MIN_REMAINING_SECONDS", 0.15
    )
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(
                failure=api_error(503),
                delay=0.07,
            ),
            "fallback-model": FakeOutcome(
                answer=llm_answer
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "failed: InternalServerError 503" in caplog.text
    assert "fallback skipped:" in caplog.text
    assert "remaining" in caplog.text


def test_no_fallback_configured_makes_one_call(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_gemini(failure=api_error(503))
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "failed: InternalServerError 503" in caplog.text
    assert "fallback" not in caplog.text.lower()


def test_both_models_fail_reports_both_reasons(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(
                failure=api_error(503)
            ),
            "fallback-model": FakeOutcome(
                failure=api_error(404)
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 2
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "FALLBACK"
    assert body["model"] is None
    assert (
        "failed: InternalServerError 503; fallback failed:"
        " NotFoundError 404" in caplog.text
    )


def test_fallback_equal_to_primary_makes_one_call(
    fake_gemini: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_gemini(
        fallback_model="fake-model",
        failure=api_error(503),
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "fallback" not in caplog.text.lower()


def test_number_mismatch_skips_fallback_model(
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
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(answer=bad_answer),
            "fallback-model": FakeOutcome(
                answer=llm_answer
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "number mismatch" in caplog.text
    assert "fallback skipped:" in caplog.text


@pytest.mark.parametrize(
    "outcome",
    [
        FakeOutcome(failure=api_error(504)),
        FakeOutcome(answer={"periodSummary": "Ringkasan"}),
    ],
)
def test_non_retryable_failure_skips_fallback_model(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
    outcome: FakeOutcome,
):
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": outcome,
            "fallback-model": FakeOutcome(
                answer=llm_answer
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "fallback skipped:" in caplog.text


def test_shared_deadline_caps_fallback_attempt(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    monkeypatch.setattr(gemini, "LLM_TIMEOUT", 0.30)
    monkeypatch.setattr(
        gemini, "FALLBACK_MIN_REMAINING_SECONDS", 0.05
    )
    calls = fake_gemini(
        fallback_model="fallback-model",
        by_model={
            "fake-model": FakeOutcome(
                failure=api_error(503),
                delay=0.14,
            ),
            "fallback-model": FakeOutcome(
                answer=llm_answer, delay=0.22
            ),
        },
    )
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 2
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert (
        "failed: InternalServerError 503; fallback failed:"
        " TimeoutError" in caplog.text
    )


@pytest.mark.parametrize(
    ("failure", "expected_retryable"),
    [
        (api_error(503), True),
        (api_error(404), True),
        (api_error(429), True),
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
            "fake-key",
            "fake-model",
            "{}",
            deadline,
            1.0,
        )

    with pytest.raises(
        gemini.InsightUnavailable
    ) as exc_info:
        asyncio.run(call())
    assert exc_info.value.retryable is expected_retryable


@pytest.mark.parametrize(
    ("seconds", "expected"),
    [
        (0.001, 10_000),
        (7.123, 10_000),
        (10.0, 10_000),
        (12.5, 12_500),
    ],
)
def test_http_deadline_never_below_server_minimum(
    seconds: float, expected: int
):
    assert gemini._timeout_ms(seconds) == expected
