"""Check forecast features and supported histories."""

from __future__ import annotations

from datetime import date, timedelta
from typing import TYPE_CHECKING

import numpy as np
import pandas as pd
import pytest
from hypothesis import given
from hypothesis import strategies as st

from predict import (
    config,
    data,
    features,
    pipelines,
    schema,
)

if TYPE_CHECKING:
    from sklearn.pipeline import Pipeline

_start = date(2026, 1, 1)


@pytest.mark.usefixtures("_extracts")
def test_features_ignore_future_costs() -> None:
    exp = config.settings.data_dir / "expenses/expenses.csv"
    old = data.load_train()
    buf = exp.read_text(encoding="utf-8")
    first = "3,2026-01-04,MATERIAL,paras,4,P"
    assert first in buf
    exp.write_text(
        buf.replace(
            first, "3,2026-01-04,MATERIAL,hama,400,P"
        ),
        encoding="utf-8",
    )
    new = data.load_train()
    a, b = old[["snapshot"]], new[["snapshot"]]
    pd.testing.assert_frame_equal(a.iloc[:1], b.iloc[:1])
    np.testing.assert_array_equal(
        features.numeric_features(a.iloc[:1]),
        features.numeric_features(b.iloc[:1]),
    )
    pd.testing.assert_series_equal(
        features.text_documents(a.iloc[:1]),
        features.text_documents(b.iloc[:1]),
    )
    assert not np.array_equal(
        old[features.target].iloc[0],
        new[features.target].iloc[0],
    )
    assert (
        features.text_documents(a).iloc[1]
        != features.text_documents(b).iloc[1]
    )


@pytest.fixture(scope="module")
def fitted() -> Pipeline:
    X = pd.DataFrame(
        {
            "snapshot": [
                schema.Snapshot(
                    project="P",
                    start=_start,
                    cutoff=_start + timedelta(days=2),
                    end=_start + timedelta(days=14),
                    capital=300,
                    days=tuple(
                        schema.Day(
                            date=_start + timedelta(days=i),
                            labor=cost,
                            material=0,
                            other=0,
                        )
                        for i in range(3)
                    ),
                    descriptions=(term,),
                )
                for cost, term in enumerate(
                    (
                        "pupuk",
                        "tanah",
                        "rumput",
                        "paras",
                        "soga",
                    )
                )
            ]
        }
    )
    return pipelines.fit(
        X, np.array([0.0, 10.0, 20.0, 30.0, 40.0])
    )


@given(
    costs=st.lists(
        st.integers(0, 90), min_size=3, max_size=3
    ),
    term=st.text(max_size=40),
)
def test_predict_supported_histories(
    fitted: Pipeline,
    costs: list[int],
    term: str,
) -> None:
    cutoff = _start + timedelta(days=2)
    row = schema.Snapshot(
        project="P",
        start=_start,
        cutoff=cutoff,
        end=cutoff + timedelta(days=9),
        capital=300,
        days=tuple(
            schema.Day(
                date=_start + timedelta(days=i),
                labor=cost,
                material=0,
                other=0,
            )
            for i, cost in enumerate(costs)
        ),
        descriptions=(term,),
    )
    pred = pipelines.predict(
        fitted, pd.DataFrame({"snapshot": [row]})
    )
    assert pred.shape == (1,)
    assert np.isfinite(pred[0])
    assert pred[0] >= 0
