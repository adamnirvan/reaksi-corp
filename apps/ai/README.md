# Layanan AI Reaksi Corp

`apps/ai` adalah layanan FastAPI untuk Reaksi Corp, UMKM kontraktor lanskap. Layanan ini punya dua fitur.

- **Insight (`POST /v1/insights`)** memakai Gemini API untuk membuat ringkasan pengeluaran dalam bahasa Indonesia untuk satu periode proyek. Layanan memeriksa angka dalam ringkasan dan memakai aturan tetap sebagai cadangan.
- **Forecast pengeluaran tiga hari (`predict/`)** memprediksi total pengeluaran proyek dalam IDR untuk tiga hari kalender setelah `cutoff`. Fitur ini juga menghitung alokasi pengeluaran 3 hari (`limit`) dan penanda untuk peninjauan (`alert`). Forecast tersedia lewat CLI. Integrasi HTTP masih tertunda.

## Masalah yang diselesaikan

UMKM kontraktor lanskap sering terlambat melihat kondisi keuangan proyek, kesulitan mengendalikan biaya upah dan lembur, serta menghadapi tekanan arus kas ketika harus membiayai pekerjaan sebelum pembayaran klien masuk.

Forecast membantu menandai potensi lonjakan pengeluaran dalam 3 hari agar bisa ditinjau lebih awal. `alert` hanya menandai kasus yang perlu diperiksa. Kepastian bahwa anggaran terlampaui atau kas kurang memerlukan peninjauan lebih lanjut. Insight mengubah angka keuangan yang sudah dihitung menjadi ringkasan singkat yang mudah dibaca pemilik proyek.

## Model Forecast, data, dan evaluasi

### Sumber data

Data berasal dari cuplikan internal dan sintetis Reaksi Corp untuk prototipe.

| File | Isi |
| --- | --- |
| `projects.csv` | Metadata proyek |
| `attendances.csv` | Upah dan lembur dari catatan kehadiran |
| `expenses.csv` | Pengeluaran material dan biaya lain |
| `project_snapshots.csv` | Data opsional untuk audit |

Pipeline melewati baris pengeluaran `LABOR` karena upah dan lembur sudah dihitung dari catatan kehadiran.

### Preprocessing dan pencegahan kebocoran data

- **Fitur numerik.** Pipeline memakai hari dalam minggu, *lead day* (1–3), rata-rata biaya selama 7 dan 28 hari, serta frekuensi pembelian material selama 7 dan 28 hari. Fitur lain mencakup waktu sejak pembelian terakhir, rata-rata nilai pembelian, dan biaya tenaga kerja pada hari yang sama hingga 4 minggu ke belakang. Pipeline membagi nilai biaya dengan rencana pengeluaran harian (`capital` dibagi jumlah hari rencana, termasuk tanggal awal dan akhir).
- **Fitur teks.** Pipeline mengambil hingga 3 deskripsi material terbaru dan menyisakan istilah dari daftar material tetap. Jika hasilnya kosong, pipeline memakai `none`. Di dalam `ColumnTransformer`, `skrub.StringEncoder` mengubah teks menjadi 4 komponen. Jika semua dokumen pelatihan identik, pipeline otomatis melepas fitur teks.
- **Standardisasi.** `StandardScaler` menstandarkan fitur gabungan.
- **Pencegahan kebocoran data.** Fitur hanya memakai data yang tersedia hingga `cutoff`. Pembagian data memakai grup proyek (`Group`) agar semua jendela dari satu proyek tetap bersama, dengan blok validasi bulanan yang diurutkan berdasarkan waktu.

### Arsitektur model dan tuning

Satu `Ridge` regression di dalam `Pipeline` scikit-learn memprediksi total pengeluaran 3 hari yang dibagi dengan rencana pengeluaran harian. Saat membuat prediksi, pipeline mengalikan hasil dengan rencana pengeluaran harian dan membatasi nilai minimum pada `0`.

Tuning memakai `skrub` dan `Optuna` dengan `RandomSampler`, seed `1`, dan `12` percobaan. Sampler mengambil nilai `alpha` untuk `Ridge` dari `0.01` hingga `100` dengan distribusi log-uniform. Tujuannya memaksimalkan Average Precision dari gabungan hasil validasi.

### Ketidakseimbangan kelas

Dari 299 jendela sintetis yang dinilai, `77` (~25.8%) melampaui alokasi 3 hari. Karena kejadian ini merupakan kelas minoritas, pemeringkatan model memakai Average Precision (PR-AUC) agar penilaian berfokus pada deteksi pelampauan. Akurasi keseluruhan bisa tetap tinggi meski model melewatkan banyak kejadian tersebut.

### Perbandingan model

Evaluasi mencakup 10 proyek sintetis dan 367 jendela yang memenuhi syarat. Sebanyak 299 jendela mendapat skor dan 68 dikeluarkan karena riwayatnya kurang. Dari jendela yang dinilai, 77 melampaui alokasi.

