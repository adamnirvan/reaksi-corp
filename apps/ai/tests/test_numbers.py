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
    ],
)
def test_number_normalization(text: str, expected: bool):
    payload = {
        "analysis": {"ratio": 0.87, "limit": 1_750_000},
        "score": 0.99,
        "id": "9",
    }
    assert numbers_match(text, payload) is expected
