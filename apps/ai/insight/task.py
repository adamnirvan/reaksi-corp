import json
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from string import Template

from pydantic import TypeAdapter

from insight import schemas
from insight.wording import warnings


@dataclass(frozen=True)
class GenaiTask:
    sections: type[schemas.InsightSections]
    system_prompt: str
    section_fields: Mapping[str, tuple[str, ...]]


prompt_dir = Path(__file__).with_name("prompts")
section_fields: dict[str, tuple[str, ...]] = {
    "periodSummary": (
        "period.total",
        "period.wage",
        "period.overtime",
        "period.material",
        "period.dailyAverage",
        "previousPeriodTotal",
        "dayIndex",
        "totalDays",
    ),
    "currentCondition": (
        "analysis.ratio",
        "initialCapital",
        "spentToDate",
        "remainingCash",
        "dayIndex",
        "totalDays",
    ),
    "safeLimit": ("analysis.safeDailyLimit",),
    "recommendations": (
        "analysis.safeDailyLimit",
        "period.wage",
        "period.overtime",
        "period.material",
        "remainingCash",
    ),
}
examples = TypeAdapter(
    list[schemas.PromptExample]
).validate_json(
    (prompt_dir / "examples.json").read_text(
        encoding="utf-8"
    )
)
system_prompt = Template(
    (prompt_dir / "template.txt").read_text(
        encoding="utf-8"
    )
).substitute(
    warnings="\n".join(
        f"- {code}: {text}"
        for code, text in warnings.items()
    ),
    examples="\n\n".join(
        f"Contoh {example.status}\n"
        f"Data: {json.dumps(example.data)}\n"
        f"{example.output.model_dump_json(indent=2)}"
        for example in examples
    ),
)
insight_task = GenaiTask(
    sections=schemas.InsightSections,
    system_prompt=system_prompt,
    section_fields=section_fields,
)
