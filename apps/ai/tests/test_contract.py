import json

from fastapi.testclient import TestClient

from insight.body_limit import MAX_REQUEST_BODY_BYTES
from main import app
from tests.conftest import payload_for

client = TestClient(app)


def test_insights_unreadable_body() -> None:
    response = client.post(
        "/v1/insights",
        content=b"\x00\xff\xfe\x00",
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "INVALID_INPUT"
    assert error["field"] == "body"


def test_app_unknown_route() -> None:
    response = client.get("/missing")
    assert response.status_code == 404
    assert "detail" in response.json()


def test_openapi_numeric_bounds() -> None:
    schema = app.openapi()
    assert '"gt"' not in json.dumps(schema)
    assert '"ge"' not in json.dumps(schema)
    properties = schema["components"]["schemas"]
    capital = properties["InsightRequest"]["properties"][
        "initialCapital"
    ]
    assert capital["exclusiveMinimum"] == 0
    wage = properties["Period"]["properties"]["wage"]
    assert wage["minimum"] == 0


def test_openapi_date_format() -> None:
    schema = app.openapi()["components"]["schemas"]
    start = schema["InsightRequest"]["properties"][
        "periodStart"
    ]
    assert start["format"] == "date"


def test_openapi_health_response() -> None:
    schema = app.openapi()
    operation = schema["paths"]["/health"]["get"]
    response = operation["responses"]["200"]
    assert operation["operationId"] == "health_health_get"
    assert response["content"]["application/json"][
        "schema"
    ] == {"$ref": "#/components/schemas/HealthResponse"}


def test_openapi_insights_operation() -> None:
    operation = app.openapi()["paths"]["/v1/insights"][
        "post"
    ]
    assert (
        operation["operationId"]
        == "insights_v1_insights_post"
    )
    assert operation["tags"] == ["insights"]
    content = operation["responses"]["413"]["content"]
    assert content["application/json"]["schema"] == {
        "$ref": "#/components/schemas/ErrorResponse"
    }


def test_insights_body_size_boundary() -> None:
    payload = json.dumps(payload_for("AMAN")).encode()
    body = payload.ljust(MAX_REQUEST_BODY_BYTES)
    headers = {"Content-Type": "application/json"}

    response = client.post(
        "/v1/insights", content=body, headers=headers
    )
    assert response.status_code == 200

    response = client.post(
        "/v1/insights", content=body + b" ", headers=headers
    )
    assert response.status_code == 413
    assert response.json() == {
        "error": {
            "code": "INVALID_INPUT",
            "message": "Badan permintaan terlalu besar",
            "field": "body",
        }
    }
