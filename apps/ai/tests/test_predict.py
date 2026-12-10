from typing import Any

import pytest
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def day(index: int, **changes: Any) -> dict[str, Any]:
    return {
        "dayIndex": index,
        "workersPresent": 10,
        "wage": 1_000_000,
        "overtime": 100_000,
        "material": 500_000,
    } | changes


def request(
    days: list[dict[str, Any]] | None = None, **changes: Any
) -> dict[str, Any]:
    body = {
        "projectId": "p1",
        "totalDays": 30,
        "initialCapital": 75_000_000,
        "days": [day(1), day(2)] if days is None else days,
    }
    return body | changes


def test_predict_returns_contract_shape():
    response = client.post("/v1/predict", json=request())
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "projectId",
        "dayIndex",
        "riskScore",
        "predictedOverbudget",
        "modelVersion",
    }
    assert body["projectId"] == "p1"
    assert body["dayIndex"] == 2


def test_empty_days_is_insufficient_data():
    response = client.post(
        "/v1/predict", json=request(days=[])
    )
    assert response.status_code == 422
    assert (
        response.json()["error"]["code"]
        == "INSUFFICIENT_DATA"
    )


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"days": [day(1), day(3)]}, "days"),
        ({"days": [day(1), day(1)]}, "days"),
        ({"days": [day(2)]}, "days"),
        ({"totalDays": 1}, "days"),
        ({"days": [day(1, wage=-1)]}, "days[0].wage"),
        ({"initialCapital": 0}, "initialCapital"),
        ({"projectId": ""}, "projectId"),
    ],
)
def test_invalid_input(changes: dict[str, Any], field: str):
    response = client.post(
        "/v1/predict", json=request(**changes)
    )
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "INVALID_INPUT"
    assert error["field"] == field
