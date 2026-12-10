from decimal import Decimal

from hypothesis import given, settings
from hypothesis import strategies as st

from insight.numbers import numbers_match

EXAMPLES = 300
MAX_RUPIAH = 10**13


def indonesian(amount: int) -> str:
    return f"{amount:,}".replace(",", ".")


@settings(max_examples=EXAMPLES, deadline=None)
@given(st.integers(min_value=0, max_value=MAX_RUPIAH))
def test_rupiah_round_trip(amount: int):
    text = f"Biaya Rp{indonesian(amount)} hari ini."
    assert numbers_match(text, {"x": amount})
    assert not numbers_match(text, {"x": amount + 1})


@settings(max_examples=EXAMPLES, deadline=None)
@given(
    st.integers(min_value=0, max_value=99999),
    st.integers(min_value=1, max_value=99),
)
def test_decimal_comma(whole: int, cents: int):
    value = float(f"{whole}.{cents:02d}")
    assert numbers_match(
        f"Rasio {whole},{cents:02d}.", {"x": value}
    )


@settings(max_examples=EXAMPLES, deadline=None)
@given(st.integers(min_value=0, max_value=1000))
def test_percent(percent: int):
    assert numbers_match(
        f"Naik {percent}%.", {"x": percent / 100}
    )
    assert not numbers_match(
        f"Naik {percent + 1}%.", {"x": percent / 100}
    )


@settings(max_examples=EXAMPLES, deadline=None)
@given(
    st.integers(min_value=1, max_value=9999),
    st.integers(min_value=0, max_value=99),
)
def test_juta(whole: int, cents: int):
    text = (
        f"{whole},{cents:02d} juta"
        if cents
        else f"{whole} juta"
    )
    expected = int(
        Decimal(f"{whole}.{cents:02d}") * 1_000_000
    )
    assert numbers_match(
        f"Sekitar {text}.", {"x": expected}
    )
