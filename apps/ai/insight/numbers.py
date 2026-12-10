import re
from collections.abc import Mapping
from decimal import Decimal

_WORD_UNITS = r"persen|ribu|jt|juta|miliar|triliun"
_NUMBER = re.compile(
    r"(?P<sign>(?<!\d)[+\-\u2212])?(?:Rp[ \t]*)?"
    r"(?P<amount>\d+(?:[.,]\d+)*)"
    r"(?:[^\S\r\n]*"
    rf"(?P<unit>%|(?:{_WORD_UNITS})\b))?",
    re.IGNORECASE,
)
_INDONESIAN_AMOUNT = re.compile(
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


def payload_numbers(
    data: Mapping[str, object],
) -> set[Decimal]:
    amounts: set[Decimal] = set()
    for value in data.values():
        if isinstance(value, dict):
            amounts.update(payload_numbers(value))
        elif type(value) in (int, float):
            amounts.add(Decimal(str(value)))
    return amounts


def numbers_match(
    text: str, payload: Mapping[str, object]
) -> bool:
    if _UNSUPPORTED_NOTATION.search(text):
        return False
    quantities = _NON_QUANTITY.sub("\n", text)
    if _SPELLED_NUMBER.search(quantities):
        return False
    allowed = payload_numbers(payload)
    for match in _NUMBER.finditer(quantities):
        amount = match["amount"]
        if not _INDONESIAN_AMOUNT.fullmatch(amount):
            return False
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
            return False
    return True
