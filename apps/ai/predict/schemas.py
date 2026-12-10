from typing import Annotated

from pydantic import Field, ValidationInfo, field_validator

from common import (
    ContractModel,
    Day,
    Money,
    NonBlank,
    NonnegativeMoney,
)


class DayInput(ContractModel):
    dayIndex: Day
    workersPresent: Annotated[int, Field(ge=0)]
    wage: NonnegativeMoney
    overtime: NonnegativeMoney
    material: NonnegativeMoney


class PredictRequest(ContractModel):
    projectId: NonBlank
    totalDays: Day
    initialCapital: Annotated[Money, Field(gt=0)]
    days: list[DayInput]

    @field_validator("days")
    @classmethod
    def validate_days(
        cls, days: list[DayInput], info: ValidationInfo
    ) -> list[DayInput]:
        if [day.dayIndex for day in days] != list(
            range(1, len(days) + 1)
        ):
            raise ValueError(
                "dayIndex harus berurutan mulai 1"
                " tanpa duplikat"
            )
        total_days = info.data.get("totalDays")
        if (
            total_days is not None
            and len(days) > total_days
        ):
            raise ValueError(
                "dayIndex tidak boleh melebihi totalDays"
            )
        return days


class PredictResponse(ContractModel):
    projectId: str
    dayIndex: int
    riskScore: Annotated[float, Field(ge=0, le=1)]
    predictedOverbudget: bool
    modelVersion: str
