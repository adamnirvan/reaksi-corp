"""Load and run the three-day spending forecast model."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import TYPE_CHECKING

import pandas as pd

from predict import config, persistence, pipelines, schema

if TYPE_CHECKING:
    from sklearn.pipeline import Pipeline

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class ForecastState:
    """Hold the loaded model bundle or load failure."""

    model: Pipeline | None
    version: str | None
    error: str | None = None

    @property
    def ready(self) -> bool:
        """Return whether the model is ready to serve."""
        return (
            self.model is not None
            and self.version is not None
        )


def load_forecast_state() -> ForecastState:
    """Load the forecast bundle once without crashing."""
    try:
        manifest_path = (
            config.settings.models_dir
            / config.manifest_file
        )
        manifest = schema.Manifest.model_validate_json(
            manifest_path.read_bytes()
        )
        model = persistence.load()
    except (OSError, TypeError, ValueError) as exc:
        logger.warning(
            "Forecast model unavailable: %s",
            exc,
        )
        return ForecastState(
            model=None,
            version=None,
            error="Forecast model is unavailable",
        )
    return ForecastState(
        model=model,
        version=manifest.version,
    )


def predict_snapshot(
    state: ForecastState,
    snapshot: schema.Snapshot,
) -> tuple[float, float, bool, str]:
    """Return forecast, limit, alert, and model version."""
    if state.model is None or state.version is None:
        raise RuntimeError(
            state.error or "Forecast model is unavailable"
        )
    frame = pd.DataFrame({"snapshot": [snapshot]})
    scores = pipelines.predict(state.model, frame)
    forecast = float(scores[0])
    limit = snapshot.limit
    return forecast, limit, forecast > limit, state.version
