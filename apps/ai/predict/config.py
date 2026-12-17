"""Configure extract coverage and output paths."""

from datetime import date
from pathlib import Path

from pydantic_settings import (
    BaseSettings,
    SettingsConfigDict,
)

seeds = (1, 2)  # set by README.md
model_file = "forecast.skops"
manifest_file = "manifest.json"


class Settings(BaseSettings):
    """Read paths and coverage from environment or .env."""

    model_config = SettingsConfigDict(
        env_prefix="FORECAST_",
        env_file=".env",
        extra="ignore",
    )
    data_dir: Path = Path(".local/forecast-data")
    through: date = date.min
    models_dir: Path = Path(".local/forecast-models")
    version: str = "3"


settings = Settings()
