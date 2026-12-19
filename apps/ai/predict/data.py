"""Load validated extracts and resolve three-day targets."""

from __future__ import annotations

import collections
import datetime
import hashlib
import io
import math
import typing

import numpy as np
import pandas as pd
import pandera.config
import pandera.polars as pa
import polars as pl

from predict import config, features, schema

if typing.TYPE_CHECKING:
    import collections.abc as abc
    import pathlib

    import numpy.typing as npt


def _key() -> pa.Column:
    return pa.Column(
        pl.String, pa.Check.str_matches(r"(?s)^.*\S")
    )


def _money(*, positive: bool = False) -> pa.Column:
    return pa.Column(
        pl.Float64,
        [
            pa.Check.gt(0) if positive else pa.Check.ge(0),
            pa.Check.lt(float("inf")),
        ],
    )


_schemas = {
    "projects": pa.DataFrameSchema(
        {
            "id": _key(),
            "startDate": pa.Column(pl.Date),
            "endDate": pa.Column(pl.Date),
            "initialCapital": _money(positive=True),
        },
        strict=True,
        unique=["id"],
    ),
    "expenses": pa.DataFrameSchema(
        {
            "id": _key(),
            "date": pa.Column(pl.Date),
            "category": _key(),
            "description": pa.Column(pl.String),
            "amount": _money(),
            "projectId": _key(),
        },
        strict=True,
        unique=["id"],
    ),
    "attendances": pa.DataFrameSchema(
        {
            "id": _key(),
            "date": pa.Column(pl.Date),
            "status": _key(),
            "dailyWage": _money(),
            "overtimeAmount": _money(),
            "workerId": _key(),
            "projectId": _key(),
        },
        strict=True,
        unique=["id"],
    ),
    "project_snapshots": pa.DataFrameSchema(
        {
            "projectId": _key(),
            "evaluationDate": pa.Column(pl.Date),
            "cumulativeCost": _money(),
        },
        strict=True,
        unique=["projectId", "evaluationDate"],
    ),
}


def _read_extracts(
    root: pathlib.Path,
) -> tuple[dict[str, pl.DataFrame], dict[str, str]]:
    tables: dict[str, pl.DataFrame] = {}
    digests: dict[str, str] = {}
    for name, spec in _schemas.items():
        path = root / name / f"{name}.csv"
        try:
            buf = path.read_bytes()
        except FileNotFoundError:
            if name == "project_snapshots":
                continue
            raise

        df = pl.read_csv(
            io.BytesIO(buf), infer_schema=False
        )
        cols = [
            pl.col(key).str.to_date("%Y-%m-%d")
            if dtype.type == pl.Date
            else pl.col(key).cast(dtype.type)
            for key, dtype in spec.dtypes.items()
        ]
        with pandera.config.config_context(
            validation_depth=pandera.config.ValidationDepth.SCHEMA_AND_DATA
        ):
            tables[name] = spec.validate(
                df.lazy().select(cols), lazy=True
            ).collect()
        digests[name] = hashlib.sha256(buf).hexdigest()

    bounds = tables["projects"].select(
        pl.col("id").alias("projectId"),
        "startDate",
        "endDate",
    )
    if not bounds.filter(
        pl.col("startDate") > pl.col("endDate")
    ).is_empty():
        raise ValueError("Project dates are reversed")
    if (
        tables["attendances"]
        .select("projectId", "workerId", "date")
        .is_duplicated()
        .any()
    ):
        raise ValueError("Duplicate worker day in project")
    for name, day in (
        ("expenses", "date"),
        ("attendances", "date"),
        ("project_snapshots", "evaluationDate"),
    ):
        tbl = tables.get(name)
        if tbl is None:
            continue
        links = tbl.join(bounds, on="projectId", how="left")
        bad = links.filter(
            pl.col("startDate").is_null()
            | ~pl.col(day).is_between(
                pl.col("startDate"), pl.col("endDate")
            )
        )
        if not bad.is_empty():
            raise ValueError(
                f"{name}: invalid project/date"
            )
    return tables, digests


type _DayKey = tuple[str, datetime.date]
type _AuditRow = tuple[str, datetime.date, float]
type _ProjectRow = tuple[
    str, datetime.date, datetime.date, float
]
type _DailyRow = tuple[
    str, datetime.date, float, float, float, list[str]
]


