"""Configure extract coverage and output paths."""

import datetime
import pathlib

import pydantic_settings

seeds = (1, 2)
model_file = "forecast.skops"
manifest_file = "manifest.json"


class Settings(pydantic_settings.BaseSettings):
    """Read paths and coverage from environment or .env."""

    model_config = pydantic_settings.SettingsConfigDict(
        env_prefix="FORECAST_",
        env_file=".env",
        extra="ignore",
    )
    data_dir: pathlib.Path = pathlib.Path(
        ".local/forecast-data"
    )
    through: datetime.date = datetime.date.min
    models_dir: pathlib.Path = pathlib.Path(
        "models/forecast"
    )
    version: str = "3"


settings = Settings()
