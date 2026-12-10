from math import isfinite
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    WithJsonSchema,
)


def validate_money(value: object) -> int | float:
    if type(value) is int or (
        type(value) is float and isfinite(value)
    ):
        return value
    raise ValueError(
        "Nominal harus berupa angka yang valid"
    )


NonBlank = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
    ),
]
Money = Annotated[
    int | float,
    BeforeValidator(validate_money),
    WithJsonSchema({"type": "number"}),
]
NonnegativeMoney = Annotated[
    Money,
    Field(ge=0),
    WithJsonSchema(
        {
            "type": "number",
            "minimum": 0,
        }
    ),
]
PositiveMoney = Annotated[
    Money,
    Field(gt=0),
    WithJsonSchema(
        {
            "type": "number",
            "exclusiveMinimum": 0,
        }
    ),
]
Day = Annotated[int, Field(ge=1)]


class ContractModel(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
    )


class ApiError(ContractModel):
    code: Literal[
        "INVALID_INPUT",
        "INSUFFICIENT_DATA",
        "MODEL_UNAVAILABLE",
    ]
    message: str
    field: str


class ErrorResponse(ContractModel):
    error: ApiError