def _daily_costs(
    tables: dict[str, pl.DataFrame], through: datetime.date
) -> dict[_DayKey, tuple[schema.Day, list[str]]]:
    covered = pl.col("date") <= through
    cat = pl.col("category")
    mat = cat == "MATERIAL"
    zero = pl.lit(0.0, dtype=pl.Float64)
    amt = pl.col("amount")
    expenses = (
        tables["expenses"]
        .filter(covered & (cat != "LABOR"))
        .select(
            "projectId",
            "date",
            zero.alias("labor"),
            pl.when(mat)
            .then(amt)
            .otherwise(zero)
            .alias("material"),
            pl.when(mat)
            .then(zero)
            .otherwise(amt)
            .alias("other"),
            pl.when(mat)
            .then(pl.col("description"))
            .alias("description"),
        )
    )
    wages = pl.col("dailyWage") + pl.col("overtimeAmount")
    attendance = (
        tables["attendances"]
        .filter(covered)
        .select(
            "projectId",
            "date",
            wages.alias("labor"),
            zero.alias("material"),
            zero.alias("other"),
            pl.lit(None, dtype=pl.String).alias(
                "description"
            ),
        )
    )
    daily = (
        pl.concat([expenses, attendance])
        .group_by("projectId", "date")
        .agg(
            pl.col(*schema.cost_categories).sum(),
            pl.col("description").drop_nulls(),
        )
    )
    rows = typing.cast(
        "abc.Iterator[_DailyRow]", daily.iter_rows()
    )
    return {
        (key, day): (
            schema.Day(
                date=day,
                labor=labor,
                material=cost,
                other=other,
            ),
            docs,
        )
        for key, day, labor, cost, other, docs in rows
    }


def load_train() -> pd.DataFrame:
    """Load resolved windows in project and date order.

    Keep material descriptions in CSV order within each day.

    Returns:
        Snapshots and float64 costs by day and category.
        DataFrame attrs hold digests, discrepancies, and
        counts by exclusion reason.

    Raises:
        ValueError: If coverage is unset or data is invalid.
    """
    through = config.settings.through
    if through == datetime.date.min:
        raise ValueError(
            "Set FORECAST_THROUGH before training"
        )
    tables, digests = _read_extracts(
        config.settings.data_dir
    )
    daily = _daily_costs(tables, through)
    reported: dict[_DayKey, float] = {}
    tbl = tables.get("project_snapshots")
    if tbl is not None:
        audit = tbl.select(
            "projectId", "evaluationDate", "cumulativeCost"
        )
        for key, as_of, cost in typing.cast(
            "abc.Iterator[_AuditRow]",
            audit.iter_rows(),
        ):
            reported[key, as_of] = cost

    rows: list[schema.Snapshot] = []
    targets: list[npt.NDArray[np.float64]] = []
    exclusions = dict.fromkeys(
        ("near_close", "exhausted_capital", "unresolved"), 0
    )
    discrepancies: list[dict[str, object]] = []
    projects = (
        tables["projects"]
        .sort("id")
        .select(
            "id", "startDate", "endDate", "initialCapital"
        )
    )
    for project, start, end, capital in typing.cast(
        "abc.Iterator[_ProjectRow]",
        projects.iter_rows(),
    ):
        n = (min(end, through) - start).days + 1
        days: list[schema.Day] = []
        windows: list[schema.Snapshot] = []
        docs: collections.deque[str] = collections.deque(
            maxlen=schema.max_descriptions
        )
        spent = 0.0
        for i in range(1, n + 1):
            when = start + datetime.timedelta(days=i - 1)
            entry = daily.get((project, when))
            if entry is None:
                day = schema.Day(
                    date=when, labor=0, material=0, other=0
                )
            else:
                day, texts = entry
                docs.extend(texts)
            days.append(day)
            spent += day.labor + day.material + day.other
            if not math.isfinite(spent):
                raise ValueError("Costs exceed float range")
            cost = reported.get((project, day.date))
            if cost is not None and cost != spent:
                discrepancies.append(
                    {
                        "project": project,
                        "date": day.date.isoformat(),
                        "reported": cost,
                        "computed": spent,
                    },
                )
            if i % schema.cutoff_interval_days:
                continue
            stop = i + schema.horizon_days
            if (end - day.date).days <= schema.horizon_days:
                exclusions["near_close"] += 1
            elif spent >= capital:
                exclusions["exhausted_capital"] += 1
            elif stop > n:
                exclusions["unresolved"] += 1
            else:
                windows.append(
                    schema.Snapshot(
                        project=project,
                        start=start,
                        end=end,
                        cutoff=day.date,
                        capital=capital,
                        days=tuple(days),
                        descriptions=tuple(docs),
                    ),
                )
        rows.extend(windows)
        for row in windows:
            i = len(row.days)
            targets.append(
                np.asarray(
                    [
                        (d.labor, d.material, d.other)
                        for d in days[
                            i : i + schema.horizon_days
                        ]
                    ],
                    dtype=np.float64,
                ),
            )
    df = pd.DataFrame(
        {"snapshot": rows, features.target: targets}
    )
    df.attrs.update(
        through=through.isoformat(),
        digests=digests,
        exclusions=exclusions,
        discrepancies=discrepancies,
    )
    return df
