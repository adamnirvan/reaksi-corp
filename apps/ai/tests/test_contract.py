import json

import pytest
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

ENDPOINTS = ["/v1/insights", "/v1/predict"]


@pytest.mark.parametrize("path", ENDPOINTS)
def test_unreadable_body_is_invalid_input(path: str):
    response = client.post(
        path,
        content=b"\x00\xff\xfe\x00",
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "INVALID_INPUT"
    assert error["field"] == "body"


def test_unknown_route_keeps_default_error():
    response = client.get("/missing")
    assert response.status_code == 404
    assert "detail" in response.json()


def test_openapi_uses_valid_numeric_keywords():
    schema = app.openapi()
    assert '"gt"' not in json.dumps(schema)
    assert '"ge"' not in json.dumps(schema)
    properties = schema["components"]["schemas"]
    capital = properties["PredictRequest"]["properties"][
        "initialCapital"
    ]
    assert capital["exclusiveMinimum"] == 0
    wage = properties["DayInput"]["properties"]["wage"]
    assert wage["minimum"] == 0


def test_openapi_marks_dates():
    schema = app.openapi()["components"]["schemas"]
    start = schema["InsightRequest"]["properties"][
        "periodStart"
    ]
    assert start["format"] == "date"
