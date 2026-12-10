import pytest
from pydantic import ValidationError

from insight.schemas import (
    InsightRequest,
    InsightResponse,
    InsightSections,
)
from tests.conftest import payload_for


@pytest.mark.parametrize(
    ("section", "field", "limit", "outside"),
    [
        (None, "dayIndex", 1, 0),
        (None, "dayIndex", 30, 31),
        (None, "totalDays", 1, 0),
        (None, "initialCapital", 1, 0),
        (None, "spentToDate", 0, -1),
        (None, "previousPeriodTotal", 0, -1),
        ("period", "wage", 0, -1),
        ("period", "overtime", 0, -1),
        ("period", "material", 0, -1),
        ("period", "total", 0, -1),
        ("period", "dailyAverage", 0, -1),
        ("analysis", "ratio", 0.0, -0.01),
        ("analysis", "modelScore", 0.0, -0.01),
        ("analysis", "modelScore", 1.0, 1.01),
        ("analysis", "status", "AMAN", "UNKNOWN"),
        ("analysis", "status", "WASPADA", "UNKNOWN"),
        ("analysis", "status", "BAHAYA", "UNKNOWN"),
        (
            "analysis",
            "warningCodes",
            [
                "PROJECTED_OVERBUDGET",
                "NEAR_BUDGET_LIMIT",
                "DAILY_ABOVE_SAFE_LIMIT",
                "CASH_DEPLETED",
                "RETENTION_EXCEEDED",
            ],
            ["UNKNOWN"],
        ),
    ],
)
def test_insight_request_bounds(
    section: str | None,
    field: str,
    limit: int | float | str | list[str],
    outside: int | float | str | list[str],
) -> None:
    payload = payload_for("AMAN")
    payload["dayIndex"] = 1
    target = (
        payload if section is None else payload[section]
    )
    location: tuple[str | int, ...] = (
        (field,) if section is None else (section, field)
    )
    if field == "warningCodes":
        location += (0,)
    target[field] = limit
    InsightRequest.model_validate(payload)

    target[field] = outside
    with pytest.raises(ValidationError) as error:
        InsightRequest.model_validate(payload)
    assert error.value.errors()[0]["loc"] == location


@pytest.mark.parametrize("source", ["LLM", "FALLBACK"])
def test_insight_response_source(source: str) -> None:
    payload = {
        "source": source,
        "sections": {
            "periodSummary": "Ringkasan",
            "currentCondition": "Aman",
            "safeLimit": "Batas belanja",
            "recommendations": ["Pantau pengeluaran."],
        },
        "text": "Ringkasan proyek",
        "model": None,
    }
    assert (
        InsightResponse.model_validate(payload).source
        == source
    )

    payload["source"] = "UNKNOWN"
    with pytest.raises(ValidationError) as error:
        InsightResponse.model_validate(payload)
    assert error.value.errors()[0]["loc"] == ("source",)


def test_insight_sections_recommendations_minimum() -> None:
    payload = {
        "periodSummary": "Ringkasan",
        "currentCondition": "Aman",
        "safeLimit": "Batas belanja",
        "recommendations": ["Pantau pengeluaran."],
    }
    InsightSections.model_validate(payload)

    payload["recommendations"] = []
    with pytest.raises(ValidationError) as error:
        InsightSections.model_validate(payload)
    assert error.value.errors()[0]["loc"] == (
        "recommendations",
    )
