# REAKSI-CORP --- Local Development Setup

Panduan ini digunakan untuk menjalankan REAKSI-CORP secara lokal untuk
development dan integrasi frontend--backend.

## 1. Prasyarat

-   Node.js dan npm
-   Docker Desktop
-   Git

Versi yang digunakan saat panduan ini dibuat: - Node.js: v26.10.0 - npm:
v11.19.1 - Docker: v29.9.3 - Docker Compose: v5.7.0

Versi berbeda mungkin tetap dapat digunakan, tetapi sebaiknya tim
menggunakan versi yang sama.

## 2. Clone repository dan install dependencies

``` bash
git clone <REPOSITORY_URL>
cd reaksi-corp
npm install
```

Jalankan `npm install` dari root project karena repository menggunakan
npm workspaces. Tidak perlu menginstal dependencies secara terpisah di
`apps/web` atau `apps/api`.

## 3. Siapkan environment variables

Pastikan file environment lokal tersedia. Jangan commit file `.env` yang
berisi password, JWT secret, atau kredensial pribadi.

Struktur environment:

``` text
reaksi-corp/
├── .env
└── apps/
    └── api/
        └── .env
```

Isi variabel harus mengikuti file `.env.example` di repository. Jika
file contoh belum tersedia, minta pemilik repository memberikan
konfigurasi lokal yang benar.

Konfigurasi database lokal yang digunakan:

-   Host: `localhost`
-   Port host PostgreSQL: `5433`
-   Database: `reaksi_corp`
-   Username: `reaksi_app`

Contoh format `DATABASE_URL` pada `apps/api/.env`:

``` env
DATABASE_URL="postgresql://reaksi_app:<PASSWORD>@localhost:5433/reaksi_corp"
```

API juga membutuhkan konfigurasi JWT dan variabel seed Director:

``` env
JWT_SECRET="<SECRET>"
JWT_EXPIRES_IN="1d"

DIRECTOR_NAME="Administrator"
DIRECTOR_EMAIL="director@reaksi-corp.local"
DIRECTOR_PASSWORD="<PASSWORD>"
```

Gunakan nilai rahasia lokal masing-masing. Jangan menggunakan
placeholder secara literal.

## 4. Jalankan PostgreSQL dengan Docker

Pastikan Docker Desktop sudah berjalan. Dari root repository:

``` bash
docker compose up -d
docker compose ps
```

PostgreSQL berjalan di dalam container dan diekspos ke host pada port
`5433`.

Untuk melihat log:

``` bash
docker compose logs -f
```

Untuk menghentikan container:

``` bash
docker compose down
```

Jangan gunakan `docker compose down -v` kecuali memang ingin menghapus
volume database lokal beserta datanya.

## 5. Siapkan database Prisma

Buka terminal di folder backend:

``` bash
cd apps/api
```

Generate Prisma Client dan terapkan migration:

``` bash
npx prisma generate
npx prisma migrate dev
```

Jika repository sudah memiliki migration dan database lokal masih
kosong, perintah tersebut akan menerapkan migration yang tersedia.

Jika diminta memberi nama migration karena ada perubahan schema baru,
gunakan nama yang sesuai dengan perubahan tersebut. Jangan membuat
migration baru tanpa perubahan schema yang disengaja.

### Seed akun Director

Jika database belum memiliki akun Director:

``` bash
npx tsx prisma/seed.ts
```

Seed menggunakan `DIRECTOR_NAME`, `DIRECTOR_EMAIL`, dan
`DIRECTOR_PASSWORD` dari `apps/api/.env`.

Kembali ke root:

``` bash
cd ../..
```

## 6. Jalankan backend dan frontend

Jalankan masing-masing aplikasi di terminal terpisah.

### Terminal 1 --- Backend (NestJS)

Dari root repository:

``` bash
npm run dev:api
```

Backend: - Base URL: `http://localhost:3001` - API prefix: `/api/v1` -
Contoh endpoint: `http://localhost:3001/api/v1/auth/login`

### Terminal 2 --- Frontend (Next.js)

Dari root repository:

``` bash
npm run dev:web
```

Frontend: - URL: `http://localhost:3000`

Jika port default sedang digunakan, terminal dapat menampilkan port
alternatif. Gunakan URL yang tercetak di terminal.

## 7. Prisma Studio --- melihat tabel database

Buka terminal baru:

``` bash
cd apps/api
npx prisma studio
```

Buka Prisma Studio di:

`http://localhost:5555`

Prisma Studio menyediakan antarmuka visual untuk melihat dan mengelola
data. Perubahan yang dilakukan di sini langsung memengaruhi database
lokal.

## 8. Swagger --- dokumentasi dan pengujian API

Pastikan backend berjalan, kemudian buka:

-   Swagger UI: `http://localhost:3001/api/docs`
-   OpenAPI JSON: `http://localhost:3001/api/docs-json`

Swagger menampilkan endpoint, request DTO, response schema yang sudah
didokumentasikan, dan fitur untuk mencoba endpoint.

### Cara autentikasi di Swagger

1.  Buka `POST /api/v1/auth/login`.
2.  Klik **Try it out**.
3.  Masukkan email dan password akun Director atau Supervisor.
4.  Klik **Execute**.
5.  Salin nilai `accessToken` dari response.
6.  Klik tombol **Authorize** di bagian atas Swagger.
7.  Tempel token. Jika UI meminta nilai token saja, masukkan token tanpa
    awalan `Bearer`.
8.  Klik **Authorize**, lalu **Close**.

Setelah itu, endpoint yang membutuhkan JWT dapat dicoba langsung dari
Swagger.

## 9. Ringkasan URL

  Komponen               URL
  ---------------------- ---------------------------------------
  Frontend               `http://localhost:3000`
  Backend                `http://localhost:3001`
  API base prefix        `http://localhost:3001/api/v1`
  Swagger UI             `http://localhost:3001/api/docs`
  OpenAPI JSON           `http://localhost:3001/api/docs-json`
  Prisma Studio          `http://localhost:5555`
  PostgreSQL dari host   `localhost:5433`

## 10. Perintah cepat

Dari root repository:

``` bash
npm install
docker compose up -d
npm run dev:api
npm run dev:web
```

Jalankan backend dan frontend di terminal terpisah. Perintah Prisma
dijalankan dari `apps/api`:

``` bash
cd apps/api
npx prisma generate
npx prisma migrate dev
npx tsx prisma/seed.ts
npx prisma studio
```

Seed hanya diperlukan jika akun Director belum dibuat.

## 11. Troubleshooting singkat

### Database tidak bisa terhubung

-   Pastikan Docker Desktop berjalan.
-   Periksa container dengan `docker compose ps`.
-   Pastikan PostgreSQL dapat diakses pada `localhost:5433`.
-   Periksa `DATABASE_URL` di `apps/api/.env`.

### Port 3000, 3001, 5433, atau 5555 sedang digunakan

Tutup proses yang menggunakan port tersebut atau sesuaikan konfigurasi
secara konsisten. Jika Next.js memilih port alternatif, gunakan URL yang
ditampilkan terminal.

### Prisma Client atau tabel belum tersedia

Dari `apps/api`, jalankan:

``` bash
npx prisma generate
npx prisma migrate dev
```

### Swagger tidak bisa dibuka

Pastikan backend berhasil berjalan, lalu buka
`http://localhost:3001/api/docs`.

------------------------------------------------------------------------

**Catatan untuk tim:** file `.env` tidak boleh dibagikan melalui Git.
Setiap developer harus memiliki environment lokal sendiri. Gunakan
panduan ini bersama file `.env.example` dan migration yang tersedia di
repository.

wm davin ridho