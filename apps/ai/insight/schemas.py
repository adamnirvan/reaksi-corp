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
    wage: NonnegativeMoney
    overtime: NonnegativeMoney
    material: NonnegativeMoney
    total: NonnegativeMoney
    dailyAverage: NonnegativeMoney


class Analysis(ContractModel):
    ratio: Annotated[FiniteFloat, Field(ge=0)]
    status: Status
    safeDailyLimit: Money | None
    warningCodes: list[WarningCode]
    modelScore: (
        Annotated[
            FiniteFloat,
            Field(
                ge=0,
                le=1,
            ),
        ]
        | None
    )


class InsightRequest(ContractModel):
    projectId: NonBlank
    projectName: NonBlank
    periodStart: IsoDate
    periodEnd: IsoDate
    totalDays: Day
    dayIndex: Day
    initialCapital: PositiveMoney
    spentToDate: NonnegativeMoney
    remainingCash: Money
    period: Period
    previousPeriodTotal: NonnegativeMoney | None
    analysis: Analysis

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
    source: Literal["LLM", "FALLBACK"]
    sections: InsightSections
    text: str
    model: str | None
