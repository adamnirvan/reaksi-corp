import re
from collections.abc import Mapping
from decimal import Decimal

NUMBER = re.compile(
    r"(?P<sign>(?<!\d)[+\-\u2212])?(?:Rp[ \t]*)?"
    r"(?P<amount>\d+(?:[.,]\d+)*)"
    r"(?:[^\S\r\n]*(?P<unit>%|(?:persen|ribu|juta|miliar|triliun)\b))?",
    re.IGNORECASE,
)
INDONESIAN_AMOUNT = re.compile(
    r"(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?"
)
UNSUPPORTED_NOTATION = re.compile(
    r"\d(?:e[+\-]?|\s*/\s*)\d", re.IGNORECASE
)
SPELLED_NUMBER = re.compile(
    r"\b(?:nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|"
    r"sepuluh|sebelas|seratus|seribu|sejuta|semiliar|setriliun|setengah|seperempat)\b",
    re.IGNORECASE,
)
EXPONENTS = {
    "%": -2,
    "persen": -2,
    "ribu": 3,
    "juta": 6,
    "miliar": 9,
    "triliun": 12,
}


def payload_numbers(
    data: Mapping[str, object],
) -> set[Decimal]:
    result = set()
    for value in data.values():
        if isinstance(value, dict):
            result.update(payload_numbers(value))
        elif type(value) in (int, float):
            result.add(Decimal(str(value)))
    return result


def numbers_match(
    text: str, payload: Mapping[str, object]
) -> bool:
    if SPELLED_NUMBER.search(
        text
    ) or UNSUPPORTED_NOTATION.search(text):
        return False
    allowed = payload_numbers(payload)
    for match in NUMBER.finditer(text):
        amount = match["amount"]
        if not INDONESIAN_AMOUNT.fullmatch(amount):
            return False
        sign = (
            "-" if match["sign"] in ("-", "\u2212") else ""
        )
        normalized = amount.replace(".", "").replace(
            ",", "."
        )
        exponent = EXPONENTS.get(
            (match["unit"] or "").lower(), 0
        )
        if (
            Decimal(f"{sign}{normalized}e{exponent}")
            not in allowed
        ):
            return False
    return True