| Metode | Average Precision | Pelampauan alokasi terdeteksi dari 82 peninjauan | MAE berbobot setara per proyek |
| --- | ---: | ---: | ---: |
| Pace (rata-rata harian × 3) | 0.295 | 21 | Rp2.591m |
| Weekly repeat (pola minggu lalu) | 0.333 | 30 | Rp3.090m |
| Robust regression (seed 17) | 0.340 | 23 | Rp2.488m |
| Material-text components (seed 17) | 0.380 | 28 | Rp2.589m |

Metode terbaik berbeda di tiap metrik. Manfaat forecast di lapangan masih perlu diuji dengan data proyek nyata.

### Alasan memilih satu pipeline Ridge

`predict/` memakai satu pipeline `Ridge` dengan fitur numerik, fitur teks material opsional, dan tuning `alpha` lewat Optuna. Pemilihan satu pipeline menghindari kebutuhan mengelola ensemble 4 model komponen. Desain ini menyederhanakan pelatihan, serialisasi dengan `skops`, dan penyajian prediksi lewat backend saat integrasi tersedia.

## Library, framework, dan API

| Kebutuhan | Library dan alat |
| --- | --- |
| Runtime dan API | Python `>=3.13`, `uv`, `fastapi`, `uvicorn`, `pydantic`, `scalar-fastapi`, `google-genai` (Gemini API) |
| Machine learning dan data (`forecast` extra) | `scikit-learn`, `skrub`, `optuna`, `polars`, `pandas`, `pandera`, `numpy`, `pydantic-settings`, `skops` |

## Menjalankan layanan

Siapkan Python 3.13+ dan `uv`. Dari `apps/ai`, pasang dependensi.

```sh
uv sync
```

Untuk memakai Gemini, salin `.env.example` ke `.env` dan isi variabel berikut.

| Variabel | Isi |
| --- | --- |
| `GEMINI_API_KEY` | Kunci Gemini API |
| `GEMINI_MODELS` | Nama model Gemini yang mendukung structured output, dipisahkan dengan koma. Letakkan model pilihan pertama di awal. Jika daftar kosong, layanan tetap berjalan dan memakai ringkasan berbasis aturan. |

Jalankan server dengan `.env`.

```sh
uv run --env-file .env uvicorn main:app
```

Untuk menjalankan layanan tanpa Gemini, gunakan `uv run uvicorn main:app`.

Periksa apakah layanan sudah siap.

```sh
curl http://127.0.0.1:8000/health
```

Respons yang diharapkan adalah `{"status":"ok"}`.

## Endpoint

| Endpoint | Kegunaan |
| --- | --- |
| `GET /health` | Mengembalikan `{"status":"ok"}` saat layanan siap. |
| `POST /v1/insights` | Membuat ringkasan pengeluaran dalam bahasa Indonesia dengan 4 bagian untuk satu periode proyek. |
| `GET /docs` | Menampilkan dokumentasi OpenAPI interaktif lewat Scalar. |

## Contoh `POST /v1/insights`

Kirim angka proyek saja. Jangan sertakan nama pekerja atau data pribadi. Field `previousPeriodTotal`, `analysis.safeDailyLimit`, dan `analysis.modelScore` bersifat opsional dan menerima `null`.

```sh
curl http://127.0.0.1:8000/v1/insights \
  -H 'Content-Type: application/json' \
  -d '{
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

Respons memuat field berikut.

| Field | Isi |
| --- | --- |
| `source` | `"LLM"` atau `"FALLBACK"` |
| `sections` | `periodSummary`, `currentCondition`, `safeLimit`, dan `recommendations` |
| `text` | Teks ringkasan |
| `model` | Model |

## Verifikasi angka, cadangan, dan galat

Layanan mencocokkan setiap angka yang ditulis Gemini dengan field request yang diizinkan untuk bagian tersebut. Misalnya, `safeLimit` hanya boleh mengutip angka dari `analysis.safeDailyLimit`. Layanan menormalkan format seperti `Rp1.750.000`, `1,75 juta`, dan `87%` sebelum mencocokkan nilainya. Bilangan yang ditulis dengan huruf, notasi ilmiah, atau pecahan gagal verifikasi dan memicu fallback berbasis aturan.

Layanan juga memakai fallback jika kunci API atau daftar model kosong, Gemini gagal, batas waktu bersama 10 detik habis, atau validasi skema gagal. Layanan hanya mencoba model berikutnya di `GEMINI_MODELS` jika model sebelumnya gagal dengan status HTTP `404`, `429`, `500`, `502`, `503`, atau `529` dan masih ada setidaknya `3` detik dari batas waktu 10 detik.

```json
{ "error": { "code": "INVALID_INPUT", "message": "...", "field": "..." } }
```

| Status HTTP | Arti |
| --- | --- |
| `422` | Request tidak valid. `field` berisi nama field pertama yang bermasalah, atau `body` jika JSON tidak valid atau tidak ada. |
| `400` | Isi request tidak bisa dibaca. |
| `413` | Isi request melebihi 16 KiB. |
