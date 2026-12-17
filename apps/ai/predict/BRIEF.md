# Panduan Integrasi Prakiraan 3 Hari

Hubungkan kode prakiraan yang sudah ada di `apps/ai/predict/` ke endpoint HTTP di `apps/ai/main.py`. Endpoint ini memberi Backend cara untuk meminta prakiraan lewat API.

## Tujuan dan batasan fitur

Model memakai riwayat pengeluaran proyek sampai tanggal `cutoff` untuk memperkirakan total pengeluaran dalam rupiah (IDR) selama 3 hari kalender berikutnya. `limit` adalah jatah aman untuk 3 hari tersebut. Hitung dengan rumus `remaining capital / remaining planned days * 3`. Artinya, bagi sisa modal dengan jumlah hari yang masih tersisa dalam rencana proyek, lalu kalikan 3.

`alert` bernilai `true` jika `forecast > limit`. Jika prakiraan sama dengan atau di bawah jatah, `alert` bernilai `false`. Gunakan `alert` hanya sebagai tanda untuk memeriksa pengeluaran. Nilai ini tidak menyatakan peluang proyek melampaui anggaran. `analysis.modelScore` milik Insight memakai skala 0–1. Simpan `forecast` dalam IDR di respons prakiraan dan pisahkan integrasi ini dari `insight/`.

`apps/ai/predict/` sudah punya kode untuk melatih model, memvalidasi data, menyiapkan masukan model dari riwayat proyek, membuat prakiraan, serta menyimpan dan memuat model. Kamu bisa memakai kode ini tanpa membuat model baru atau menjalankan eksperimen ML baru.

## Kondisi saat ini

Saat ini `apps/ai/main.py` melayani `GET /health`, `GET /docs/` (Swagger UI), `GET /scdocs/` (Scalar), dan `POST /v1/insights`. Endpoint HTTP untuk prakiraan belum tersedia.

`apps/ai/models/forecast/` sudah berisi `forecast.skops` dan `manifest.json` yang siap dipakai tanpa perlu melatih ulang. Folder ekstrak CSV di `apps/ai/.local/forecast-data/` belum tersedia. Minta pemilik proyek menyediakan dataset atau berkas uji yang disetujui sebelum mencoba melatih model sungguhan. Kamu bisa langsung mencoba prakiraan lewat terminal menggunakan paket model yang sudah tersedia.

## Langkah 0: Menyiapkan lingkungan

Pastikan Python 3.13+ dan `uv` sudah terpasang. Dari `apps/ai`, jalankan perintah ini untuk memasang dependensi prakiraan sesuai versi yang sudah dikunci.

```sh
uv sync --locked --extra forecast
```

Salin `.env.example` ke `.env` jika perlu. Periksa variabel lingkungan berikut.

| Variabel | Kegunaan |
| --- | --- |
| `FORECAST_DATA_DIR` | Folder data dengan nilai bawaan `.local/forecast-data`. Isinya `projects/projects.csv`, `attendances/attendances.csv`, dan `expenses/expenses.csv`. Berkas `project_snapshots/project_snapshots.csv` bersifat opsional. |
| `FORECAST_THROUGH` | Tanggal kalender terakhir dengan data lengkap, dalam format ISO (`YYYY-MM-DD`). Wajib diisi untuk pelatihan. |
| `FORECAST_MODELS_DIR` | Folder untuk menyimpan dan memuat `forecast.skops` dan `manifest.json`. Nilai bawaannya `models/forecast`. |
| `FORECAST_VERSION` | Versi rilis model dalam bentuk teks. Nilai bawaannya `3`. |

Jika kamu mendapat dataset yang disetujui dan perlu melatih model, jalankan perintah ini dari `apps/ai`.

```sh
uv run --locked --extra forecast python -m predict.train
```

Buat `snapshots.json` di folder `apps/ai` dengan isi berikut. Berkas ini memberi CLI satu contoh riwayat proyek.

```json
[
  {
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
  }
]
```

Setelah paket model tersedia, jalankan CLI prakiraan dengan membaca `snapshots.json`.

