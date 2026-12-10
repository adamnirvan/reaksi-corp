# Reaksi AI Insight

`POST /v1/insights` merangkum pengeluaran dan kondisi proyek dalam bahasa Indonesia.
`GET /health` mengembalikan `{"status":"ok"}` saat layanan siap menerima permintaan.

`POST /v1/predict` mengikuti kontrak bagian 3. Saat ini endpoint itu berisi jawaban
contoh (`modelVersion: "stub"`) sampai model skor risiko siap.

## Struktur

- `insight/`: AI Insight (Tri).
- `predict/`: layanan model skor risiko (Mahdi). Ganti isi `predict/router.py` dengan
  pemanggilan model. Bentuk request dan response ada di `predict/schemas.py`.
- `common.py`: tipe dan format error yang dipakai kedua modul.

## Menjalankan layanan

Gunakan uv dan Python 3.13 atau lebih baru. Dari direktori proyek, jalankan:

```sh
uv sync
uv run uvicorn main:app
```

Untuk memakai Gemini, salin `.env.example` ke `.env`. Atur `GEMINI_API_KEY`
dengan kunci API Anda dan `GEMINI_MODEL` dengan nama model Gemini yang mendukung
keluaran terstruktur. Anda juga bisa mengatur `GEMINI_FALLBACK_MODEL` secara
opsional dengan nama model cadangan yang berbeda dari `GEMINI_MODEL` (biarkan
kosong jika tidak dipakai). Jalankan layanan dengan berkas tersebut:

```sh
uv run --env-file .env uvicorn main:app
```

Anda juga bisa menetapkan variabel-variabel tersebut langsung di lingkungan proses.

## Contoh permintaan

```sh
curl http://127.0.0.1:8000/v1/insights \
  -H 'Content-Type: application/json' \
  --data '{
    "projectId": "4de334f4-1350-4b05-b04c-1484d5f4a4ca",
    "projectName": "Taman A",
    "periodStart": "2026-12-01",
    "periodEnd": "2026-12-07",
    "dayIndex": 7,
    "totalDays": 30,
    "initialCapital": 75000000,
    "spentToDate": 18000000,
    "remainingCash": 57000000,
    "period": {
      "wage": 7000000,
      "overtime": 1200000,
      "material": 3800000,
      "total": 12000000,
      "dailyAverage": 1714286
    },
    "previousPeriodTotal": 6000000,
    "analysis": {
      "ratio": 0.87,
      "status": "AMAN",
      "safeDailyLimit": 2478261,
      "warningCodes": [],
      "modelScore": 0.31
    }
  }'
```

Kirim `null` untuk `previousPeriodTotal`, `analysis.safeDailyLimit`, atau
`analysis.modelScore` jika nilainya tidak tersedia. Kirim data proyek saja,
tanpa nama pekerja atau data pribadi.

## Ringkasan cadangan

Setiap permintaan yang valid menerima HTTP 200 dengan `sections` dan `text`.
Jawaban Gemini yang lolos pemeriksaan memakai `source: "LLM"` dan mencantumkan
nama model di `model`. Layanan mencocokkan setiap angka yang ditulis dengan
digit di jawaban dengan nilai dalam permintaan. Misalnya, `Rp1.750.000` dan
`1,75 juta` sama dengan `1750000`, sedangkan `87%` sama dengan `0.87`.

Layanan memakai ringkasan cadangan jika kunci atau nama model kosong, Gemini
gagal, langkah Gemini mencapai batas 10 detik, jawaban tidak sesuai skema,
atau pemeriksaan angka gagal. Ringkasan ini memakai status dan kode peringatan
dari permintaan. Nilai `source` adalah `"FALLBACK"` dan `model` adalah `null`.

Jika `GEMINI_FALLBACK_MODEL` diatur ke model yang berbeda dari `GEMINI_MODEL`,
layanan mencoba model kedua tersebut sekali dalam sisa batas 10 detik saat model
utama gagal dengan status API 404, 429, 500, 502, atau 503 dan sisa waktu
minimal 3 detik; percobaan kedua tidak dijalankan setelah timeout, status 504,
jawaban tidak sesuai skema, atau pemeriksaan angka gagal.

Permintaan yang tidak valid menerima HTTP 422 dengan `error.code` bernilai
`"INVALID_INPUT"`. `error.field` menunjuk kolom pertama yang bermasalah.

## Pemeriksaan lokal

```sh
uv run pytest
uv run ruff check
uv run ruff format --check
```
