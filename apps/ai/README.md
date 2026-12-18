# Layanan AI Reaksi Corp

`apps/ai` adalah layanan FastAPI untuk Reaksi Corp, UMKM kontraktor lanskap. Layanan ini punya dua fitur.

- **Insight (`POST /v1/insights`)** memakai Gemini API untuk membuat ringkasan pengeluaran dalam bahasa Indonesia untuk satu periode proyek. Layanan memeriksa angka dalam ringkasan dan memakai aturan tetap sebagai cadangan.
- **Forecast pengeluaran tiga hari (`POST /v1/forecast`)** memprediksi total pengeluaran proyek dalam IDR untuk tiga hari kalender setelah `cutoff`. Fitur ini juga menghitung alokasi pengeluaran 3 hari (`limit`) dan penanda untuk peninjauan (`alert`). Forecast tersedia lewat CLI maupun endpoint HTTP.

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

#### Keterbatasan data

Data latih terdiri dari 10 proyek sintetis yang disusun dari cuplikan internal Reaksi Corp. Data sintetis tidak otomatis anonim, dan hasil pada data ini belum membuktikan manfaat di proyek nyata.

- **Sumber upah berbeda.** Selisih upah antara `attendances.csv` dan buku biaya mengubah status melebihi modal awal untuk P002, P003, P006, dan P008. Data kehadiran menunjukkan empat proyek melebihi modal awal, sedangkan buku biaya menunjukkan enam; empat label berbeda.
- **Tanggal rencana belum pasti.** Tanggal rencana dan revisi asli belum jelas. Semua 10 tanggal selesai proyek bertepatan dengan transaksi pengeluaran terakhir. Memangkas durasi proyek sebesar 10% mengubah status pelampauan pada 28 dari 328 periode dengan tanggal yang sama.
- **Kemungkinan informasi masa depan.** Pada 304 dari 367 titik prakiraan, satu catatan penggajian memuat kehadiran sebelum dan sesudah `cutoff`. Jika lembur yang baru dihitung setelah minggu kerja berakhir ikut dimasukkan, AP menjadi 0.487. Sebanyak 104 dari 571 nilai `payrollDetailId` juga mencakup lebih dari satu proyek.
- **Waktu pencatatan tidak tersedia.** Ekstrak kehadiran dan pengeluaran tidak memuat stempel waktu pencatatan. Tanggal kejadian saja tidak membuktikan kapan staf mengetahui nominal pengeluaran. Horizon 3 hari sintetis belum dikonfirmasi sebagai jendela bisnis yang dapat ditindaklanjuti. Keluaran belum memiliki probabilitas pelampauan atau interval ketidakpastian yang terkalibrasi.
- **Keragaman proyek terbatas.** Hanya ada dua proyek pemeliharaan. Pelatihan ulang tanpa P002 menurunkan AP dari 0.514 menjadi 0.322. Material Grass dan Soga dibeli bersamaan pada 34 dari 41 lonjakan pengeluaran minimal 2× rencana; dokumen pengadaan belum diperiksa. Menghapus 153 baris kehadiran berupah nol menghasilkan 0 perubahan peringatan.
- **Alokasi dibagi rata.** Alokasi membagi rencana pengeluaran secara merata per hari. Pembelian besar yang sah dapat memicu `alert` tanpa berarti ada pemborosan atau kecurangan.

#### Kamus data

| Berkas | Kolom | Arti dan satuan |
| --- | --- | --- |
| `projects.csv` | `id` | ID proyek (teks) |
| | `startDate` | Tanggal mulai (`YYYY-MM-DD`) |
| | `endDate` | Tanggal selesai (`YYYY-MM-DD`) |
| | `initialCapital` | Modal awal (IDR, lebih besar dari 0) |
| `expenses.csv` | `id` | ID pengeluaran |
| | `date` | Tanggal transaksi (`YYYY-MM-DD`) |
| | `category` | Kategori pengeluaran (teks); baris `LABOR` dilewati karena upah berasal dari kehadiran |
| | `description` | Deskripsi material (teks) |
| | `amount` | Nominal (IDR, lebih besar dari atau sama dengan 0) |
| | `projectId` | ID proyek |
| `attendances.csv` | `id` | ID kehadiran |
| | `date` | Tanggal (`YYYY-MM-DD`) |
| | `status` | Status kehadiran (teks) |
| | `dailyWage` | Upah harian (IDR) |
| | `overtimeAmount` | Upah lembur (IDR) |
| | `workerId` | ID pekerja |
| | `projectId` | ID proyek |
| `project_snapshots.csv` | `projectId` | ID proyek |
| | `evaluationDate` | Tanggal evaluasi (`YYYY-MM-DD`) |
| | `cumulativeCost` | Akumulasi biaya (IDR, lebih besar dari atau sama dengan 0) |

