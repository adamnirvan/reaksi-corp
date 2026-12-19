import datetime
import typing

import pydantic

import common

type Status = typing.Literal["AMAN", "WASPADA", "BAHAYA"]
type WarningCode = typing.Literal[
    "PROJECTED_OVERBUDGET",
    "NEAR_BUDGET_LIMIT",
    "DAILY_ABOVE_SAFE_LIMIT",
    "CASH_DEPLETED",
    "RETENTION_EXCEEDED",
]


def validate_date(value: str) -> str:
    datetime.date.fromisoformat(value)
    return value


IsoDate = typing.Annotated[
    str,
    pydantic.StringConstraints(
        pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"
    ),
    pydantic.AfterValidator(validate_date),
    pydantic.Field(json_schema_extra={"format": "date"}),
]
InsightText = typing.Annotated[
    common.NonBlank,
    pydantic.WithJsonSchema({"type": "string"}),
]


class Period(common.ContractModel):
    wage: common.NonnegativeMoney = pydantic.Field(
        description=(
            "Wage spending in this period (rupiah)."
        ),
        examples=[7000000],
    )
    overtime: common.NonnegativeMoney = pydantic.Field(
        description=(
            "Overtime spending in this period (rupiah)."
        ),
        examples=[1200000],
    )
    material: common.NonnegativeMoney = pydantic.Field(
        description=(
            "Material spending in this period (rupiah)."
        ),
        examples=[3800000],
    )
    total: common.NonnegativeMoney = pydantic.Field(
        description=(
            "Total spending in this period (rupiah)."
        ),
        examples=[12000000],
    )
    dailyAverage: common.NonnegativeMoney = pydantic.Field(
        description=(
            "Average spending per day in this period "
            "(rupiah)."
        ),
        examples=[1714286],
    )


class Analysis(common.ContractModel):
    ratio: typing.Annotated[
        pydantic.FiniteFloat,
        pydantic.Field(
            ge=0,
            description=(
                "Projected total cost divided by initial "
                "capital. Above 1 means projected "
                "overspend."
            ),
            examples=[0.87],
        ),
    ]
    status: Status = pydantic.Field(
        description=(
            "Risk status computed by backend rules: AMAN "
            "below 0.9, WASPADA from 0.9 to 1.0, BAHAYA "
            "above 1.0."
        ),
    )
    safeDailyLimit: common.Money | None = pydantic.Field(
        description=(
            "Highest daily spending that keeps project "
            "within capital (rupiah). Null when not "
            "available."
        ),
        examples=[2478261],
    )
    warningCodes: list[WarningCode] = pydantic.Field(
        description=(
            "Warnings raised by backend rules. Empty when "
            "there are none."
        ),
    )
    modelScore: (
        typing.Annotated[
            pydantic.FiniteFloat,
            pydantic.Field(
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


class InsightRequest(common.ContractModel):
    projectId: common.NonBlank = pydantic.Field(
        description="Project identifier.",
        examples=["4de334f4-1350-4b05-b04c-1484d5f4a4ca"],
    )
    projectName: common.NonBlank = pydantic.Field(
        description="Project name.",
        examples=["Taman A"],
    )
    periodStart: IsoDate = pydantic.Field(
        description=(
            "First day of this period (YYYY-MM-DD)."
        ),
        examples=["2026-12-01"],
    )
    periodEnd: IsoDate = pydantic.Field(
        description=(
            "Last day of this period (YYYY-MM-DD). Must "
            "not be before periodStart."
        ),
        examples=["2026-12-07"],
    )
    totalDays: common.Day = pydantic.Field(
        description="Planned project length in days.",
        examples=[30],
    )
    dayIndex: common.Day = pydantic.Field(
        description=(
            "Current project day. Must not exceed "
            "totalDays."
        ),
        examples=[7],
    )
    initialCapital: common.PositiveMoney = pydantic.Field(
        description="Initial project capital (rupiah).",
        examples=[75000000],
    )
    spentToDate: common.NonnegativeMoney = pydantic.Field(
        description=(
            "Total spending since project start (rupiah)."
        ),
        examples=[18000000],
    )
    remainingCash: common.Money = pydantic.Field(
        description="Cash left (rupiah).",
        examples=[57000000],
    )
    period: Period = pydantic.Field(
        description="Spending breakdown for this period."
    )
    previousPeriodTotal: common.NonnegativeMoney | None = (
        pydantic.Field(
            description=(
                "Total spending in previous period "
                "(rupiah). "
                "Null when there is none."
            ),
            examples=[6000000],
        )
    )
    analysis: Analysis = pydantic.Field(
        description="Risk analysis computed by backend."
    )

    @pydantic.field_validator("periodEnd")
    @classmethod
    def validate_period_end(
        cls, value: str, info: pydantic.ValidationInfo
    ) -> str:
        if (
            "periodStart" in info.data
            and value < info.data["periodStart"]
        ):
            raise ValueError(
                "periodEnd must be on or after periodStart"
            )
        return value

    @pydantic.field_validator("dayIndex")
    @classmethod
    def validate_day_index(
        cls, value: int, info: pydantic.ValidationInfo
    ) -> int:
        if (
            "totalDays" in info.data
            and value > info.data["totalDays"]
        ):
            raise ValueError(
                "dayIndex must not exceed totalDays"
            )
        return value


class InsightSections(common.ContractModel):
    periodSummary: InsightText
    currentCondition: InsightText
    safeLimit: InsightText
    recommendations: typing.Annotated[
        list[InsightText], pydantic.Field(min_length=1)
    ]

    def display_text(self) -> str:
        return "\n\n".join(
            (
                self.periodSummary,
                self.currentCondition,
                self.safeLimit,
                "Saran:\n"
                + "\n".join(
                    f"窶｢ {item}"
                    for item in self.recommendations
                ),
            )
        )


class PromptExample(common.ContractModel):
    status: Status
    data: dict[str, object]
    output: InsightSections


class InsightResponse(common.ContractModel):
    source: typing.Literal["LLM", "FALLBACK"] = (
        pydantic.Field(
            description=(
                "LLM for a language model answer, "
                "FALLBACK for "
                "a rule-based summary."
            ),
        )
    )
    sections: InsightSections = pydantic.Field(
        description=(
            "Summary in four parts: period summary, "
            "current condition, safe limit and "
            "recommendations. All text is Indonesian."
        ),
    )
    text: str = pydantic.Field(
        description=(
            "All sections joined into one Indonesian text."
        ),
    )
    model: str | None = pydantic.Field(
        description=(
            "Name of model that answered. Null for a "
            "fallback."
        ),
    )
