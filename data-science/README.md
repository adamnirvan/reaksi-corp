# Data Science — REAKSI-CORP

Dokumentasi dan kamus data (*data dictionary*) untuk dataset mentah pada direktori `data-science/`.

> **Catatan Penting:** Seluruh data di dalam `datasets/raw/` merupakan **data dummy sintetis** (`CV. HIJAU KARYA DUMMY`), **bukan data transaksi asli perusahaan**. Semua nama entitas, kode proyek, kawasan, vendor, dan pekerja adalah fiktif.

---

## 1. Struktur Folder

```text
data-science/
├── README.md
└── datasets/
    ├── raw/
    │   ├── costing-pembiayaan/   # 10 file per proyek + 1 file gabungan (10 sheet)
    │   ├── absensi-gaji/         # 1 file rekap mingguan (26 sheet x 22 pekerja)
    │   └── buku-bantu-hpp/       # 1 file Excel + 1 file CSV (977 transaksi)
    └── processed/                # Hasil data yang sudah dibersihkan (wrangling)
```

Dataset di `datasets/raw/` sengaja dibiarkan dalam kondisi **mentah** (belum dibersihkan, dinormalisasi, atau diekstrak teksnya) agar tim Data Science bisa langsung melatih *pipeline data wrangling*, rekonsiliasi lintas dokumen, dan pemodelan *time-series* seperti menghadapi laporan operasional UMKM yang sebenarnya.

---

## 2. Latar Belakang & Cara Pembuatan Data

- **Referensi Format:** Tata letak laporan, struktur kolom, tarif upah harian/lembur (Rp 65.000–Rp 150.000/hari; lembur Rp 9.000–Rp 19.000/jam), harga satuan material lanskap (tanah paras Rp 600.000/rit, tanah taman Rp 775.000/rit, rumput Rp 19.000/m², pohon soga Rp 600.000/pohon, sewa truk Rp 1.500.000/rit, pupuk Rp 600.000/paket, serta Ops BBM variabel), hingga jenis *noise* pencatatan diadaptasi dari 3 sampel laporan asli UMKM kontraktor lanskap.
- **Metode Generate:** Dibuat secara deterministik dengan Python (`numpy`, `Faker` locale `id_ID`, `openpyxl`) menggunakan `SEED = 42`.
- **Rentang Waktu:** **Juni – November 2026** (6 bulan penuh / 26 minggu kalender Minggu–Sabtu), cocok untuk *temporal train/test split* tanpa *data leakage*.
- **Pola Perilaku Tersembunyi (Tanpa Kolom Label):**
  Di balik 10 proyek pada *Costing dan Pembiayaan*, terdapat 4 pola biaya alami sebagai sinyal untuk model AI:
  - **Normal (*On-Track*):** `HARM-T1`, `MRPT-VG`, `GRNH-U2` (belanja material & upah mingguan stabil).
  - **Pemborosan Bertahap (*Slow Burn*):** `BLVD-C7`, `LMBH-PN`, `TRAS-SL` (upah/lembur terus naik dan pembelian tanah/rumput berulang).
  - **Lonjakan Ekstrem (*Spike*):** `CNDN-B3`, `SOKA-M9` (ada beberapa hari dengan `Ops bbm dan lain2` Rp 3,5–5 juta atau transaksi material ganda dalam sehari).
  - **Perawatan / Retensi Rutin:** `MLTI-RT`, `ANGK-RT` (didominasi upah mingguan skala kecil, pemupukan berkala, angkut sampah, dan sulam tanaman).

---

## 3. Daftar *Noise* Mentah (Panduan *Wrangling*)

