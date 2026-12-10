from typing import Any

import pytest
from fastapi.testclient import TestClient

from insight.schemas import InsightSections
from main import app
from tests.conftest import payload_for

client = TestClient(app)


_PERIOD_SUMMARY = "Pengeluaran periode ini Rp3.100.000."


@pytest.mark.parametrize(
    ("previous", "expected"),
    [
        (None, _PERIOD_SUMMARY),
        (
            1_000_000,
            f"{_PERIOD_SUMMARY} Pengeluaran naik dibanding"
            " periode sebelumnya.",
        ),
        (
            9_000_000,
            f"{_PERIOD_SUMMARY} Pengeluaran turun dibanding"
            " periode sebelumnya.",
        ),
        (
            3_100_000,
            f"{_PERIOD_SUMMARY} Pengeluaran sama dengan"
            " periode sebelumnya.",
        ),
    ],
)
def test_insights_fallback_trend(
    previous: int | None, expected: str
):
    payload = payload_for("AMAN")
    payload["previousPeriodTotal"] = previous
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 200
    sections = response.json()["sections"]
    assert sections["periodSummary"] == expected


def test_health_ok():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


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
def test_insights_fallback_contract_cases(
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


def test_insights_fallback_with_depleted_cash():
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
def test_insights_invalid_input(
    changes: dict[str, Any], field: str
):
    payload = payload_for("AMAN") | changes
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 422
    error = response.json()["error"]
    assert set(error) == {"code", "message", "field"}
    assert error["code"] == "INVALID_INPUT"
    assert error["message"]
    assert error["field"] == field


def test_insights_nested_invalid_input():
    payload = payload_for("AMAN")
    payload["period"]["total"] = "3100000"
    response = client.post("/v1/insights", json=payload)
    assert response.status_code == 422
    assert (
        response.json()["error"]["field"] == "period.total"
    )


def test_insights_malformed_json():
    response = client.post(
        "/v1/insights",
        content="{",
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["field"] == "body"
