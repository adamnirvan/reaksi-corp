"""Integration tests for the three-day forecast API."""

from __future__ import annotations

import json
import subprocess
import sys
import typing

import fastapi.testclient as testclient
import pytest

import main
from predict import config, service

if typing.TYPE_CHECKING:
    import pathlib

_BASE_PAYLOAD: dict[str, object] = {
    "project": "P",
    "start": "2026-01-01",
    "end": "2026-01-10",
    "capital": 1000,
    "cutoff": "2026-01-03",
    "days": [
        {
            "date": "2026-01-01",
            "labor": 100,
            "material": 0,
            "other": 0,
        },
        {
            "date": "2026-01-02",
            "labor": 0,
            "material": 0,
            "other": 0,
        },
        {
            "date": "2026-01-03",
            "labor": 0,
            "material": 0,
            "other": 0,
        },
    ],
    "descriptions": [],
}


def test_health_ready() -> None:
    """Health reports ready when model bundle is valid."""
    with testclient.TestClient(main.app) as client:
        res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {
        "status": "ok",
        "forecast_model": "ready",
    }


def test_forecast_matches_cli() -> None:
    """HTTP response matches CLI output for same input."""
    raw = json.dumps([_BASE_PAYLOAD])
    proc = subprocess.run(
        [sys.executable, "-m", "predict.predict"],
        input=raw,
        text=True,
        capture_output=True,
        check=True,
    )
    cli_row = json.loads(proc.stdout)[0]

    with testclient.TestClient(main.app) as client:
        res = client.post(
            "/v1/forecast",
            json=_BASE_PAYLOAD,
        )
    assert res.status_code == 200
    body = res.json()
    assert body["project"] == cli_row["project"]
    assert body["cutoff"] == cli_row["cutoff"]
    assert body["forecast"] == pytest.approx(
        cli_row["forecast"]
    )
    assert body["limit"] == pytest.approx(cli_row["limit"])
    assert body["alert"] is cli_row["alert"]
    assert body["version"] == "3"


def test_forecast_equal_limit_has_no_alert(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Alert must be false when forecast equals limit."""

    def _equal_predict(
        _state: service.ForecastState,
        snapshot: object,
    ) -> tuple[float, float, bool, str]:
        limit = snapshot.limit  # type: ignore[attr-defined]
        return limit, limit, limit > limit, "3"

    monkeypatch.setattr(
        "predict.router.predict_snapshot",
        _equal_predict,
    )
    with testclient.TestClient(main.app) as client:
        res = client.post(
            "/v1/forecast",
            json=_BASE_PAYLOAD,
        )
    assert res.status_code == 200
    body = res.json()
    assert body["forecast"] == body["limit"]
    assert body["alert"] is False


@pytest.mark.parametrize(
    "override",
    [
        {"end": "2026-01-06"},
        {"end": "2026-01-02"},
        {
            "days": [
                {
                    "date": "2026-01-01",
                    "labor": 1000,
                    "material": 0,
                    "other": 0,
                },
                {
                    "date": "2026-01-02",
                    "labor": 0,
                    "material": 0,
                    "other": 0,
                },
                {
                    "date": "2026-01-03",
                    "labor": 0,
                    "material": 0,
                    "other": 0,
                },
            ]
        },
        {
            "days": [
                {
                    "date": "2026-01-01",
                    "labor": 100,
                    "material": 0,
                    "other": 0,
                },
                {
                    "date": "2026-01-03",
                    "labor": 0,
                    "material": 0,
                    "other": 0,
                },
            ]
        },
        {"capital": -100},
    ],
)
def test_forecast_rejects_invalid_snapshots(
    override: dict[str, object],
) -> None:
    """Invalid snapshot rules return 422 INVALID_INPUT."""
    payload = {**_BASE_PAYLOAD, **override}
    with testclient.TestClient(main.app) as client:
        res = client.post("/v1/forecast", json=payload)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "INVALID_INPUT"


def test_forecast_rejects_oversized_body() -> None:
    """Payloads larger than 16 KiB return 413."""
    big_project = "P" * (17 * 1024)
    payload = {**_BASE_PAYLOAD, "project": big_project}
    with testclient.TestClient(main.app) as client:
        res = client.post("/v1/forecast", json=payload)
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "INVALID_INPUT"


def test_missing_model_returns_503_and_keeps_insights(
    tmp_path: pathlib.Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Missing model fails forecast with 503 safely."""
    monkeypatch.setattr(
        config.settings,
        "models_dir",
        tmp_path / "missing",
    )
    with testclient.TestClient(main.app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json() == {
            "status": "ok",
            "forecast_model": "unavailable",
        }

        forecast = client.post(
            "/v1/forecast",
            json=_BASE_PAYLOAD,
        )
        assert forecast.status_code == 503
        assert (
            forecast.json()["error"]["code"]
            == "MODEL_UNAVAILABLE"
        )

        insight = client.post(
            "/v1/insights",
            json={
                "projectId": "p1",
                "projectName": "Taman A",
                "periodStart": "2026-12-01",
                "periodEnd": "2026-12-07",
                "dayIndex": 7,
                "totalDays": 30,
                "initialCapital": 75000000,
                "spentToDate": 18000000,
                "remainingCash": 57000000,
                "period": {
                    "wage": 7000000,
                    "overtime": 1200000,
                    "material": 3800000,
                    "total": 12000000,
                    "dailyAverage": 1714286,
                },
                "previousPeriodTotal": 6000000,
                "analysis": {
                    "ratio": 0.87,
                    "status": "AMAN",
                    "safeDailyLimit": 2478261,
                    "warningCodes": [],
                    "modelScore": None,
                },
            },
        )
        assert insight.status_code == 200


def test_corrupted_model_returns_503(
    tmp_path: pathlib.Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Corrupted model digest fails with 503 safely."""
    (tmp_path / "manifest.json").write_text(
        json.dumps(
            {
                "schema_version": 3,
                "version": "3",
                "model_sha256": "0" * 64,
                "policy": "forecast > allocation",
            }
        ),
        encoding="utf-8",
    )
    (tmp_path / "forecast.skops").write_bytes(b"corrupted")
    monkeypatch.setattr(
        config.settings,
        "models_dir",
        tmp_path,
    )
    with testclient.TestClient(main.app) as client:
        res = client.post(
            "/v1/forecast",
            json=_BASE_PAYLOAD,
        )
    assert res.status_code == 503
    assert (
        res.json()["error"]["code"] == "MODEL_UNAVAILABLE"
    )