### A. Costing dan Pembiayaan (`datasets/raw/costing-pembiayaan/`)
1. **Header & footer non-tabular:** Ada judul perusahaan, blok metadata proyek, kotak ringkasan (`Bahan Terpakai`, `Biaya Langsung`, `Estimasi`), baris total, dan blok tanda tangan (`Disiapkan,`, `Diperiksa,`, `Disetujui,`) di luar tabel utama.
2. **Metadata tidak lengkap:** Kolom `Estimasi` bernilai `0.00` pada 7 dari 10 proyek, dan tanggal `Mulai` = `Sampai` pada 4 proyek.
3. **Kolom `Keterangan` tidak terstruktur:** Nama vendor, item, kuantitas, satuan, dan tag proyek digabung dalam satu teks bebas dengan kapitalisasi yang tidak konsisten (misalnya `Tanah paras` vs `Tanah Paras`, `Rumput 550 & Soga 5 phn`, `Bayar sewa truk ... Bagi 2`).

### B. Rekap Absensi & Gaji Mingguan (`datasets/raw/absensi-gaji/`)
1. **Header 2 baris & nama kolom kembar:** Ada dua kolom bernama `LEMBUR` (kolom `K` = jam lembur, kolom `M` = nominal rupiah lembur).
2. **Subheader di tengah tabel:** Baris kategori (`TIM KEBERSIHAN`, `TIM PENYIRAMAN`, `TIM PEMOTONGAN`, `TIM TEKNIKAN`) disisipkan tanpa nomor urut di antara baris pekerja.
3. **Team Leader bulanan (`NO 1`):** Hadir 6 hari (`SEN`–`SAB`), tetapi sel `LEMBUR`, `GAJI`, `TOTAL GAJI`, `POTONGAN KASBON`, dan `JUMLAH` dibiarkan kosong (*blank*).
4. **Sel kosong (*blank*) vs nol:** Hari tidak masuk dan `POTONGAN KASBON` yang tidak ada transaksi dibiarkan kosong, bukan `0`.
5. **Double shift:** Sekitar ~5% hari kerja pada `TIM PENYIRAMAN` bernilai `2`.
6. **Kesalahan *drag-sum* pada baris `TOTAL`:** Baris `TOTAL` ikut menjumlahkan kolom tarif harian `GAJI` (kolom `L`), serta ada kotak *highlight* oranye terpisah di bawah tabel.

### C. Laporan Detail Buku Bantu HPP (`datasets/raw/buku-bantu-hpp/`)
1. **Tanpa kolom `project_id`:** Transaksi 10 proyek *Costing* bercampur dengan transaksi operasional/kawasan lain, sehingga perlu pencocokan tanggal, nominal `Debet`, dan ekstraksi teks `Keterangan`.
2. **Kolom `Kode` & `No. Referensi` tidak informatif:** Semua baris berisi `Kode = kas` (padahal sumber aslinya Bank Keluar/`BK`) dan `No. Referensi = -`.
3. **Kolom `Saldo` kosong di baris transaksi:** Hanya terisi pada baris `Saldo Awal` dan `Saldo Akhir`.
4. **Teks `Keterangan` terpotong:** Sekitar ~15% baris terpotong pada batas 28 karakter (misalnya `Ops bbm dan lain2 ...`).
5. **Tanggal terpotong:** Sekitar ~10% baris pada kolom `Tanggal` terpotong di digit akhir tahun (misalnya `10-Nov-2`).
6. **Duplikat & spasi ganda:** Sekitar ~1% baris terduplikasi dan ~4% memiliki spasi ganda atau huruf kecil yang tidak konsisten.

---

## 4. Kamus Data (*Data Dictionary*)

### Ringkasan Dataset

