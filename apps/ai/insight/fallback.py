from decimal import Decimal

from insight.schemas import (
    InsightRequest,
    InsightSections,
    Money,
)

WARNINGS = {
    "PROJECTED_OVERBUDGET": (
        "Proyeksi biaya melebihi modal awal."
    ),
    "NEAR_BUDGET_LIMIT": (
        "Proyeksi biaya mendekati modal awal."
    ),
    "DAILY_ABOVE_SAFE_LIMIT": (
        "Biaya hari ini melebihi batas aman harian."
    ),
    "CASH_DEPLETED": "Modal awal sudah habis.",
    "RETENTION_EXCEEDED": (
        "Klaim perawatan melebihi plafon retensi."
    ),
}
CONDITIONS = {
    "AMAN": "Kondisi proyek aman.",
    "WASPADA": "Pengeluaran perlu diawasi lebih ketat.",
    "BAHAYA": "Pengeluaran perlu segera dikendalikan.",
}
RECOMMENDATIONS = {
    "AMAN": "Terus pantau pengeluaran setiap hari.",
    "WASPADA": (
        "Tinjau biaya lembur dan pembelian bahan"
        " sebelum menyetujuinya."
    ),
    "BAHAYA": (
        "Tunda belanja yang bisa ditunda."
        " Dahulukan kebutuhan utama proyek."
    ),
}


def rupiah(value: Money) -> str:
    whole, separator, fraction = format(
        Decimal(str(value)), ",f"
    ).partition(".")
    fraction = fraction.rstrip("0") if separator else ""
    amount = whole.replace(",", ".")
    if fraction:
        amount += f",{fraction}"
    return (
        f"-Rp{amount[1:]}"
        if amount.startswith("-")
        else f"Rp{amount}"
    )


def fallback_sections(
    payload: InsightRequest,
) -> InsightSections:
    analysis = payload.analysis
    period_summary = (
        "Pengeluaran periode ini "
        f"{rupiah(payload.period.total)}."
    )
    previous_total = payload.previousPeriodTotal
    if previous_total is not None:
        if payload.period.total > previous_total:
            period_summary += (
                " Pengeluaran naik dibanding"
                " periode sebelumnya."
            )
        elif payload.period.total < previous_total:
            period_summary += (
                " Pengeluaran turun dibanding"
                " periode sebelumnya."
            )
        else:
            period_summary += (
                " Pengeluaran sama dengan"
                " periode sebelumnya."
            )

    current_condition = " ".join(
        [CONDITIONS[analysis.status]]
        + [
            WARNINGS[code]
            for code in dict.fromkeys(analysis.warningCodes)
        ]
    )
    safe_limit = "Batas aman harian tidak tersedia."
    if analysis.safeDailyLimit is not None:
        safe_limit = (
            "Batas aman harian "
            f"{rupiah(analysis.safeDailyLimit)}."
        )

    return InsightSections(
        periodSummary=period_summary,
        currentCondition=current_condition,
        safeLimit=safe_limit,
        recommendations=[RECOMMENDATIONS[analysis.status]],
    )
