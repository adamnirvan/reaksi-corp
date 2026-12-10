import pytest

from insight.numbers import numbers_match


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Rp1.750.000, Rp1,75 juta, 0,99 dan 87%.", True),
        ("-Rp1.750.000", False),
        ("Rp1.75.000", False),
        ("1,7500001 juta", False),
        ("1750000%", False),
        ("9", False),
        ("tiga", False),
        ("Naik ke 7.", False),
        ("Naik ke 1,75 jt.", True),
        ("Biaya per hari ke 7 jt.", False),
        ("Satu per satu juta.", False),
    ],
)
def test_numbers_match_indonesian_notation(
    text: str, expected: bool
) -> None:
    payload = {
        "analysis": {"ratio": 0.87, "limit": 1_750_000},
        "score": 0.99,
        "id": "9",
    }
    assert numbers_match(text, payload) is expected


@pytest.mark.parametrize(
    "text",
    [
        "Hari ke-7, biaya Rp12.",
        "Hari ke 7, biaya Rp12.",
        "Hari ke\u20137, biaya Rp12.",
        "Salah satu biaya mencapai Rp12.",
        "Tinjau satu per satu biaya senilai Rp12.",
    ],
)
def test_numbers_match_with_ordinals_and_quantifiers(
    text: str,
) -> None:
    assert numbers_match(text, {"total": 12})
    assert not numbers_match(text, {"total": 9})


@pytest.mark.parametrize(
    "text", ["Rp7 jt", "Rp 7 jt", "Rp7jt", "7 juta"]
)
def test_numbers_match_short_currency(text: str) -> None:
    assert numbers_match(text, {"total": 7_000_000})


@pytest.mark.parametrize(
    "text", ["Rp7 jt", "Rp 7 jt", "Rp7jt", "7 juta"]
)
def test_numbers_match_short_currency_unscaled(
    text: str,
) -> None:
    assert not numbers_match(text, {"total": 7})
