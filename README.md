# REAKSI-CORP

Website pemantauan arus kas dan biaya harian proyek lanskap (*landscape*) dengan analisis berbasis AI untuk peringatan dini pembengkakan biaya. Sistem ini menggantikan pencatatan manual di Excel dan Word untuk mengelola proyek, absensi, lembur, pengeluaran material, serta penggajian.

Frontend aktif: [https://reaksi-web.vercel.app](https://reaksi-web.vercel.app)

## Peran Pengguna & Fitur

Aplikasi memakai dua peran sesuai skema database di [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma):

- **Direktur (`DIRECTOR`)**
  - Melihat ringkasan perusahaan (jumlah proyek, nilai kontrak, modal awal, pengeluaran aktual).
  - Membuat dan menghapus proyek, serta mengatur transisi status proyek (`ACTIVE`, `RETENTION`, `COMPLETED`).
  - Mengelola master pekerja dan akun Supervisor.
  - Memantau tren pengeluaran 7 hari, laporan harian, prediksi pengeluaran 3 hari (`forecast`), dan ringkasan naratif 7 hari (`insights`).
  - Membuat dan mencetak rekapitulasi penggajian dari catatan presensi.
  - Mencatat termin pembayaran proyek (`INITIAL`, `RETENTION`) dan memantau arus kas per proyek.
- **Supervisor (`SUPERVISOR`)**
  - Mengakses proyek yang ditugaskan kepadanya.
  - Mencatat presensi harian pekerja (`PRESENT`, `ABSENT`, `SICK`, `LEAVE`), upah harian, jam lembur, dan nominal lembur selama proyek belum `COMPLETED`.
  - Mencatat pengeluaran harian per kategori (`MATERIAL`, `OPERATIONAL`, `TRANSPORTATION`, `CONSUMPTION`, `MAINTENANCE`, `OTHER`).
  - Mengonfirmasi kelengkapan presensi dan pengeluaran harian (`DailyReport`), termasuk konfirmasi nihil jika tidak ada transaksi pada tanggal tersebut.

Antarmuka web mendukung mode terang dan gelap (*light/dark mode*).

## Workspace & Tech Stack

Repositori disusun sebagai monorepo (`npm workspaces` untuk JS/TS, `uv` untuk layanan Python):

| Workspace | Fungsi | Teknologi Utama | Deployment / Port Lokal |
| :--- | :--- | :--- | :--- |
| [`apps/web`](apps/web) (`@reaksi-corp/web`) | Frontend web | Next.js `16.4.6`, React `19.3.0`, Tailwind CSS `4.3.3`, TypeScript `5`, ESLint `9`, Playwright | [reaksi-web.vercel.app](https://reaksi-web.vercel.app) / `http://localhost:3000` |
| [`apps/api`](apps/api) (`@reaksi-corp/api`) | Backend REST API | NestJS `12.0.1`, Prisma `7.10.1` (`@prisma/adapter-pg`), PostgreSQL `17`, JWT, Argon2, Swagger, Vitest `4.1.2`, Oxlint | `http://localhost:3001` (prefix `/api/v1`) |
| [`apps/ai`](apps/ai) (`ai-svc`) | Layanan AI & ML | Python `>=3.13,<3.14`, `uv`, FastAPI `>=0.165.2`, Uvicorn, Pydantic `>=2.14.4`, Scalar, `google-genai`, `scikit-learn 1.10.0`, `skrub 0.12.0`, `optuna 5.1.0`, `skops 0.16.0`, `polars 2.2.0`, `pandas 3.1.2`, `pandera 0.36.0`, `numpy 2.5.5` | Docker: `http://127.0.0.1:8010` / `uv`: `http://127.0.0.1:8000` |
| [`data-science`](data-science) | Dataset & kamus data | Dataset sintetis mentah Excel/CSV (`costing-pembiayaan`, `absensi-gaji`, `buku-bantu-hpp`) dan folder `processed/` | Dokumentasi di [`data-science/README.md`](data-science/README.md) |

Layanan `apps/ai` memakai satu pipeline regresi Ridge (`scikit-learn`) yang dituning dengan Optuna dan diserialisasi dengan `skops` untuk memprediksi total pengeluaran 3 hari ke depan. Ringkasan naratif memakai Gemini API dengan pengecekan angka terhadap data input dan aturan cadangan (*fallback*) bila API gagal atau timeout. Detail evaluasi dan keterbatasan data sintetis ada di [`apps/ai/README.md`](apps/ai/README.md).

## Setup Lokal

Langkah instalasi dan konfigurasi sudah tersedia di dokumen masing-masing:

- **PostgreSQL (Docker), Prisma, Backend (`apps/api`), dan Frontend (`apps/web`):** lihat [`SETUP.md`](SETUP.md).
- **Layanan AI (`apps/ai`, FastAPI + `uv`):** lihat [`apps/ai/README.md`](apps/ai/README.md).

Catatan konfigurasi yang sering terlewat:
- `apps/api/prisma7.config.ts` memerlukan `DIRECT_URL` di `apps/api/.env` saat menjalankan migrasi Prisma 7. Untuk PostgreSQL lokal Docker, nilainya bisa sama dengan `DATABASE_URL`.
- Default `AI_SERVICE_URL` pada `apps/api` mengarah ke `http://127.0.0.1:8010` (mengikuti port `docker-compose.yml`). Bila menjalankan `npm run dev:ai` langsung tanpa Docker (default port `8000`), tambahkan `--port 8010` atau ubah `AI_SERVICE_URL` di `apps/api/.env`.

## API & Layanan AI

### Backend REST API (`apps/api`, prefix `/api/v1`)

Swagger UI tersedia di `http://localhost:3001/api/docs` (OpenAPI JSON di `/api/docs-json`). Untuk menguji endpoint terproteksi, panggil `POST /api/v1/auth/login`, salin `accessToken`, klik **Authorize**, lalu tempel token tanpa awalan `Bearer`.

| Modul | Endpoint Utama | Keterangan |
| :--- | :--- | :--- |
| Health & DB | `GET /api/v1`, `GET /api/v1/database/check` | Cek status API dan koneksi PostgreSQL |
| Auth | `POST /api/v1/auth/login`, `GET /api/v1/auth/me` | Login JWT dan profil pengguna aktif |
| Dashboard | `GET /api/v1/dashboard/summary` | Ringkasan agregasi perusahaan (Direktur) |
| Projects | `GET /api/v1/projects`, `POST /api/v1/projects`, `GET /api/v1/projects/:id`, `DELETE /api/v1/projects/:id`, `PATCH /api/v1/projects/:id/start-retention`, `PATCH /api/v1/projects/:id/complete` | CRUD proyek dan perubahan status proyek |
| Attendance | `GET /api/v1/attendance`, `POST /api/v1/attendance`, `GET /api/v1/attendance/:id`, `PATCH /api/v1/attendance/:id` | Presensi dan lembur harian |
| Expenses | `GET /api/v1/expenses`, `POST /api/v1/expenses`, `GET /api/v1/expenses/:id`, `PATCH /api/v1/expenses/:id` | Pengeluaran harian proyek |
| Daily Reports | `GET /api/v1/daily-reports/completeness`, `PATCH /api/v1/daily-reports/:projectId/:date/attendance/confirm`, `PATCH /api/v1/daily-reports/:projectId/:date/expenses/confirm`, `POST /api/v1/daily-reports`, `GET /api/v1/daily-reports/trend`, `GET /api/v1/daily-reports/detail`, `POST /api/v1/daily-reports/insights` | Kelengkapan dan konfirmasi harian, tren 7 hari, detail laporan, dan AI insight |
| Payroll | `GET /api/v1/payroll`, `POST /api/v1/payroll`, `GET /api/v1/payroll/summary`, `GET /api/v1/payroll/:id` | Rekap penggajian, ringkasan, dan detail per pekerja |
| Workers | `GET /api/v1/workers`, `POST /api/v1/workers`, `PATCH /api/v1/workers/:id` | Data pekerja dan status aktif/nonaktif |
| Users | `GET /api/v1/users/supervisors`, `POST /api/v1/users/supervisors` | Daftar dan pembuatan akun Supervisor |
| Project Payments | `GET /api/v1/project-payments`, `POST /api/v1/project-payments`, `GET /api/v1/project-payments/:id` | Pembayaran proyek (`INITIAL`, `RETENTION`) |
| Cashflow | `GET /api/v1/cashflow/:projectId` | Ringkasan arus kas proyek |
| Forecast | `GET /api/v1/forecast/:projectId` | Prediksi pengeluaran 3 hari (meneruskan ke `apps/ai`) |

### AI Service (`apps/ai`, FastAPI)

| Endpoint | Method | Keterangan |
| :--- | :---: | :--- |
| `/health` | `GET` | Status proses dan kesiapan model (`"ready"` atau `"unavailable"`) |
| `/docs/` | `GET` | Swagger UI |
| `/scdocs/` | `GET` | Scalar API docs |
| `/v1/analyze` | `POST` | Proyeksi biaya akhir deterministik, burn rate, batas aman harian, dan status |
| `/v1/forecast` | `POST` | Prediksi total pengeluaran 3 hari (IDR), `limit`, dan `alert` |
| `/v1/insights` | `POST` | Ringkasan pengeluaran 4 bagian berbahasa Indonesia |

Contoh pemanggilan *(ganti `8010` ke `8000` bila memakai `npm run dev:ai` tanpa `--port 8010`)*:

```bash
curl http://127.0.0.1:8010/health
```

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

Aturan validasi payload dan daftar kode galat (`400`, `413`, `422`, `503`) tercantum di [`apps/ai/README.md`](apps/ai/README.md).

## Tim Pengembang (Capstone A26-CS096)

| No | Nama Lengkap | ID | Peran |
| :---: | :--- | :--- | :--- |
| 1 | Adam Nirvana | FS284B6Y0032 | AI Full-Stack Developer |
| 2 | Davin Ridho | FS284B6Y0420 | AI Full-Stack Developer |
| 3 | Ahmad Dhafin Al Farisy | DS180B6Y1000 | Data Science Specialist |
| 4 | Bestari Ayla Ramadhani | DS284B6X0336 | Data Science Specialist |
| 5 | Mahdi Ghani Afriza | AE284B6Y0957 | Next Gen-AI Engineer |
| 6 | Tri Rianto Utomo | AE284B6Y1733 | Next Gen-AI Engineer |
