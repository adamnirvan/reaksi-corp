import asyncio
import json
from types import SimpleNamespace
from typing import Any, Protocol

import pytest
from fastapi.testclient import TestClient

from insight import gemini
from insight.numbers import numbers_match
from insight.schemas import InsightSections
from main import app

client = TestClient(app)

type Case = tuple[
    int, int, int, int | None, float, int, list[str]
]


class Install(Protocol):
    def __call__(
        self,
        *,
        answer: object = None,
        failure: Exception | None = None,
        delay: float = 0,
    ) -> list[tuple[dict[str, Any], dict[str, Any]]]: ...


CASES: dict[str, Case] = {
    "AMAN": (
        3,
        3_100_000,
        3_100_000,
        None,
        0.41,
        2_662_963,
        [],
    ),
    "WASPADA": (
        10,
        24_000_000,
        15_000_000,
        9_000_000,
        0.99,
        2_550_000,
        [
            "NEAR_BUDGET_LIMIT",
        ],
    ),
    "BAHAYA": (
        10,
        40_000_000,
        28_000_000,
        12_000_000,
        1.66,
        1_750_000,
        [
            "PROJECTED_OVERBUDGET",
            "DAILY_ABOVE_SAFE_LIMIT",
        ],
    ),
}


def payload_for(status: str) -> dict[str, Any]:
    day, spent, total, previous, ratio, limit, warnings = (
        CASES[status]
    )
    period_days = min(day, 7)
    start = day - period_days + 1
    return {
        "projectId": "4de334f4-1350-4b05-b04c-1484d5f4a4ca",
        "projectName": "Taman A",
        "periodStart": f"2026-12-{start:02d}",
        "periodEnd": f"2026-12-{day:02d}",
        "dayIndex": day,
        "totalDays": 30,
        "initialCapital": 75_000_000,
        "spentToDate": spent,
        "remainingCash": 75_000_000 - spent,
        "period": {
            "wage": total - 200_000,
            "overtime": 0,
            "material": 200_000,
            "total": total,
            "dailyAverage": round(total / period_days),
        },
        "previousPeriodTotal": previous,
        "analysis": {
            "ratio": ratio,
            "status": status,
            "safeDailyLimit": limit,
            "warningCodes": warnings.copy(),
            "modelScore": None,
        },
    }


@pytest.fixture(autouse=True)
def no_credentials(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)

    def unexpected_client(**_kwargs):
        pytest.fail(
            "Gemini must be replaced by a fake client"
        )

    monkeypatch.setattr(
        gemini.genai, "Client", unexpected_client
    )


@pytest.fixture
def llm_answer() -> dict[str, Any]:
    return {
        "periodSummary": (
            "Pengeluaran periode ini Rp28.000.000."
        ),
        "currentCondition": (
            "Perkiraan biaya mencapai 166% dari modal awal."
        ),
        "safeLimit": (
            "Batas aman harian Rp1.750.000"
            " atau 1,75 juta rupiah."
        ),
        "recommendations": [
            "Batasi belanja harian hingga Rp1.750.000."
        ],
    }


@pytest.fixture
def fake_gemini(monkeypatch: pytest.MonkeyPatch) -> Install:
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODEL", "fake-model")

    def install(
        *,
        answer: object = None,
        failure: Exception | None = None,
        delay: float = 0,
    ) -> list[tuple[dict[str, Any], dict[str, Any]]]:
        calls: list[
            tuple[dict[str, Any], dict[str, Any]]
        ] = []

        class FakeClient:
            def __init__(self, **kwargs: Any):
                self.aio = self
                self.models = self
                self.options = kwargs

            def __enter__(self):
                return self

            def __exit__(self, *_):
                return None

            async def __aenter__(self):
                return self

            async def __aexit__(self, *_):
                return None

            async def generate_content(self, **kwargs: Any):
                calls.append((self.options, kwargs))
                await asyncio.sleep(delay)
                if failure is not None:
                    raise failure
                return SimpleNamespace(
                    text=json.dumps(answer)
                )

        monkeypatch.setattr(
            gemini.genai, "Client", FakeClient
        )
        return calls

    return install


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "modelVersion": "stub",
    }


