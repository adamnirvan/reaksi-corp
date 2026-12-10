import json
from pathlib import Path
from string import Template

from pydantic import TypeAdapter

from insight.genai import GenaiTask
from insight.schemas import InsightSections, PromptExample
from insight.wording import WARNINGS

PROMPT_DIR = Path(__file__).with_name("prompts")
SECTION_FIELDS: dict[str, tuple[str, ...]] = {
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
EXAMPLES = TypeAdapter(list[PromptExample]).validate_json(
    (PROMPT_DIR / "examples.json").read_text(
        encoding="utf-8"
    )
)
SYSTEM_PROMPT = Template(
    (PROMPT_DIR / "template.txt").read_text(
        encoding="utf-8"
    )
).substitute(
    warnings="\n".join(
        f"- {code}: {text}"
        for code, text in WARNINGS.items()
    ),
    examples="\n\n".join(
        f"Contoh {example.status}\n"
        f"Data: {json.dumps(example.data)}\n"
        f"{example.output.model_dump_json(indent=2)}"
        for example in EXAMPLES
    ),
)
INSIGHT_TASK = GenaiTask(
    sections=InsightSections,
    system_prompt=SYSTEM_PROMPT,
    section_fields=SECTION_FIELDS,
)