| Subfolder (`datasets/raw/`) | File | Fungsi Utama | Jumlah Baris Data |
| :--- | :--- | :--- | :---: |
| `costing-pembiayaan/` | `DUMMY_RAW_costing_<KODE>.xlsx` (10 file) & `DUMMY_RAW_costing_all_projects.xlsx` (1 file, 10 sheet) | Mencatat biaya langsung (*Direct Material / Biaya Langsung*) per proyek. Sumber utama pemetaan biaya ke proyek. | **608** transaksi (lintas 10 proyek) |
| `absensi-gaji/` | `DUMMY_RAW_rekap_absensi_gaji_mingguan.xlsx` (1 file, 26 sheet mingguan) | Mencatat kehadiran harian (`MING`–`SAB`), jam lembur, tarif harian, nominal lembur, potongan kasbon, dan total upah 22 pekerja per minggu. | **572** baris pekerja-minggu (26 minggu × 22 pekerja) |
| `buku-bantu-hpp/` | `DUMMY_RAW_buku_bantu_hpp.xlsx` (sheet `Buku_Bantu_HPP`) & `DUMMY_RAW_buku_bantu_hpp.csv` | Buku besar pembantu HPP (`05.1101`) lintas seluruh proyek dan operasional umum (termasuk transaksi di luar 10 proyek *Costing*). | **977** transaksi (termasuk ~1% duplikat) |

---

### 4.1. Costing dan Pembiayaan (`costing-pembiayaan/`)

- **10 File Per Proyek (`DUMMY_RAW_costing_<KODE>.xlsx`):** Masing-masing berisi 1 sheet bernama `<KODE>` (contoh: `HARM-T1`), mensimulasikan unggahan laporan per proyek secara terpisah.
- **1 File Gabungan (`DUMMY_RAW_costing_all_projects.xlsx`):** Berisi 10 sheet sekaligus dengan isi yang 100% identik dengan file satuan.

#### Profil 10 Proyek

| Kode / Sheet | Nama Proyek (`C5`) | PIC (`C6`) | Pelanggan (`C7`) | Mulai (`E7`) | Sampai (`F7`) | Biaya Langsung (`F6`, Rp) | Estimasi (`G6`, Rp) | Jml Baris | Pola Tersembunyi |
| :--- | :--- | :--- | :--- | :---: | :---: | ---: | ---: | :---: | :--- |
| `HARM-T1` | Penghijauan Taman Cluster Harmoni Timur | Estiawan | GHN | `02-Jun-26` | `02-Jun-26` *(noise)* | 129.369.000 | 0 | 56 | **On-Track** |
| `MRPT-VG` | Pekerjaan Vertical Garden Hotel Merpati | Damu | MHS | `15-Jun-26` | `12-Sep-26` | 110.293.000 | 145.000.000 | 58 | **On-Track** |
| `GRNH-U2` | Pekerjaan Taman Rumput & Pohon Kawasan Greenhill | Vicky | GPM | `10-Jul-26` | `24-Oct-26` | 131.697.000 | 0 | 60 | **On-Track** |
| `BLVD-C7` | Pekerjaan Taman Koridor Ruko Boulevard C7 | Hafshah | SBN | `18-Jun-26` | `18-Jun-26` *(noise)* | 200.739.000 | 0 | 66 | **Slow Burn** |
| `LMBH-PN` | Penataan Lanskap Resort Lembah Pinus | Cayadi | LPP | `01-Jul-26` | `31-Oct-26` | 225.105.000 | 180.000.000 | 68 | **Slow Burn** |
| `TRAS-SL` | Pekerjaan Penghijauan Kawasan Bisnis Teras Selatan | Mala | TSK | `03-Aug-26` | `03-Aug-26` *(noise)* | 172.560.000 | 0 | 66 | **Slow Burn** |
| `CNDN-B3` | Penghijauan Boulevard Cluster Cendana Barat | Surya | CKR | `15-Jul-26` | `15-Jul-26` *(noise)* | 149.072.000 | 0 | 58 | **Spike** |
| `SOKA-M9` | Taman Atap & Pohon Soga Menara Soka | Atma | SKU | `12-Aug-26` | `25-Nov-26` | 179.606.000 | 190.000.000 | 60 | **Spike** |
| `MLTI-RT` | Perawatan & Retensi Taman Cluster Melati Asri | Asmuni | MRI | `01-Jun-26` | `28-Nov-26` | 46.366.000 | 0 | 58 | **Retensi** |
| `ANGK-RT` | Perawatan & Retensi Lanskap Hotel Anggrek | Cengkir | APH | `01-Jun-26` | `28-Nov-26` | 47.468.000 | 0 | 58 | **Retensi** |

