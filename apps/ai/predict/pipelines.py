"""Fit and predict three-day total spending."""

from __future__ import annotations

import typing

import numpy as np
import sklearn.compose
import sklearn.feature_extraction.text
import sklearn.linear_model
import sklearn.pipeline
import sklearn.preprocessing
import skrub

from predict import config, features

if typing.TYPE_CHECKING:
    import numpy.typing as npt
    import pandas as pd

_text_components = 4
min_training_windows = _text_components + 1
default_ridge_alpha = 1.0


def fit(
    X: pd.DataFrame,
    y: npt.NDArray[np.float64],
    *,
    seed: int = config.seeds[0],
    ridge_alpha: float = default_ridge_alpha,
) -> sklearn.pipeline.Pipeline:
    """Fit total spending divided by planned daily spend."""
    if len(X) < min_training_windows:
        raise ValueError(
            "Text encoding needs at least "
            f"{min_training_windows} resolved windows"
        )
    rate = features.planned_rates(X)
    if (
        y.shape != rate.shape
        or not np.isfinite(y).all()
        or (y < 0).any()
    ):
        raise ValueError(
            "Expected finite nonnegative target totals"
        )
    # Match the encoder's TF-IDF input before fitting SVD.
    ngrams = (3, 4)
    enc = skrub.StringEncoder(
        n_components=_text_components,
        analyzer="char_wb",
        ngram_range=ngrams,
        random_state=seed,
    )
    vectors = (
        sklearn.feature_extraction.text.TfidfVectorizer(
            analyzer="char_wb", ngram_range=ngrams
        ).fit_transform(features.text_documents(X))
    )
    arr = np.asarray(vectors.todense(), dtype=np.float32)
    text: (
        sklearn.pipeline.Pipeline | typing.Literal["drop"]
    ) = "drop"
    if (arr != arr[0]).any():
        text = sklearn.pipeline.make_pipeline(
            sklearn.preprocessing.FunctionTransformer(
                features.text_documents
            ),
            enc,
        )
    cols = sklearn.compose.ColumnTransformer(
        [
            (
                "numeric",
                sklearn.preprocessing.FunctionTransformer(
                    features.numeric_features
                ),
                ["snapshot"],
            ),
            ("text", text, ["snapshot"]),
        ]
    )
    model = sklearn.pipeline.make_pipeline(
        cols,
        sklearn.preprocessing.StandardScaler(),
        sklearn.linear_model.Ridge(alpha=ridge_alpha),
    )
    with np.errstate(over="ignore"):
        scaled = y / rate
    if not np.isfinite(scaled).all():
        raise ValueError(
            "Expected finite normalized target totals"
        )
    return model.fit(X, scaled)


def predict(
    model: sklearn.pipeline.Pipeline, X: pd.DataFrame
) -> npt.NDArray[np.float64]:
    """Return one nonnegative IDR total per snapshot."""
    rate = features.planned_rates(X)
    if not len(rate):
        return np.empty(0, dtype=np.float64)
    raw = np.asarray(model.predict(X), dtype=np.float64)
    if raw.shape != rate.shape:
        raise ValueError(
            "Expected one forecast per snapshot"
        )
    with np.errstate(over="ignore"):
        pred = raw * rate
    if not np.isfinite(pred).all():
        raise ValueError("Expected finite IDR forecasts")
    return pred.clip(min=0.0)