Biaya tenaga kerja dihitung dari `dailyWage + overtimeAmount`. Berkas `project_snapshots.csv` bersifat opsional dan hanya untuk audit.

### Preprocessing dan pencegahan kebocoran data

- **Fitur numerik.** Pipeline memakai hari dalam minggu, *lead day* (1–3), rata-rata biaya selama 7 dan 28 hari, serta frekuensi pembelian material selama 7 dan 28 hari. Fitur lain mencakup waktu sejak pembelian terakhir, rata-rata nilai pembelian, dan biaya tenaga kerja pada hari yang sama hingga 4 minggu ke belakang. Pipeline membagi nilai biaya dengan rencana pengeluaran harian (`capital` dibagi jumlah hari rencana, termasuk tanggal awal dan akhir).
- **Fitur teks.** Pipeline mengambil hingga 3 deskripsi material terbaru dan menyisakan istilah dari daftar material tetap. Jika hasilnya kosong, pipeline memakai `none`. Di dalam `ColumnTransformer`, `skrub.StringEncoder` mengubah teks menjadi 4 komponen. Jika semua dokumen pelatihan identik, pipeline otomatis melepas fitur teks.
- **Standardisasi.** `StandardScaler` menstandarkan fitur gabungan.
- **Pencegahan kebocoran data.** Fitur hanya memakai data yang tersedia hingga `cutoff`. Pembagian data memakai grup proyek (`Group`) agar semua jendela dari satu proyek tetap bersama, dengan blok validasi bulanan yang diurutkan berdasarkan waktu.

### Arsitektur model dan tuning

Satu `Ridge` regression di dalam `Pipeline` scikit-learn memprediksi total pengeluaran 3 hari yang dibagi dengan rencana pengeluaran harian. Saat membuat prediksi, pipeline mengalikan hasil dengan rencana pengeluaran harian dan membatasi nilai minimum pada `0`.

Tuning memakai `skrub` dan `Optuna` dengan `RandomSampler`, seed `1`, dan `12` percobaan. Sampler mengambil nilai `alpha` untuk `Ridge` dari `0.01` hingga `100` dengan distribusi log-uniform. Tujuannya memaksimalkan Average Precision dari gabungan hasil validasi.

Pada 12 percobaan, `alpha` terpilih 0.466 dengan Average Precision gabungan 0.310. Semua percobaan berada pada 0.309–0.310. Pencarian memakai 367 jendela dari 10 proyek dan 17 blok; dua fold dikeluarkan dengan alasan `no_resolved_train_windows`, dan sampler tidak pernah mengambil nilai `alpha` 1.0. Perbedaan skor antar nilai `alpha` yang diuji kecil. Skor ini berasal dari pemilihan pada fold pengembangan untuk resep saat ini dan tidak sebanding langsung dengan tabel perbandingan.

### Ketidakseimbangan kelas

Label positif berarti total pengeluaran aktual selama 3 hari kalender berikutnya melebihi alokasi 3 hari. Dari 367 jendela yang memenuhi syarat, 299 jendela mendapat skor dan 68 dikeluarkan karena riwayat pelatihan sebelumnya belum cukup. Sebanyak 77 dari 299 jendela yang dinilai (~25.8%) melampaui alokasi.

Kejadian ini kelas minoritas. Akurasi keseluruhan bisa tetap tinggi meskipun model melewatkan banyak pelampauan. Pipeline tidak memakai resampling maupun bobot kelas. Penanganannya memakai Average Precision (PR-AUC) sebagai metrik pemeringkatan dan aturan tetap `alert = forecast > limit`. Keluaran berupa peringkat dan penanda tinjauan. Probabilitas dan interval ketidakpastian yang terkalibrasi belum tersedia.

