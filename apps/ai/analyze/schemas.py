"""Pydantic schemas for daily spending analysis."""

from __future__ import annotations

import typing

import pydantic

from analyze.analysis import (  # noqa: TC001
    AnalysisStatus,
    ModelStatus,
    WarningCode,
)
from common import (
    ContractModel,
    Day,
    NonBlank,
    NonnegativeMoney,
    PositiveMoney,
)


class DailyCostItem(ContractModel):
    """One day's spending record."""

    hari: Day
    upah: NonnegativeMoney | None = None
    lembur: NonnegativeMoney | None = None
    material: NonnegativeMoney | None = None
    total: NonnegativeMoney | None = None

    @pydantic.model_validator(mode="after")
    def _validate_amounts(self) -> typing.Self:
        parts = (self.upah, self.lembur, self.material)
        has_parts = any(p is not None for p in parts)
        if not has_parts and self.total is None:
            raise ValueError(
                "total or cost breakdown is required"
            )
        if has_parts:
            subtotal = sum(p or 0 for p in parts)
            if (
                self.total is not None
                and self.total != subtotal
            ):
                raise ValueError(
                    "total must equal upah + lembur + "
                    "material"
                )
        return self

    def resolved_total(self) -> int | float:
        """Return validated daily total."""
        if self.total is not None:
            return self.total
        return (
            (self.upah or 0)
            + (self.lembur or 0)
            + (self.material or 0)
        )


class AnalyzeRequest(ContractModel):
    """Request payload for daily spending analysis."""

    project_id: NonBlank
    modal_awal: PositiveMoney
    durasi_hari: Day
    hari_ke: int = pydantic.Field(ge=0)
    biaya_harian: list[DailyCostItem]

    @pydantic.model_validator(mode="after")
    def _validate_history(self) -> typing.Self:
        if self.hari_ke > self.durasi_hari:
            raise ValueError(
                "hari_ke cannot exceed durasi_hari"
            )
        if self.hari_ke == 0:
            if self.biaya_harian:
                raise ValueError(
                    "biaya_harian must be empty when "
                    "hari_ke is 0"
                )
            return self

        seen: set[int] = set()
        for item in self.biaya_harian:
            if item.hari > self.durasi_hari:
                raise ValueError(
                    "hari cannot exceed durasi_hari"
                )
            if item.hari > self.hari_ke:
                raise ValueError(
                    "future hari cannot exceed hari_ke"
                )
            if item.hari in seen:
                raise ValueError("duplicate hari")
            seen.add(item.hari)

        expected = set(range(1, self.hari_ke + 1))
        if seen != expected:
            raise ValueError(
                "biaya_harian must cover days 1 to hari_ke"
            )
        return self

    def ordered_totals(self) -> list[int | float]:
        """Return daily totals ordered by hari."""
        ordered = sorted(
            self.biaya_harian,
            key=lambda item: item.hari,
        )
        return [item.resolved_total() for item in ordered]


class AnalyzeResponse(ContractModel):
    """Response payload for daily spending analysis."""

    project_id: str
    hari_ke: int
    total_pengeluaran: int | None
    sisa_kas: int | None
    sisa_hari: int | None
    burn_rate: int | None
    proyeksi_biaya_akhir: int | None
    proyeksi_kelebihan: int | None
    batas_aman_harian: int | None
    rasio_proyeksi: float | None
    status: AnalysisStatus
    overbudget: bool | None
    kode_peringatan: WarningCode | None
    skor_risiko: float | None = None
    status_model: ModelStatus
