"""Verify fitting and reloading with uninformative text."""

import numpy as np
import pandas as pd
import pytest
from sklearn.linear_model import Ridge

from predict import (
    data,
    features,
    persistence,
    pipelines,
    search,
)


@pytest.mark.usefixtures("_extracts")
@pytest.mark.parametrize(
    "documents",
    [
        ((),),
        (("pupuk",),),
        (("pupuk",), ("pupuk", "pupuk")),
    ],
)
def test_constant_text_bundle(
    documents: tuple[tuple[str, ...], ...],
) -> None:
    df = data.load_train().iloc[:5]
    rows = features.snapshots(df[["snapshot"]])
    X = pd.DataFrame(
        {
            "snapshot": [
                row.model_copy(
                    update={
                        "descriptions": documents[
                            i % len(documents)
                        ]
                    }
                )
                for i, row in enumerate(rows)
            ]
        }
    )
    y = search.total_costs(
        np.stack(df[features.target].to_list()), len(X)
    )
    model = pipelines.fit(X, y)
    assert model[0].named_transformers_["text"] == "drop"
    assert isinstance(model[-1], Ridge)
    assert model[-1].coef_.ndim == 1

    other = pd.DataFrame(
        {
            "snapshot": [
                row.model_copy(
                    update={
                        "descriptions": ("hama", "tanah")
                    }
                )
                for row in rows
            ]
        }
    )
    pred = pipelines.predict(model, X)
    assert np.isfinite(pred).all()
    assert (pred >= 0).all()
    persistence.save(model)
    loaded = persistence.load()
    np.testing.assert_array_equal(
        pred, pipelines.predict(loaded, X)
    )
    np.testing.assert_array_equal(
        pred, pipelines.predict(loaded, other)
    )
