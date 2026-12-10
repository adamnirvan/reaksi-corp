from decimal import Decimal

from hypothesis import given, settings
from hypothesis import strategies as st

from insight.numbers import numbers_match

_MAX_EXAMPLES = 300
_MAX_RUPIAH = 10**13


def _group_rupiah(amount: int) -> str:
    return f"{amount:,}".replace(",", ".")


@settings(max_examples=_MAX_EXAMPLES, deadline=None)
@given(st.integers(min_value=0, max_value=_MAX_RUPIAH))
def test_numbers_match_grouped_rupiah(amount: int) -> None:
    text = f"Biaya Rp{_group_rupiah(amount)} hari ini."
    assert numbers_match(text, {"total": amount})
    assert not numbers_match(text, {"total": amount + 1})


@settings(max_examples=_MAX_EXAMPLES, deadline=None)
@given(
    st.integers(min_value=0, max_value=99999),
    st.integers(min_value=1, max_value=99),
)
def test_numbers_match_decimal_comma(
    whole: int, cents: int
) -> None:
    value = float(f"{whole}.{cents:02d}")
    assert numbers_match(
        f"Rasio {whole},{cents:02d}.", {"ratio": value}
    )


@settings(max_examples=_MAX_EXAMPLES, deadline=None)
@given(st.integers(min_value=0, max_value=1000))
def test_numbers_match_percent(percent: int) -> None:
    assert numbers_match(
        f"Naik {percent}%.", {"ratio": percent / 100}
    )
    assert not numbers_match(
        f"Naik {percent + 1}%.", {"ratio": percent / 100}
    )


@settings(max_examples=_MAX_EXAMPLES, deadline=None)
@given(
    st.integers(min_value=1, max_value=9999),
    st.integers(min_value=0, max_value=99),
)
def test_numbers_match_millions(
    whole: int, cents: int
) -> None:
    text = (
        f"{whole},{cents:02d} juta"
        if cents
        else f"{whole} juta"
    )
    expected = int(
        Decimal(f"{whole}.{cents:02d}") * 1_000_000
    )
    assert numbers_match(
        f"Sekitar {text}.", {"total": expected}
    )
