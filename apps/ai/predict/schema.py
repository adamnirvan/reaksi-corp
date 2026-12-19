"""Validate forecast snapshots and model manifests."""

import datetime as dt
import math
import typing

import pydantic

horizon_days = 3
cutoff_interval_days = 3
max_descriptions = 3
cost_categories = ("labor", "material", "other")

type _Cost = typing.Annotated[
    float,
    pydantic.Field(ge=0, strict=True, allow_inf_nan=False),
]


class Day(pydantic.BaseModel):
    """Record daily expenses in IDR by cost category."""

    model_config = pydantic.ConfigDict(
        extra="forbid", frozen=True
    )

    date: dt.date
    labor: _Cost
    material: _Cost
    other: _Cost


class Snapshot(pydantic.BaseModel):
    """Record project history from start through cutoff."""

    model_config = pydantic.ConfigDict(
        extra="forbid", frozen=True
    )

    project: typing.Annotated[
        str, pydantic.StringConstraints(pattern=r"\S")
    ]
    start: dt.date
    end: dt.date
    capital: typing.Annotated[
        float,
        pydantic.Field(
            gt=0, strict=True, allow_inf_nan=False
        ),
    ]
    cutoff: dt.date
    days: tuple[Day, ...]
    descriptions: typing.Annotated[
        tuple[str, ...],
        pydantic.Field(max_length=max_descriptions),
    ]

    @pydantic.model_validator(mode="after")
    def _validate_cutoff(self) -> typing.Self:
        n = (self.cutoff - self.start).days + 1
        if n < 1 or n % cutoff_interval_days:
            raise ValueError("Cutoff must fall on cadence")
        if (self.end - self.cutoff).days <= horizon_days:
            raise ValueError("Too few planned days remain")
        if len(self.days) != n or any(
            (day.date - self.start).days != i
            for i, day in enumerate(self.days)
        ):
            raise ValueError(
                "History must span start to cutoff"
            )
        spent = self.spent
        if (
            not math.isfinite(spent)
            or spent >= self.capital
        ):
            raise ValueError("Cutoff requires a balance")
        if self.rate <= 0 or self.limit <= 0:
            raise ValueError(
                "Daily rate and allocation must be positive"
            )
        return self

    @property
    def limit(self) -> float:
        """Return next three days' allocation in IDR."""
        left = (self.end - self.cutoff).days
        bal = self.capital - self.spent
        total = horizon_days * bal
        if math.isfinite(total):
            return total / left
        return (bal / left) * horizon_days

    @property
    def rate(self) -> float:
        """Return initial capital per planned day."""
        days = (self.end - self.start).days + 1
        return self.capital / days

    @property
    def spent(self) -> float:
        """Return cumulative costs through cutoff in IDR."""
        spent = 0.0
        for day in self.days:
            spent += day.labor + day.material + day.other
        return spent


class Manifest(pydantic.BaseModel):
    """Record model identity and alert policy."""

    model_config = pydantic.ConfigDict(
        extra="forbid", strict=True
    )

    schema_version: typing.Literal[3]
    version: typing.Annotated[
        str,
        pydantic.Field(
            pattern=r"^[A-Za-z0-9][A-Za-z0-9._+-]*$"
        ),
    ]
    model_sha256: typing.Annotated[
        str, pydantic.Field(pattern=r"^[a-f0-9]{64}$")
    ]
    policy: typing.Literal["forecast > allocation"] = (
        "forecast > allocation"
    )