### Perbandingan model

Evaluasi ini bersifat earlier-only: model hanya dilatih dengan jendela sebelum titik evaluasi. Evaluasi mencakup 10 proyek sintetis dan 367 jendela yang memenuhi syarat. Sebanyak 299 jendela mendapat skor dan 68 dikeluarkan karena riwayatnya kurang. Dari jendela yang dinilai, 77 melampaui alokasi.

| Metode | Average Precision | Pelampauan alokasi terdeteksi dari 82 peninjauan | MAE berbobot setara per proyek |
| --- | ---: | ---: | ---: |
| Pace (rata-rata harian × 3) | 0.295 | 21 | Rp2.591m |
| Weekly repeat (pola minggu lalu) | 0.333 | 30 | Rp3.090m |
| Robust regression (seed 17) | 0.340 | 23 | Rp2.488m |
| Material-text components (seed 17) | 0.380 | 28 | Rp2.589m |
| TabICL (seed 17) | 0.314 | 23 | Rp3.117m |
| TabPFN (seed 17) | 0.300 | 23 | Rp2.948m |
| GRU (seed 17) | 0.279 | 18 | Rp2.881m |
| FLAML AutoML (seed 17) | 0.333 | 23 | Rp2.657m |

Metode terbaik berbeda di tiap metrik. Material-text components tetap memiliki Average Precision tertinggi (0.380), sedangkan robust regression memiliki MAE terendah (Rp2.488m). Tidak ada metode tambahan yang mengungguli keduanya sekaligus. Empat baris tambahan memakai seed 17; seed lain tidak dilaporkan.

Angka 82 peninjauan adalah anggaran tinjauan retrospektif yang sama. Tinjauan lapangan belum dihitung. Manfaat forecast di lapangan masih perlu diuji dengan data proyek nyata.

Pada eksperimen terpisah dengan `alpha` tetap 1, seed 1 dan 2, 299 jendela, 77 pelampauan, 10 proyek sintetis, 35 fold, dan 68 jendela yang dikeluarkan, Ridge satu total dengan fitur numerik saja mencapai AP 0.329, 26 deteksi dalam 82 peninjauan, dan MAE Rp2.750m. Dengan fitur teks saja, AP menjadi 0.356, deteksi 30, dan MAE Rp2.787m. Pipeline empat komponen teks mencapai AP 0.380, 28 deteksi, dan MAE Rp2.589m. Model teks tunggal kehilangan 0.024 AP dibanding empat komponen; selisih ini di bawah ambang praktis 0.03 yang ditetapkan sebelum eksperimen. Hasil ini belum menguji kesetaraan. Pada aturan `forecast > limit`, model teks tunggal menangkap 32 pelampauan dengan 54 alarm palsu, sedangkan empat komponen menangkap 26 pelampauan dengan 43 alarm palsu.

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
uv sync --locked --extra forecast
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

Respons yang diharapkan adalah `{"status":"ok","forecast_model":"ready"}` (atau `"unavailable"` jika paket model forecast hilang atau rusak).

## Endpoint

| Endpoint | Kegunaan |
| --- | --- |
| `GET /health` | Mengembalikan `{"status":"ok","forecast_model":"ready" \| "unavailable"}` saat layanan siap. |
| `GET /docs/` | Menampilkan Swagger UI untuk dokumentasi OpenAPI interaktif. |
| `GET /scdocs/` | Menampilkan Scalar untuk dokumentasi OpenAPI; tidak tercantum dalam skema OpenAPI. |
| `POST /v1/insights` | Membuat ringkasan pengeluaran dalam bahasa Indonesia dengan 4 bagian untuk satu periode proyek. |
| `POST /v1/forecast` | Memprediksi total pengeluaran 3 hari ke depan (IDR), jatah aman (`limit`), dan `alert`. |
| `POST /v1/analyze` | Menghitung proyeksi biaya akhir deterministik, `batas_aman_harian`, `status`, `overbudget`, dan `kode_peringatan`. |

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
| `503` | Paket model forecast (`FORECAST_MODELS_DIR`) hilang atau rusak (`MODEL_UNAVAILABLE`). |

## Contoh `POST /v1/forecast`

