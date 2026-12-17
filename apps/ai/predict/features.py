"""Derive forecast features from history through cutoff."""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

import numpy as np
import pandas as pd

from predict import schema

if TYPE_CHECKING:
    from numpy.typing import NDArray

target = "target"
_week_days = 7  # set by README.md
_mean_window_days = (_week_days, 28)  # set by README.md
_labor_lag_weeks = 4  # set by README.md
_material_terms = re.compile(  # set by README.md
    r"tanah|paras|taman|pupuk|pengendalian|hama|obat|steger"
    r"|bbm|rumput|soga|pucuk|merah|rit|phn",
)


def lead_features(
    row: schema.Snapshot,
) -> NDArray[np.float64]:
    """Calculate numeric features for each lead day.

    Scale costs by planned daily spend.

    Returns:
        One numeric row per lead day.
    """
    daily = np.array(
        [(d.labor, d.material, d.other) for d in row.days],
        dtype=np.float64,
    )
    costs = daily / row.rate
    n = len(costs)
    mat = costs[:, 1]
    buy = mat > 0
    means: list[float] = []
    for days in _mean_window_days:
        means.extend(costs[-days:].mean(axis=0).tolist())
        means.append(float(buy[-days:].mean()))

    idx = np.flatnonzero(buy)
    since = float(n - 1 - idx[-1]) if idx.size else float(n)
    amount = float(mat[idx].mean()) if idx.size else 0.0
    rows: list[list[float]] = []
    for lead in range(1, schema.horizon_days + 1):
        dow = (row.cutoff.weekday() + lead) % _week_days
        lag = _week_days + 1 - lead
        labor, flag = means[0], -1.0
        if lag <= n:
            prior = costs[-lag::-_week_days, 0]
            labor = float(prior[:_labor_lag_weeks].mean())
            flag = float(buy[-lag])
        rows.append(
            [
                *(
                    float(i == dow)
                    for i in range(_week_days)
                ),
                float(lead),
                *means,
                since,
                amount,
                labor,
                flag,
            ],
        )
    return np.asarray(rows, dtype=np.float64)


def snapshots(X: pd.DataFrame) -> list[schema.Snapshot]:
    """Read validated snapshots in DataFrame row order.

    Args:
        X: DataFrame with one column named snapshot.
    """
    if X.columns.tolist() != ["snapshot"]:
        raise ValueError("Expected one 'snapshot' column")
    rows: list[schema.Snapshot] = []
    for row in X["snapshot"]:
        if not isinstance(row, schema.Snapshot):
            raise TypeError("Expected validated snapshots")
        rows.append(row)
    return rows


def numeric_features(
    X: pd.DataFrame,
) -> NDArray[np.float64]:
    """Flatten lead features into one row per snapshot."""
    return np.stack(
        [lead_features(row).ravel() for row in snapshots(X)]
    )


def text_documents(X: pd.DataFrame) -> pd.Series[str]:
    """Align material documents to the snapshot frame."""
    docs = [
        " ".join(
            " ".join(_material_terms.findall(desc.lower()))
            for desc in row.descriptions
        )
        or "none"
        for row in snapshots(X)
    ]
    return pd.Series(
        docs, index=X.index, name="text", dtype="string"
    )


def planned_rates(X: pd.DataFrame) -> NDArray[np.float64]:
    """Return positive finite planned daily costs in IDR."""
    rate = np.asarray(
        [row.rate for row in snapshots(X)], dtype=np.float64
    )
    if not np.isfinite(rate).all() or (rate <= 0).any():
        raise ValueError(
            "Expected positive planned daily spend"
        )
    return rate
