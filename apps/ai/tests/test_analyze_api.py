"""Unit and API tests for daily spending analysis."""

from __future__ import annotations

import fastapi.testclient as testclient
import pytest

import main
from analyze.analysis import calculate_analysis


def test_day_1_safe() -> None:
    """Day 1 with 2M on 75M/30d is Aman (0.80)."""
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=1,
        totals_berurutan=[2_000_000],
    )
    assert res.rasio_proyeksi == 0.8
    assert res.status == "Aman"
    assert res.overbudget is False
    assert res.kode_peringatan is None


def test_day_1_danger() -> None:
    """Day 1 with 4M on 75M/30d is Bahaya (1.60)."""
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=1,
        totals_berurutan=[4_000_000],
    )
    assert res.rasio_proyeksi == 1.6
    assert res.status == "Bahaya"
    assert res.overbudget is True
    assert res.kode_peringatan == "PROYEKSI_MELEBIHI_MODAL"


def test_day_2_uses_all_available_days() -> None:
    """Day 2 averages both available days."""
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=2,
        totals_berurutan=[2_000_000, 1_000_000],
    )
    assert res.burn_rate == 1_500_000
    assert res.proyeksi_biaya_akhir == 45_000_000
    assert res.status == "Aman"


def test_day_3_safe() -> None:
    """Day 3 with 2M, 300k, 800k gives 0.41 Aman."""
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=3,
        totals_berurutan=[2_000_000, 300_000, 800_000],
    )
    assert round(res.rasio_proyeksi or 0.0, 2) == 0.41
    assert res.status == "Aman"


def test_day_10_warning() -> None:
    """Day 10 with 24M total and 2.5M last 3d is Waspada."""
    # First 7 days sum to 16.5M, last 3 days 2.5M each = 24M
    first_7 = [2_500_000] * 6 + [1_500_000]
    last_3 = [2_500_000, 2_500_000, 2_500_000]
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=10,
        totals_berurutan=first_7 + last_3,
    )
    assert round(res.rasio_proyeksi or 0.0, 2) == 0.99
    assert res.status == "Waspada"
    assert res.overbudget is False
    assert res.kode_peringatan == "PROYEKSI_MENDEKATI_MODAL"


def test_proposal_example_api() -> None:
    """Proposal day-10 JSON matches expected response."""
    payload = {
        "project_id": "PRJ-001",
        "modal_awal": 75_000_000,
        "durasi_hari": 30,
        "hari_ke": 10,
        "biaya_harian": [
            {"hari": 1, "total": 3_900_000},
            {"hari": 2, "total": 3_900_000},
            {"hari": 3, "total": 3_900_000},
            {"hari": 4, "total": 3_900_000},
            {"hari": 5, "total": 3_900_000},
            {"hari": 6, "total": 3_900_000},
            {"hari": 7, "total": 3_900_000},
            {"hari": 8, "total": 4_500_000},
            {"hari": 9, "total": 4_000_000},
            {"hari": 10, "total": 4_200_000},
        ],
    }
    with testclient.TestClient(main.app) as client:
        res = client.post("/v1/analyze", json=payload)
    assert res.status_code == 200
    assert res.json() == {
        "project_id": "PRJ-001",
        "hari_ke": 10,
        "total_pengeluaran": 40_000_000,
        "sisa_kas": 35_000_000,
        "sisa_hari": 20,
        "burn_rate": 4_233_333,
        "proyeksi_biaya_akhir": 124_666_667,
        "proyeksi_kelebihan": 49_666_667,
        "batas_aman_harian": 1_750_000,
        "rasio_proyeksi": 1.6622,
        "status": "Bahaya",
        "overbudget": True,
        "kode_peringatan": "PROYEKSI_MELEBIHI_MODAL",
        "skor_risiko": None,
        "status_model": "belum_tersedia",
    }


@pytest.mark.parametrize(
    "daily",
    [2_250_000, 2_500_000],
)
def test_exact_status_boundaries(daily: int) -> None:
    """Exact ratios 0.90 and 1.00 are Waspada, not over."""
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=1,
        totals_berurutan=[daily],
    )
    assert res.status == "Waspada"
    assert res.overbudget is False
    assert res.kode_peringatan == "PROYEKSI_MENDEKATI_MODAL"


def test_one_rupiah_over_capital_is_danger() -> None:
    """1 rupiah over modal is Bahaya even if ratio 1.0."""
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=30,
        totals_berurutan=[2_500_000] * 29 + [2_500_001],
    )
    assert res.rasio_proyeksi == 1.0
    assert res.status == "Bahaya"
    assert res.overbudget is True
    assert res.kode_peringatan == "PROYEKSI_MELEBIHI_MODAL"


def test_last_day_exact_capital() -> None:
    """Last day equal to modal is Waspada, limit None."""
    res = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=30,
        totals_berurutan=[2_500_000] * 30,
    )
    assert res.sisa_hari == 0
    assert res.batas_aman_harian is None
    assert res.status == "Waspada"
    assert res.overbudget is False


