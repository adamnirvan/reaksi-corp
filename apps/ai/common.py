from math import isfinite
from typing import Annotated, Literal

import pydantic


def validate_money(value: object) -> int | float:
    if type(value) is int or (
        type(value) is float and isfinite(value)
    ):
        return value
    raise ValueError("Amount must be a valid number")


NonBlank = Annotated[
    str,
    pydantic.StringConstraints(
        strip_whitespace=True, min_length=1
    ),
]
Money = Annotated[
    int | float,
    pydantic.BeforeValidator(validate_money),
    pydantic.WithJsonSchema({"type": "number"}),
]
NonnegativeMoney = Annotated[
    Money,
    pydantic.Field(ge=0),
    pydantic.WithJsonSchema(
        {"type": "number", "minimum": 0}
    ),
]
PositiveMoney = Annotated[
    Money,
    pydantic.Field(gt=0),
    pydantic.WithJsonSchema(
        {"type": "number", "exclusiveMinimum": 0}
    ),
]
Day = Annotated[int, pydantic.Field(ge=1)]


class ContractModel(pydantic.BaseModel):
    model_config = pydantic.ConfigDict(
        extra="forbid", strict=True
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
