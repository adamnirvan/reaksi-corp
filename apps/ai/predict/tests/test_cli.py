"""Check training and prediction commands."""

from __future__ import annotations

import io
import json
import runpy
import sys
from datetime import date
from hashlib import sha256
from typing import TYPE_CHECKING
from unittest.mock import Mock

import numpy as np
import pytest
from sklearn.linear_model import Ridge

from predict import (
    config,
    features,
    persistence,
    pipelines,
)

if TYPE_CHECKING:
    import pandas as pd


@pytest.mark.usefixtures("_extracts")
def test_train_roundtrip_and_cli(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    projects = (
        config.settings.data_dir / "projects/projects.csv"
    )
    with projects.open("a", encoding="utf-8") as stream:
        stream.write("Q,2026-01-01,2026-01-30,6000\n")
    training = runpy.run_module(
        "predict.train", run_name="__main__"
    )
    before = training["model"]
    X = training["X"]
    pred = pipelines.predict(before, X)
    dst = config.settings.models_dir
    meta = json.loads(
        (dst / config.manifest_file).read_bytes()
    )
    assert (
        meta["model_sha256"]
        == sha256(
            (dst / config.model_file).read_bytes()
        ).hexdigest()
    )
    after = persistence.load()
    assert isinstance(after[-1], Ridge)
    assert after[-1].coef_.ndim == 1
    np.testing.assert_array_equal(
        before.predict(X), after.predict(X)
    )
    np.testing.assert_array_equal(
        pred, pipelines.predict(after, X)
    )
    rows = features.snapshots(X)
    assert {row.project for row in rows} == {"P", "Q"}
    buf = json.dumps(
        [row.model_dump(mode="json") for row in rows]
    ).encode()
    with io.TextIOWrapper(io.BytesIO(buf)) as stream:
        monkeypatch.setattr(sys, "stdin", stream)
        runpy.run_module(
            "predict.predict", run_name="__main__"
        )
    got = json.loads(capsys.readouterr().out)
    for res, row, score in zip(
        got, rows, pred, strict=True
    ):
        assert np.isfinite(score)
        assert score >= 0
        assert type(res["alert"]) is bool
        assert res == {
            "project": row.project,
            "cutoff": row.cutoff.isoformat(),
            "forecast": score,
            "limit": row.limit,
            "alert": score > row.limit,
        }


def test_cli_alert_at_allocation(
    training_frame: pd.DataFrame,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    row = features.snapshots(training_frame[["snapshot"]])[
        0
    ]
    buf = (
        "[" + ",".join([row.model_dump_json()] * 3) + "]"
    ).encode()
    monkeypatch.setattr(
        pipelines,
        "predict",
        Mock(
            return_value=np.array(
                [
                    np.nextafter(row.limit, 0),
                    row.limit,
                    np.nextafter(row.limit, np.inf),
                ]
            )
        ),
    )
    with io.TextIOWrapper(io.BytesIO(buf)) as stream:
        monkeypatch.setattr(sys, "stdin", stream)
        runpy.run_module(
            "predict.predict", run_name="__main__"
        )
    assert [
        row["alert"]
        for row in json.loads(capsys.readouterr().out)
    ] == [
        False,
        False,
        True,
    ]


@pytest.mark.parametrize(
    ("buf", "msg"),
    [
        (b"[]", "Supply at least one snapshot"),
        (b'[{"capital":1e999}]', "0.capital"),
        (b"{}", "Invalid snapshots"),
        (b"{", "Invalid snapshots"),
        (b"[{}]", "0.project"),
    ],
)
def test_cli_invalid_json(
    buf: bytes,
    msg: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with io.TextIOWrapper(io.BytesIO(buf)) as stream:
        monkeypatch.setattr(sys, "stdin", stream)
        with pytest.raises(SystemExit, match=msg):
            runpy.run_module(
                "predict.predict", run_name="__main__"
            )


@pytest.mark.usefixtures("_extracts")
def test_train_rejects_one_resolved_window(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        config.settings, "through", date(2026, 1, 6)
    )
    with pytest.raises(
        SystemExit,
        match=r"5 resolved training windows\. Found 1",
    ):
        runpy.run_module(
            "predict.train", run_name="__main__"
        )
    assert not config.settings.models_dir.exists()
