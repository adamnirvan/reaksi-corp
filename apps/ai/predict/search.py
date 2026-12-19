"""Select the Ridge penalty on development windows."""

from __future__ import annotations

import dataclasses
import typing

import numpy as np
import optuna
import sklearn.metrics
import skrub

from predict import (
    config,
    features,
    pipelines,
    schema,
    splits,
)

if typing.TYPE_CHECKING:
    import numpy.typing as npt
    import pandas as pd
    import sklearn.pipeline as pipeline

_alpha = skrub.choose_float(
    0.01, 100.0, log=True, name="ridge_alpha"
)
_n_trials = 12  # chosen in README.md


@dataclasses.dataclass(frozen=True)
class Selection:
    """Record selected settings, trials, and exclusions."""

    ridge_alpha: float
    reason: str
    trials: list[optuna.trial.FrozenTrial]
    folds: list[tuple[splits.Fold, str | None]]


def total_costs(
    y: npt.NDArray[np.float64],
    n: int,
) -> npt.NDArray[np.float64]:
    """Validate daily costs and sum each forecast window.

    Args:
        y: Daily costs for labor, materials, and other.
        n: Number of expected windows.

    Raises:
        ValueError: If daily costs or totals are invalid.
    """
    if (
        y.shape
        != (
            n,
            schema.horizon_days,
            len(schema.cost_categories),
        )
        or not np.isfinite(y).all()
        or (y < 0).any()
    ):
        raise ValueError(
            "Expected valid daily costs per row"
        )
    with np.errstate(over="ignore"):
        totals = y.sum(axis=(1, 2))
    if not np.isfinite(totals).all():
        raise ValueError("Expected finite total costs")
    return totals


def select(
    X: pd.DataFrame,
    y: npt.NDArray[np.float64],
    *,
    seed: int = config.seeds[0],
) -> Selection:
    """Tune forecasts on chronological development folds.

    Args:
        X: Development snapshots in positional order.
        y: Aligned three-day total costs in IDR.
        seed: Seed for grouping, sampling, and fitting.

    Returns:
        Selected settings and records from validation folds.
    """
    rows = features.snapshots(X)
    if (
        not len(rows)
        or y.shape != (len(rows),)
        or not np.isfinite(y).all()
        or (y < 0).any()
    ):
        raise ValueError(
            "Expected finite nonnegative target totals"
        )
    decisions: list[tuple[splits.Fold, str | None]] = []
    for fold in splits.inner_folds(rows, seed):
        reason = None
        if not fold.train:
            reason = "no_resolved_train_windows"
        elif (
            len(fold.train) < pipelines.min_training_windows
        ):
            reason = "insufficient_text_training_windows"
        decisions.append((fold, reason))
    eligible = [
        fold for fold, reason in decisions if reason is None
    ]
    idx = [i for f in eligible for i in f.test]
    limit = np.array([rows[i].limit for i in idx])
    if not np.isfinite(limit).all() or (limit <= 0).any():
        raise ValueError(
            "Expected positive finite allocations"
        )
    labels = y[idx] > limit
    if not labels.any() or labels.all():
        return Selection(
            pipelines.default_ridge_alpha,
            "insufficient_validation_classes"
            if decisions
            else "insufficient_projects",
            [],
            decisions,
        )

    def fit(
        split: list[list[int]], ridge_alpha: float
    ) -> list[pipeline.Pipeline]:
        return [
            pipelines.fit(
                X.iloc[tr],
                y[tr],
                seed=seed,
                ridge_alpha=ridge_alpha,
            )
            for tr in split
        ]

    def predict(
        fits: list[pipeline.Pipeline],
        split: list[list[int]],
    ) -> npt.NDArray[np.float64]:
        return np.concatenate(
            [
                pipelines.predict(model, X.iloc[te])
                for model, te in zip(
                    fits, split, strict=True
                )
            ]
        )

    def score(
        est: skrub.SkrubLearner, split: list[list[int]]
    ) -> float:
        pred: npt.NDArray[np.float64] = est.transform(split)
        return float(
            sklearn.metrics.average_precision_score(
                labels, pred / limit
            )
        )

    train = [list(f.train) for f in eligible]
    test = [list(f.test) for f in eligible]
    n = len(train)
    parts = skrub.X()
    fits = skrub.deferred(fit, no_cache=True)(
        parts, ridge_alpha=_alpha
    ).skb.freeze_after_fit()
    learner = (
        skrub.eval_mode()
        .skb.match(
            {"fit": fits},
            default=skrub.deferred(predict, no_cache=True)(
                fits, parts
            ),
        )
        .skb.make_randomized_search(
            backend="optuna",
            sampler=optuna.samplers.RandomSampler(
                seed=seed
            ),
            refit=False,
            n_jobs=1,
            error_score="raise",
            n_iter=_n_trials,
            cv=[(np.arange(n), np.arange(n, 2 * n))],
            scoring=score,
        )
    )
    learner.fit({"X": train + test})
    study: optuna.study.Study = learner.study_
    return Selection(
        float(next(iter(study.best_params.values()))),
        "selected",
        study.trials,
        decisions,
    )
