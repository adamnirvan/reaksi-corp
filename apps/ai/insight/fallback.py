from decimal import Decimal

from common import Money
from insight import schemas, wording


def rupiah(value: Money) -> str:
    whole, _, fraction = format(
        Decimal(str(value)), ",f"
    ).partition(".")
    fraction = fraction.rstrip("0")
    amount = whole.replace(",", ".")
    if fraction:
        amount += f",{fraction}"
    return (
        f"-Rp{amount[1:]}"
        if amount.startswith("-")
        else f"Rp{amount}"
    )


def fallback_sections(
    payload: schemas.InsightRequest,
) -> schemas.InsightSections:
    analysis = payload.analysis
    total = payload.period.total
    period_summary = (
        f"Pengeluaran periode ini {rupiah(total)}."
    )
    previous_total = payload.previousPeriodTotal
    if previous_total is not None:
        direction = (total > previous_total) - (
            total < previous_total
        )
        period_summary += f" {wording.trends[direction]}"

    current_condition = " ".join(
        [wording.conditions[analysis.status]]
        + [
            wording.warnings[code]
            for code in dict.fromkeys(analysis.warningCodes)
        ]
    )
    safe_limit = "Batas aman harian tidak tersedia."
    if analysis.safeDailyLimit is not None:
        safe_limit = (
            "Batas aman harian "
            f"{rupiah(analysis.safeDailyLimit)}."
        )

    return schemas.InsightSections(
        periodSummary=period_summary,
        currentCondition=current_condition,
        safeLimit=safe_limit,
        recommendations=[
            wording.recommendations[analysis.status]
        ],
    )