#### Tata Letak Sel (*Layout*) Tiap Sheet
- `A1:G2`: Judul `CV. HIJAU KARYA DUMMY` dan `Costing dan Pembiayaan`.
- `A4:C7`: Metadata proyek (`Kode`, `Nama`, `Penanggung Jawab`, `Pelanggan`).
- `E4:G7`: Ringkasan `Bahan Terpakai` (`0.00`), `Biaya Langsung`, `Estimasi`, serta `Mulai` & `Sampai`.
- Baris `9`: `Cetak Per tanggal : 30-Nov-26  13:57` dan `Halaman : 1 dari 1`.
- Baris `10`: Header tabel utama (7 kolom).
- Baris `11` s.d. `10 + Jml Baris`: Baris transaksi mentah.
- Footer: 1 baris `Total` di bawah kolom `G`, jeda 1 baris kosong, lalu blok tanda tangan.

#### Kamus Kolom Tabel Utama (Baris 10)

| Kolom | Nama Kolom | Tipe Mentah | Contoh Nilai | Deskripsi & Aturan *Wrangling* |
| :---: | :--- | :--- | :--- | :--- |
| `A` | `Tanggal` | String (`DD-MMM-YY`) | `02-Jun-26` | Tanggal transaksi. Perlu di-parse ke `DATE` (`YYYY-MM-DD`). |
| `B` | `Nomor` | String | `JC0626AD1002` | Nomor bukti jurnal costing (`JC[MMYY]AD[4-digit]`). Unik per transaksi. |
| `C` | `Jenis` | String (Konstan) | `BL` | Jenis biaya (`BL` = Biaya Langsung). |
| `D` | `Group` | String (Konstan) | `DM` | Grup biaya (`DM` = Direct Material). |
| `E` | `No reff` | String | `BK0626AD4003` / `KK0626AD3002` | Referensi kas/bank: `BK` (Bank Keluar) untuk material/vendor/sewa truk; `KK` (Kas Kecil) untuk BBM/gaji/fee/pupuk. |
| `F` | `Keterangan` | String (*Free-Text*) | `Tanah paras 8 rit Harmoni T1-GL` | Teks bebas gabungan item, vendor, kuantitas, satuan, dan tag proyek. Perlu *regex/NLP parsing*. |
| `G` | `Total` | Integer (`#,##0`) | `4,800,000` | Nilai transaksi dalam Rupiah (IDR). |

---

### 4.2. Rekap Absensi & Gaji Mingguan (`absensi-gaji/`)

File `DUMMY_RAW_rekap_absensi_gaji_mingguan.xlsx` berisi **26 sheet mingguan** (`W01_06Jun` s.d. `W26_28Nov`) untuk periode **31 Mei – 28 November 2026** (siklus Minggu–Sabtu), dengan total **572 baris pekerja-minggu**.

- **Sel `A1`:** Teks periode minggu (misalnya `PERIODE : 31 Mei - 6 Juni 2026`).
- **Sel `L1`:** Nama kawasan & bulan tutup buku (`PERAWATAN KAWASAN HARMONI DUMMY <BULAN> 2026`).
- **Baris `R04` dan `R31`:** Sengaja dikosongkan meniru dokumen asli.

#### Struktur Kelompok Pekerja per Sheet