@pytest.mark.parametrize(
    ("status", "condition", "safe_limit"),
    [
        ("AMAN", "Kondisi proyek aman.", "Rp2.662.963"),
        (
            "WASPADA",
            "Proyeksi biaya mendekati modal awal.",
            "Rp2.550.000",
        ),
        (
            "BAHAYA",
            "Proyeksi biaya melebihi modal awal.",
            "Rp1.750.000",
        ),
    ],
)
def test_fallback_contract_cases(
    status: str, condition: str, safe_limit: str
):
    payload = payload_for(status)
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 200
    result = response.json()
    assert set(result) == {
        "source",
        "sections",
        "text",
        "model",
    }
    assert result["source"] == "FALLBACK"
    assert result["model"] is None
    sections = InsightSections.model_validate(
        result["sections"]
    )
    assert condition in sections.currentCondition
    assert (
        sections.safeLimit
        == f"Batas aman harian {safe_limit}."
    )
    assert result["text"] == sections.display_text()
    assert (
        client.post("/v1/insights", json=payload).json()
        == result
    )


def test_fallback_with_depleted_cash_and_no_safe_limit():
    payload = payload_for("BAHAYA")
    payload.update(
        dayIndex=30,
        spentToDate=80_000_000,
        remainingCash=-5_000_000,
    )
    payload["analysis"].update(
        safeDailyLimit=None,
        warningCodes=[
            "CASH_DEPLETED",
            "RETENTION_EXCEEDED",
        ],
    )
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 200
    sections = response.json()["sections"]
    assert (
        "Modal awal sudah habis."
        in sections["currentCondition"]
    )
    assert (
        "Klaim perawatan melebihi plafon retensi."
        in sections["currentCondition"]
    )
    assert (
        sections["safeLimit"]
        == "Batas aman harian tidak tersedia."
    )


def test_valid_llm_answer_passes(
    fake_gemini: Install, llm_answer: dict[str, Any]
):
    calls = fake_gemini(answer=llm_answer)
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
    assert json.loads(request["contents"]) == payload
    assert (
        request["config"].response_mime_type
        == "application/json"
    )
    assert (
        request["config"].response_json_schema
        == InsightSections.model_json_schema()
    )
    for status in CASES:
        assert (
            f"Contoh {status}"
            in request["config"].system_instruction
        )


def test_wrong_number_in_recommendation_falls_back(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
):
    llm_answer["recommendations"].append(
        "Batasi pembelian bahan hingga Rp1.750.001."
    )
    fake_gemini(answer=llm_answer)
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "number mismatch" in caplog.text


def test_timeout_falls_back(
    fake_gemini: Install,
    llm_answer: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    assert gemini.LLM_TIMEOUT == 10
    monkeypatch.setattr(gemini, "LLM_TIMEOUT", 0.05)
    calls = fake_gemini(answer=llm_answer, delay=1)
    response = client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert "failed: TimeoutError" in caplog.text


@pytest.mark.parametrize(
    "missing", ["GEMINI_API_KEY", "GEMINI_MODEL"]
)
def test_missing_configuration_falls_back(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    missing: str,
):
    present = {"GEMINI_MODEL", "GEMINI_API_KEY"} - {missing}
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
def test_schema_or_sdk_failure_falls_back(
    fake_gemini: Install, answer: object, failure: Exception
):
    fake_gemini(answer=answer, failure=failure)
    response = client.post(
        "/v1/insights", json=payload_for("AMAN")
    )
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"dayIndex": "3"}, "dayIndex"),
        ({"dayIndex": 31}, "dayIndex"),
        ({"periodStart": "2026-02-30"}, "periodStart"),
        ({"periodEnd": "2026-11-01"}, "periodEnd"),
        ({"initialCapital": -1}, "initialCapital"),
        ({"workerName": "sample"}, "workerName"),
    ],
)
def test_invalid_input(changes: dict[str, Any], field: str):
    payload = payload_for("AMAN") | changes
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 422
    error = response.json()["error"]
    assert set(error) == {"code", "message", "field"}
    assert error["code"] == "INVALID_INPUT"
    assert error["message"]
    assert error["field"] == field


def test_nested_invalid_input():
    payload = payload_for("AMAN")
    payload["period"]["total"] = "3100000"
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 422
    assert (
        response.json()["error"]["field"] == "period.total"
    )


def test_malformed_json():
    response = client.post(
        "/v1/insights",
        content="{",
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["field"] == "body"


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Rp1.750.000, Rp1,75 juta, 0,99 dan 87%.", True),
        ("-Rp1.750.000", False),
        ("Rp1.75.000", False),
        ("1,7500001 juta", False),
        ("1750000%", False),
        ("9", False),
        ("tiga", False),
    ],
)
def test_number_normalization(text: str, expected: bool):
    payload = {
        "analysis": {"ratio": 0.87, "limit": 1_750_000},
        "score": 0.99,
        "id": "9",
    }
    assert numbers_match(text, payload) is expected
