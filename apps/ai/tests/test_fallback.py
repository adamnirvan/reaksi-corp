from __future__ import annotations

from typing import TYPE_CHECKING

import pytest
from hypothesis import given
from hypothesis import strategies as st

from insight.fallback import fallback_sections, rupiah
from insight.numbers import numbers_match
from insight.schemas import InsightRequest
from tests.conftest import payload_for

if TYPE_CHECKING:
    from insight.schemas import Status


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (0, "Rp0"),
        (1_234_567, "Rp1.234.567"),
        (1_234.5, "Rp1.234,5"),
        (-1_234.05, "-Rp1.234,05"),
    ],
)
def test_rupiah_localized_amount(
    value: int | float, expected: str
) -> None:
    assert rupiah(value) == expected


@given(st.integers(min_value=-(10**10), max_value=10**10))
def test_rupiah_signed_cents_round_trip(cents: int) -> None:
    amount = cents / 100
    assert numbers_match(rupiah(amount), {"total": amount})


@pytest.mark.parametrize(
    ("status", "recommendation"),
    [
        ("AMAN", "Terus pantau pengeluaran setiap hari."),
        (
            "WASPADA",
            "Tinjau biaya lembur dan pembelian bahan"
            " sebelum menyetujuinya.",
        ),
        (
            "BAHAYA",
            "Tunda belanja yang bisa ditunda."
            " Dahulukan kebutuhan utama proyek.",
        ),
    ],
)
def test_fallback_sections_recommendation(
    status: Status, recommendation: str
) -> None:
    payload = InsightRequest.model_validate(
        payload_for(status)
    )
    sections = fallback_sections(payload)
    assert sections.recommendations == [recommendation]


def test_fallback_sections_repeated_warnings() -> None:
    data = payload_for("BAHAYA")
    data["analysis"]["warningCodes"] = [
        "CASH_DEPLETED",
        "RETENTION_EXCEEDED",
        "CASH_DEPLETED",
    ]
    payload = InsightRequest.model_validate(data)

    sections = fallback_sections(payload)

    assert sections.currentCondition == (
        "Pengeluaran perlu segera dikendalikan. "
        "Modal awal sudah habis. "
        "Klaim perawatan melebihi plafon retensi."
    )
