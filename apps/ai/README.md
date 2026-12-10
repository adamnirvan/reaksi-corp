# AI Services

A FastAPI service that writes spending summaries for Reaksi projects.

## Requirements

- Python 3.13 or newer
- [uv](https://docs.astral.sh/uv/)

## Install

Run this from `apps/ai`:

```sh
uv sync
```

## Configure Gemini

Copy `.env.example` to `.env`, then set these variables:

- `GEMINI_API_KEY`: your Gemini API key.
- `GEMINI_MODELS`: Gemini model names that support structured output. Separate names with commas and put preferred model first. Spaces and empty entries are ignored, and a repeated name is used once.

When key or model list is empty, service still starts and answers with a rule-based fallback summary.

You can also set both variables in your process environment instead of using a `.env` file.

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

## API

| Endpoint            | Purpose                                           |
| ------------------- | ------------------------------------------------- |
| `GET /health`       | Returns `{"status":"ok"}` when service is ready.  |
| `POST /v1/insights` | Writes a spending summary for one project period. |
| `GET /docs`         | Shows interactive API docs (Scalar).              |

### Request

```sh
curl http://127.0.0.1:8000/v1/insights \
  -H 'Content-Type: application/json' \
  --data '{
    "projectId": "4de334f4-1350-4b05-b04c-1484d5f4a4ca",
    "projectName": "Taman A",
    "periodStart": "2026-12-01",
    "periodEnd": "2026-12-07",
    "dayIndex": 7,
    "totalDays": 30,
    "initialCapital": 75000000,
    "spentToDate": 18000000,
    "remainingCash": 57000000,
    "period": {
      "wage": 7000000,
      "overtime": 1200000,
      "material": 3800000,
      "total": 12000000,
      "dailyAverage": 1714286
    },
    "previousPeriodTotal": 6000000,
    "analysis": {
      "ratio": 0.87,
      "status": "AMAN",
      "safeDailyLimit": 2478261,
      "warningCodes": [],
      "modelScore": 0.31
    }
  }'
```

Send `null` for `previousPeriodTotal`, `analysis.safeDailyLimit` or `analysis.modelScore` when a value is not available. Send project data only, without worker names or personal data.

### Response

A valid request returns HTTP 200 with these fields:

- `source`: `"LLM"` for a Gemini answer, or `"FALLBACK"` for a rule-based summary.
- `sections`: `periodSummary`, `currentCondition`, `safeLimit` and `recommendations` (a list).
- `text`: all sections joined into one text.
- `model`: model that answered, or `null` for a fallback.

All summary text is written in Indonesian.

### Number check

This service checks every number that an answer writes with digits. Each section may use numbers only from its own request fields. For example, `safeLimit` may use only `analysis.safeDailyLimit`. Formats such as `Rp1.750.000`, `1,75 juta` and `87%` are converted before comparison. Numbers spelled out in words, scientific notation and fractions fail this check, and a failed check returns a fallback summary.

### Fallback summary

This service returns a rule-based fallback summary, built from status and warning codes in each request, when:

- API key or model list is empty;
- Gemini fails;
- Gemini step reaches its 10 second limit;
- answer does not match response schema;
- number check fails.

### Model order

- Models in `GEMINI_MODELS` are tried in order within one shared 10 second limit.
- Next model is tried only after API status 404, 429, 500, 502, 503 or 529, and only when at least 3 seconds remain.
- Any other failure ends this chain: a timeout, another API status, a Gemini interaction status other than `completed`, a schema mismatch or a failed number check.

### Errors

```json
{ "error": { "code": "INVALID_INPUT", "message": "...", "field": "..." } }
```

| Status | Meaning                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------ |
| 422    | Request is invalid. `field` names first problem field, or is `body` when JSON is malformed or missing. |
| 400    | Server cannot read request body.                                                                       |
| 413    | Request body is larger than 16 KiB.                                                                    |
