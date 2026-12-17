"""Check the supported snapshot domain and allocation."""

import json
import math
from datetime import date, timedelta
from fractions import Fraction

import pytest
from hypothesis import example, given
from hypothesis import strategies as st
from pydantic import ValidationError

from predict import schema

_start = date(2026, 1, 1)


@st.composite
def histories(
    draw: st.DrawFn,
) -> list[tuple[int, int, int]]:
    cost = st.integers(0, 10**6)
    size = 3 * draw(st.integers(1, 10))
    return draw(
        st.lists(
            st.tuples(cost, cost, cost),
            min_size=size,
            max_size=size,
        )
    )


@given(
    start=st.dates(date(1990, 1, 1), date(2099, 1, 1)),
    costs=histories(),
    balance=st.integers(1, 10**9),
    left=st.integers(4, 365),
    descriptions=st.lists(st.text(max_size=20), max_size=3),
)
@example(
    start=_start,
    costs=[(0, 0, 0)] * 3,
    balance=1,
    left=4,
    descriptions=[],
)
@example(
    start=date(2024, 2, 27),
    costs=[(1_000_000, 400_000, 100_000)] * 3,
    balance=13_500_000,
    left=9,
    descriptions=["a", "b", "c"],
)
def test_snapshot_valid_history(
    start: date,
    costs: list[tuple[int, int, int]],
    balance: int,
    left: int,
    descriptions: list[str],
) -> None:
    spent = sum(map(sum, costs))
    days = tuple(
        schema.Day(
            date=start + timedelta(days=i),
            labor=labor,
            material=material,
            other=other,
        )
        for i, (labor, material, other) in enumerate(costs)
    )
    cutoff = days[-1].date
    row = schema.Snapshot(
        project="P",
        start=start,
        cutoff=cutoff,
        end=cutoff + timedelta(days=left),
        capital=spent + balance,
        days=days,
        descriptions=tuple(descriptions),
    )
    assert (
        schema.Snapshot.model_validate_json(
            row.model_dump_json(), strict=True
        )
        == row
    )
    assert row.spent == spent
    expected = float(Fraction(3 * balance, left))
    assert abs(row.limit - expected) <= 2 * math.ulp(
        expected
    )
    assert 0 < row.limit < balance


@pytest.fixture
def request_data() -> dict[str, object]:
    return {
        "project": "P",
        "start": "2026-01-01",
        "end": "2026-01-07",
        "capital": 10,
        "cutoff": "2026-01-03",
        "days": [
            {
                "date": f"2026-01-0{i}",
                "labor": 1,
                "material": 1,
                "other": 1,
            }
            for i in range(1, 4)
        ],
        "descriptions": [],
    }


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("extra", 1),
        ("capital", 0),
        ("capital", -1),
        ("capital", 9),
        ("capital", 8),
        ("capital", math.inf),
        ("capital", math.nan),
        ("descriptions", None),
        ("descriptions", "wood"),
        ("descriptions", ["a"] * 4),
        ("start", "2026-02-29"),
        ("cutoff", "2025-12-31"),
        ("end", "2026-01-06"),
        ("end", "2026-01-02"),
    ],
)
def test_snapshot_invalid_field(
    request_data: dict[str, object],
    field: str,
    value: object,
) -> None:
    request_data[field] = value
    with pytest.raises(ValidationError):
        schema.Snapshot.model_validate_json(
            json.dumps(request_data), strict=True
        )


@pytest.mark.parametrize(
    "field",
    [
        "project",
        "start",
        "end",
        "capital",
        "cutoff",
        "days",
        "descriptions",
    ],
)
def test_snapshot_missing_field(
    request_data: dict[str, object], field: str
) -> None:
    del request_data[field]
    with pytest.raises(ValidationError):
        schema.Snapshot.model_validate_json(
            json.dumps(request_data), strict=True
        )


@pytest.mark.parametrize("count", [1, 2, 4, 5, 7])
def test_snapshot_off_cadence(
    request_data: dict[str, object], count: int
) -> None:
    request_data.update(
        cutoff=f"2026-01-0{count}",
        end="2026-01-20",
        days=[
            {
                "date": f"2026-01-0{i}",
                "labor": 0,
                "material": 0,
                "other": 0,
            }
            for i in range(1, count + 1)
        ],
    )
    with pytest.raises(ValidationError):
        schema.Snapshot.model_validate_json(
            json.dumps(request_data), strict=True
        )


@pytest.mark.parametrize(
    "dates",
    [
        (1, 3),
        (1, 2, 2),
        (2, 1, 3),
        (1, 2, 3, 4),
        (1, 2, 32),
    ],
)
def test_snapshot_invalid_dates(
    request_data: dict[str, object], dates: tuple[int, ...]
) -> None:
    request_data["days"] = [
        {
            "date": f"2026-01-{i:02}",
            "labor": 0,
            "material": 0,
            "other": 0,
        }
        for i in dates
    ]
    with pytest.raises(ValidationError):
        schema.Snapshot.model_validate_json(
            json.dumps(request_data), strict=True
        )


@pytest.mark.parametrize(
    "field", ["labor", "material", "other"]
)
@pytest.mark.parametrize(
    "value", [-1, math.nan, math.inf, -math.inf, None]
)
def test_day_invalid_cost(
    field: str, value: float | None
) -> None:
    day: dict[str, object] = {
        "date": "2026-01-01",
        "labor": 0,
        "material": 0,
        "other": 0,
    }
    day[field] = value
    with pytest.raises(ValidationError):
        schema.Day.model_validate_json(
            json.dumps(day), strict=True
        )


@pytest.mark.parametrize(
    "field", ["extra", "date", "labor", "material", "other"]
)
def test_day_wrong_keys(field: str) -> None:
    day: dict[str, object] = {
        "date": "2026-01-01",
        "labor": 0,
        "material": 0,
        "other": 0,
    }
    if field == "extra":
        day[field] = 0
    else:
        del day[field]
    with pytest.raises(ValidationError):
        schema.Day.model_validate_json(
            json.dumps(day), strict=True
        )


@given(offset=st.integers(1, 365), wrong=st.integers(0, 2))
def test_snapshot_shifted_history(
    offset: int, wrong: int
) -> None:
    days = tuple(
        schema.Day(
            date=_start
            + timedelta(
                days=i + (offset if i == wrong else 0)
            ),
            labor=0,
            material=0,
            other=0,
        )
        for i in range(3)
    )
    with pytest.raises(
        ValidationError, match="History must span"
    ):
        schema.Snapshot(
            project="P",
            start=_start,
            cutoff=_start + timedelta(days=2),
            end=_start + timedelta(days=6),
            capital=1,
            days=days,
            descriptions=(),
        )
