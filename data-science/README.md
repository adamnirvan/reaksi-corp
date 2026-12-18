# Dokumentasi Dataset Mentah — CV. HIJAU KARYA DUMMY

## 1. Label dan Status Data
> **PERINGATAN / LABEL DATA:** Seluruh file di dalam direktori `raw_dummy_data/` ini adalah **DATA DUMMY SINTETIS (RAW / UNWRANGLED)** dan **BUKAN data transaksi aktual perusahaan**.

- Seluruh nama entitas (`CV. HIJAU KARYA DUMMY`), kode proyek, nama proyek, nama kawasan, nama penanggung jawab, nama vendor, dan nama pekerja lapangan adalah **100% fiktif** dan telah dianonimisasi sepenuhnya.
- Dataset ini sengaja dibiarkan dalam kondisi **mentah (belum melalui proses *data wrangling*, normalisasi tabel, pemisahan teks `Keterangan`, maupun *feature engineering*)** agar dapat langsung digunakan oleh tim Data Science sebagai bahan baku realistis untuk tahap pembersihan data, rekonsiliasi lintas dokumen, pelabelan, *train/test split* berbasis waktu (*time-series*), dan pelatihan model AI.

---

## 2. Sumber Acuan dan Cara Pembuatan
- **Acuan Format & Domain:** Tata letak laporan, struktur kolom, rentang tarif upah harian/lembur (Rp 65.000–Rp 150.000/hari; lembur Rp 9.000–Rp 19.000/jam), acuan harga satuan material lanskap (tanah paras Rp 600.000/rit, tanah taman Rp 775.000/rit, rumput Rp 19.000/m², pohon soga Rp 600.000/pohon, sewa truk Rp 1.500.000/rit, pupuk Rp 600.000/paket, Ops BBM variabel), serta jenis ketidaksempurnaan pencatatan (*real-world noise*) diadaptasi dari 3 sampel laporan operasional dan akuntansi asli UMKM kontraktor lanskap.
- **Metode Pembangkitan:** Dibangkitkan secara deterministik menggunakan Python (`numpy`, `Faker` locale `id_ID`, `openpyxl`) dengan `SEED = 42` melalui skrip `generate_raw_dummy_data.py`.
- **Kamus Data Lengkap:** Rincian struktur sel, fungsi, kamus kolom per file, serta perbedaan antar sheet dan sub-tabel dapat dilihat pada [Kamus Data & Struktur Dokumen Mentah](#kamus-data--struktur-dokumen-mentah-data-dictionary).
- **Periode Waktu:** **Juni 2026 – November 2026** (6 bulan penuh / 26 minggu kalender Minggu–Sabtu) untuk mendukung pembagian data *time-series* (*training* & *testing*) tanpa kebocoran data (*data leakage*).
- **Struktur 3 Dataset Mentah:**
  1. `costing_pembiayaan/` — 10 file Excel per proyek (`DUMMY_RAW_costing_<KODE>.xlsx`) + 1 file gabungan 10 sheet (`DUMMY_RAW_costing_all_projects.xlsx`).
  2. `absensi_gaji/` — 1 file Excel berisi 26 sheet mingguan x 22 pekerja (`DUMMY_RAW_rekap_absensi_gaji_mingguan.xlsx`).
  3. `buku_bantu_hpp/` — Laporan Detail Buku Bantu HPP lintas proyek dalam format Excel (`DUMMY_RAW_buku_bantu_hpp.xlsx`) dan CSV (`DUMMY_RAW_buku_bantu_hpp.csv`).
- **Pola Perilaku Tersembunyi (Tanpa Kolom Label):**
  Di balik angka transaksi 10 proyek pada *Costing dan Pembiayaan* (yang juga masuk ke *Buku Bantu HPP*), tertanam 4 pola perilaku biaya alami sebagai sinyal pemodelan AI:
  - **3 proyek berjalan normal (*on-track*):** `HARM-T1`, `MRPT-VG`, `GRNH-U2` (belanja material dan upah mingguan stabil).
  - **3 proyek pemborosan bertahap (*slow burn*):** `BLVD-C7`, `LMBH-PN`, `TRAS-SL` (upah/lembur terus meningkat dan pembelian tanah/rumput berulang lebih sering).
  - **2 proyek lonjakan ekstrem (*spike*):** `CNDN-B3`, `SOKA-M9` (terdapat beberapa hari dengan `Ops bbm dan lain2` Rp 3,5–5 juta atau transaksi material ganda dalam satu hari).
  - **2 proyek perawatan/retensi rutin:** `MLTI-RT`, `ANGK-RT` (didominasi upah mingguan skala kecil, pemupukan berkala, angkut sampah, dan penyulaman tanaman).

---

## 3. Daftar Ketidaksempurnaan Mentah (*Known Noise* — Panduan Wrangling Tim DS)

### A. Costing dan Pembiayaan (`costing_pembiayaan/`)
1. **Blok header & footer non-tabular:** Terdapat judul perusahaan, blok metadata proyek, kotak ringkasan `Bahan Terpakai` / `Biaya Langsung` / `Estimasi`, baris total, serta blok tanda tangan (`Disiapkan,`, `Diperiksa,`, `Disetujui,`) di luar tabel utama.
2. **Metadata tidak lengkap:** Kolom `Estimasi` bernilai `0.00` pada mayoritas proyek (7 dari 10 proyek), dan tanggal `Mulai` = `Sampai` pada beberapa proyek (4 proyek).
3. **Kolom `Keterangan` campur aduk (*unstructured free-text*):** Nama vendor, nama item, kuantitas, satuan, dan kode/tag proyek digabung dalam satu string dengan variasi kapitalisasi (misal `Tanah paras` vs `Tanah Paras`, `Rumput 550 & Soga 5 phn`, `Bayar sewa truk ... Bagi 2`).

### B. Rekap Absensi & Gaji Mingguan (`absensi_gaji/`)
1. **Header 2 baris & nama kolom duplikat:** Terdapat dua kolom bernama identik `LEMBUR` (kolom K = jam lembur, kolom M = nominal rupiah lembur).
2. **Baris subheader di tengah tabel:** Baris kategori (`TIM KEBERSIHAN`, `TIM PENYIRAMAN`, `TIM PEMOTONGAN`, `TIM TEKNIKAN`) disisipkan tanpa nomor urut di antara baris pekerja.
3. **Team Leader bulanan (`NO 1`):** Hadir 6 hari (`SEN`–`SAB`), tetapi sel `LEMBUR`, `GAJI`, `TOTAL GAJI`, `POTONGAN KASBON`, dan `JUMLAH` dibiarkan kosong (*blank*).
4. **Sel kosong (*blank*) vs nol:** Hari tidak masuk dan kolom `POTONGAN KASBON` yang tidak ada transaksi dibiarkan kosong (*blank*), bukan angka `0`.
5. **Double shift:** Sekitar ~5% hari kerja pekerja `TIM PENYIRAMAN` bernilai `2` (*double shift*).
6. **Kesalahan *drag-sum* pada baris `TOTAL`:** Baris `TOTAL` di bawah tabel ikut menjumlahkan kolom tarif harian `GAJI` (kolom L), meniru kesalahan *drag-sum* pada dokumen asli, serta terdapat kotak highlight oranye terpisah di bawah tabel.

### C. Laporan Detail Buku Bantu HPP (`buku_bantu_hpp/`)
1. **Tanpa kolom `project_id`:** Transaksi 10 proyek dari *Costing dan Pembiayaan* bercampur dengan transaksi proyek/kawasan lain (perawatan kawasan, kolam, nursery, konsumsi, peralatan kerja) sehingga membutuhkan pencocokan tanggal, nominal `Debet`, dan ekstraksi teks `Keterangan`.
2. **Kolom `Kode` dan `No. Referensi` tidak informatif:** Seluruh baris memiliki `Kode = kas` (meskipun sumber aslinya Bank Keluar/`BK`) dan `No. Referensi = -`.
3. **Kolom `Saldo` kosong di baris transaksi:** `Saldo` hanya terisi pada baris `Saldo Awal` dan `Saldo Akhir`.
4. **Teks `Keterangan` terpotong (*truncation*):** Sekitar ~15% baris terpotong pada batas 28 karakter (misal `Ops bbm dan lain2 ...`).
5. **Tanggal terpotong:** Sekitar ~10% baris pada kolom `Tanggal` terpotong di digit akhir tahun (misal `10-Nov-2`).
6. **Duplikat & inkonsistensi teks:** Sekitar ~1% baris terduplikasi dan ~4% memiliki spasi ganda atau huruf kecil tidak konsisten.

---

## 4. Keterbatasan Penggunaan Data
1. **Bukan pengganti data primer aktual:** Data ini murni sintetis untuk keperluan pengembangan *pipeline wrangling*, *exploratory data analysis (EDA)*, dan *prototyping* model AI *early warning* selama data historis UMKM belum tersedia dalam jumlah besar.
2. **Faktor eksternal belum dimodelkan secara penuh:** Fluktuasi inflasi harga material riil, kelangkaan pasokan tanaman musiman, gangguan cuaca ekstrem di lapangan, maupun keterlambatan pembayaran termin dari klien belum direpresentasikan secara penuh.
3. **Kalibrasi ulang wajib sebelum produksi:** Setiap model prediksi *overbudget* atau deteksi anomali yang dilatih menggunakan dataset ini **wajib dievaluasi ulang dan dikalibrasi ulang (*re-training / fine-tuning*)** menggunakan data primer aktual UMKM kontraktor lanskap sebelum digunakan untuk pengambilan keputusan finansial nyata.

---

# Kamus Data & Struktur Dokumen Mentah (*Data Dictionary*)
**Proyek:** Website Pemantauan Arus Kas dan Biaya Harian Proyek Landscape dengan Analisis Berbasis AI untuk Peringatan Dini  
**Entitas Dummy:** `CV. HIJAU KARYA DUMMY` (`SEED = 42`, Periode Juni–November 2026)  
**Status Data:** **DATA DUMMY SINTETIS (RAW / UNWRANGLED)** — Bukan data aktual perusahaan.

---

## 1. Ikhtisar Arsitektur Folder & Fungsi Tiap Dataset

Direktori `raw_dummy_data/` berisi 3 kelompok dokumen akuntansi dan operasional mentah yang meniru persis format laporan UMKM kontraktor lanskap:

| Subfolder | File | Fungsi Utama | Jumlah Baris Data |
| :--- | :--- | :--- | :---: |
| `costing_pembiayaan/` | `DUMMY_RAW_costing_<KODE>.xlsx` (10 file) & `DUMMY_RAW_costing_all_projects.xlsx` (1 file, 10 sheet) | Mencatat seluruh biaya langsung (*Direct Material / Biaya Langsung*) per proyek dari awal hingga selesai/retensi. Menjadi sumber utama pemetaan biaya ke proyek tertentu. | **608** transaksi (lintas 10 proyek) |
| `absensi_gaji/` | `DUMMY_RAW_rekap_absensi_gaji_mingguan.xlsx` (1 file, 26 sheet mingguan) | Mencatat kehadiran harian (`MING`–`SAB`), jam lembur, tarif harian, nominal lembur, potongan kasbon, dan total upah mingguan 22 pekerja lapangan per minggu. | **572** baris pekerja-minggu (26 minggu × 22 pekerja) |
| `buku_bantu_hpp/` | `DUMMY_RAW_buku_bantu_hpp.xlsx` (1 sheet `Buku_Bantu_HPP`) & `DUMMY_RAW_buku_bantu_hpp.csv` | Buku besar pembantu HPP (`05.1101`) lintas seluruh proyek dan operasional umum perusahaan (termasuk transaksi di luar 10 proyek *Costing*). | **977** transaksi (termasuk ~1% duplikat) |

---

## 2. Dataset 1: Costing dan Pembiayaan (`costing_pembiayaan/`)

### 2.1. Perbedaan File Satuan vs File Gabungan
- **10 File Per Proyek (`DUMMY_RAW_costing_<KODE>.xlsx`):** Masing-masing hanya berisi **1 sheet** bernama `<KODE>` (contoh: `HARM-T1`). Digunakan untuk mensimulasikan skenario saat admin proyek mengunggah laporan per proyek secara terpisah.
- **1 File Gabungan (`DUMMY_RAW_costing_all_projects.xlsx`):** Berisi **10 sheet** sekaligus dalam satu *workbook* dengan urutan sheet: `HARM-T1`, `MRPT-VG`, `GRNH-U2`, `BLVD-C7`, `LMBH-PN`, `TRAS-SL`, `CNDN-B3`, `SOKA-M9`, `MLTI-RT`, `ANGK-RT`. Isi setiap sheet **100% identik** dengan file satuan masing-masing proyek.

### 2.2. Perbedaan Isi & Profil Tiap Sheet (10 Proyek)
Setiap sheet merepresentasikan 1 proyek paralel pada rentang Juni–November 2026 dengan pola perilaku biaya tersembunyi (tanpa kolom label di dalam file):

| Nama Sheet / Kode | Nama Proyek (`C5`) | PIC (`C6`) | Pelanggan (`C7`) | Mulai (`E7`) | Sampai (`F7`) | Biaya Langsung (`F6`, Rp) | Estimasi (`G6`, Rp) | Jml Baris | Pola Tersembunyi (Untuk Sinyal AI) |
| :--- | :--- | :--- | :--- | :---: | :---: | ---: | ---: | :---: | :--- |
| `HARM-T1` | Penghijauan Taman Cluster Harmoni Timur | Estiawan | GHN | `02-Jun-26` | `02-Jun-26` *(noise)* | 129.369.000 | 0 | 56 | **On-Track** (material & upah stabil) |
| `MRPT-VG` | Pekerjaan Vertical Garden Hotel Merpati | Damu | MHS | `15-Jun-26` | `12-Sep-26` | 110.293.000 | 145.000.000 | 58 | **On-Track** (material & upah stabil) |
| `GRNH-U2` | Pekerjaan Taman Rumput & Pohon Kawasan Greenhill | Vicky | GPM | `10-Jul-26` | `24-Oct-26` | 131.697.000 | 0 | 60 | **On-Track** (material & upah stabil) |
| `BLVD-C7` | Pekerjaan Taman Koridor Ruko Boulevard C7 | Hafshah | SBN | `18-Jun-26` | `18-Jun-26` *(noise)* | 200.739.000 | 0 | 66 | **Slow Burn** (lembur & belanja berulang naik) |
| `LMBH-PN` | Penataan Lanskap Resort Lembah Pinus | Cayadi | LPP | `01-Jul-26` | `31-Oct-26` | 225.105.000 | 180.000.000 | 68 | **Slow Burn** (realisasi melampaui estimasi) |
| `TRAS-SL` | Pekerjaan Penghijauan Kawasan Bisnis Teras Selatan | Mala | TSK | `03-Aug-26` | `03-Aug-26` *(noise)* | 172.560.000 | 0 | 66 | **Slow Burn** (lembur & belanja berulang naik) |
| `CNDN-B3` | Penghijauan Boulevard Cluster Cendana Barat | Surya | CKR | `15-Jul-26` | `15-Jul-26` *(noise)* | 149.072.000 | 0 | 58 | **Spike** (4 hari lonjakan BBM / material ganda) |
| `SOKA-M9` | Taman Atap & Pohon Soga Menara Soka | Atma | SKU | `12-Aug-26` | `25-Nov-26` | 179.606.000 | 190.000.000 | 60 | **Spike** (4 hari lonjakan BBM / material ganda) |
| `MLTI-RT` | Perawatan & Retensi Taman Cluster Melati Asri | Asmuni | MRI | `01-Jun-26` | `28-Nov-26` | 46.366.000 | 0 | 58 | **Retensi** (upah rutin, pupuk, sulam kecil) |
| `ANGK-RT` | Perawatan & Retensi Lanskap Hotel Anggrek | Cengkir | APH | `01-Jun-26` | `28-Nov-26` | 47.468.000 | 0 | 58 | **Retensi** (upah rutin, pupuk, sulam kecil) |

> **Catatan *Noise* Metadata:** Sesuai dokumen asli UMKM, 7 dari 10 proyek memiliki `Estimasi = 0.00` dan 4 proyek (`HARM-T1`, `BLVD-C7`, `TRAS-SL`, `CNDN-B3`) memiliki tanggal `Mulai` = `Sampai` (tanggal selesai belum diperbarui di sistem akuntansi).

### 2.3. Peta Tata Letak Sel (*Layout*) Tiap Sheet
- **Baris 1–2 (`A1:G2`):** Judul `CV. HIJAU KARYA DUMMY` dan `Costing dan Pembiayaan`.
- **Baris 4–7 (`A4:C7`):** Metadata proyek (`Kode`, `Nama`, `Penanggung Jawab`, `Pelanggan`).
- **Baris 4–7 (`E4:G7`):** Kotak ringkasan `Bahan Terpakai` (`0.00`), `Biaya Langsung`, `Estimasi`, serta `Mulai` & `Sampai`.
- **Baris 9:** `Cetak Per tanggal : 30-Nov-26  13:57` dan `Halaman : 1 dari 1`.
- **Baris 10:** Header tabel utama (7 kolom).
- **Baris 11 s.d. `10 + Jml Baris`:** Baris transaksi mentah.
- **Baris Total & Footer:** 1 baris total di bawah kolom `G` (`Total`), diikuti jeda 1 baris kosong, lalu blok tanda tangan `Disiapkan,`, `Diperiksa,`, `Disetujui,`.

### 2.4. Kamus Kolom Tabel Utama (Baris 10)
| Kolom Excel | Nama Kolom | Tipe Mentah | Contoh Nilai | Deskripsi & Aturan *Wrangling* |
| :---: | :--- | :--- | :--- | :--- |
| `A` | `Tanggal` | String (`DD-MMM-YY`) | `02-Jun-26` | Tanggal pencatatan transaksi. Harus di-parse ke `DATE` (`YYYY-MM-DD`). |
| `B` | `Nomor` | String | `JC0626AD1002` | Nomor bukti jurnal costing dengan pola `JC[MMYY]AD[4-digit]`. Unik per transaksi. |
| `C` | `Jenis` | String (Konstan) | `BL` | Jenis biaya (`BL` = Biaya Langsung). Konstan di seluruh baris. |
| `D` | `Group` | String (Konstan) | `DM` | Grup biaya (`DM` = Direct Material / Biaya Langsung). Konstan di seluruh baris. |
| `E` | `No reff` | String | `BK0626AD4003` / `KK0626AD3002` | Nomor referensi kas/bank: `BK` (Bank Keluar) untuk material/vendor/sewa truk; `KK` (Kas Kecil) untuk BBM/gaji mingguan/fee/pupuk. |
| `F` | `Keterangan` | String (*Free-Text*) | `Tanah paras 8 rit Harmoni T1-GL` | Teks bebas gabungan item, vendor, kuantitas, satuan, dan tag proyek. Perlu *regex/NLP parsing* saat *wrangling*. |
| `G` | `Total` | Integer (Format `#,##0`) | `4,800,000` | Nilai nominal transaksi dalam Rupiah (IDR). |

#### Pola Teks Mentah pada Kolom `Keterangan`
1. `Tanah paras <qty> rit <TagProyek>` / `Tanah Paras <qty> rit <TagProyek>` (acuan Rp 600.000/rit, variasi huruf kapital)
2. `Tanah taman <qty> rit <TagProyek>` (acuan Rp 775.000/rit)
3. `Ops bbm dan lain2 <TagProyek>` (variabel Rp 150.000–Rp 1.200.000; atau Rp 3.500.000–Rp 5.000.000 pada hari *spike*)
4. `Gaji tenaga kerja <TagProyek>` (rutin setiap hari Sabtu)
5. `Bayar sewa truk <VendorTruk> Bagi 2` (Rp 1.500.000 — *catatan: tidak mengandung tag proyek di teksnya*)
6. `<VendorTanaman> Rumput <m2> & Soga <phn> phn` (Rp 19.000/m² + Rp 600.000/phn — *tidak selalu mengandung tag proyek*)
7. `<VendorTanaman> Soga <qty>phn <TagProyek>` atau `<VendorTanaman> Pucuk Merah <qty> phn <TagProyek>`
8. `Steger & bbm <TagProyek>` (Rp 500.000) / `Pupuk & obat hama <TagProyek>` / `Pupuk & pengendalian hama <TagProyek>` (Rp 600.000)
9. `Fee P.<Nama> <TagProyek>` (Rp 1.000.000–Rp 1.500.000)

---

## 3. Dataset 2: Rekap Absensi & Gaji Mingguan (`absensi_gaji/`)

File `DUMMY_RAW_rekap_absensi_gaji_mingguan.xlsx` berisi **26 sheet mingguan** (total **572 baris data pekerja-minggu**).

### 3.1. Perbedaan Antar 26 Sheet Mingguan
- **Penamaan Sheet:** `W01_06Jun` s.d. `W26_28Nov` (format `W[MingguKe]_[TanggalSabtu][Bulan]`), mencakup periode **31 Mei 2026 – 28 November 2026** (siklus Minggu–Sabtu).
- **Perbedaan Konten Antar Sheet:**
  - **Sel `A1`:** Berisi teks periode minggu tersebut (contoh `W01_06Jun`: `PERIODE : 31 Mei - 6 Juni 2026`; `W02_13Jun`: `PERIODE : 7 - 13 Juni 2026`; `W26_28Nov`: `PERIODE : 22 - 28 November 2026`).
  - **Sel `L1`:** Nama kawasan & bulan tutup buku minggu tersebut (`PERAWATAN KAWASAN HARMONI DUMMY <BULAN> 2026`, misal `JUNI 2026` s.d. `NOVEMBER 2026`).
  - **Isi Dinamis Mingguan:** Daftar 22 pekerja & tarifnya **tetap sama di ke-26 sheet**, namun jumlah hari hadir, jam lembur, kemunculan *double shift* (`2`), dan `POTONGAN KASBON` berubah setiap minggu secara stokastik sesuai karakteristik tim.

### 3.2. Struktur Sub-Tabel / Subheader Kategori Tim di Dalam Setiap Sheet
Berbeda dari tabel relasional normal, di dalam setiap sheet terdapat **5 kelompok pekerja** yang dipisahkan oleh baris subheader kategori (kecuali kelompok Team Leader di bagian atas):

| Posisi Baris | Kategori / Subheader | Nomor Urut (`NO`) | Daftar Pekerja & Tarif Harian / Lembur (Rp) | Pola Kehadiran Mingguan |
| :---: | :--- | :---: | :--- | :--- |
| `R05–R06` | *(Tanpa subheader)* — Team Leader | `1`–`2` | `1. IBRANI TL` (Bulanan, tarif/gaji **blank**); `2. JAKA TL` (80.000 / 10.000) | `NO 1` hadir `SEN–SAB` (6 hari); `NO 2` 6–7 hari |
| `R07` | Subheader: **`TIM KEBERSIHAN`** | — | *(Baris pemisah kategori, bukan data pekerja)* | — |
| `R08–R18` | Anggota Tim Kebersihan (11 org) | `3`–`13` | `3–8` (`CORNELIA` s.d. `SALSABILA`): 75.000 / 9.000; `9–13` (`HAFSHAH` s.d. `MARIA`): 65.000 / 9.000 | Rutin 5–7 hari/minggu, lembur 6–17 jam |
| `R19` | Subheader: **`TIM PENYIRAMAN`** | — | *(Baris pemisah kategori, bukan data pekerja)* | — |
| `R20–R21` | Anggota Tim Penyiraman (2 org) | `14`–`15` | `14. KALA`: 125.000 / 16.000; `15. ADINATA`: 70.000 / 9.000 | ~5–6 hari/minggu, **~5% sel hari bernilai `2` (*double shift*)** |
| `R22` | Subheader: **`TIM PEMOTONGAN`** | — | *(Baris pemisah kategori, bukan data pekerja)* | — |
| `R23–R25` | Anggota Tim Pemotongan (3 org) | `16`–`18` | `16. GALUH`: 100.000 / 12.500; `17. ZELDA` & `18. SURYA`: 150.000 / 19.000 | Rotasional 1–3 hari/minggu, lembur 2–5 jam |
| `R26` | Subheader: **`TIM TEKNIKAN`** | — | *(Baris pemisah kategori, bukan data pekerja)* | — |
| `R27–R30` | Anggota Tim Teknikan (4 org) | `19`–`22` | `19. MAMAN`: 150.000 / 19.000; `20. GALANG` & `22. MUNI`: 80.000 / 10.000; `21. IRFAN`: 90.000 / 11.500 | Rotasional 2–3 hari/minggu, lembur 2–5 jam |
| `R32` | Baris **`TOTAL`** | — | Penjumlahan kolom `C` s.d. `P` *(termasuk drag-sum keliru di kolom `L`)* | — |
| `R34` | Kotak Highlight Oranye (`N34`) | — | Menampilkan nilai `TOTAL JUMLAH` (gaji bersih yang harus dibayar) | — |

> **Catatan Baris Kosong:** Baris `R04` (di bawah header) dan `R31` (di atas `TOTAL`) sengaja dikosongkan meniru dokumen asli.

### 3.3. Kamus Kolom Tabel Absensi (Header 2 Baris: `R02` & `R03`)
| Kolom | Header `R02` | Header `R03` | Tipe / Format | Deskripsi & *Known Noise* |
| :---: | :--- | :--- | :--- | :--- |
| `A` | `NO` | — | Integer / Blank | Nomor urut pekerja (`1`–`22`). Bernilai `None` pada baris subheader tim. |
| `B` | `NAMA` | — | String | Nama singkat pekerja (huruf kapital) atau nama subheader tim (`TIM ...`). |
| `C` | — | `MING` | Integer / Blank | Kehadiran hari Minggu (`1` = hadir, `None` = tidak masuk). Teks merah. |
| `D`–`I` | — | `SEN`..`SAB` | Integer / Blank | Kehadiran Senin–Sabtu (`1` = hadir, `2` = *double shift* pada Tim Penyiraman, `None` = tidak masuk). |
| `J` | — | `HARIAN` | Integer | Total unit hari kerja mingguan (`sum(MING..SAB)`). |
| `K` | — | `LEMBUR` | Integer / Blank | **Total jam lembur** dalam seminggu. *(Nama kolom duplikat dengan kolom `M`!)*. Blank untuk `NO 1`. |
| `L` | `GAJI` | — | Integer / Blank | Tarif upah harian (Rp). Blank untuk `NO 1`. **Noise:** Baris `TOTAL` (`R32`) ikut menjumlahkan kolom ini (`1,850,000`). |
| `M` | `LEMBUR` | — | Integer / Blank | **Nominal uang lembur** (Rp = `jam_lembur × tarif_lembur`). *(Nama kolom duplikat dengan kolom `K`!)*. |
| `N` | `TOTAL GAJI` | — | Integer / Blank | Gaji kotor mingguan (`HARIAN × GAJI + LEMBUR_Rp`). Blank untuk `NO 1`. |
| `O` | `POTONGAN` | `KASBON` | Integer / Blank | Potongan kasbon (~10% baris acak, Rp 50.000–Rp 200.000). Mayoritas blank; di baris `TOTAL` bernilai `-` jika 0. |
| `P` | `JUMLAH` | — | Integer / Blank | Gaji bersih dibayarkan (`TOTAL GAJI - POTONGAN KASBON`). Blank untuk `NO 1`. |

---

## 4. Dataset 3: Laporan Detail Buku Bantu HPP (`buku_bantu_hpp/`)

### 4.1. Perbedaan File `.xlsx` vs `.csv`
Kedua file berisi **977 baris transaksi** yang sama (608 transaksi dari 10 proyek *Costing* + 360 transaksi non-*Costing* + ~1% baris duplikat):
- **`DUMMY_RAW_buku_bantu_hpp.xlsx` (Sheet tunggal `Buku_Bantu_HPP`):** Menyertakan styling akuntansi (format angka `#,##0.00`, *border* tabel, `Halaman : 1 dari 12` di `G1`, serta blok tanda tangan `Disiapkan,`, `Diperiksa,`, `Disetujui,` di baris `990–993`).
- **`DUMMY_RAW_buku_bantu_hpp.csv` (UTF-8):** Ekspor mentah dari laporan yang sama **tanpa** kolom tambahan, namun **tetap menyertakan** 6 baris header laporan di atas, 1 baris `Saldo Awal :`, dan 3 baris footer (`Total :`, `Mutasi :`, `Saldo Akhir :`) di bawah tabel sehingga tim DS harus melakukan *skiprows* & *filter footer* saat *parsing*.

### 4.2. Komposisi Sumber Transaksi di Buku Bantu HPP
- **608 transaksi dari 10 proyek *Costing*:** Tanggal dan nominal `Debet` sama persis dengan `Total` di `costing_pembiayaan/` sehingga dapat direkonsiliasi.
- **360 transaksi lintas proyek / operasional lain (tanpa `project_id`):** Mencakup `Ops bbm dan lain2 <Zona>`, `Ops <Nama> P.<Zona>`, `Konsumsi bersama <Zona>`, `Peralatan kerja <Zona>`, `Upah ptg rumput <Zona>`, `Rumput ...`, `Ongkir kirim pupuk ...`, `Tanah taman 1 pickup ...`, dan `Kolam Pembayaran ke-<n>` pada zona seperti `Bund NWS`, `Fasum Utara`, `GCA`, `Improve`, `Tanjakan`, `Berm & Taman`, `Parkiran Barat`, `Main Gate`, `Ex Pagar`, `KavKos FGH`, `KavKos JLM`, `Nursery`, `Plaza Timur`, `Kolam Utama`, `P.NWP`, dan `P.NWL`.
- **~1% baris duplikat:** Mensimulasikan *glitch* ekspor ganda pada sistem akuntansi.

### 4.3. Kamus Kolom Buku Bantu HPP (Baris Header `7` di `.xlsx` / Baris `7` di `.csv`)
| Kolom | Nama Kolom | Tipe Mentah | Contoh Nilai | Deskripsi & *Known Noise* |
| :---: | :--- | :--- | :--- | :--- |
| `A` | `Tanggal` | String | `01-Jun-26` / `10-Nov-2` | Tanggal jurnal. **Noise:** ~10% baris terpotong digit akhir tahunnya (`DD-MMM-2`). |
| `B` | `Nomor Jurnal` | String | `GL0626AD0103` | Nomor jurnal buku besar (`GL[MMYY]AD[4-digit]`). Bisa duplikat pada baris *glitch* (~1%). |
| `C` | `Kode` | String (Konstan) | `kas` | Seluruh 977 baris bernilai `kas` meskipun sumber aslinya Bank Keluar (`BK`). |
| `D` | `Keterangan` | String (*Free-Text*) | `Ops bbm dan lain2 Berm &` | Deskripsi transaksi. **Noise:** ~15% terpotong di **28 karakter**; ~4% spasi ganda / huruf kecil semua. |
| `E` | `No. Referensi` | String (Konstan) | `-` | Seluruh baris diisi `-` (tidak terhubung langsung ke `No reff` di Costing). |
| `F` | `Debet` | Float (Format `#,##0.00`) | `600,000.00` | Nilai pengeluaran HPP dalam Rupiah. |
| `G` | `Kredit` | Float (Konstan) | `0.00` | Bernilai `0.00` pada seluruh baris transaksi. |
| `H` | `Saldo` | Blank / Float | `None` (transaksi); `120,000,000,000.00` (awal) | **Blank** di seluruh 977 baris transaksi; hanya terisi di `Saldo Awal` (`120,000,000,000.00`) dan `Saldo Akhir` (`122,267,589,000.00`). |

---

## 5. Panduan Keterhubungan Lintas Dokumen (Untuk *Wrangling* Tim DS)

1. **Costing ↔ Buku Bantu HPP:** Lakukan pencocokan menggunakan pasangan `(Tanggal_normalized, Nominal)` dan *fuzzy/substring matching* pada kolom `Keterangan` (dengan memperhatikan ~15% *truncation* 28 karakter dan ~10% `Tanggal` terpotong di HPP). Transaksi HPP yang tidak cocok dengan 10 proyek *Costing* diklasifikasikan sebagai biaya operasional/proyek luar.
2. **Absensi & Gaji Mingguan ↔ Costing (`Gaji tenaga kerja ...`):** Rekap mingguan di `absensi_gaji/` merepresentasikan rincian tenaga kerja harian per minggu (Sabtu), sedangkan di `costing_pembiayaan/` tercatat secara agregat mingguan setiap hari Sabtu sebagai `Gaji tenaga kerja <TagProyek>`.
3. **Pencegahan *Data Leakage*:** Karena seluruh 3 dataset mencakup periode **Juni–November 2026** (6 bulan / 26 minggu), tim DS wajib melakukan pembagian *train/test split* secara **kronologis (*temporal split*)**, misalnya Juni–September 2026 untuk *training* dan Oktober–November 2026 untuk *testing*.
