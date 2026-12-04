# Proses Bisnis Star Generation Classes — dari awal sampai akhir

**Penulis:** Jidan Fatahillah  
**Tanggal:** 4 Desember 2026  
**Acuan:** _Take Home Test — Full Stack Developer_ (PT. Generasi Bintang Cemerlang), [`DECISIONS.md`](../DECISIONS.md), [`ARCHITECTURE.md`](../ARCHITECTURE.md)

Dokumen ini menjelaskan seluruh alur bisnis aplikasi kelas kelompok Star Generation dalam bahasa sehari-hari: siapa melakukan apa, kapan uang dan jam berpindah, aturan apa yang dijaga sistem, dan bagaimana angka-angka di layar dihitung. Setiap aturan di sini ditegakkan oleh aplikasi (dan sebagian besar juga oleh database), bukan sekadar anjuran.

---

## Daftar isi

1. [Gambaran singkat](#1-gambaran-singkat)
2. [Peran dan hak akses](#2-peran-dan-hak-akses)
3. [Alur lengkap dalam satu gambar](#3-alur-lengkap-dalam-satu-gambar)
4. [Tahap 1 — Admin membuat kelas](#4-tahap-1--admin-membuat-kelas)
5. [Tahap 2 — Siswa mendaftar dan menerima tagihan](#5-tahap-2--siswa-mendaftar-dan-menerima-tagihan)
6. [Tahap 3 — Pembayaran](#6-tahap-3--pembayaran)
7. [Tahap 4 — Tutor menjadwalkan pertemuan](#7-tahap-4--tutor-menjadwalkan-pertemuan)
8. [Tahap 5 — Pertemuan berlangsung dan jam terpakai](#8-tahap-5--pertemuan-berlangsung-dan-jam-terpakai)
9. [Tahap 6 — Jam hampir habis, isi ulang, dan jam habis](#9-tahap-6--jam-hampir-habis-isi-ulang-dan-jam-habis)
10. [Tahap 7 — Logbook bulanan](#10-tahap-7--logbook-bulanan)
11. [Tahap 8 — Review dan persetujuan logbook](#11-tahap-8--review-dan-persetujuan-logbook)
12. [Tahap 9 — Honor tutor dan pembayaran honor](#12-tahap-9--honor-tutor-dan-pembayaran-honor)
13. [Tahap 10 — Laporan keuangan: margin, untung, uang muka](#13-tahap-10--laporan-keuangan-margin-untung-uang-muka)
14. [Koreksi: refund, penyesuaian jam, pembatalan](#14-koreksi-refund-penyesuaian-jam-pembatalan)
15. [Perubahan kelas setelah ada siswa](#15-perubahan-kelas-setelah-ada-siswa)
16. [Akun, notifikasi, dokumen PDF, dan log audit](#16-akun-notifikasi-dokumen-pdf-dan-log-audit)
17. [Contoh lengkap dengan angka](#17-contoh-lengkap-dengan-angka)
18. [Status dan perpindahannya](#18-status-dan-perpindahannya)
19. [Pengaturan yang bisa diubah admin](#19-pengaturan-yang-bisa-diubah-admin)
20. [Ringkasan aturan dan cara sistem menjaganya](#20-ringkasan-aturan-dan-cara-sistem-menjaganya)
21. [Daftar istilah](#21-daftar-istilah)

---

## 1. Gambaran singkat

Star Generation menjual **kelas kelompok**: satu tutor mengajar beberapa siswa sekaligus.

- **Siswa** membeli **paket jam** (misalnya 12 jam) dengan **tarif siswa per jam** kelas itu, dan **membayar di muka** sebelum mendapat akses.
- **Tutor** dibayar **tarif tutor per jam** untuk setiap pertemuan yang ia ajar, **berapa pun jumlah siswanya**.
- **Margin** kelas = apa yang dibayar siswa − apa yang didapat tutor.
- Setelah mengajar, tutor mengisi **logbook bulanan** per kelas (satu catatan per pertemuan). Admin **memeriksa dan menyetujui** logbook sebelum siswa dan orang tua bisa membacanya, dan honor tutor baru tercatat setelah disetujui.
- Pembayaran **disimulasikan**: tidak ada payment gateway; admin mengonfirmasi transfer secara manual.

Sebelumnya proses ini berjalan di spreadsheet dan WhatsApp. Aplikasi ini menjawab empat masalah dari brief: sisa jam setiap siswa, tagihan yang belum dibayar, untung-tidaknya setiap kelas, dan berapa honor tutor bulan ini.

## 2. Peran dan hak akses

Tidak ada pendaftaran mandiri (sign-up). Akun dibuat oleh admin. Akun contoh (seed):

| Peran                 | Email                   | Kata sandi     |
| --------------------- | ----------------------- | -------------- |
| Admin (Nadia Admin)   | `admin@sg.test`         | `StarGen#2026` |
| Tutor (Ayu Lestari)   | `tutor.ayu@sg.test`     | `StarGen#2026` |
| Tutor (Bima Pratama)  | `tutor.bima@sg.test`    | `StarGen#2026` |
| Siswa (Citra Dewi)    | `student.citra@sg.test` | `StarGen#2026` |
| Siswa (Dimas Saputra) | `student.dimas@sg.test` | `StarGen#2026` |
| Siswa (Eka Wijaya)    | `student.eka@sg.test`   | `StarGen#2026` |

Seed juga berisi satu kelas, **Math Olympiad — Group A**, dengan kapasitas 2 siswa, paket 12 jam, tarif siswa Rp150.000/jam, tarif tutor Rp100.000/jam, tutor Ayu Lestari.

| Hal                                           | Admin            | Tutor                       | Siswa                          |
| --------------------------------------------- | ---------------- | --------------------------- | ------------------------------ |
| Membuat dan mengubah kelas, tarif, kapasitas  | Ya               | —                           | —                              |
| Melihat semua siswa, tagihan, jadwal, logbook | Ya               | Hanya kelas yang ditugaskan | Hanya kelas yang sudah dibayar |
| Menjadwalkan pertemuan                        | Ya (semua kelas) | Ya (kelasnya sendiri)       | —                              |
| Menulis catatan logbook                       | —                | Ya                          | —                              |
| Menyetujui logbook                            | **Hanya admin**  | —                           | —                              |
| Membaca logbook                               | Semua            | Kelasnya sendiri            | Hanya yang sudah disetujui     |
| Melihat honor tutor                           | Semua tutor      | Hanya miliknya              | —                              |
| Melihat tarif siswa, nilai tagihan, margin    | Ya               | **Tidak pernah**            | Hanya tagihannya sendiri       |
| Menandai tagihan lunas                        | Ya               | —                           | Hanya "lapor sudah bayar"      |

Aturan akses ini dijaga di API **dan** di database (Row Level Security dikunci untuk Data API Supabase), sehingga tidak bisa ditembus dengan memanggil API secara langsung.

## 3. Alur lengkap dalam satu gambar

```mermaid
flowchart TD
  A[Admin membuat kelas<br/>tarif siswa, tarif tutor, kapasitas, tutor] --> B[Siswa memilih kelas dan paket]
  B --> C[Tagihan terbit<br/>jam × tarif siswa<br/>kursi ditahan 48 jam]
  C -->|Siswa transfer & lapor| D[Admin cek rekening<br/>tandai Lunas]
  C -->|Lewat 48 jam tanpa bayar| X[Tagihan batal otomatis<br/>kursi dilepas]
  D --> E[Jam masuk ke saldo siswa<br/>siswa melihat jadwal]
  E --> F[Tutor menjadwalkan pertemuan<br/>WIB, tidak boleh bentrok]
  F --> G[Pertemuan selesai<br/>jam setiap siswa terpotong]
  G -->|Sisa < 3 jam| H[Tagihan isi ulang otomatis]
  H --> D
  G --> I[Tutor menulis catatan logbook]
  I -->|Bulan berakhir| J[Tutor mengajukan logbook]
  J --> K[Admin melihat pratinjau honor]
  K -->|Ada masalah| L[Minta revisi + catatan] --> I
  K -->|Setuju| M[Logbook disetujui & terkunci<br/>honor tutor tercatat<br/>siswa bisa membaca]
  M --> N[Admin menyiapkan pembayaran honor<br/>transfer, tandai dibayar, slip PDF]
  M --> O[Laporan: margin, untung sejauh ini, uang muka]
```

## 4. Tahap 1 — Admin membuat kelas

Admin mengisi: nama kelas, tutor, **jumlah kursi (kapasitas)**, **jam per paket**, **tarif siswa per jam**, **tarif tutor per jam**, dan deskripsi.

- **Harga paket** = jam per paket × tarif siswa. Contoh: 12 × Rp150.000 = **Rp1.800.000**.
- Form menampilkan **tabel simulasi "Kalau kelas berisi…"**: untuk setiap jumlah siswa (1 sampai kapasitas), berapa yang dibayar siswa untuk satu paket, berapa honor tutor untuk jam yang sama (dibayar **sekali**), dan sisanya, beserta label **Untung / Impas / Rugi**.
- **"Mulai untung di"** = jumlah siswa terkecil yang bayarannya melebihi honor tutor = ⌊tarif tutor ÷ tarif siswa⌋ + 1.
  - Contoh: tarif siswa Rp150.000, tarif tutor Rp150.000 → 1 siswa impas (Rp0), **untung mulai 2 siswa**.
- Kalau kelas **rugi walaupun semua kursi terisi** (kapasitas × tarif siswa ≤ tarif tutor), admin harus **mencentang konfirmasi** sebelum menyimpan.
- Admin bisa menawarkan **beberapa ukuran paket** per kelas (misalnya 12 jam dan 24 jam) di bagian Paket.

Siswa di katalog hanya melihat: nama, deskripsi, nama tutor, jam paket, harga, dan sisa kursi. Jadwal, daftar siswa, dan logbook **tertutup sampai siswa membayar**.

## 5. Tahap 2 — Siswa mendaftar dan menerima tagihan

1. Siswa membuka **Cari kelas**, memilih kelas dan paket, lalu menekan **Daftar**.
2. Sistem menolak kalau:
   - siswa **sudah terdaftar** di kelas itu (`DUPLICATE_ENROLLMENT`);
   - **kursi penuh** (`CAPACITY_FULL`). Ini aman juga saat beberapa siswa mendaftar **bersamaan**: database mengunci kelas sehingga kapasitas tidak pernah terlampaui.
3. Kalau diterima:
   - pendaftaran berstatus **Menunggu pembayaran**;
   - **tagihan terbit**: jumlah = jam paket × tarif siswa **saat itu** (tarif disimpan pada tagihan, jadi tidak berubah walau tarif kelas diubah kemudian);
   - nomor tagihan `INV-YYYY-NNNNN` dari urutan yang tidak pernah dipakai ulang;
   - **kursi ditahan 48 jam** (`invoice_hold_hours`) dan jatuh tempo tagihan 48 jam;
   - kalau siswa punya **saldo kredit** dari refund sebelumnya, saldo itu **otomatis dipotong** dari tagihan; yang perlu dibayar hanya sisanya.
4. Kalau **lewat jatuh tempo tanpa dibayar**, tagihan **batal otomatis**, pendaftaran berakhir, dan kursi dilepas untuk siswa lain.

## 6. Tahap 3 — Pembayaran

Pembayaran disimulasikan (tanpa payment gateway):

1. Siswa membuka **Tagihan**, melihat langkah membayar:
   1. transfer ke rekening yang tertera dengan nomor tagihan di berita transfer;
   2. isi **referensi transfer** dan tekan **"Sudah bayar"**;
   3. admin mengecek transfer dan menandai lunas.
2. Laporan siswa **tidak** membuat tagihan lunas; laporan itu hanya masuk antrean **"Siswa lapor bayar"** di halaman admin.
3. **Hanya admin** yang menandai tagihan **Lunas**, dengan **metode** (transfer bank, tunai, lainnya) dan **referensi**.
4. Saat lunas:
   - pendaftaran menjadi **Aktif**, waktu aktivasi dicatat;
   - **jam paket masuk ke saldo** siswa sebagai baris "Pembelian paket" di riwayat jam;
   - siswa sekarang bisa melihat jadwal, logbook yang disetujui, dan sisa jamnya;
   - **kuitansi PDF** tersedia.

**Membatalkan pembayaran** (admin, wajib alasan) hanya boleh **selama belum ada jam dari paket itu yang terpakai** (`PAYMENT_ALREADY_CONSUMED` kalau sudah). Kalau jam sudah terpakai, koreksinya lewat **refund**. Pembatalan tagihan pertama sebelum ada pertemuan mengembalikan pendaftaran ke "Menunggu pembayaran" dengan tahanan kursi 48 jam.

**Membatalkan tagihan yang belum dibayar** (admin, wajib alasan): kalau itu tagihan pertama, kursinya dilepas; kredit yang sempat dipakai dikembalikan ke saldo siswa.

## 7. Tahap 4 — Tutor menjadwalkan pertemuan

Tutor membuka **Jadwal** dan menambah pertemuan untuk kelas yang ditugaskan kepadanya.

- Semua waktu dalam **WIB (UTC+7)**, berapa pun zona waktu di perangkat pengguna.
- **Jam selesai harus setelah jam mulai** (`INVALID_LESSON_TIME`).
- Durasi **30–240 menit, kelipatan 15 menit** (bisa diatur).
- Jadwal seorang tutor **tidak boleh bentrok** di semua kelasnya (`LESSON_OVERLAP`, menyebut pertemuan yang bentrok). Pertemuan berurutan tanpa jeda (misalnya 14.00–15.30 lalu 15.30–17.00) diperbolehkan. Aturan ini dijaga oleh _exclusion constraint_ di database.
- Tutor boleh **mencatat pertemuan yang terlewat ditambahkan** (waktu lampau) selama logbook bulan itu masih draf. Kalau logbook bulan itu sudah diajukan atau disetujui, **bulan itu terkunci** untuk penjadwalan.
- **Pindah jadwal**: siswa diberi tahu waktu barunya; aturan bentrok tetap berlaku.
- **Tutor pengganti** untuk satu pertemuan (diatur admin): pengganti mendapat honor untuk pertemuan itu saja dan **tetap tidak bisa membuka kelas** tersebut.
- **Membatalkan pertemuan** sebelum dimulai (tutor atau admin, wajib alasan): **siswa tidak dipotong jam** dan **tutor tidak mendapat honor**.

## 8. Tahap 5 — Pertemuan berlangsung dan jam terpakai

Setiap pertemuan yang **sudah selesai** dan **tidak dibatalkan** memotong jam dari **setiap siswa yang aktif saat pertemuan dimulai**, sebesar **durasinya penuh** (paling banyak sebesar sisa saldo).

- Contoh: pertemuan 90 menit → setiap siswa terpotong **1,5 jam**.
- Pertemuan **sebelum siswa membayar** tidak pernah memotong jam siswa itu.
- **Kehadiran** dicatat tutor bersama catatan logbook dan terlihat oleh siswa dan admin, tetapi **tidak mengubah jam yang dipotong**. Alasannya: kursi sudah dipesan dan tutor tetap dibayar untuk pertemuan itu (keputusan D1).
- Semua perubahan jam tercatat di **riwayat jam** (ledger) yang hanya bisa ditambah, tidak bisa diedit atau dihapus. Sisa jam selalu bisa dijelaskan baris demi baris.
- Pemotongan dijalankan setiap kali saldo dibaca, sebelum pembayaran diproses, dan oleh tugas harian. Proses ini aman dijalankan berulang (tidak memotong dua kali).

## 9. Tahap 6 — Jam hampir habis, isi ulang, dan jam habis

| Kondisi                                                            | Yang terjadi                                                                                                                                |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Sisa jam **di bawah 3 jam** (`low_balance_minutes` = 180)          | **Tagihan isi ulang terbit otomatis, sekali**, dengan tarif saat itu. Siswa juga bisa isi ulang sendiri kapan saja dari halaman Kelas saya. |
| Tagihan isi ulang lewat jatuh tempo tapi siswa **masih punya jam** | Tagihan tetap terbuka; siswa tetap belajar.                                                                                                 |
| Sisa jam **0**                                                     | Pendaftaran berstatus **Jam habis**. Kursi **ditahan 7 hari** (`exhausted_hold_days`). Jadwal mendatang disembunyikan dari siswa.           |
| Isi ulang dibayar dalam masa tahanan                               | Pendaftaran **aktif kembali**. Pertemuan yang terjadi saat siswa tidak punya jam **tidak** dibebankan ke paket baru.                        |
| Masa tahanan lewat tanpa bayar                                     | Pendaftaran **Selesai**; kursi dilepas. Siswa tetap bisa membaca logbook bulan-bulan saat ia masih punya paket aktif.                       |

Saldo jam **tidak pernah minus**; database menolak pemotongan yang melebihi saldo.

## 10. Tahap 7 — Logbook bulanan

- **Satu logbook per kelas per bulan** (bulan dihitung dalam WIB).
- **Satu catatan per pertemuan yang sudah selesai**. Catatan baru bisa ditulis **setelah** pertemuan berakhir.
- Setiap catatan wajib berisi empat bagian: **Topik**, **Kegiatan**, **Observasi tutor**, **Langkah berikutnya**. Form memberi contoh isian di setiap kolom.
- Semua siswa di kelas membaca logbook yang sama, jadi tutor diminta menulis tentang **kelompok**, bukan catatan pribadi tentang satu siswa.
- Menyimpan lagi memperbarui catatan yang sama (tidak membuat catatan ganda).
- Tutor melihat progres "X dari Y catatan terisi".
- **Mengajukan logbook** hanya bisa kalau:
  - **bulan sudah berakhir** (`MONTH_NOT_ENDED`); selama bulan berjalan, pertemuan masih bisa ditambah;
  - **setiap pertemuan bulan itu sudah punya catatan** (`LOGBOOK_INCOMPLETE`, menyebut pertemuan yang belum).
- Setelah diajukan, tutor **tidak bisa mengubah** catatan kecuali admin meminta revisi.

## 11. Tahap 8 — Review dan persetujuan logbook

Admin membuka logbook yang diajukan dan melihat:

- semua catatan per pertemuan;
- **pratinjau honor tutor**: setiap pertemuan, durasi, tarif tutor, jumlah, dan total. Ini **perhitungan yang sama persis** dengan yang akan dicatat saat disetujui.

Lalu admin memilih:

- **Minta revisi**: catatan umum wajib, catatan per pertemuan opsional. Status menjadi **Perlu revisi**; tutor memperbaiki **tulisannya sendiri** lalu mengajukan ulang. Admin **tidak pernah mengedit** tulisan tutor, supaya penulis logbook yang dibaca orang tua tetap jelas (keputusan D4).
- **Setujui**:
  - logbook menjadi **Disetujui** dan **terkunci permanen** (database menolak perubahan apa pun pada logbook dan catatannya);
  - **honor tutor tercatat**, satu baris per pertemuan;
  - **siswa bisa membaca** logbook itu;
  - **menyetujui lagi ditolak** (`ALREADY_APPROVED`) dan **tidak pernah menambah honor**. Database juga menolak baris honor ganda untuk pertemuan yang sama.

Siklusnya: Draf → Diajukan → (Perlu revisi → Diajukan)* → Disetujui.

## 12. Tahap 9 — Honor tutor dan pembayaran honor

**Rumus honor per pertemuan** (ketentuan brief):

> honor = tarif tutor per jam × durasi pertemuan (jam), dibulatkan ke rupiah terdekat (≥ 0,5 ke atas)

Contoh dari brief: 90 menit × Rp100.000/jam = **Rp150.000**. Honor dihitung **sekali per pertemuan**, **berapa pun jumlah siswa** yang hadir, dan hanya untuk pertemuan di logbook yang **disetujui**. Tarif yang dipakai adalah tarif tutor **saat pertemuan dijadwalkan** (disimpan pada pertemuan).

**Halaman Honor (tutor)** menampilkan setiap pertemuan bulan itu dengan statusnya:

| Status               | Arti                                        |
| -------------------- | ------------------------------------------- |
| Akan datang          | belum terjadi                               |
| Perlu catatan        | sudah diajar, catatan logbook belum ditulis |
| Menunggu persetujuan | catatan ada, logbook belum disetujui        |
| Disetujui            | honor sudah tercatat                        |

Ringkasannya: **disetujui bulan ini**, **sudah diajar tapi belum disetujui** (tidak termasuk pertemuan yang belum terjadi), dan **total disetujui sepanjang waktu**. Tutor tidak perlu lagi bertanya ke admin berapa honornya.

**Pembayaran honor (admin):**

1. Setelah **semua logbook bulan itu disetujui** (kalau belum, ditolak dengan `PAYOUT_MONTH_OPEN`), admin menekan **Siapkan pembayaran**.
2. Satu baris per tutor: **Honor** (jumlah honor disetujui), **Potongan pajak** (persentase `tutor_withholding_rate_bp`, bawaan 0 = "belum diatur", karena PPh 21 bergantung pada status pajak masing-masing tutor), dan **Dibayar ke tutor**.
3. Menyiapkan lagi untuk bulan yang sama **tidak membuat baris ganda**.
4. Setelah transfer, admin **menandai dibayar** dengan referensi; tutor diberi tahu, baris pembayaran **terkunci**, dan **slip honor PDF** tersedia untuk tutor itu dan admin.

## 13. Tahap 10 — Laporan keuangan: margin, untung, uang muka

Aplikasi menampilkan dua angka berdampingan. Yang pertama mengikuti brief apa adanya; yang kedua mengikuti praktik akuntansi yang baik untuk bisnis prabayar.

| Angka                    | Rumus                                                                                                                                   | Kegunaan                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Dibayar siswa**        | tagihan lunas − refund                                                                                                                  | uang yang sudah diterima                                          |
| **Honor tutor**          | honor yang **sudah disetujui**; di bawahnya "+RpX menunggu disetujui" untuk pertemuan yang sudah diajar tapi logbooknya belum disetujui | kewajiban ke tutor                                                |
| **Margin**               | dibayar siswa − honor tutor yang **sudah disetujui**                                                                                    | **definisi brief, persis**; berubah saat logbook disetujui        |
| **Untung sejauh ini**    | jam yang **sudah diajarkan** × tarif siswa − honor **semua** pertemuan yang sudah diajar (disetujui maupun belum)                       | **angka utama dashboard**: kinerja yang benar-benar sudah terjadi |
| **Uang muka**            | dibayar siswa − nilai jam yang sudah diajarkan                                                                                          | jam yang sudah dibayar tapi belum diajarkan (kewajiban ke siswa)  |
| **Untung setelah biaya** | untung sejauh ini − biaya operasional                                                                                                   | gambaran akhir per kelas                                          |

**Kenapa ada dua angka.** Dengan definisi brief saja, kelas yang baru dibayar di muka terlihat seluruhnya sebagai margin dengan biaya tutor Rp0, padahal jamnya belum diajarkan dan honornya pasti akan dibayar. Standar akuntansi IFRS 15 / PSAK 72 mengakui pendapatan kursus prabayar **bertahap saat layanan diberikan**, dan biaya dicatat pada periode yang sama dengan layanannya (prinsip _matching_). Karena itu "Untung sejauh ini" tidak melonjak saat persetujuan dan tidak menghitung uang muka sebagai untung. Margin versi brief tetap ditampilkan apa adanya.

**Biaya operasional.** Admin mencatat biaya (sewa, pemasaran, administrasi) per bulan, untuk satu kelas atau dibagi ke semua kelas. Biaya bersama **dibagi ke setiap kelas sesuai jam mengajar kelas itu pada bulan tersebut**.

**Perkiraan bulan depan** dihitung dari jadwal yang sudah ada: honor tutor sesuai tarif tiap pertemuan, bayaran siswa sesuai tarif tiap siswa aktif, serta tagihan yang belum lunas.

**Grafik tren** (bawaan 6 bulan) memakai **basis kas**: uang masuk dihitung di bulan siswa membayar, honor tutor di bulan pertemuan diajar. Bulan pembayaran terlihat tinggi; bulan pemakaian jam menanggung biayanya.

**Dashboard admin** juga menampilkan: jumlah dan total tagihan belum dibayar, laporan bayar yang perlu dicek, logbook yang perlu ditinjau, dan siswa yang jamnya hampir habis.

## 14. Koreksi: refund, penyesuaian jam, pembatalan

| Koreksi                                       | Siapa         | Aturan                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Refund jam**                                | Admin         | Hanya jam yang belum terpakai, tidak boleh melebihi sisa (`REFUND_EXCEEDS_BALANCE`). Nilainya = jam × tarif paket lunas terakhir. Terbit **nota kredit** `CN-YYYY-NNNNN`. Bisa **ditransfer** ke siswa (lalu ditandai sudah dibayarkan) atau **disimpan sebagai saldo** yang otomatis memotong tagihan berikutnya. Jam langsung keluar dari saldo. |
| **Penyesuaian jam** (±)                       | Admin         | Wajib alasan, terlihat oleh siswa di riwayat jam, tercatat di log audit. **Maksimal satu pertemuan terpanjang** (4 jam; `ADJUSTMENT_TOO_LARGE`) dan tidak boleh membuat saldo minus. Koreksi yang lebih besar harus lewat refund atau tagihan.                                                                                                     |
| **Batalkan pertemuan** (sebelum mulai)        | Tutor / Admin | Wajib alasan; tidak memotong jam, tidak ada honor; siswa diberi tahu.                                                                                                                                                                                                                                                                              |
| **Tandai tidak terlaksana** (setelah selesai) | Admin         | Jam dikembalikan ke semua siswa yang terpotong; catatan draf pertemuan itu dihapus.                                                                                                                                                                                                                                                                |
| **Batalkan pembayaran**                       | Admin         | Wajib alasan; hanya selama jam paket itu belum terpakai.                                                                                                                                                                                                                                                                                           |
| **Batalkan tagihan** (belum dibayar)          | Admin         | Wajib alasan; tagihan pertama melepas kursi; kredit yang terpakai dikembalikan.                                                                                                                                                                                                                                                                    |

Tidak ada pengeditan angka secara langsung. Setiap koreksi adalah **baris baru** dengan alasan, sehingga semua perubahan bisa dijelaskan kemudian.

## 15. Perubahan kelas setelah ada siswa

Setiap perubahan kelas menampilkan **pratinjau dampak** sebelum disimpan dan tercatat di log audit.

| Perubahan                          | Dampak ke siswa yang sudah bayar                                                                                                                                                                                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tarif siswa** atau **jam paket** | Tagihan yang sudah terbit **tetap** dengan harga lamanya. Hanya tagihan baru (pendaftaran atau isi ulang berikutnya) yang memakai nilai baru.                                                                                                                                     |
| **Tarif tutor**                    | Pertemuan yang sudah lewat **tetap** dengan tarif lamanya. Pertemuan mendatang memakai tarif baru.                                                                                                                                                                                |
| **Kapasitas**                      | Tidak boleh di bawah jumlah siswa yang menempati kursi (`CAPACITY_BELOW_ENROLLED`). Tidak ada siswa yang dikeluarkan diam-diam.                                                                                                                                                   |
| **Tutor**                          | Pertemuan mendatang pindah ke tutor baru dalam satu transaksi. Ditolak kalau jadwal tutor baru bentrok (`TUTOR_SCHEDULE_CONFLICT`, menyebut pertemuan yang bentrok). Tutor lama kehilangan akses kelas tetapi tetap memegang pertemuan dan catatan yang ia ajar sampai disetujui. |
| **Arsipkan kelas**                 | Hanya kalau tidak ada siswa aktif dan tidak ada pertemuan mendatang (`CLASS_NOT_ARCHIVABLE`). Kelas keluar dari katalog dan menjadi hanya-baca.                                                                                                                                   |

## 16. Akun, notifikasi, dokumen PDF, dan log audit

**Akun**

- Tidak ada pendaftaran mandiri; Supabase Auth juga menolak sign-up.
- Admin membuat akun tutor dan siswa; sistem memberi **kata sandi sekali pakai** yang **wajib diganti** saat login pertama.
- Admin bisa **menonaktifkan** akun: login langsung diblokir (termasuk sesi yang sedang berjalan), riwayat tagihan, pertemuan, dan logbook tetap tersimpan.

**Notifikasi** (di dalam aplikasi selalu; email dan WhatsApp setelah kuncinya diatur; dicoba ulang sampai 5 kali):
tagihan terbit, pengingat jatuh tempo (24 jam sebelumnya), jam hampir habis, jam habis, pengingat pertemuan besok, pertemuan dipindah atau dibatalkan, logbook disetujui (ke siswa), logbook perlu revisi (ke tutor), refund terbit, honor dibayar (ke tutor).

**Dokumen PDF** (tema Star Generation):

| Dokumen     | Untuk                                     |
| ----------- | ----------------------------------------- |
| Tagihan     | siswa pemiliknya dan admin                |
| Kuitansi    | setelah lunas; siswa pemiliknya dan admin |
| Nota kredit | siswa pemiliknya dan admin                |
| Slip honor  | tutor pemiliknya dan admin                |

Tombol utama **mengunduh berkas** (misalnya `invoice-INV-2026-00001.pdf`); ikon printer membuka PDF di tab baru untuk dicetak. Siswa lain atau tutor lain tidak bisa membuka dokumen yang bukan miliknya.

**Log audit:** setiap tindakan uang dan persetujuan (tandai lunas, batalkan, refund, penyesuaian jam, ubah kelas, ubah pengaturan, setujui logbook) tercatat dengan pelaku, waktu, dan alasannya.

**Bahasa:** seluruh aplikasi tersedia dalam **Bahasa Indonesia** dan **Inggris**. Tulisan yang dibuat pengguna (misalnya catatan logbook) ditampilkan apa adanya, tidak diterjemahkan.

## 17. Contoh lengkap dengan angka

Kelas **Math Olympiad — Group A**: kapasitas 2, paket 12 jam, tarif siswa Rp150.000/jam, tarif tutor Rp100.000/jam, tutor Ayu Lestari.

| #   | Kejadian                                                                                                                      | Akibat                                                                                                                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Citra dan Dimas mendaftar                                                                                                     | 2 tagihan × (12 × Rp150.000) = **Rp1.800.000** masing-masing. Kelas penuh (2/2).                                                                                                                                         |
| 2   | Eka mencoba mendaftar                                                                                                         | Ditolak: **kelas penuh**.                                                                                                                                                                                                |
| 3   | Admin menandai kedua tagihan lunas (25 Oktober)                                                                               | Uang masuk **Rp3.600.000**; masing-masing siswa punya **12 jam**.                                                                                                                                                        |
| 4   | Ayu mengajar 3, 10, 17, 24 November dan 1 Desember (masing-masing 90 menit); jadwal 9 Desember; jadwal 16 Desember dibatalkan | 5 pertemuan × 1,5 jam = **7,5 jam terpakai per siswa**, sisa **4,5 jam**. Pertemuan yang dibatalkan tidak memotong apa pun.                                                                                              |
| 5   | Sebelum logbook disetujui                                                                                                     | Honor disetujui Rp0 (+Rp750.000 menunggu). **Margin (brief)** Rp3.600.000. **Untung sejauh ini** = 15 jam × Rp150.000 − 5 × Rp150.000 = Rp2.250.000 − Rp750.000 = **Rp1.500.000**. **Uang muka** Rp1.350.000.            |
| 6   | Ayu menulis 4 catatan November dan mengajukan logbook                                                                         | Admin melihat pratinjau: 4 × (1,5 jam × Rp100.000) = **Rp600.000**.                                                                                                                                                      |
| 7   | Admin menyetujui                                                                                                              | Honor tercatat Rp600.000. Menyetujui lagi ditolak. **Margin (brief)** = Rp3.600.000 − Rp600.000 = **Rp3.000.000**. **Untung sejauh ini tetap Rp1.500.000** (Rp150.000 untuk 1 Desember masih menunggu logbook Desember). |
| 8   | Admin menyiapkan pembayaran honor November                                                                                    | Ayu: honor Rp600.000 − pajak Rp0 = **Rp600.000**; ditandai dibayar; slip PDF tersedia.                                                                                                                                   |
| 9   | Halaman Honor Ayu (Desember)                                                                                                  | Sudah diajar, belum disetujui: **Rp150.000** (pertemuan 1 Desember). Pertemuan 9 Desember belum terjadi, jadi belum dihitung.                                                                                            |

Semua angka di atas dicocokkan dengan sistem melalui skrip uji full flow.

## 18. Status dan perpindahannya

**Pendaftaran siswa**

```mermaid
stateDiagram-v2
  [*] --> Menunggu_pembayaran: mendaftar
  Menunggu_pembayaran --> Aktif: tagihan lunas
  Menunggu_pembayaran --> Selesai: lewat 48 jam / tagihan dibatalkan
  Aktif --> Jam_habis: saldo 0
  Jam_habis --> Aktif: isi ulang dibayar
  Jam_habis --> Selesai: masa tahanan 7 hari lewat
  Aktif --> Menunggu_pembayaran: pembayaran awal dibatalkan (belum ada jam terpakai)
```

**Tagihan**

```mermaid
stateDiagram-v2
  [*] --> Belum_dibayar
  Belum_dibayar --> Belum_dibayar: siswa lapor sudah bayar (antre di admin)
  Belum_dibayar --> Lunas: admin tandai lunas
  Belum_dibayar --> Dibatalkan: admin batalkan / lewat jatuh tempo (tagihan awal)
  Lunas --> Belum_dibayar: admin batalkan pembayaran (jam belum terpakai)
```

**Logbook**

```mermaid
stateDiagram-v2
  [*] --> Draf
  Draf --> Diajukan: bulan berakhir & semua catatan lengkap
  Diajukan --> Perlu_revisi: admin minta revisi
  Perlu_revisi --> Diajukan: tutor memperbaiki & mengajukan ulang
  Diajukan --> Disetujui: admin setujui (honor tercatat, terkunci)
  Disetujui --> [*]
```

**Pertemuan**

```mermaid
stateDiagram-v2
  [*] --> Terjadwal
  Terjadwal --> Dibatalkan: dibatalkan sebelum mulai
  Terjadwal --> Tidak_terlaksana: admin tandai setelah selesai (jam dikembalikan)
```

**Pembayaran honor:** Belum dibayarkan → Sudah dibayarkan (terkunci).  
**Nota kredit:** Belum dibayarkan → Sudah dibayarkan (atau langsung menjadi saldo siswa).

## 19. Pengaturan yang bisa diubah admin

Semua aturan angka disimpan di tabel pengaturan, berlaku dalam satu menit tanpa deploy, dan setiap perubahan tercatat di log audit.

| Pengaturan                                       | Bawaan   | Rentang | Arti                                                                                                      |
| ------------------------------------------------ | -------- | ------- | --------------------------------------------------------------------------------------------------------- |
| `default_package_hours`                          | 12       | 1–200   | Jam paket untuk kelas baru                                                                                |
| `invoice_hold_hours`                             | 48       | 1–720   | Lama tagihan awal menahan kursi                                                                           |
| `exhausted_hold_days`                            | 7        | 0–90    | Lama kursi ditahan setelah jam habis                                                                      |
| `low_balance_minutes`                            | 180      | 0–6000  | Batas sisa jam yang memicu tagihan isi ulang                                                              |
| `lesson_min_minutes`                             | 30       | 5–600   | Pertemuan terpendek                                                                                       |
| `lesson_max_minutes`                             | 240      | 5–600   | Pertemuan terpanjang (juga batas penyesuaian jam)                                                         |
| `lesson_step_minutes`                            | 15       | 1–60    | Kelipatan durasi pertemuan                                                                                |
| `tutor_withholding_rate_bp`                      | 0        | 0–5000  | Potongan pajak honor (basis poin; 250 = 2,5%)                                                             |
| `reminder_invoice_due_hours`                     | 24       | 1–168   | Pengingat sebelum jatuh tempo                                                                             |
| `reminder_lesson_hours`                          | 24       | 1–168   | Pengingat sebelum pertemuan                                                                               |
| `notification_max_attempts`                      | 5        | 1–20    | Percobaan kirim notifikasi                                                                                |
| `trend_months`                                   | 6        | 1–24    | Panjang grafik tren                                                                                       |
| `invoice_number_prefix` / `refund_number_prefix` | INV / CN | —       | Awalan nomor tagihan / nota kredit                                                                        |
| `feature_*`                                      | aktif    | —       | Menyalakan atau mematikan fitur tambahan (paket, refund, notifikasi, pembayaran honor, biaya & perkiraan) |

## 20. Ringkasan aturan dan cara sistem menjaganya

| Aturan dari brief                                                                                              | Dijaga oleh                                                                                                     |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Tidak bisa daftar dua kali; kapasitas tidak terlampaui (termasuk bersamaan)                                    | unique index + penguncian baris di database; tes scenario 1–2                                                   |
| Waktu WIB; selesai setelah mulai; jadwal tutor tidak bentrok                                                   | `timestamptz`, constraint, _exclusion constraint_; scenario 4–5                                                 |
| Satu logbook per kelas per bulan; satu catatan per pertemuan yang selesai; 4 isian wajib                       | unique key, trigger, validasi; scenario 8–9                                                                     |
| Hanya admin yang menyetujui; logbook disetujui hanya-baca                                                      | peran di API, trigger penolak perubahan; scenario 12                                                            |
| Siswa hanya kelas yang dibayar; tutor hanya kelasnya; logbook tersembunyi sampai disetujui, termasuk lewat API | otorisasi API + RLS lockdown Data API; scenario 6, 7, 14                                                        |
| Honor = tarif tutor × jam, sekali per pertemuan di logbook disetujui; menyetujui lagi tidak menambah           | constraint `amount = round(minutes × rate / 60)`, unique per pertemuan, tabel honor append-only; scenario 10–11 |
| Hanya admin dan tutor ybs melihat honor; tutor tidak melihat tarif siswa                                       | pemindaian respons otomatis; scenario 13                                                                        |
| Pembayaran disimulasikan                                                                                       | tidak ada gateway; admin menandai lunas dengan referensi                                                        |
| Tagihan = jam × tarif                                                                                          | constraint `amount = hours × rate_snapshot`                                                                     |
| Saldo jam tidak minus; riwayat jam tidak bisa diubah                                                           | trigger dan ledger append-only; pgTAP                                                                           |

Total pengujian: 48 skenario penerimaan, 148 tes API (unit dan integrasi), tes database pgTAP, tes web, dan tes end-to-end Playwright di CI.

## 21. Daftar istilah

| Istilah                  | Arti                                                                     |
| ------------------------ | ------------------------------------------------------------------------ |
| Paket jam                | Jumlah jam yang dibeli siswa sekaligus, misalnya 12 jam                  |
| Tarif siswa              | Harga per jam yang dibayar setiap siswa                                  |
| Tarif tutor              | Honor per jam mengajar, dibayar sekali per pertemuan berapa pun siswanya |
| Tagihan awal / isi ulang | Tagihan pertama saat mendaftar / tagihan paket berikutnya                |
| Lapor sudah bayar        | Siswa memberi tahu sudah transfer; belum berarti lunas                   |
| Riwayat jam (ledger)     | Catatan setiap jam yang masuk dan terpakai; tidak bisa diedit            |
| Uang muka                | Uang yang sudah dibayar untuk jam yang belum diajarkan                   |
| Margin                   | Dibayar siswa − honor tutor yang disetujui (definisi brief)              |
| Untung sejauh ini        | Nilai jam yang sudah diajarkan − honor semua pertemuan yang sudah diajar |
| Nota kredit              | Dokumen refund jam yang belum terpakai                                   |
| Logbook                  | Catatan bulanan per kelas, satu catatan per pertemuan                    |
| WIB                      | Waktu Indonesia Barat (UTC+7), dipakai untuk semua waktu                 |
