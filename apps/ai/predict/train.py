"""Train and save a forecast bundle from raw extracts."""

import numpy as np

from predict import (
    data,
    features,
    persistence,
    pipelines,
    search,
)

df = data.load_train()
minimum = pipelines.min_training_windows
if len(df) < minimum:
    raise SystemExit(
        "Text encoding needs at least "
        f"{minimum} resolved training windows. "
        f"Found {len(df)}."
    )

X = df.drop(columns=features.target)
y = search.total_costs(
    np.stack(df[features.target].to_list()), len(X)
)
selection = search.select(X, y)
model = pipelines.fit(
    X, y, ridge_alpha=selection.ridge_alpha
)
persistence.save(model)
