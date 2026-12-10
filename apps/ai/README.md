# AI Services

A FastAPI service that writes spending summaries for Reaksi projects. This page covers installation and setup only.

## Requirements

- Python 3.13 or newer
- [uv](https://docs.astral.sh/uv/)

## Install

Run this from the `apps/ai` directory:

```sh
uv sync
```

## Configure Gemini

Copy `.env.example` to `.env`, then set these variables:

- `GEMINI_API_KEY`: your Gemini API key.
- `GEMINI_MODELS`: Gemini model names that support structured output. Separate names with commas and put the preferred model first. Spaces and empty entries are ignored, and a repeated name is used once.

When key or model list is empty, service still starts and answers with a rule-based fallback summary.

You can also set both variables in the process environment instead of using a `.env` file.

## Run

```sh
uv run --env-file .env uvicorn main:app
```

To start without Gemini, run `uv run uvicorn main:app`.

## Verify

```sh
curl http://127.0.0.1:8000/health
```

A running service should answers `{"status":"ok"}`.
