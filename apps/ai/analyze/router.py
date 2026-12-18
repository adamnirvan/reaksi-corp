"""HTTP endpoint for daily spending analysis."""

from __future__ import annotations

from fastapi import APIRouter

from analyze.analysis import calculate_analysis
from analyze.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
)
from common import ErrorResponse

router = APIRouter(prefix="/v1", tags=["analyze"])


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    summary="Analyze daily project spending",
    description=(
        "Computes deterministic project spending "
        "projections, safe daily spending limit, budget "
        "status, overbudget flag, and warning code from "
        "day 1 through hari_ke."
    ),
    responses={
        400: {
            "model": ErrorResponse,
            "description": (
                "Server cannot read request body."
            ),
        },
        413: {
            "model": ErrorResponse,
            "description": (
                "Request body is larger than 16 KiB."
            ),
        },
        422: {
            "model": ErrorResponse,
            "description": (
                "Request is invalid. `field` names first "
                "problem field."
            ),
        },
    },
)
async def analyze(
    payload: AnalyzeRequest,
) -> AnalyzeResponse:
    """Run deterministic daily spending analysis."""
    result = calculate_analysis(
        modal_awal=payload.modal_awal,
        durasi_hari=payload.durasi_hari,
        hari_ke=payload.hari_ke,
        totals_berurutan=payload.ordered_totals(),
    )
    return AnalyzeResponse(
        project_id=payload.project_id,
        hari_ke=payload.hari_ke,
        total_pengeluaran=result.total_pengeluaran,
        sisa_kas=result.sisa_kas,
        sisa_hari=result.sisa_hari,
        burn_rate=result.burn_rate,
        proyeksi_biaya_akhir=result.proyeksi_biaya_akhir,
        proyeksi_kelebihan=result.proyeksi_kelebihan,
        batas_aman_harian=result.batas_aman_harian,
        rasio_proyeksi=result.rasio_proyeksi,
        status=result.status,
        overbudget=result.overbudget,
        kode_peringatan=result.kode_peringatan,
        skor_risiko=result.skor_risiko,
        status_model=result.status_model,
    )
