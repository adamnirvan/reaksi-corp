"""Split project groups by month and label availability."""

from __future__ import annotations

from dataclasses import dataclass
from itertools import groupby
from typing import TYPE_CHECKING

from sklearn.model_selection import GroupKFold

from predict import schema

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

_inner_groups = 3  # set by README.md


@dataclass(frozen=True)
class Fold:
    """Store row positions for one held-out month."""

    train: tuple[int, ...]
    test: tuple[int, ...]
    unresolved: tuple[int, ...]


def _monthly(
    rows: Sequence[schema.Snapshot],
    partitions: Iterable[
        tuple[Iterable[int], Iterable[int]]
    ],
) -> list[Fold]:
    folds: list[Fold] = []
    seen: set[int] = set()
    all_idx = set(range(len(rows)))
    days = [row.cutoff.toordinal() for row in rows]

    def month(i: int) -> tuple[int, int]:
        day = rows[i].cutoff
        return day.year, day.month

    for train, test in partitions:
        tr = tuple(map(int, train))
        te = tuple(map(int, test))
        if (
            len(tr) + len(te) != len(rows)
            or set(tr).union(te) != all_idx
            or seen.intersection(te)
        ):
            raise ValueError("Invalid group assignments")
        if {rows[i].project for i in tr}.intersection(
            rows[i].project for i in te
        ):
            raise ValueError(
                "Projects overlap across splits"
            )
        seen.update(te)

        for _, block in groupby(
            sorted(te, key=month),
            month,
        ):
            held = tuple(block)
            first = min(days[i] for i in held)
            last = first - schema.horizon_days
            ready: list[int] = []
            late: list[int] = []
            for i in tr:
                part = ready if days[i] <= last else late
                part.append(i)
            folds.append(
                Fold(tuple(ready), held, tuple(late)),
            )

    if seen != all_idx:
        raise ValueError("Incomplete held-out assignments")
    return folds


def inner_folds(
    rows: Sequence[schema.Snapshot],
    seed: int,
) -> list[Fold]:
    """Hold out shuffled groups within development."""
    groups = [r.project for r in rows]
    if len(set(groups)) < _inner_groups:
        return []
    cfg: dict[str, int] = {
        "shuffle": True,
        "random_state": seed,
    }
    cv = GroupKFold(_inner_groups, **cfg)
    return _monthly(rows, cv.split(groups, groups=groups))
