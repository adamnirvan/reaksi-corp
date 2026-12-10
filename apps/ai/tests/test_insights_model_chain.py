import asyncio
from typing import Any

import httpx2
import pytest
from fastapi.testclient import TestClient
from google.genai import _interactions

from insight import config, genai
from insight.errors import GenaiError
from main import app
from tests.conftest import (
    FakeOutcome,
    Install,
    payload_for,
)

client = TestClient(app)

_MODEL_CHAIN = ("model-a", "model-b", "model-c")


def _api_error(status_code: int) -> _interactions.APIError:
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


def _post_insights() -> dict[str, Any]:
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
def test_from_env_model_names(
    monkeypatch: pytest.MonkeyPatch,
    raw: str,
    expected: tuple[str, ...],
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODELS", raw)
    settings = config.GenaiSettings.from_env()
    assert settings.models == expected


@pytest.mark.parametrize("raw", [None, "", " , ,"])
def test_from_env_missing_models(
    monkeypatch: pytest.MonkeyPatch, raw: str | None
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    if raw is not None:
        monkeypatch.setenv("GEMINI_MODELS", raw)
    with pytest.raises(
        GenaiError,
        match=r"missing settings: GEMINI_MODELS$",
    ):
        config.GenaiSettings.from_env()


def test_from_env_missing_key_and_models():
    with pytest.raises(
        GenaiError,
        match="GEMINI_API_KEY, GEMINI_MODELS",
    ):
        config.GenaiSettings.from_env()


def test_insights_first_model_succeeds(
    fake_genai: Install, llm_answer: dict[str, Any]
):
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(answer=llm_answer)
        },
    )
    body = _post_insights()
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
                failure=_api_error(503), delay=0.1
            ),
            "model-b": FakeOutcome(failure=_api_error(404)),
            "model-c": FakeOutcome(answer=llm_answer),
        },
    )
    body = _post_insights()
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
                failure=_api_error(status_code)
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert _post_insights()["model"] == "model-b"
    assert len(calls) == 2


def test_insights_all_models_fail(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_genai(
        models=_MODEL_CHAIN,
        by_model={
            "model-a": FakeOutcome(failure=_api_error(503)),
            "model-b": FakeOutcome(failure=_api_error(404)),
            "model-c": FakeOutcome(failure=_api_error(529)),
        },
    )
    body = _post_insights()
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
    calls = fake_genai(failure=_api_error(503))
    assert _post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "failed: InternalServerError 503" in caplog.text
    assert "fallback" not in caplog.text.lower()


def test_insights_repeated_model_names(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
):
    calls = fake_genai(
        models=("model-a", "model-a"),
        failure=_api_error(503),
    )
    assert _post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "fallback" not in caplog.text.lower()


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
    assert _post_insights()["source"] == "FALLBACK"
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
                failure=_api_error(503), delay=0.2
            ),
            "model-b": FakeOutcome(answer=llm_answer),
        },
    )
    assert _post_insights()["source"] == "FALLBACK"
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
                failure=_api_error(503), delay=0.3
            ),
            "model-b": FakeOutcome(
                answer=llm_answer, delay=0.5
            ),
        },
    )
    assert _post_insights()["source"] == "FALLBACK"
    assert len(calls) == 2
    assert (
        "failed: InternalServerError 503; fallback failed:"
        " TimeoutError" in caplog.text
    )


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
    assert _post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert "number mismatch" in caplog.text
    assert "fallback skipped: not retryable" in caplog.text


@pytest.mark.parametrize(
    "outcome",
    [
        FakeOutcome(failure=_api_error(504)),
        FakeOutcome(failure=_api_error(400)),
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
    assert _post_insights()["source"] == "FALLBACK"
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
    assert _post_insights()["source"] == "FALLBACK"
    assert len(calls) == 1
    assert (
        "status: incomplete; fallback skipped:"
        " not retryable" in caplog.text
    )


def test_insights_unexpected_error_traceback(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
):
    fake_genai(failure=TypeError("changed signature"))
    assert _post_insights()["source"] == "FALLBACK"
    (record,) = caplog.records
    assert isinstance(record.exc_info, tuple)
    final = record.exc_info[1]
    assert final is not None
    inner = final.__cause__
    assert inner is not None
    assert isinstance(inner.__cause__, TypeError)


@pytest.mark.parametrize(
    "failure",
    [_api_error(503), TimeoutError(), RuntimeError()],
)
def test_insights_expected_failure_logging(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
    failure: Exception,
):
    fake_genai(failure=failure)
    assert _post_insights()["source"] == "FALLBACK"
    (record,) = caplog.records
    assert record.exc_info is None


@pytest.mark.parametrize(
    ("failure", "expected_retryable"),
    [
        (_api_error(503), True),
        (_api_error(404), True),
        (_api_error(429), True),
        (_api_error(529), True),
        (_api_error(504), False),
        (_api_error(400), False),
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
def test_call_api_sets_retryable_flag(
    fake_genai: Install,
    failure: Exception,
    expected_retryable: bool,
):
    assert not GenaiError("default").retryable
    fake_genai(failure=failure)

    async def call() -> str:
        deadline = asyncio.get_running_loop().time() + 1.0
        return await genai._call_api(
            "fake-key", "fake-model", "{}", deadline
        )

    with pytest.raises(GenaiError) as exc_info:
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
    error = Exception()
    for name, value in attributes.items():
        setattr(error, name, value)
    assert genai.status_code(error) == expected


def test_http_options_server_deadline():
    assert config.HTTP_OPTIONS.timeout == 10_000
    assert config.HTTP_OPTIONS.retry_options is not None
    assert config.HTTP_OPTIONS.retry_options.attempts == 1