```sh
curl -sS http://127.0.0.1:8000/v1/forecast \
  -H 'Content-Type: application/json' \
  -d '{
    "project": "P",
    "start": "2026-01-01",
    "end": "2026-01-10",
    "capital": 1000,
    "cutoff": "2026-01-03",
    "days": [
      {"date": "2026-01-01", "labor": 100, "material": 0, "other": 0},
      {"date": "2026-01-02", "labor": 0, "material": 0, "other": 0},
      {"date": "2026-01-03", "labor": 0, "material": 0, "other": 0}
    ],
    "descriptions": []
  }'
```

Respons (`200 OK`):

```json
{"project":"P","cutoff":"2026-01-03","forecast":232.93932661101618,"limit":385.7142857142857,"alert":false,"version":"3"}
```

### Contoh galat (`422`)

```sh
curl -sS http://127.0.0.1:8000/v1/forecast \
  -H 'Content-Type: application/json' \
  -d '{
    "project": "P",
    "start": "2026-01-01",
    "end": "2026-01-06",
    "capital": 1000,
    "cutoff": "2026-01-03",
    "days": [
      {"date": "2026-01-01", "labor": 100, "material": 0, "other": 0},
      {"date": "2026-01-02", "labor": 0, "material": 0, "other": 0},
      {"date": "2026-01-03", "labor": 0, "material": 0, "other": 0}
    ],
    "descriptions": []
  }'
```

### Model, fallback, dan pengujian

- Model dimuat sekali saat startup dari `FORECAST_MODELS_DIR` (bawaan: `models/forecast`, berisi `forecast.skops` dan `manifest.json`) dengan verifikasi SHA-256.
- Jika berkas model hilang atau rusak, `POST /v1/insights` tetap berfungsi normal, `GET /health` melaporkan `"forecast_model": "unavailable"`, dan `POST /v1/forecast` mengembalikan `503` (`MODEL_UNAVAILABLE`).
- Jalankan pengujian dan pemeriksaan dari `apps/ai`:

```sh
uv run --locked --extra forecast pytest tests -v
uv run --locked --extra forecast ruff check analyze predict main.py tests
uv run --locked --extra forecast pyrefly check
```

## Contoh `POST /v1/analyze`

```sh
curl -sS http://127.0.0.1:8000/v1/analyze \
  -H 'Content-Type: application/json' \
  -d '{
    "project_id": "PRJ-001",
    "modal_awal": 75000000,
    "durasi_hari": 30,
    "hari_ke": 10,
    "biaya_harian": [
      {"hari": 1, "total": 3900000},
      {"hari": 2, "total": 3900000},
      {"hari": 3, "total": 3900000},
      {"hari": 4, "total": 3900000},
      {"hari": 5, "total": 3900000},
      {"hari": 6, "total": 3900000},
      {"hari": 7, "total": 3900000},
      {"hari": 8, "total": 4500000},
      {"hari": 9, "total": 4000000},
      {"hari": 10, "total": 4200000}
    ]
  }'
```

Respons (`200 OK`):

```json
{"project_id":"PRJ-001","hari_ke":10,"total_pengeluaran":40000000,"sisa_kas":35000000,"sisa_hari":20,"burn_rate":4233333,"proyeksi_biaya_akhir":124666667,"proyeksi_kelebihan":49666667,"batas_aman_harian":1750000,"rasio_proyeksi":1.6622,"status":"Bahaya","overbudget":true,"kode_peringatan":"PROYEKSI_MELEBIHI_MODAL","skor_risiko":null,"status_model":"belum_tersedia"}
```

Aturan penentuan status & pembulatan:
- Status ditentukan dari `rasio_proyeksi` sebelum pembulatan (`< 0.90` → `Aman`, `0.90–1.00` → `Waspada`, `> 1.00` → `Bahaya`).
- Nominal rupiah dibulatkan ke integer terdekat, `rasio_proyeksi` dibulatkan ke 4 desimal, dan `batas_aman_harian` dibulatkan ke bawah (`null` pada hari terakhir).
- Jika `hari_ke` bernilai `0` dan `biaya_harian` kosong (`[]`), respons mengembalikan `200` dengan `status: "Belum ada data"` dan `status_model: "dilewati"`.
