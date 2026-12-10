from datetime import date
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    Field,
    FiniteFloat,
    StringConstraints,
    ValidationInfo,
    WithJsonSchema,
    field_validator,
)

from common import (
    ContractModel,
    Day,
    Money,
    NonBlank,
    NonnegativeMoney,
    PositiveMoney,
)

type Status = Literal["AMAN", "WASPADA", "BAHAYA"]
type WarningCode = Literal[
    "PROJECTED_OVERBUDGET",
    "NEAR_BUDGET_LIMIT",
    "DAILY_ABOVE_SAFE_LIMIT",
    "CASH_DEPLETED",
    "RETENTION_EXCEEDED",
]


def validate_date(value: str) -> str:
    date.fromisoformat(value)
    return value


IsoDate = Annotated[
    str,
    StringConstraints(
        pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"
    ),
    AfterValidator(validate_date),
    Field(
        json_schema_extra={
            "format": "date",
        }
    ),
]
InsightText = Annotated[
    NonBlank,
    WithJsonSchema(
        {
            "type": "string",
        }
    ),
]


class Period(ContractModel):
    wage: NonnegativeMoney = Field(
        description=(
            "Wage spending in this period (rupiah)."
        ),
        examples=[7000000],
    )
    overtime: NonnegativeMoney = Field(
        description=(
            "Overtime spending in this period (rupiah)."
        ),
        examples=[1200000],
    )
    material: NonnegativeMoney = Field(
        description=(
            "Material spending in this period (rupiah)."
        ),
        examples=[3800000],
    )
    total: NonnegativeMoney = Field(
        description=(
            "Total spending in this period (rupiah)."
        ),
        examples=[12000000],
    )
    dailyAverage: NonnegativeMoney = Field(
        description=(
            "Average spending per day in this period "
            "(rupiah)."
        ),
        examples=[1714286],
    )


class Analysis(ContractModel):
    ratio: Annotated[
        FiniteFloat,
        Field(
            ge=0,
            description=(
                "Projected total cost divided by initial "
                "capital. Above 1 means projected "
                "overspend."
            ),
            examples=[0.87],
        ),
    ]
    status: Status = Field(
        description=(
            "Risk status computed by backend rules: AMAN "
            "below 0.9, WASPADA from 0.9 to 1.0, BAHAYA "
            "above 1.0."
        ),
    )
    safeDailyLimit: Money | None = Field(
        description=(
            "Highest daily spending that keeps project "
            "within capital (rupiah). Null when not "
            "available."
        ),
        examples=[2478261],
    )
    warningCodes: list[WarningCode] = Field(
        description=(
            "Warnings raised by backend rules. Empty when "
            "there are none."
        ),
    )
    modelScore: (
        Annotated[
            FiniteFloat,
            Field(
                ge=0,
                le=1,
                description=(
                    "Risk score from prediction model, "
                    "from 0 to 1. Null when not available."
                ),
                examples=[0.31],
            ),
        ]
        | None
    )


class InsightRequest(ContractModel):
    projectId: NonBlank = Field(
        description="Project identifier.",
        examples=["4de334f4-1350-4b05-b04c-1484d5f4a4ca"],
    )
    projectName: NonBlank = Field(
        description="Project name.",
        examples=["Taman A"],
    )
    periodStart: IsoDate = Field(
        description=(
            "First day of this period (YYYY-MM-DD)."
        ),
        examples=["2026-12-01"],
    )
    periodEnd: IsoDate = Field(
        description=(
            "Last day of this period (YYYY-MM-DD). Must "
            "not be before periodStart."
        ),
        examples=["2026-12-07"],
    )
    totalDays: Day = Field(
        description="Planned project length in days.",
        examples=[30],
    )
    dayIndex: Day = Field(
        description=(
            "Current project day. Must not exceed "
            "totalDays."
        ),
        examples=[7],
    )
    initialCapital: PositiveMoney = Field(
        description="Initial project capital (rupiah).",
        examples=[75000000],
    )
    spentToDate: NonnegativeMoney = Field(
        description=(
            "Total spending since project start (rupiah)."
        ),
        examples=[18000000],
    )
    remainingCash: Money = Field(
        description="Cash left (rupiah).",
        examples=[57000000],
    )
    period: Period = Field(
        description="Spending breakdown for this period."
    )
    previousPeriodTotal: NonnegativeMoney | None = Field(
        description=(
            "Total spending in previous period (rupiah). "
            "Null when there is none."
        ),
        examples=[6000000],
    )
    analysis: Analysis = Field(
        description="Risk analysis computed by backend."
    )

    @field_validator("periodEnd")
    @classmethod
    def validate_period_end(
        cls, value: str, info: ValidationInfo
    ) -> str:
        if (
            "periodStart" in info.data
            and value < info.data["periodStart"]
        ):
            raise ValueError(
                "periodEnd must be on or after periodStart"
            )
        return value

    @field_validator("dayIndex")
    @classmethod
    def validate_day_index(
        cls, value: int, info: ValidationInfo
    ) -> int:
        if (
            "totalDays" in info.data
            and value > info.data["totalDays"]
        ):
            raise ValueError(
                "dayIndex must not exceed totalDays"
            )
        return value


class InsightSections(ContractModel):
    periodSummary: InsightText
    currentCondition: InsightText
    safeLimit: InsightText
    recommendations: Annotated[
        list[InsightText], Field(min_length=1)
    ]

    def display_text(self) -> str:
        return "\n\n".join(
            (
                self.periodSummary,
                self.currentCondition,
                self.safeLimit,
                "Saran:\n"
                + "\n".join(
                    f"• {item}"
                    for item in self.recommendations
                ),
            )
        )


class PromptExample(ContractModel):
    status: Status
    data: dict[str, object]
    output: InsightSections


class InsightResponse(ContractModel):
    source: Literal["LLM", "FALLBACK"] = Field(
        description=(
            "LLM for a language model answer, FALLBACK for "
            "a rule-based summary."
        ),
    )
    sections: InsightSections = Field(
        description=(
            "Summary in four parts: period summary, "
            "current condition, safe limit and "
            "recommendations. All text is Indonesian."
        ),
    )
    text: str = Field(
        description=(
            "All sections joined into one Indonesian text."
        ),
    )
    model: str | None = Field(
        description=(
            "Name of model that answered. Null for a "
            "fallback."
        ),
    )
