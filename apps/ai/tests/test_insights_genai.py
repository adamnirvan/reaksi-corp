import json
from typing import Any, get_args

import pytest
from fastapi.testclient import TestClient

from insight import config, genai
from insight.schemas import InsightSections, WarningCode
from insight.wording import WARNINGS
from main import app
from tests.conftest import CASES, Install, payload_for

client = TestClient(app)


def test_insights_valid_llm_answer(
    fake_genai: Install, llm_answer: dict[str, Any]
):
    calls = fake_genai(answer=llm_answer)
    payload = payload_for("BAHAYA")
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 200
    assert response.json() == {
        "source": "LLM",
        "sections": llm_answer,
        "text": InsightSections.model_validate(
            llm_answer
        ).display_text(),
        "model": "fake-model",
    }
    [(options, request)] = calls
    assert options["api_key"] == "fake-key"
    assert options["http_options"].timeout == 10_000
    assert (
        options["http_options"].retry_options.attempts == 1
    )
    assert request["model"] == "fake-model"
    assert json.loads(request["input"]) == payload
    assert request["store"] is False
    assert request["generation_config"] == {
        "max_output_tokens": config.MAX_OUTPUT_TOKENS,
    }
    assert request["response_format"] == {
        "type": "text",
        "mime_type": "application/json",
        "schema": InsightSections.model_json_schema(),
    }
    for status in CASES:
        assert (
            f"Contoh {status}"
            in request["system_instruction"]
        )


def test_insights_response_format_schema(
    fake_genai: Install, llm_answer: dict[str, Any]
):
    calls = fake_genai(answer=llm_answer)
    response = client.post(
        "/v1/insights", json=payload_for("AMAN")
    )
    assert response.status_code == 200
    [(_, request)] = calls
    response_format = request["response_format"]
    assert response_format["type"] == "text"
    assert (
        response_format["mime_type"] == "application/json"
    )
    assert (
        response_format["schema"]
        == InsightSections.model_json_schema()
    )


def test_insights_wrong_recommendation_number(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
):
    llm_answer["recommendations"].append(
        "Batasi pembelian bahan hingga Rp1.750.001."
    )
    fake_genai(answer=llm_answer)
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "number mismatch" in caplog.text


def test_insights_timeout(
    fake_genai: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    assert config.LLM_TIMEOUT_SECONDS == 10
    monkeypatch.setattr(config, "LLM_TIMEOUT_SECONDS", 0.05)
    calls = fake_genai(answer=llm_answer, delay=1)
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "failed: TimeoutError" in caplog.text


@pytest.mark.parametrize(
    "missing", ["GEMINI_API_KEY", "GEMINI_MODELS"]
)
def test_insights_missing_configuration(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    missing: str,
):
    present = {"GEMINI_MODELS", "GEMINI_API_KEY"} - {
        missing
    }
    monkeypatch.setenv(present.pop(), "test-value")
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert f"missing settings: {missing}" in caplog.text
    assert "test-value" not in caplog.text


@pytest.mark.parametrize(
    ("answer", "failure"),
    [
        (None, None),
        ({"periodSummary": "Ringkasan"}, None),
        (
            {
                "periodSummary": " ",
                "currentCondition": "Aman",
                "safeLimit": "Aman",
                "recommendations": ["Pantau belanja."],
            },
            None,
        ),
        (None, RuntimeError()),
    ],
)
def test_insights_schema_or_sdk_failure(
    fake_genai: Install, answer: object, failure: Exception
):
    fake_genai(answer=answer, failure=failure)
    response = client.post(
        "/v1/insights", json=payload_for("AMAN")
    )
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"


def test_warnings_cover_all_warning_codes():
    assert set(WARNINGS) == set(
        get_args(WarningCode.__value__)
    )


def test_system_prompt_includes_all_warnings():
    for code, sentence in WARNINGS.items():
        assert (
            f"- {code}: {sentence}" in genai.SYSTEM_PROMPT
        )


def test_genai_settings_repr_hides_api_key():
    settings = config.GenaiSettings(
        api_key="secret-value", models=("fake-model",)
    )
    assert "secret-value" not in repr(settings)
