"""Check outcome windows and fit partitions."""

from datetime import date, timedelta
from unittest.mock import patch

import numpy as np
import pandas as pd
import pytest
from sklearn.preprocessing import StandardScaler
from skrub import StringEncoder

from predict import (
    config,
    data,
    features,
    schema,
    search,
    splits,
)


@pytest.mark.usefixtures("_extracts")
@pytest.mark.parametrize(
    ("through", "count"), [(6, 1), (8, 1), (9, 2)]
)
def test_load_train_resolved_totals(
    through: int,
    count: int,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    src = config.settings.data_dir
    (src / "expenses/expenses.csv").write_text(
        "id,date,category,description,amount,projectId\n"
        "1,2026-01-03,MATERIAL,x,90,P\n"
        "2,2026-01-04,MATERIAL,x,6,P\n"
        "3,2026-01-05,OTHER,x,15,P\n"
        "4,2026-01-07,MATERIAL,x,120,P\n",
        encoding="utf-8",
    )
    (src / "attendances/attendances.csv").write_text(
        "id,date,status,dailyWage,overtimeAmount,workerId,projectId\n"
        "1,2026-01-06,PRESENT,20,4,W,P\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(
        config.settings, "through", date(2026, 1, through)
    )
    frame = data.load_train()
    assert [
        row.cutoff.day for row in frame["snapshot"]
    ] == [3, 6][:count]
    totals = search.total_costs(
        np.stack(frame[features.target].to_list()), count
    )
    np.testing.assert_array_equal(totals, [45, 120][:count])


@pytest.fixture
def projects(_extracts: None) -> list[schema.Snapshot]:
    base = features.snapshots(
        data.load_train()[["snapshot"]]
    )
    return [
        schema.Snapshot(
            project=project,
            start=row.start + offset,
            end=row.end + offset,
            cutoff=row.cutoff + offset,
            capital=row.capital,
            days=tuple(
                day.model_copy(
                    update={"date": day.date + offset}
                )
                for day in row.days
            ),
            descriptions=(*row.descriptions[:2], project),
        )
        for project, offset in (
            ("alpha", timedelta()),
            ("beta", timedelta(days=15)),
            ("gamma", timedelta(days=31)),
        )
        for row in base
    ]


def test_folds_respect_projects_and_label_dates(
    projects: list[schema.Snapshot],
) -> None:
    rows = projects
    folds = splits.inner_folds(rows, seed=1)
    assert sorted(
        i for fold in folds for i in fold.test
    ) == list(range(len(rows)))
    assert any(fold.train for fold in folds)
    assert any(fold.unresolved for fold in folds)
    for fold in folds:
        first = min(rows[i].cutoff for i in fold.test)
        held = {rows[i].project for i in fold.test}
        others = {
            i
            for i, row in enumerate(rows)
            if row.project not in held
        }
        ready = {
            i
            for i in others
            if rows[i].cutoff + timedelta(days=3) <= first
        }
        assert set(fold.train) == ready
        assert set(fold.unresolved) == others - ready


def test_select_training_rows(
    projects: list[schema.Snapshot],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(search, "_n_trials", 1)
    X = pd.DataFrame({"snapshot": projects})
    y = np.arange(len(projects), dtype=float) * 100
    y[::2] = 0
    with (
        patch.object(
            StringEncoder,
            "fit_transform",
            autospec=True,
            side_effect=StringEncoder.fit_transform,
        ) as encode,
        patch.object(
            StandardScaler,
            "fit",
            autospec=True,
            side_effect=StandardScaler.fit,
        ) as scale,
    ):
        selection = search.select(X, y, seed=1)
    expected = [
        sorted(fold.train)
        for fold in splits.inner_folds(projects, 1)
        if fold.train
    ]
    assert selection.trials
    assert [
        sorted(call.args[1].index.tolist())
        for call in encode.call_args_list
    ] == expected
    assert [
        len(call.args[1]) for call in scale.call_args_list
    ] == [len(rows) for rows in expected]


def test_select_records_one_row_fold_exclusion(
    projects: list[schema.Snapshot],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(search, "_n_trials", 1)
    rows = projects[4:]
    X = pd.DataFrame({"snapshot": rows})
    y = np.arange(len(rows), dtype=float) * 100
    y[::2] = 0
    sel = search.select(X, y)
    assert len(sel.trials) == 1
    assert sorted(
        len(fold.train)
        for fold, reason in sel.folds
        if reason == "insufficient_text_training_windows"
    ) == [1, 4]