| Baris | Kategori / Subheader | `NO` | Daftar Pekerja & Tarif Harian / Lembur (Rp) | Pola Kehadiran Mingguan |
| :---: | :--- | :---: | :--- | :--- |
| `R05–R06` | *(Tanpa subheader)* — Team Leader | `1`–`2` | `1. IBRANI TL` (Bulanan, tarif/gaji **blank**); `2. JAKA TL` (80.000 / 10.000) | `NO 1` hadir `SEN–SAB` (6 hari); `NO 2` 6–7 hari |
| `R07` | Subheader: **`TIM KEBERSIHAN`** | — | *(Baris pemisah kategori)* | — |
| `R08–R18` | Anggota Tim Kebersihan (11 org) | `3`–`13` | `3–8` (`CORNELIA`–`SALSABILA`): 75.000 / 9.000; `9–13` (`HAFSHAH`–`MARIA`): 65.000 / 9.000 | 5–7 hari/minggu, lembur 6–17 jam |
| `R19` | Subheader: **`TIM PENYIRAMAN`** | — | *(Baris pemisah kategori)* | — |
| `R20–R21` | Anggota Tim Penyiraman (2 org) | `14`–`15` | `14. KALA`: 125.000 / 16.000; `15. ADINATA`: 70.000 / 9.000 | ~5–6 hari/minggu, **~5% sel hari bernilai `2` (*double shift*)** |
| `R22` | Subheader: **`TIM PEMOTONGAN`** | — | *(Baris pemisah kategori)* | — |
| `R23–R25` | Anggota Tim Pemotongan (3 org) | `16`–`18` | `16. GALUH`: 100.000 / 12.500; `17. ZELDA` & `18. SURYA`: 150.000 / 19.000 | 1–3 hari/minggu, lembur 2–5 jam |
| `R26` | Subheader: **`TIM TEKNIKAN`** | — | *(Baris pemisah kategori)* | — |
| `R27–R30` | Anggota Tim Teknikan (4 org) | `19`–`22` | `19. MAMAN`: 150.000 / 19.000; `20. GALANG` & `22. MUNI`: 80.000 / 10.000; `21. IRFAN`: 90.000 / 11.500 | 2–3 hari/minggu, lembur 2–5 jam |
| `R32` | Baris **`TOTAL`** | — | Penjumlahan kolom `C`–`P` *(termasuk drag-sum keliru di kolom `L`)* | — |
| `R34` | Kotak Oranye (`N34`) | — | Menampilkan nilai `TOTAL JUMLAH` (gaji bersih dibayar) | — |

#### Kamus Kolom Tabel Absensi (Header 2 Baris: `R02` & `R03`)

| Kolom | Header `R02` | Header `R03` | Tipe / Format | Deskripsi & *Known Noise* |
| :---: | :--- | :--- | :--- | :--- |
| `A` | `NO` | — | Integer / Blank | Nomor urut (`1`–`22`). `None` pada baris subheader tim. |
| `B` | `NAMA` | — | String | Nama pekerja atau subheader tim (`TIM ...`). |
| `C` | — | `MING` | Integer / Blank | Kehadiran Minggu (`1` = hadir, `None` = absen). |
| `D`–`I` | — | `SEN`..`SAB` | Integer / Blank | Kehadiran Senin–Sabtu (`1` = hadir, `2` = *double shift*, `None` = absen). |
| `J` | — | `HARIAN` | Integer | Total hari kerja mingguan (`sum(MING..SAB)`). |
| `K` | — | `LEMBUR` | Integer / Blank | **Total jam lembur** *(nama kolom kembar dengan `M`)*. Blank untuk `NO 1`. |
| `L` | `GAJI` | — | Integer / Blank | Tarif harian (Rp). Blank untuk `NO 1`. **Noise:** Ikut terjumlah di baris `TOTAL` (`1,850,000`). |
| `M` | `LEMBUR` | — | Integer / Blank | **Nominal uang lembur** (`jam × tarif`) *(nama kolom kembar dengan `K`)*. |
| `N` | `TOTAL GAJI` | — | Integer / Blank | Gaji kotor (`HARIAN × GAJI + LEMBUR_Rp`). Blank untuk `NO 1`. |
| `O` | `POTONGAN` | `KASBON` | Integer / Blank | Potongan kasbon (~10% baris acak, Rp 50.000–Rp 200.000). |
| `P` | `JUMLAH` | — | Integer / Blank | Gaji bersih (`TOTAL GAJI - POTONGAN KASBON`). Blank untuk `NO 1`. |