```sh
uv run --locked --extra forecast python -m predict.predict < snapshots.json
```

Jika kamu memakai PowerShell, gunakan perintah ini.

```powershell
Get-Content snapshots.json -Raw | uv run --locked --extra forecast python -m predict.predict
```

Hasil CLI memuat `project` (identitas proyek), `cutoff` (tanggal terakhir yang masuk dalam riwayat), `forecast` (prakiraan dalam IDR, minimal 0), `limit` (jatah 3 hari dalam IDR), dan `alert` (nilai boolean `true` atau `false`).

Periksa aturan masukan saat menyiapkan contoh lain.

- `cutoff` harus jatuh pada hari proyek ke-3, ke-6, ke-9, dan seterusnya. Hitung `start` sebagai hari ke-1.
- Setelah `cutoff`, harus ada lebih dari 3 hari tersisa dalam rencana proyek. Total pengeluaran sampai dengan `cutoff` harus di bawah `capital`.
- Isi `days` dengan setiap hari kalender secara berurutan, mulai dari `start` sampai dengan `cutoff`. Sertakan juga hari tanpa pengeluaran. Isi `descriptions` dengan maksimal 3 deskripsi material terbaru, atau gunakan `[]` jika tidak ada.

## Langkah kerja

### Berkas yang diubah dan tanggung jawab

- Buat berkas baru `apps/ai/predict/router.py`. Berkas ini berisi `APIRouter`, endpoint prakiraan, serta model Pydantic untuk permintaan dan respons. Ikuti pola `apps/ai/insight/router.py`.
- Ubah `apps/ai/main.py` untuk mengimpor router prakiraan, mendaftarkannya dengan `app.include_router`, dan memuat model prakiraan sekali saat aplikasi mulai lewat `predict.persistence.load()` (misalnya di dalam `lifespan` FastAPI). Simpan model yang sudah dimuat untuk dipakai handler permintaan. Jangan memuat model per permintaan.
- Endpoint memerlukan kedua perubahan ini: `predict/router.py` mendefinisikan rute, sedangkan `main.py` mendaftarkan rute dan memuat model saat mulai. Mengubah `predict/router.py` saja membuat endpoint tidak dapat diakses dan model tidak dimuat.
- Pertahankan `GET /health`, `POST /v1/insights`, rute dokumentasi, middleware batas isi permintaan, dan penanganan galat yang sudah ada.
- Biarkan validasi, penyiapan fitur, dan perhitungan `limit` prakiraan tetap di modul `predict/` yang sudah ada, seperti `schema.py`, `features.py`, dan `predict.py`. Jangan memindahkan logika prakiraan ke `insight/`. Jangan mengubah berkas di `insight/` atau kontrak Insight yang sudah ada.
- Skema tambahan boleh diletakkan di `apps/ai/predict/router.py` atau `apps/ai/predict/schema.py`. Jangan menambah dependensi baru tanpa kesepakatan.
- Tes paritas opsional tetap lokal di `.local/tests/` dan tidak di-commit.
- Koordinasikan perubahan `main.py` dengan pemilik Insight sebelum merge.

### 1. Coba CLI prakiraan terlebih dahulu

Setelah mendapat paket model atau melatih model dengan data yang disetujui, jalankan contoh CLI di atas. Jelaskan dengan kata-katamu sendiri arti `forecast`, `limit`, `alert`, dan `cutoff`. Sebutkan satuan rupiah untuk `forecast` dan `limit`. Jika ada berkas atau masukan yang kurang, segera laporkan apa yang kamu perlukan. Gunakan data yang disediakan atau disetujui pemilik proyek.

### 2. Sepakati kontrak API

Sebelum menulis kode FastAPI, sepakati cara Backend mengirim permintaan dan membaca hasilnya. Putuskan jalur endpoint, misalnya `POST /v1/forecast`, dan apakah satu permintaan berisi satu proyek atau beberapa proyek sekaligus. Sepakati aturan `cutoff`, kolom respons, `version` model, serta penggunaan IDR untuk `forecast` dan `limit`.

