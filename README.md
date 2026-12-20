# REAKSI-CORP

**Website Pemantauan Arus Kas dan Biaya Harian Proyek Landscape dengan Analisis Berbasis AI untuk Peringatan Dini**

[![Frontend Deployment](https://img.shields.io/badge/Frontend-Vercel-064e2b?style=flat-square&logo=vercel)](https://reaksi-web.vercel.app)
[![Monorepo](https://img.shields.io/badge/Monorepo-npm%20workspaces-0a6b3a?style=flat-square)](#arsitektur--tech-stack)
[![Backend](https://img.shields.io/badge/API-NestJS%20%2B%20Prisma%207-009a49?style=flat-square)](#arsitektur--tech-stack)
[![AI Service](https://img.shields.io/badge/AI-FastAPI%20%2B%20Ridge%20%2B%20Optuna-f08300?style=flat-square)](#arsitektur--tech-stack)

**Deployment Frontend:** [https://reaksi-web.vercel.app](https://reaksi-web.vercel.app)

---

## Deskripsi Proyek

**REAKSI-CORP** adalah platform digital berbasis web yang dirancang untuk UMKM kontraktor lanskap (*landscape*) guna menggantikan pencatatan manual berbasis Excel/Word.

### Latar Belakang Masalah
Pada operasional proyek lanskap, pencatatan presensi pekerja, upah harian, jam lembur, belanja material, dan arus kas sering tersebar di berbagai dokumen terpisah. Akibatnya, pemilik usaha kesulitan melihat posisi biaya harian secara langsung, terlambat mendeteksi potensi pembengkakan biaya (*cost overrun*), serta menghadapi tekanan arus kas ketika harus membiayai pekerjaan sebelum pembayaran klien diterima.

### Solusi yang Ditawarkan
REAKSI-CORP menyatukan alur kerja lapangan dan pemantauan manajerial dalam satu sistem monorepo terintegrasi:
- **Digitalisasi pencatatan harian** proyek, kehadiran pekerja, lembur, pengeluaran material, hingga rekapitulasi penggajian.
- **Konfirmasi kelengkapan harian** oleh Supervisor agar data lapangan tervalidasi sebelum masuk analisis dan laporan.
- **Analisis & peringatan dini berbasis AI** melalui prediksi pengeluaran 3 hari ke depan (`forecast` & penanda `alert`), analisis deterministik status anggaran (`AMAN` / `WASPADA` / `BAHAYA`), serta ringkasan naratif 7 hari berbahasa Indonesia berbasis Gemini API (dengan mekanisme verifikasi angka dan *fallback* berbasis aturan).

---

## Fitur Utama & Peran Pengguna

Sistem menerapkan kontrol akses berbasis peran (**RBAC**) dengan dua peran utama sesuai skema database (`UserRole` di [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma)): **Direktur (`DIRECTOR`)** dan **Supervisor (`SUPERVISOR`)**.

### Perbandingan Hak Akses & Alur Kerja

| Fitur / Modul | Direktur (`DIRECTOR`) | Supervisor (`SUPERVISOR`) |
| :--- | :---: | :---: |
| Ringkasan agregasi perusahaan (total proyek, kontrak, modal awal, pengeluaran aktual) | Ya | Terbatas proyek sendiri |
| Buat, hapus, & kelola siklus hidup proyek (`ACTIVE` → `RETENTION` → `COMPLETED`) | Ya | Tidak |
| Lihat daftar & ruang kerja proyek yang ditugaskan | Semua proyek | Hanya proyek tugas |
| Kelola data pekerja & upah harian default | Ya | Tidak |
| Buat & kelola akun Supervisor | Ya | Tidak |
| Catat presensi harian (`PRESENT`, `ABSENT`, `SICK`, `LEAVE`), upah & lembur | Lihat saja | Ya (selama bukan `COMPLETED`) |
| Catat pengeluaran harian (`MATERIAL`, `OPERATIONAL`, `TRANSPORTATION`, `CONSUMPTION`, `MAINTENANCE`, `OTHER`) | Lihat saja | Ya (selama bukan `COMPLETED`) |
| Konfirmasi kelengkapan presensi & pengeluaran harian (`DailyReport`) | Cek status | Ya (konfirmasi harian) |
| Tren pengeluaran 7 hari & detail laporan harian | Ya | Tidak |
| AI Forecast 3 hari ke depan & AI Insight 7 hari | Ya | Tidak |
| Manajemen & cetak rekapitulasi penggajian (`payroll`) | Ya | Tidak |
| Pencatatan pembayaran proyek (`project-payments`) & arus kas (`cashflow`) | Ya | Tidak |
| Tampilan Light Mode & Dark Mode (bebas flicker) | Ya | Ya |

### Ringkasan Alur Kerja
1. **Direktur** membuat proyek baru (nilai kontrak, modal awal, tanggal mulai/selesai, persentase retensi, durasi garansi), mengelola daftar pekerja, serta menugaskan **Supervisor**.
2. **Supervisor** membuka proyek tugasnya, mencatat kehadiran pekerja (termasuk lembur) dan pengeluaran operasional setiap hari, lalu melakukan **konfirmasi presensi & pengeluaran harian** (termasuk konfirmasi nihil jika tidak ada transaksi).
3. **Direktur** memantau grafik tren pengeluaran 7 hari, detail laporan harian, **AI Forecast** (estimasi 3 hari vs alokasi 3 hari), serta **AI Insight** 7 hari untuk meninjau potensi pembengkakan biaya lebih awal.
4. Pada akhir periode kerja, **Direktur** menghasilkan rekapitulasi penggajian dari catatan presensi yang belum masuk payroll dan mencetaknya sebagai acuan pembayaran tunai di luar aplikasi.
5. Saat pekerjaan utama selesai, **Direktur** mengubah status proyek menjadi `RETENTION` (masa pemeliharaan/garansi tetap dapat mencatat aktivitas), lalu menjadi `COMPLETED` (data historis menjadi *read-only*).

---

## Arsitektur & Tech Stack

Repositori ini menggunakan arsitektur **monorepo** (`npm workspaces` untuk aplikasi JavaScript/TypeScript, `uv` untuk layanan Python AI, dan direktori terpisah untuk riset data science).

| Workspace | Peran | Tech Stack & Versi Utama | Deployment / Port Lokal |
| :--- | :--- | :--- | :--- |
| **`apps/web`** (`@reaksi-corp/web`) | Antarmuka pengguna (Frontend) | Next.js `16.4.6`, React `19.3.0`, Tailwind CSS `4.3.3`, TypeScript `5`, ESLint `9`, Playwright E2E (`@playwright/test`) | [reaksi-web.vercel.app](https://reaksi-web.vercel.app) / `http://localhost:3000` |
| **`apps/api`** (`@reaksi-corp/api`) | Backend REST API & autentikasi | NestJS `12.0.1`, Prisma ORM `7.10.1` (`@prisma/adapter-pg`), PostgreSQL `17`, JWT (`@nestjs/jwt`), Argon2 (`argon2`), Swagger/OpenAPI (`@nestjs/swagger`), `class-validator`, Vitest `4.1.2`, Oxlint | `http://localhost:3001` (prefix `/api/v1`) |
| **`apps/ai`** (`ai-svc`) | Layanan AI & Machine Learning | Python `>=3.13,<3.14` (`uv`), FastAPI `>=0.165.2`, Uvicorn, Pydantic `>=2.14.4`, Scalar (`scalar-fastapi`), `google-genai` (Gemini API + fallback aturan), `scikit-learn 1.10.0`, `skrub 0.12.0`, `optuna 5.1.0`, `skops 0.16.0`, `polars 2.2.0`, `pandas 3.1.2`, `pandera 0.36.0`, `numpy 2.5.5` | Docker: `http://127.0.0.1:8010` / `uv`: `http://127.0.0.1:8000` |
| **`data-science/`** | Dataset sintetis & dokumentasi data | Dataset mentah Excel/CSV (`costing-pembiayaan`, `absensi-gaji`, `buku-bantu-hpp`), folder `processed/`, dan kamus data lengkap | Dokumentasi di [`data-science/README.md`](data-science/README.md) |

### Highlight Teknis Layanan AI (`apps/ai`)
- **Model Forecast (`POST /v1/forecast`):** Satu *pipeline* `scikit-learn` dengan regresi **Ridge** (fitur numerik rasio biaya harian, frekuensi pembelian material, histori upah mingguan, dan fitur teks material via `skrub.StringEncoder`), dituning menggunakan **Optuna** (`RandomSampler`, 12 percobaan, metrik Average Precision), dan diserialisasi menggunakan **skops** dengan verifikasi integritas SHA-256.
- **Analisis Deterministik (`POST /v1/analyze`):** Menghitung `burn_rate`, `proyeksi_biaya_akhir`, `batas_aman_harian`, `rasio_proyeksi`, status (`Aman` / `Waspada` / `Bahaya`), serta `kode_peringatan`.
- **AI Insight (`POST /v1/insights`):** Menghasilkan ringkasan pengeluaran 4 bagian berbahasa Indonesia menggunakan Gemini API dengan verifikasi setiap angka terhadap payload sumber serta *fallback* berbasis aturan jika API gagal, timeout (10 detik), atau angka tidak terverifikasi.

> Dokumentasi teknis lengkap mengenai evaluasi model, keterbatasan data sintetis, dan perbandingan algoritma tersedia di [`apps/ai/README.md`](apps/ai/README.md).

---

## Struktur Direktori

```text
reaksi-corp/
├── apps/
│   ├── web/                        # Frontend Next.js 16 (App Router)
│   │   ├── e2e/                    # Pengujian end-to-end Playwright
│   │   ├── public/                 # Aset statis (logo.png)
│   │   └── src/
│   │       ├── app/                # Halaman (login, dashboard, projects, workers, supervisors, payroll)
│   │       ├── components/         # Komponen UI (RoleShell, ProjectWorkspaceShell, Dialog, ThemeToggle, Icons, dll.)
│   │       ├── config/             # Konfigurasi navigasi berbasis peran
│   │       ├── features/           # Klien API & context per fitur (auth, daily-reports, dashboard, forecast, operations, payroll, projects)
│   │       └── lib/                # Utilitas API, format tanggal, & label status
│   │
│   ├── api/                        # Backend NestJS 12 + Prisma 7
│   │   ├── prisma/
│   │   │   ├── migrations/         # Riwayat migrasi PostgreSQL
│   │   │   ├── schema.prisma       # Skema database utama
│   │   │   └── seed.ts             # Script seed akun Director
│   │   ├── prisma7.config.ts       # Konfigurasi datasource Prisma 7 (DIRECT_URL)
│   │   └── src/                    # Modul domain API
│   │       ├── attendance/         # Presensi & lembur pekerja
│   │       ├── auth/               # Login JWT & profil sesi
│   │       ├── cashflow/           # Ringkasan arus kas proyek
│   │       ├── daily-reports/      # Kelengkapan, konfirmasi harian, tren 7 hari, detail, & insight
│   │       ├── dashboard/          # Ringkasan agregasi perusahaan
│   │       ├── database/           # Healthcheck koneksi database
│   │       ├── expenses/           # Pengeluaran harian proyek
│   │       ├── forecast/           # Integrasi prediksi 3 hari ke apps/ai
│   │       ├── payroll/            # Pembuatan, ringkasan, & detail payroll
│   │       ├── prisma/             # PrismaService & adapter pg
│   │       ├── project-payments/   # Pembayaran proyek (INITIAL / RETENTION)
│   │       ├── projects/           # CRUD proyek & transisi status (ACTIVE/RETENTION/COMPLETED)
│   │       ├── users/              # Manajemen akun Supervisor
│   │       └── workers/            # Manajemen master pekerja
│   │
│   └── ai/                         # Layanan AI & ML FastAPI (Python 3.13 + uv)
│       ├── analyze/                # Endpoint POST /v1/analyze (deterministik)
│       ├── insight/                # Endpoint POST /v1/insights (Gemini + verifikasi angka + fallback)
│       ├── predict/                # Endpoint POST /v1/forecast (pipeline Ridge + Optuna + skops)
│       ├── models/                 # Artefak model forecast (forecast.skops & manifest.json)
│       ├── tests/                  # Unit & integration tests pytest
│       ├── common.py               # Skema & error handler bersama
│       ├── main.py                 # Entrypoint FastAPI (/health, /docs/, /scdocs/)
│       ├── Dockerfile              # Image container untuk Docker Compose
│       └── pyproject.toml          # Manifest dependensi & konfigurasi ruff/pyrefly/pytest
│
├── data-science/                   # Dataset sintetis & kamus data
│   ├── datasets/
│   │   ├── raw/
│   │   │   ├── absensi-gaji/       # Rekap absensi & gaji mingguan (26 sheet)
│   │   │   ├── buku-bantu-hpp/     # Laporan detail Buku Bantu HPP (Excel & CSV)
│   │   │   └── costing-pembiayaan/ # 10 file per proyek + 1 file gabungan
│   │   └── processed/              # Hasil data olahan (wrangling)
│   └── README.md                   # Kamus data & panduan noise dataset
│
├── .env.example                    # Contoh env root untuk Docker Compose
├── docker-compose.yml              # Orkestrasi PostgreSQL 17 & layanan AI
├── package.json                    # Konfigurasi npm workspaces & script root
├── SETUP.md                        # Panduan setup lokal & troubleshooting tim
└── README.md                       # Dokumentasi utama repositori
```

---

## Panduan Setup Lokal

Langkah instalasi dan konfigurasi lokal didokumentasikan terpisah agar tidak duplikatif:

- **Database (PostgreSQL + Docker), Prisma, Backend (`apps/api`), & Frontend (`apps/web`):** lihat [`SETUP.md`](SETUP.md).
- **Layanan AI & Machine Learning (`apps/ai`, FastAPI + `uv`):** lihat [`apps/ai/README.md`](apps/ai/README.md).
- **Catatan port & env penting:**
  - `apps/api/prisma7.config.ts` membutuhkan `DIRECT_URL` di `apps/api/.env` saat menjalankan migrasi Prisma 7.
  - Default `AI_SERVICE_URL` pada `apps/api` mengarah ke `http://127.0.0.1:8010` (sesuai `docker-compose.yml`). Jika menjalankan `npm run dev:ai` lokal (default port `8000`), tambahkan `--port 8010` atau sesuaikan `AI_SERVICE_URL` di `apps/api/.env`.

---

## Dokumentasi API & AI Service

### A. Backend REST API (`apps/api`, prefix `/api/v1`)

Dokumentasi OpenAPI interaktif tersedia di `http://localhost:3001/api/docs` (skema JSON di `/api/docs-json`). Untuk menguji endpoint terproteksi di Swagger: lakukan `POST /api/v1/auth/login`, salin `accessToken`, klik tombol **Authorize**, lalu masukkan token tanpa awalan `Bearer`.

| Modul | Method & Endpoint Utama | Keterangan |
| :--- | :--- | :--- |
| **Health & DB** | `GET /api/v1`<br>`GET /api/v1/database/check` | Status API & koneksi database PostgreSQL |
| **Auth** | `POST /api/v1/auth/login`<br>`GET /api/v1/auth/me` | Login (JWT) & ambil profil pengguna aktif |
| **Dashboard** | `GET /api/v1/dashboard/summary` | Ringkasan agregasi perusahaan (Direktur) |
| **Projects** | `GET /api/v1/projects`<br>`POST /api/v1/projects`<br>`GET /api/v1/projects/:id`<br>`DELETE /api/v1/projects/:id`<br>`PATCH /api/v1/projects/:id/start-retention`<br>`PATCH /api/v1/projects/:id/complete` | CRUD proyek & transisi siklus hidup `ACTIVE` → `RETENTION` → `COMPLETED` |
| **Attendance** | `GET /api/v1/attendance`<br>`POST /api/v1/attendance`<br>`GET /api/v1/attendance/:id`<br>`PATCH /api/v1/attendance/:id` | Pencatatan & pembaruan presensi serta lembur harian |
| **Expenses** | `GET /api/v1/expenses`<br>`POST /api/v1/expenses`<br>`GET /api/v1/expenses/:id`<br>`PATCH /api/v1/expenses/:id` | Pencatatan & pembaruan pengeluaran harian proyek |
| **Daily Reports** | `GET /api/v1/daily-reports/completeness`<br>`PATCH /api/v1/daily-reports/:projectId/:date/attendance/confirm`<br>`PATCH /api/v1/daily-reports/:projectId/:date/expenses/confirm`<br>`POST /api/v1/daily-reports`<br>`GET /api/v1/daily-reports/trend`<br>`GET /api/v1/daily-reports/detail`<br>`POST /api/v1/daily-reports/insights` | Kelengkapan & konfirmasi harian Supervisor, grafik tren 7 hari, detail laporan harian, serta permintaan AI Insight |
| **Payroll** | `GET /api/v1/payroll`<br>`POST /api/v1/payroll`<br>`GET /api/v1/payroll/summary`<br>`GET /api/v1/payroll/:id` | Pembuatan rekap penggajian dari presensi, ringkasan, & rincian per pekerja |
| **Workers** | `GET /api/v1/workers`<br>`POST /api/v1/workers`<br>`PATCH /api/v1/workers/:id` | Master data pekerja & status aktif/nonaktif |
| **Users** | `GET /api/v1/users/supervisors`<br>`POST /api/v1/users/supervisors` | Daftar & pembuatan akun Supervisor |
| **Project Payments** | `GET /api/v1/project-payments`<br>`POST /api/v1/project-payments`<br>`GET /api/v1/project-payments/:id` | Pencatatan termin pembayaran (`INITIAL` / `RETENTION`) |
| **Cashflow** | `GET /api/v1/cashflow/:projectId` | Ringkasan arus kas per proyek |
| **Forecast** | `GET /api/v1/forecast/:projectId` | Prediksi pengeluaran 3 hari ke depan (meneruskan ke `apps/ai`) |

### B. AI Service (`apps/ai`, FastAPI)

| Endpoint | Method | Keterangan |
| :--- | :---: | :--- |
| `/health` | `GET` | Cek kesiapan layanan & status pemuatan model forecast (`"ready"` / `"unavailable"`) |
| `/docs/` | `GET` | Dokumentasi interaktif Swagger UI |
| `/scdocs/` | `GET` | Dokumentasi interaktif Scalar |
| `/v1/analyze` | `POST` | Analisis biaya deterministik (proyeksi akhir, burn rate, batas aman harian, status) |
| `/v1/forecast` | `POST` | Prediksi total pengeluaran 3 hari ke depan (IDR), `limit`, dan penanda `alert` |
| `/v1/insights` | `POST` | Ringkasan pengeluaran naratif 4 bagian berbahasa Indonesia (Gemini + fallback aturan) |

#### Contoh Request Singkat

*(Ganti port `8010` menjadi `8000` jika menjalankan `npm run dev:ai` tanpa `--port 8010`.)*

**1. Cek Kesehatan Layanan (`GET /health`)**

```bash
curl http://127.0.0.1:8010/health
```

Respons:
```json
{"status":"ok","forecast_model":"ready"}
```

**2. Analisis Deterministik (`POST /v1/analyze`)**

```bash
curl -sS http://127.0.0.1:8010/v1/analyze \
  -H "Content-Type: application/json" \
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

**3. Prediksi Pengeluaran 3 Hari (`POST /v1/forecast`)**

```bash
curl -sS http://127.0.0.1:8010/v1/forecast \
  -H "Content-Type: application/json" \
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

**4. Ringkasan Naratif AI (`POST /v1/insights`)**

```bash
curl -sS http://127.0.0.1:8010/v1/insights \
  -H "Content-Type: application/json" \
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

> Untuk daftar lengkap aturan validasi, kode galat (`400`, `413`, `422`, `503`), dan mekanisme verifikasi angka Gemini, rujuk [`apps/ai/README.md`](apps/ai/README.md).

---

## Tim Pengembang

Proyek ini dikembangkan oleh **Tim Capstone A26-CS096**:

| No | Nama Lengkap | ID / NIM | Peran / Bidang |
| :---: | :--- | :--- | :--- |
| 1 | Adam Nirvana | FS284B6Y0032 | AI Full-Stack Developer |
| 2 | Davin Ridho | FS284B6Y0420 | AI Full-Stack Developer |
| 3 | Ahmad Dhafin Al Farisy | DS180B6Y1000 | Data Science Specialist |
| 4 | Bestari Ayla Ramadhani | DS284B6X0336 | Data Science Specialist |
| 5 | Mahdi Ghani Afriza | AE284B6Y0957 | Next Gen-AI Engineer |
| 6 | Tri Rianto Utomo | AE284B6Y1733 | Next Gen-AI Engineer |

---

*Dokumentasi ini disusun berdasarkan struktur dan konfigurasi aktual pada repositori REAKSI-CORP.*
