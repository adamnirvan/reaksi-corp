import asyncio
import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from types import SimpleNamespace
from typing import Any, Protocol

import httpx2
import pytest
from fastapi.testclient import TestClient
from google.genai import _interactions

from insight import genai
from main import app

type Case = tuple[
    int, int, int, int | None, float, int, list[str]
]

_client = TestClient(app)


@dataclass(frozen=True, slots=True)
class FakeOutcome:
    answer: object = None
    failure: Exception | None = None
    delay: float = 0
    status: str = "completed"


class Install(Protocol):
    def __call__(
        self,
        *,
        answer: object = None,
        failure: Exception | None = None,
        delay: float = 0,
        models: Sequence[str] = ("fake-model",),
        by_model: Mapping[str, FakeOutcome] | None = None,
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


def post_insights() -> dict[str, Any]:
    response = _client.post(
        "/v1/insights", json=payload_for("BAHAYA")
    )
    assert response.status_code == 200
    return response.json()


@pytest.fixture(autouse=True)
def no_credentials(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODELS", raising=False)

    def unexpected_client(**_kwargs):
        pytest.fail(
            "Gemini must be replaced by a fake client"
        )

    monkeypatch.setattr(
        genai.genai, "Client", unexpected_client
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
def fake_genai(monkeypatch: pytest.MonkeyPatch) -> Install:
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")

    def install(
        *,
        answer: object = None,
        failure: Exception | None = None,
        delay: float = 0,
        models: Sequence[str] = ("fake-model",),
        by_model: Mapping[str, FakeOutcome] | None = None,
    ) -> list[tuple[dict[str, Any], dict[str, Any]]]:
        monkeypatch.setenv(
            "GEMINI_MODELS", ",".join(models)
        )
        default_outcome = FakeOutcome(
            answer=answer, failure=failure, delay=delay
        )
        calls: list[
            tuple[dict[str, Any], dict[str, Any]]
        ] = []

        class FakeClient:
            def __init__(self, **kwargs: Any):
                self.aio = self
                self.interactions = self
                self.options = kwargs

            def __enter__(self):
                return self

            def __exit__(self, *_):
                return None

            async def __aenter__(self):
                return self

            async def __aexit__(self, *_):
                return None

            async def create(self, **kwargs: Any):
                calls.append((self.options, kwargs))
                model = str(kwargs["model"])
                outcome = (
                    by_model.get(model, default_outcome)
                    if by_model is not None
                    else default_outcome
                )
                await asyncio.sleep(outcome.delay)
                if outcome.failure is not None:
                    raise outcome.failure
                return SimpleNamespace(
                    status=outcome.status,
                    output_text=json.dumps(outcome.answer),
                )

        monkeypatch.setattr(
            genai.genai, "Client", FakeClient
        )
        return calls

    return install
