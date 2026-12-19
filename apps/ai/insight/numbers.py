import collections.abc
import decimal
import re

import pydantic

_word_units = r"persen|ribu|jt|juta|miliar|triliun"
_number = re.compile(
    r"(?P<sign>(?<!\d)[+\-\u2212])?(?:Rp[ \t]*)?"
    r"(?P<amount>\d+(?:[.,]\d+)*)"
    r"(?:[^\S\r\n]*"
    rf"(?P<unit>%|(?:{_word_units})\b))?",
    re.IGNORECASE,
)
_idr_amount = re.compile(
    r"(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?"
)
_unsupported_notation = re.compile(
    r"\d(?:e[+\-]?|\s*/\s*)\d", re.IGNORECASE
)
_non_quantity = re.compile(
    r"\b(?:salah[ \t]+satu|satu[ \t]+per[ \t]+satu"
    r"|(?:ke[ \t]*[-\u2013\u2014][ \t]*"
    r"|(?:hari|minggu|bulan|tahun|periode|tahap)[ \t]+"
    r"ke[ \t]+)\d+)\b"
    rf"(?![.,]\d|[^\S\r\n]*(?:%|(?:{_word_units})\b))",
    re.IGNORECASE,
)
_spelled_number = re.compile(
    r"\b(?:nol|satu|dua|tiga|empat|lima|enam|tujuh|delapan|"
    r"sembilan|sepuluh|sebelas|seratus|seribu|sejuta|"
    r"semiliar|setriliun|setengah|seperempat)\b",
    re.IGNORECASE,
)
_unit_exponents: dict[str, int] = {
    "%": -2,
    "persen": -2,
    "ribu": 3,
    "jt": 6,
    "juta": 6,
    "miliar": 9,
    "triliun": 12,
}


def field_numbers(
    data: collections.abc.Mapping[str, object],
    prefix: str = "",
) -> dict[str, decimal.Decimal]:
    amounts: dict[str, decimal.Decimal] = {}
    for key, value in data.items():
        path = f"{prefix}{key}"
        if isinstance(value, dict):
            amounts.update(field_numbers(value, f"{path}."))
        elif type(value) in (int, float):
            amounts[path] = decimal.Decimal(str(value))
    return amounts


def numbers_match(
    text: str, payload: collections.abc.Mapping[str, object]
) -> bool:
    allowed = set(field_numbers(payload).values())
    return _first_rejection(text, allowed) is None


def find_mismatch(
    sections: pydantic.BaseModel,
    payload: collections.abc.Mapping[str, object],
    section_fields: collections.abc.Mapping[
        str, tuple[str, ...]
    ],
) -> str | None:
    values = field_numbers(payload)
    for section, content in sections.model_dump().items():
        allowed = {
            values[path]
            for path in section_fields[section]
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
                return f"{section}: {reason}"
    return None


def _first_rejection(
    text: str, allowed: set[decimal.Decimal]
) -> str | None:
    if notation := _unsupported_notation.search(text):
        return f"unsupported notation {notation[0]}"
    quantities = _non_quantity.sub("\n", text)
    if spelled := _spelled_number.search(quantities):
        return f"spelled number {spelled[0]}"
    for match in _number.finditer(quantities):
        amount = match["amount"]
        shown = match[0].strip()
        if not _idr_amount.fullmatch(amount):
            return f"malformed amount {shown}"
        sign = (
            "-" if match["sign"] in ("-", "\u2212") else ""
        )
        normalized = amount.replace(".", "").replace(
            ",", "."
        )
        exponent = _unit_exponents.get(
            (match["unit"] or "").lower(), 0
        )
        value = decimal.Decimal(
            f"{sign}{normalized}e{exponent}"
        )
        if value not in allowed:
            return f"unsupported value {shown}"
    return None