def test_revision_clears_warning() -> None:
    """Revising from Bahaya to Aman clears warning code."""
    danger = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=1,
        totals_berurutan=[4_000_000],
    )
    assert danger.kode_peringatan == (
        "PROYEKSI_MELEBIHI_MODAL"
    )
    safe = calculate_analysis(
        modal_awal=75_000_000,
        durasi_hari=30,
        hari_ke=1,
        totals_berurutan=[2_000_000],
    )
    assert safe.status == "Aman"
    assert safe.kode_peringatan is None


def test_empty_history_day_zero() -> None:
    """Day 0 with empty list returns 200 and skips model."""
    payload = {
        "project_id": "PRJ-002",
        "modal_awal": 75_000_000,
        "durasi_hari": 30,
        "hari_ke": 0,
        "biaya_harian": [],
    }
    with testclient.TestClient(main.app) as client:
        res = client.post("/v1/analyze", json=payload)
    assert res.status_code == 200
    assert res.json() == {
        "project_id": "PRJ-002",
        "hari_ke": 0,
        "total_pengeluaran": None,
        "sisa_kas": None,
        "sisa_hari": None,
        "burn_rate": None,
        "proyeksi_biaya_akhir": None,
        "proyeksi_kelebihan": None,
        "batas_aman_harian": None,
        "rasio_proyeksi": None,
        "status": "Belum ada data",
        "overbudget": None,
        "kode_peringatan": None,
        "skor_risiko": None,
        "status_model": "dilewati",
    }


def test_all_zero_and_negative_cash() -> None:
    """Zero spend is Aman; negative cash clamps limit."""
    zero = calculate_analysis(
        modal_awal=10_000_000,
        durasi_hari=10,
        hari_ke=2,
        totals_berurutan=[0, 0],
    )
    assert zero.status == "Aman"
    assert zero.batas_aman_harian == 1_250_000

    deficit = calculate_analysis(
        modal_awal=10_000_000,
        durasi_hari=10,
        hari_ke=2,
        totals_berurutan=[6_000_000, 6_000_000],
    )
    assert deficit.sisa_kas == -2_000_000
    assert deficit.batas_aman_harian == 0
    assert deficit.status == "Bahaya"


def test_unordered_days_and_breakdown() -> None:
    """Out-of-order days sort cleanly and sum parts."""
    payload = {
        "project_id": "PRJ-003",
        "modal_awal": 30_000_000,
        "durasi_hari": 10,
        "hari_ke": 2,
        "biaya_harian": [
            {
                "hari": 2,
                "upah": 1_000_000,
                "lembur": 200_000,
                "material": 800_000,
            },
            {"hari": 1, "total": 1_000_000},
        ],
    }
    with testclient.TestClient(main.app) as client:
        res = client.post("/v1/analyze", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["total_pengeluaran"] == 3_000_000
    assert body["burn_rate"] == 1_500_000


@pytest.mark.parametrize(
    "payload",
    [
        {
            "project_id": "   ",
            "modal_awal": 1000,
            "durasi_hari": 10,
            "hari_ke": 1,
            "biaya_harian": [{"hari": 1, "total": 100}],
        },
        {
            "project_id": "P",
            "modal_awal": 0,
            "durasi_hari": 10,
            "hari_ke": 1,
            "biaya_harian": [{"hari": 1, "total": 100}],
        },
        {
            "project_id": "P",
            "modal_awal": 1000,
            "durasi_hari": 0,
            "hari_ke": 0,
            "biaya_harian": [],
        },
        {
            "project_id": "P",
            "modal_awal": 1000,
            "durasi_hari": 10,
            "hari_ke": 1,
            "biaya_harian": [{"hari": 1, "total": -1}],
        },
        {
            "project_id": "P",
            "modal_awal": 1000,
            "durasi_hari": 10,
            "hari_ke": 2,
            "biaya_harian": [
                {"hari": 1, "total": 100},
                {"hari": 1, "total": 100},
            ],
        },
        {
            "project_id": "P",
            "modal_awal": 1000,
            "durasi_hari": 10,
            "hari_ke": 2,
            "biaya_harian": [{"hari": 2, "total": 100}],
        },
        {
            "project_id": "P",
            "modal_awal": 1000,
            "durasi_hari": 10,
            "hari_ke": 1,
            "biaya_harian": [
                {"hari": 1, "total": 100},
                {"hari": 2, "total": 100},
            ],
        },
        {
            "project_id": "P",
            "modal_awal": 1000,
            "durasi_hari": 10,
            "hari_ke": 1,
            "biaya_harian": [
                {
                    "hari": 1,
                    "upah": 100,
                    "material": 50,
                    "total": 200,
                }
            ],
        },
    ],
)
def test_invalid_inputs_return_422(
    payload: dict[str, object],
) -> None:
    """Invalid requests return 422 INVALID_INPUT."""
    with testclient.TestClient(main.app) as client:
        res = client.post("/v1/analyze", json=payload)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "INVALID_INPUT"
