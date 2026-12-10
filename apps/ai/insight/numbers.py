import re
from collections.abc import Mapping
from decimal import Decimal

from insight.schemas import InsightSections

_WORD_UNITS = r"persen|ribu|jt|juta|miliar|triliun"
_NUMBER = re.compile(
    r"(?P<sign>(?<!\d)[+\-\u2212])?(?:Rp[ \t]*)?"
    r"(?P<amount>\d+(?:[.,]\d+)*)"
    r"(?:[^\S\r\n]*"
    rf"(?P<unit>%|(?:{_WORD_UNITS})\b))?",
    re.IGNORECASE,
)
_IDR_AMOUNT = re.compile(
    r"(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?"
)
_UNSUPPORTED_NOTATION = re.compile(
    r"\d(?:e[+\-]?|\s*/\s*)\d", re.IGNORECASE
)
_NON_QUANTITY = re.compile(
    r"\b(?:salah[ \t]+satu|satu[ \t]+per[ \t]+satu"
    r"|(?:ke[ \t]*[-\u2013\u2014][ \t]*"
    r"|(?:hari|minggu|bulan|tahun|periode|tahap)[ \t]+"
    r"ke[ \t]+)\d+)\b"
    rf"(?![.,]\d|[^\S\r\n]*(?:%|(?:{_WORD_UNITS})\b))",
    re.IGNORECASE,
)
_SPELLED_NUMBER = re.compile(
    r"\b(?:nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|"
    r"sembilan|sepuluh|sebelas|seratus|seribu|sejuta|"
    r"semiliar|setriliun|setengah|seperempat)\b",
    re.IGNORECASE,
)
_UNIT_EXPONENTS: dict[str, int] = {
    "%": -2,
    "persen": -2,
    "ribu": 3,
    "jt": 6,
    "juta": 6,
    "miliar": 9,
    "triliun": 12,
}
SECTION_FIELDS: dict[str, tuple[str, ...]] = {
    "periodSummary": (
        "period.total",
        "period.wage",
        "period.overtime",
        "period.material",
        "period.dailyAverage",
        "previousPeriodTotal",
        "dayIndex",
        "totalDays",
    ),
    "currentCondition": (
        "analysis.ratio",
        "initialCapital",
        "spentToDate",
        "remainingCash",
        "dayIndex",
        "totalDays",
    ),
    "safeLimit": ("analysis.safeDailyLimit",),
    "recommendations": (
        "analysis.safeDailyLimit",
        "period.wage",
        "period.overtime",
        "period.material",
        "remainingCash",
    ),
}


def field_numbers(
    data: Mapping[str, object], prefix: str = ""
) -> dict[str, Decimal]:
    amounts: dict[str, Decimal] = {}
    for key, value in data.items():
        path = f"{prefix}{key}"
        if isinstance(value, dict):
            amounts.update(field_numbers(value, f"{path}."))
        elif type(value) in (int, float):
            amounts[path] = Decimal(str(value))
    return amounts


def payload_numbers(
    data: Mapping[str, object],
) -> set[Decimal]:
    return set(field_numbers(data).values())


def numbers_match(
    text: str, payload: Mapping[str, object]
) -> bool:
    return (
        _first_rejection(text, payload_numbers(payload))
        is None
    )


def find_mismatch(
    sections: InsightSections, payload: Mapping[str, object]
) -> str | None:
    values = field_numbers(payload)
    for name, content in sections.model_dump().items():
        allowed = {
            values[path]
            for path in SECTION_FIELDS[name]
            if path in values
        }
        texts = (
            [content]
            if isinstance(content, str)
            else content
        )
        for text in texts:
            reason = _first_rejection(text, allowed)
            if reason is not None:
                return f"{name}: {reason}"
    return None


def _first_rejection(
    text: str, allowed: set[Decimal]
) -> str | None:
    if notation := _UNSUPPORTED_NOTATION.search(text):
        return f"unsupported notation {notation[0]}"
    quantities = _NON_QUANTITY.sub("\n", text)
    if spelled := _SPELLED_NUMBER.search(quantities):
        return f"spelled number {spelled[0]}"
    for match in _NUMBER.finditer(quantities):
        amount = match["amount"]
        shown = match[0].strip()
        if not _IDR_AMOUNT.fullmatch(amount):
            return f"malformed amount {shown}"
        sign = (
            "-" if match["sign"] in ("-", "\u2212") else ""
        )
        normalized = amount.replace(".", "").replace(
            ",", "."
        )
        exponent = _UNIT_EXPONENTS.get(
            (match["unit"] or "").lower(), 0
        )
        if (
            Decimal(f"{sign}{normalized}e{exponent}")
            not in allowed
        ):
            return f"unsupported value {shown}"
    return None