Tentukan batas ukuran isi permintaan dan jumlah proyek dalam satu permintaan. Sepakati kapan API mengembalikan `400`, `413`, atau `422`. Catat 1 contoh permintaan valid beserta responsnya dan 1 contoh permintaan yang menghasilkan respons galat. Contoh ini membantu kedua tim menguji kontrak yang sama.

### 3. Muat model saat aplikasi mulai

Gunakan pemuat yang sudah ada di `predict/persistence.py` dalam fungsi `lifespan` atau startup FastAPI. Pemuat memeriksa `manifest.json`, `version`, tipe `skops` yang disetujui, dan sidik digital SHA-256 untuk memastikan isi berkas model sesuai.

Muat model sekali per proses. Gunakan model yang sudah dimuat untuk setiap permintaan. Sepakati respons layanan saat paket model hilang atau rusak. Pastikan `POST /v1/insights` tetap berfungsi dan `GET /health` memberi status yang sesuai dengan kondisi layanan. Koordinasikan perubahan di `apps/ai/main.py` dengan pemilik Insight.

### 4. Hubungkan validasi dan perhitungan yang sudah ada

Pakai ulang validasi dari `predict/schema.py`, kode penyiapan masukan model, dan logika perhitungan `limit`. Setelah permintaan lolos validasi, teruskan datanya ke kode prakiraan. Dengan memakai jalur yang sama, FastAPI dan CLI memakai perhitungan yang sama. Penyiapan masukan tetap berada di `predict/`, dan pelatihan tetap dijalankan terpisah dari permintaan prakiraan.

### 5. Samakan hasil HTTP dengan CLI dan uji kondisi khusus

Pakai satu `snapshots.json` yang tetap dan satu paket model yang sama. Bandingkan `forecast`, `limit`, dan `alert` dari HTTP dan CLI. Ketiga nilai harus sama persis. Uji juga kondisi berikut.

- `forecast == limit`. Pastikan `alert` bernilai `false`.
- Modal sudah habis.
- `cutoff` terlalu dekat dengan atau melewati `end`. Kembalikan galat yang jelas. Biarkan tanggal yang dikirim tetap apa adanya.
- Ada angka yang tidak valid atau isi `days` tidak lengkap.
- `manifest.json` atau `forecast.skops` rusak atau hilang.

### 6. Uji panggilan dari Backend

Berikan engineer Backend perintah `curl` yang sudah berhasil kamu jalankan. Uji juga 1 panggilan dari Backend ke layanan AI di lingkungan lokal. Laporkan hasil uji lokal secara terpisah dari status deployment.

## Aturan penulisan kode dan pemeriksaan

Tulis kode sederhana dan mudah dibaca. Susun kode sesuai urutan eksekusi. Gunakan `snake_case` huruf kecil untuk konstanta milik proyek. Perubahan pada `insight/` dan eksperimen model baru memerlukan kesepakatan terpisah.

Jalankan pemeriksaan berikut dari `apps/ai`. Ruff memeriksa aturan kode dan format. Pyrefly memeriksa tipe data yang dipakai kode.

```sh
uv run --locked --extra forecast ruff check predict
uv run --locked --extra forecast ruff format --check predict
uv run --locked --extra forecast pyrefly check
```

Jika tim menyediakan tes privat di `.local/tests`, jalankan juga `pytest`.

## Target pencapaian dan definisi selesai

- **Target 1.** Bagikan usulan kontrak API sebelum mulai menulis kode. Sertakan 1 contoh valid dan 1 contoh yang menghasilkan galat.
- **Target 2.** Tunjukkan bahwa FastAPI memuat paket model saat mulai dan berhasil melayani 1 permintaan HTTP. Capai target ini sebelum menyelesaikan semua uji kondisi khusus.
- **Selesai.** Engineer lain bisa mengikuti contoh `curl` yang kamu dokumentasikan dan memperoleh hasil valid serta respons galat yang sama. Tangkapan layar `/docs` atau `/health` saja belum membuktikan kedua hasil tersebut.
