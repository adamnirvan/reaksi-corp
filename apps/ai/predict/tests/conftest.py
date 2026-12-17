"""Provide local extracts and temporary output paths."""

from __future__ import annotations

import runpy
from datetime import date, timedelta
from typing import TYPE_CHECKING

import pytest

from predict import config, data

if TYPE_CHECKING:
    from pathlib import Path

    import pandas as pd

_start = date(2026, 1, 1)


@pytest.fixture
def _extracts(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    src = tmp_path / "extracts"
    for name in ("projects", "expenses", "attendances"):
        (src / name).mkdir(parents=True)
    (src / "projects/projects.csv").write_text(
        "id,startDate,endDate,initialCapital\nP,2026-01-01,2026-01-30,3000\n",
        encoding="utf-8",
    )
    exp = src / "expenses/expenses.csv"
    terms = ("pupuk", "tanah", "rumput", "paras", "soga")
    exp.write_text(
        "id,date,category,description,amount,projectId\n"
        + "".join(
            f"{i},{_start + timedelta(days=i)},MATERIAL,"
            f"{terms[i % len(terms)]},{i + 1},P\n"
            for i in range(27)
        ),
        encoding="utf-8",
    )
    (src / "attendances/attendances.csv").write_text(
        "id,date,status,dailyWage,overtimeAmount,workerId,projectId\n"
        "1,2026-01-01,PRESENT,90,10,W,P\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(
        config,
        "settings",
        config.settings.model_copy(
            update={
                "data_dir": src,
                "models_dir": tmp_path / "models",
                "through": date(2026, 1, 27),
                "version": "test",
            }
        ),
    )


@pytest.fixture
def training_frame(_extracts: None) -> pd.DataFrame:
    runpy.run_module("predict.train", run_name="__main__")
    return data.load_train()
