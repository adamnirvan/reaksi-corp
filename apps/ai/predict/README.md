# Three-day spending forecast

Start with `predict/train.py` to train a three-day spending forecast. It loads validated extracts through your coverage date and tunes Ridge on grouped chronological folds. It then fits one model on all resolved training windows and saves a model bundle. `predict.py` reads a JSON array of project histories and forecasts spending in IDR for three calendar days after each cutoff.

Run these commands from `apps/ai` with Python 3.13 and uv. Copy `.env.example` to `.env` if needed. Point `FORECAST_DATA_DIR` at your extracts folder. Set `FORECAST_THROUGH` to your last complete calendar date. Use a fresh `FORECAST_MODELS_DIR` when verifying a model.

Your extracts folder must contain `projects/projects.csv`, `attendances/attendances.csv` and `expenses/expenses.csv`. Training also reads `project_snapshots/project_snapshots.csv` when present. See `data.py` for required columns.

```sh
uv sync --locked --extra forecast
uv run --locked --extra forecast python -m predict.train
uv run --locked --extra forecast python -m predict.predict < snapshots.json
```

In PowerShell, pipe input with `Get-Content snapshots.json -Raw | uv run --locked --extra forecast python -m predict.predict`.

```sh
uv run --locked --extra forecast ruff check predict
uv run --locked --extra forecast ruff format --check predict
uv run --locked --extra forecast pyrefly check
```

Clean clones lack private tests. Obtain forecast tests separately and
place them under `.local/tests/predict` in `apps/ai`.
Once both private suites are in place, run:

```sh
uv run --locked --extra forecast pytest .local/tests --allow-hosts=127.0.0.1,::1
uv run --locked --extra forecast ruff check --no-respect-gitignore main.py common.py insight predict .local/tests
uv run --locked --extra forecast ruff format --check --no-respect-gitignore main.py common.py insight predict .local/tests
uv run --locked --extra forecast pyrefly check --config pyproject.toml --preset strict main.py common.py insight predict .local/tests/*.py .local/tests/predict/*.py
```

Each snapshot yields three feature rows, which combine into one row in lead order. Features include weekday, lead, 7- and 28-day mean costs, and 7- and 28-day material purchase frequencies. Other features include time since last purchase, mean purchase amount, and weekday lags from up to four weeks of labor history. Preprocessing divides numeric costs by planned daily spend.

Text features use fixed material terms from `features.py` and up to three recent material descriptions. A document with no matching terms uses `none`. Skrub `StringEncoder` requests four components. A `ColumnTransformer` combines numeric and text columns. It drops text when all training documents have identical TF-IDF vectors, which covers empty and repeated descriptions.

`StandardScaler` standardizes combined features. One Ridge regressor fits total spending divided by planned daily spend. Prediction multiplies model output by that same per-project rate and clips spending at zero. Planned daily spend is initial capital divided by inclusive planned duration.

Cutoffs occur every third calendar day. Training labels must cover all three future days within extract coverage and resolve by each matching validation block's first cutoff. Three shuffled project groups and monthly validation blocks keep projects disjoint. Each training block fits preprocessing and Ridge separately.

Skrub's Optuna backend runs 12 trials with a `RandomSampler` seeded with 1. It samples Ridge alpha from 0.01 to 100 on a log-uniform scale. Search ranks predictions by forecast divided by allocation and maximizes pooled validation average precision, with refitting disabled.

Four-component text encoding requires at least five resolved training windows. Search excludes smaller training blocks. Training reports required and available window counts and exits if too few windows remain for final fitting. Final fitting uses alpha 1 if too few project groups exist or eligible validation windows lack both breach classes.

## Prediction and model files

Supply a nonempty JSON array of `Snapshot` records from `schema.py`. Each record includes `project`, `start`, `end`, `capital`, `cutoff`, `days` and `descriptions`. Use ISO dates. Include every day from start through cutoff with `date`, `labor`, `material` and `other`.

Each result includes `project`, `cutoff`, `forecast`, `limit` and `alert`. Allocation (`limit`) is remaining capital × 3 ÷ remaining planned days. An alert is true when its forecast exceeds its allocation.

Training writes `forecast.skops` and `manifest.json` under `FORECAST_MODELS_DIR`. Schema version 3 identifies bundles for a single spending total. `FORECAST_VERSION` sets your model release identifier and defaults to `3`. Back up older bundles before training into an existing directory. Retrain standalone bundles because they store older Python module paths. Keep both files in trusted storage. Anyone with write access to both can also replace a recorded digest.
