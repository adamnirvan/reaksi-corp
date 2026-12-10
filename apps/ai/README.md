# Reaksi AI Insight

`POST /v1/insights` merangkum pengeluaran dan kondisi proyek dalam bahasa Indonesia.
`GET /health` mengembalikan `{"status":"ok"}` saat layanan siap menerima permintaan.

## Struktur

- `insight/` berisi AI Insight, yang ditangani Tri. Teks prompt ada di `insight/prompts`, di file `template.txt` dan `examples.json`.
- `predict/` masih kosong. Direktori ini disiapkan untuk layanan model skor risiko yang ditangani Mahdi. `POST /v1/predict` di bagian 3 kontrak API belum tersedia.
- `common.py` berisi tipe data dan format error yang dipakai bersama.

## Menjalankan layanan

Siapkan uv dan Python 3.13 atau versi yang lebih baru. Jalankan perintah berikut dari direktori proyek.

```sh
uv sync
uv run uvicorn main:app
```

Untuk memakai Gemini, salin `.env.example` ke `.env`. Isi `GEMINI_API_KEY` dengan API key kamu.
Isi `GEMINI_MODELS` dengan nama model Gemini yang mendukung output terstruktur. Pisahkan nama dengan koma dan taruh model yang paling diutamakan di awal.
Spasi dan entri kosong diabaikan. Nama yang muncul berulang hanya dipakai sekali.

Jalankan layanan dengan file `.env`.

```sh
uv run --env-file .env uvicorn main:app
```

Kedua variabel juga bisa disetel langsung di environment proses.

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

Kirim `null` jika nilai `previousPeriodTotal`, `analysis.safeDailyLimit`, atau `analysis.modelScore` belum tersedia. Kirim data proyek saja. Jangan sertakan nama pekerja atau data pribadi.

## Respons dan ringkasan cadangan

Setiap permintaan yang valid mendapat respons HTTP 200 dengan `sections` dan `text`. Jika jawaban Gemini lolos pemeriksaan, respons berisi `source: "LLM"` dan nama model yang menjawab di `model`.

Layanan mencocokkan setiap bilangan yang ditulis dengan angka dalam jawaban dengan nilai di permintaan. `Rp1.750.000` dan `1,75 juta` sama-sama bernilai `1750000`. `87%` bernilai `0.87`. Bilangan yang ditulis dengan kata-kata, notasi ilmiah, dan pecahan seperti `3/4` gagal dalam pemeriksaan.

Layanan membuat ringkasan cadangan berdasarkan aturan, memakai status dan kode peringatan dari permintaan. Respons ini berisi `source: "FALLBACK"` dan `model: null`. Ringkasan cadangan dipakai jika salah satu kondisi berikut terjadi.

- API key atau daftar nama model kosong.
- Gemini gagal.
- Proses Gemini mencapai batas waktu 10 detik.
- Jawaban tidak sesuai skema.
- Pemeriksaan angka gagal.

## Urutan model

Layanan mencoba model sesuai urutan di `GEMINI_MODELS`. Semua percobaan berbagi satu batas waktu 10 detik.

Layanan hanya mencoba model berikutnya jika percobaan sebelumnya gagal dengan status API 404, 429, 500, 502, 503, atau 529 dan waktu yang tersisa minimal 3 detik.

Layanan berhenti mencoba jika percobaan kehabisan waktu, API mengembalikan status 504, status interaksi Gemini selain `completed`, jawaban tidak sesuai skema, atau pemeriksaan angka gagal. Kolom `model` berisi nama model yang menjawab.

## Error

Semua error memakai format `{"error": {"code": ..., "message": ..., "field": ...}}`. Pesan error ditulis dalam bahasa Inggris.

- HTTP 422 dengan `error.code` bernilai `"INVALID_INPUT"` berarti permintaan tidak valid. `error.field` menunjukkan kolom pertama yang bermasalah.
- HTTP 400 berarti isi permintaan tidak bisa dibaca.
- HTTP 413 berarti ukuran isi permintaan melebihi 16 KiB.

## Pemeriksaan lokal

```sh
uv run ruff check
uv run ruff format --check
uv run pyrefly check
```
