from decimal import Decimal

from insight.schemas import (
    InsightRequest,
    InsightSections,
    Money,
)
from insight.wording import (
    CONDITIONS,
    RECOMMENDATIONS,
    TRENDS,
    WARNINGS,
)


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
        direction = (
            payload.period.total > previous_total
        ) - (payload.period.total < previous_total)
        period_summary += f" {TRENDS[direction]}"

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