---

### 4.3. Laporan Detail Buku Bantu HPP (`buku-bantu-hpp/`)

- **`DUMMY_RAW_buku_bantu_hpp.xlsx` (sheet `Buku_Bantu_HPP`)** & **`DUMMY_RAW_buku_bantu_hpp.csv` (UTF-8):** Sama-sama berisi **977 baris transaksi** (608 transaksi dari 10 proyek *Costing* + 360 transaksi operasional/proyek luar + ~1% duplikat).
- Keduanya tetap menyertakan 6 baris header laporan di atas, 1 baris `Saldo Awal :`, dan 3 baris footer (`Total :`, `Mutasi :`, `Saldo Akhir :`) sehingga perlu *skiprows* dan *filter footer* saat *parsing*.

#### Kamus Kolom Buku Bantu HPP (Baris Header `7`)

| Kolom | Nama Kolom | Tipe Mentah | Contoh Nilai | Deskripsi & *Known Noise* |
| :---: | :--- | :--- | :--- | :--- |
| `A` | `Tanggal` | String | `01-Jun-26` / `10-Nov-2` | Tanggal jurnal. **Noise:** ~10% terpotong digit akhir tahunnya (`DD-MMM-2`). |
| `B` | `Nomor Jurnal` | String | `GL0626AD0103` | Nomor jurnal buku besar (`GL[MMYY]AD[4-digit]`). |
| `C` | `Kode` | String (Konstan) | `kas` | Seluruh 977 baris bernilai `kas` meski sumber aslinya `BK`. |
| `D` | `Keterangan` | String (*Free-Text*) | `Ops bbm dan lain2 Berm &` | Deskripsi transaksi. **Noise:** ~15% terpotong di **28 karakter**; ~4% spasi ganda / huruf kecil. |
| `E` | `No. Referensi` | String (Konstan) | `-` | Seluruh baris diisi `-`. |
| `F` | `Debet` | Float (`#,##0.00`) | `600,000.00` | Nilai pengeluaran HPP (IDR). |
| `G` | `Kredit` | Float (Konstan) | `0.00` | Seluruh baris bernilai `0.00`. |
| `H` | `Saldo` | Blank / Float | `None` (transaksi) | **Blank** di baris transaksi; hanya terisi di `Saldo Awal` (`120,000,000,000.00`) dan `Saldo Akhir` (`122,267,589,000.00`). |

---

## 5. Panduan Keterhubungan Lintas Dokumen & Batasan

1. **Costing ↔ Buku Bantu HPP:** Cocokkan menggunakan `(Tanggal_normalized, Nominal)` serta *fuzzy/substring matching* pada `Keterangan` (perhatikan ~15% *truncation* 28 karakter dan ~10% `Tanggal` terpotong di HPP). Transaksi HPP yang tidak cocok dengan 10 proyek *Costing* masuk ke kategori biaya operasional/proyek luar.
2. **Absensi & Gaji ↔ Costing:** Rekap mingguan di `absensi-gaji/` adalah rincian upah harian per minggu (Sabtu), yang di `costing-pembiayaan/` tercatat secara agregat setiap Sabtu sebagai `Gaji tenaga kerja <TagProyek>`.
3. **Pencegahan *Data Leakage*:** Gunakan pembagian *train/test split* secara **kronologis (*temporal split*)**, misalnya Juni–September 2026 untuk *training* dan Oktober–November 2026 untuk *testing*.
4. **Kalibrasi Sebelum Produksi:** Karena data ini sintetis dan belum memodelkan inflasi harga material, kelangkaan musiman, cuaca ekstrem, maupun keterlambatan termin klien secara penuh, setiap model *early warning* **wajib dikalibrasi ulang** dengan data transaksi asli sebelum dipakai untuk keputusan finansial nyata.
