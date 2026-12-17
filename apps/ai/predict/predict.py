"""Read snapshot JSON from stdin and print forecasts."""

import json
import sys

import pandas as pd
from pydantic import TypeAdapter, ValidationError

from predict import persistence, pipelines, schema

adapter: TypeAdapter[list[schema.Snapshot]] = TypeAdapter(
    list[schema.Snapshot]
)
try:
    rows = adapter.validate_json(
        sys.stdin.buffer.read(), strict=True
    )
except ValidationError as err:
    issues = []
    for issue in err.errors(
        include_input=False, include_url=False
    ):
        loc = ".".join(map(str, issue["loc"])) or "request"
        issues.append(f"{loc}: {issue['msg']}")
    raise SystemExit(
        f"Invalid snapshots\n{'\n'.join(issues)}"
    ) from None
if not rows:
    raise SystemExit("Supply at least one snapshot")

model = persistence.load()
X = pd.DataFrame({"snapshot": rows})
scores = pipelines.predict(model, X)

forecasts: list[dict[str, str | float | bool]] = []
for row, score in zip(rows, scores, strict=True):
    limit = row.limit
    forecasts.append(
        {
            "project": row.project,
            "cutoff": row.cutoff.isoformat(),
            "forecast": float(score),
            "limit": limit,
            "alert": float(score) > limit,
        },
    )
print(json.dumps(forecasts, allow_nan=False))
