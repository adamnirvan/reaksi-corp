"""Pure deterministic daily spending analysis."""

from __future__ import annotations

import dataclasses
import fractions
import typing

type AnalysisStatus = typing.Literal[
    "Aman",
    "Waspada",
    "Bahaya",
    "Belum ada data",
]
type WarningCode = typing.Literal[
    "PROYEKSI_MENDEKATI_MODAL",
    "PROYEKSI_MELEBIHI_MODAL",
]
type ModelStatus = typing.Literal[
    "belum_tersedia",
    "dilewati",
]

_WARN_NEAR_THRESHOLD = fractions.Fraction(9, 10)
_WARN_OVER_THRESHOLD = fractions.Fraction(1, 1)


@dataclasses.dataclass(frozen=True, slots=True)
class AnalysisResult:
    """Rounded deterministic analysis output."""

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
    skor_risiko: None = None
    status_model: ModelStatus = "belum_tersedia"


def _to_fraction(value: int | float) -> fractions.Fraction:
    return fractions.Fraction(value)


def calculate_analysis(
    *,
    modal_awal: int | float,
    durasi_hari: int,
    hari_ke: int,
    totals_berurutan: list[int | float],
) -> AnalysisResult:
    """Compute daily spending projection cleanly."""
    if hari_ke == 0:
        return AnalysisResult(
            total_pengeluaran=None,
            sisa_kas=None,
            sisa_hari=None,
            burn_rate=None,
            proyeksi_biaya_akhir=None,
            proyeksi_kelebihan=None,
            batas_aman_harian=None,
            rasio_proyeksi=None,
            status="Belum ada data",
            overbudget=None,
            kode_peringatan=None,
            skor_risiko=None,
            status_model="dilewati",
        )

    modal = _to_fraction(modal_awal)
    costs = [_to_fraction(v) for v in totals_berurutan]
    total_pengeluaran = sum(costs, fractions.Fraction(0))
    sisa_kas = modal - total_pengeluaran
    sisa_hari = durasi_hari - hari_ke

    window = costs[-min(3, hari_ke) :]
    burn_rate = sum(window, fractions.Fraction(0)) / len(
        window
    )

    if sisa_hari == 0:
        proyeksi_biaya_akhir = total_pengeluaran
        batas_aman_harian: int | None = None
    else:
        proyeksi_biaya_akhir = (
            total_pengeluaran + burn_rate * sisa_hari
        )
        safe_cash = max(fractions.Fraction(0), sisa_kas)
        batas_aman_harian = int(safe_cash // sisa_hari)

    rasio_proyeksi = proyeksi_biaya_akhir / modal
    proyeksi_kelebihan = max(
        fractions.Fraction(0),
        proyeksi_biaya_akhir - modal,
    )
    overbudget = proyeksi_biaya_akhir > modal

    if rasio_proyeksi < _WARN_NEAR_THRESHOLD:
        status: AnalysisStatus = "Aman"
        kode_peringatan: WarningCode | None = None
    elif rasio_proyeksi <= _WARN_OVER_THRESHOLD:
        status = "Waspada"
        kode_peringatan = "PROYEKSI_MENDEKATI_MODAL"
    else:
        status = "Bahaya"
        kode_peringatan = "PROYEKSI_MELEBIHI_MODAL"

    return AnalysisResult(
        total_pengeluaran=round(total_pengeluaran),
        sisa_kas=round(sisa_kas),
        sisa_hari=sisa_hari,
        burn_rate=round(burn_rate),
        proyeksi_biaya_akhir=round(proyeksi_biaya_akhir),
        proyeksi_kelebihan=round(proyeksi_kelebihan),
        batas_aman_harian=batas_aman_harian,
        rasio_proyeksi=float(round(rasio_proyeksi, 4)),
        status=status,
        overbudget=overbudget,
        kode_peringatan=kode_peringatan,
        skor_risiko=None,
        status_model="belum_tersedia",
    )
