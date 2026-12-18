from insight.schemas import Status, WarningCode

warnings: dict[WarningCode, str] = {
    "PROJECTED_OVERBUDGET": (
        "Proyeksi biaya melebihi modal awal."
    ),
    "NEAR_BUDGET_LIMIT": (
        "Proyeksi biaya mendekati modal awal."
    ),
    "DAILY_ABOVE_SAFE_LIMIT": (
        "Biaya hari ini melebihi batas aman harian."
    ),
    "CASH_DEPLETED": "Modal awal sudah habis.",
    "RETENTION_EXCEEDED": (
        "Klaim perawatan melebihi plafon retensi."
    ),
}
conditions: dict[Status, str] = {
    "AMAN": "Kondisi proyek aman.",
    "WASPADA": "Pengeluaran perlu diawasi lebih ketat.",
    "BAHAYA": "Pengeluaran perlu segera dikendalikan.",
}
recommendations: dict[Status, str] = {
    "AMAN": "Terus pantau pengeluaran setiap hari.",
    "WASPADA": (
        "Tinjau biaya lembur dan pembelian bahan"
        " sebelum menyetujuinya."
    ),
    "BAHAYA": (
        "Tunda belanja yang bisa ditunda."
        " Dahulukan kebutuhan utama proyek."
    ),
}
trends: dict[int, str] = {
    1: "Pengeluaran naik dibanding periode sebelumnya.",
    -1: "Pengeluaran turun dibanding periode sebelumnya.",
    0: "Pengeluaran sama dengan periode sebelumnya.",
}
