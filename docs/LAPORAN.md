# Laporan Pengerjaan — Take Home Test Full Stack Developer

**Proyek:** Group Class Enrollment & Billing (Star Generation Classes)
**Repositori:** https://github.com/theCrudify/sg-classes
**Periode pengerjaan:** 3 Desember 2026 17:36 WIB s.d. 4 Desember 2026 12:55 WIB (commit pertama s.d. merge PR #46), sekitar 19 jam
**Status:** semua poin soal di PDF sudah dikerjakan; CI di `main` hijau (typecheck, lint, unit, integrasi, pgTAP, build, Playwright end-to-end). Deploy ke Vercel sedang berjalan (PR #45 masih terbuka); PDF soal tidak mewajibkan deploy (lihat Bab 13).

Laporan ini menjawab soal satu per satu dengan urutan yang sama seperti PDF soal. Setiap jawaban menyebut **di mana** aturan itu ditegakkan dan **bukti**nya (file, test, atau commit). Laporan ini mencerminkan isi branch `main` pada merge PR #46 (4 Desember 2026 12:55 WIB). Rincian yang lebih dalam ada di README.md, ARCHITECTURE.md, DECISIONS.md, docs/SPEC.md dan docs/PROSES-BISNIS.md di repositori.

## 1. Ringkasan

Hari ini Star Generation menjalankan kelas grup dengan spreadsheet dan WhatsApp. Aplikasi ini menggantinya dengan tiga tampilan berbasis peran (admin, tutor, siswa) di atas satu database yang menjaga aturan bisnis.

| Masalah di soal | Jawaban di aplikasi |
| --- | --- |
| Admin tidak mudah tahu sisa jam tiap siswa | Ledger jam _append-only_; sisa jam = jumlah ledger, terlihat per siswa, per kelas, dan dalam daftar "jam hampir habis" di dashboard |
| Admin tidak mudah tahu invoice mana yang belum dibayar | Halaman Invoices dengan filter status, antrean "siswa sudah transfer", nomor `INV-YYYY-NNNNN` |
| Admin tidak tahu kelas untung atau rugi | Laporan margin (persis definisi soal), profit akrual, overhead, forecast dan tren |
| Tutor bertanya honornya setiap bulan | Halaman Earnings tutor: honor per pertemuan, status, total bulanan dan total keseluruhan, payout dan slip gaji PDF |

Fitur pendukung: dua bahasa (English / Bahasa Indonesia), audit log untuk setiap aksi uang dan persetujuan, notifikasi (in-app; email dan WhatsApp bila key diisi), dan dokumen PDF (invoice, kuitansi, credit note, slip gaji).

## 2. Checklist kepatuhan terhadap soal

Setiap kalimat perintah di PDF soal dipetakan ke statusnya dan ke bab laporan yang menjawabnya.

| No | Permintaan di soal | Status | Bab |
| --- | --- | --- | --- |
| 1 | Tiga tampilan berbasis peran: admin, tutor, siswa | ✅ Selesai | 5 |
| 2 | Seed 1 admin, 2 tutor, 3 siswa, 1 kelas kapasitas 2 | ✅ Selesai | 4 |
| 3 | Dibangun seperti fitur siap rilis, bukan prototipe, dalam batas 1 hari | ✅ Selesai (± 19 jam) | 3, 11, 12, 15 |
| 4 | Stack: TypeScript, Node.js, React/Next.js, Tailwind CSS, Supabase Auth/PostgreSQL, Git/GitHub | ✅ Selesai | 3 |
| 5 | Login seed, tanpa alur sign-up | ✅ Selesai | 3, 4 |
| 6 | Siswa membeli paket jam dengan student rate per jam | ✅ Selesai | 5.3, 7.1 |
| 7 | Tutor dibayar tutor rate per jam per pertemuan, berapa pun jumlah siswanya | ✅ Selesai | 6, 7.1 |
| 8 | Margin = yang dibayar siswa − honor tutor | ✅ Selesai | 8 (I3) |
| 9 | Logbook bulanan per kelas, satu entri per pertemuan; admin review sebelum dibagikan | ✅ Selesai | 5.2, 6 |
| 10 | Admin membuat kelas dengan student rate, tutor rate, kapasitas, tutor | ✅ Selesai | 5.1 |
| 11 | Admin mengawasi siswa, invoice, jadwal, logbook | ✅ Selesai | 5.1 |
| 12 | Admin melihat pratinjau honor sebelum menyetujui logbook, lalu menyetujui | ✅ Selesai | 5.1 |
| 13 | Tutor menjadwalkan pertemuan untuk kelas yang ditugaskan | ✅ Selesai | 5.2 |
| 14 | Tutor mengisi entri logbook setelah pertemuan, finalisasi dan submit | ✅ Selesai | 5.2 |
| 15 | Tutor melihat honor per pertemuan dan total | ✅ Selesai | 5.2, 8 (I2) |
| 16 | Siswa mendaftar dan menerima invoice paket | ✅ Selesai | 5.3 |
| 17 | Setelah lunas, siswa melihat jadwal, logbook disetujui, sisa jam | ✅ Selesai | 5.3 |
| 18 | Cegah pendaftaran ganda dan melebihi kapasitas | ✅ Selesai | 6 |
| 19 | Waktu WIB, selesai setelah mulai, jadwal tutor tidak bentrok | ✅ Selesai | 6 |
| 20 | Satu logbook per kelas per bulan, satu entri per pertemuan yang selesai, empat isian wajib | ✅ Selesai | 6 |
| 21 | Hanya admin yang menyetujui; logbook disetujui read-only | ✅ Selesai | 6 |
| 22 | Siswa hanya kelas yang dibayar, tutor hanya kelasnya; logbook tersembunyi sampai disetujui, termasuk lewat API | ✅ Selesai | 6 |
| 23 | Honor = tutor rate × jam, sekali per pertemuan; approve ulang tidak menambah honor | ✅ Selesai | 6, 9 |
| 24 | Hanya admin dan tutor terkait yang melihat honor; tutor tidak melihat student rate | ✅ Selesai | 6 |
| 25 | Pembayaran disimulasikan tanpa payment gateway | ✅ Selesai | 6, 7.5 |
| 26 | Keputusan: cara hitung invoice dan pemakaian jam | ✅ Dijawab | 7.1 |
| 27 | Keputusan: perubahan tarif, kapasitas, tutor saat siswa sudah bayar | ✅ Dijawab | 7.2 |
| 28 | Keputusan: jam habis dan pertemuan dibatalkan | ✅ Dijawab | 7.3 |
| 29 | Keputusan: admin menemukan masalah di logbook | ✅ Dijawab | 7.4 |
| 30 | Keputusan: invoice menjadi Paid, siapa yang menandai, bisa dibatalkan | ✅ Dijawab | 7.5 |
| 31 | Improvement sendiri: siapa yang terbantu, kenapa dipilih, apa yang ditinggalkan | ✅ Tiga improvement | 8 |
| 32 | Tema visual Star Generation (warna, DM Sans, radius 6px) | ✅ Selesai | 10 |
| 33 | Repo GitHub dengan schema dan seed SQL; commit bertahap | ✅ Selesai | 13, 15 |
| 34 | README.md: setup dari clone baru, termasuk login seed | ✅ Selesai | 12, 13 |
| 35 | ARCHITECTURE.md: diagram data model, letak aturan bisnis, design system | ✅ Selesai | 11, 13 |
| 36 | DECISIONS.md: keputusan, improvement, rencana hari berikutnya | ✅ Selesai | 13, 17 |
| 37 | Memahami dan bisa menjelaskan setiap bagian | ✅ Setiap keputusan punya alasan dan test | 7, 8, 11, 16 |

## 3. Stack wajib

| Wajib di soal | Dipakai | Lokasi |
| --- | --- | --- |
| TypeScript | Seluruh `api/` dan `web/` (mode strict) | `api/tsconfig.json`, `web/tsconfig.json` |
| Node.js | Node 22, REST API Express 5 | `api/src/app.ts`, `.nvmrc` |
| React / Next.js | Next.js App Router untuk tampilan admin, tutor dan siswa | `web/src/app/{admin,tutor,student}` |
| Tailwind CSS | Tailwind v4, token tema di `@theme` | `web/src/app/globals.css` |
| Supabase Auth / PostgreSQL | Supabase Auth (JWT) untuk login; Postgres schema `app` untuk data | `supabase/migrations`, middleware Authenticator di `api/src/core/middlewares` |
| Git / GitHub | Repo publik, 45 pull request ter-merge (#1–#46, #45 masih terbuka), 162 commit, CI GitHub Actions | `.github/workflows/ci.yml` |
| Login seed, tanpa sign-up | Sign-up dimatikan di provider; akun baru hanya dibuat admin | `supabase/config.jsonc`, modul `users` |

**Arsitektur singkat:** satu repositori berisi dua aplikasi (`api/` dan `web/`) yang hanya berbagi HTTP dan kontrak `api/openapi.json`. Dengan begitu kode UI tidak bisa menyentuh database secara langsung. Lapisan API: route → validasi DTO → controller → service → repository (Prisma) → mapper → response DTO. Tipe di web dihasilkan dari OpenAPI, jadi perubahan kontrak langsung terdeteksi saat typecheck.

> **Penggunaan AI:** diperbolehkan oleh soal. Setiap keputusan dicatat di DECISIONS.md beserta alasannya dan test yang membuktikannya, sehingga setiap bagian bisa dijelaskan.

## 4. Seed: akun dan kelas

Soal meminta 1 admin, 2 tutor, 3 siswa dan 1 kelas berkapasitas 2. File: `supabase/seed.sql`, diuji oleh `supabase/tests/02_seed.test.sql`.

| Email | Password | Peran |
| --- | --- | --- |
| `admin@sg.test` | `StarGen#2026` | Admin (Nadia Admin) |
| `tutor.ayu@sg.test` | `StarGen#2026` | Tutor (Ayu Lestari) |
| `tutor.bima@sg.test` | `StarGen#2026` | Tutor (Bima Pratama) |
| `student.citra@sg.test` | `StarGen#2026` | Siswa (Citra Dewi) |
| `student.dimas@sg.test` | `StarGen#2026` | Siswa (Dimas Saputra) |
| `student.eka@sg.test` | `StarGen#2026` | Siswa (Eka Wijaya) |

**Kelas seed:** Math Olympiad — Group A, tutor Ayu Lestari, kapasitas 2, paket 12 jam, student rate Rp150.000 per jam, tutor rate Rp100.000 per jam. Dengan 3 siswa dan kapasitas 2, siswa ketiga melihat "This class is full"; skenario ini sengaja diuji.

Data demo terpisah (`npm run seed:demo -w api`) tidak pernah dijalankan saat reset database, CI atau deploy.

## 5. Alur bisnis per peran

![Alur bisnis dari kelas dibuat sampai honor tutor](report-assets/alur-bisnis.png)

### 5.1 Admin

| Permintaan soal | Implementasi |
| --- | --- |
| Membuat kelas dengan student rate, tutor rate, kapasitas dan tutor | Form kelas di `/admin/classes`; tarif disimpan di `class_rates`. Saat mengisi form, tabel profit per paket langsung tampil, dan kelas yang rugi meski penuh harus dikonfirmasi |
| Mengawasi siswa | Daftar siswa dengan sisa jam, riwayat ledger, roster per kelas |
| Mengawasi invoice | Daftar invoice (cari, urutkan, halaman dari API), tandai lunas, revert, void |
| Mengawasi jadwal | Semua pertemuan di semua kelas; batal sebelum mulai, void setelah selesai |
| Mengawasi logbook | Antrean review logbook dengan status per kelas per bulan |
| Pratinjau honor tutor sebelum menyetujui logbook, lalu menyetujui | Halaman review menampilkan baris honor **persis** yang akan diposting. Satu fungsi (`EarningsCalculator`) dipakai untuk pratinjau dan posting, sehingga angkanya tidak mungkin berbeda |

### 5.2 Tutor

| Permintaan soal | Implementasi |
| --- | --- |
| Menjadwalkan pertemuan untuk kelas yang ditugaskan | Kalender bulanan (semua kelas, warna per kelas), input waktu dalam WIB; hanya kelas miliknya yang bisa dipilih. Detail kelas menampilkan sisa jam tiap siswa (dalam jam, tanpa nominal uang), dan form jadwal memberi peringatan bila pertemuan melewati jam yang sudah dibayar |
| Setelah pertemuan, menambah entri di logbook bulan itu | Satu entri per pertemuan yang sudah selesai: topik, aktivitas, observasi tutor, rekomendasi, ditambah absensi per siswa |
| Bulan selesai → finalisasi dan submit untuk persetujuan | Tombol _Submit for approval_ aktif setelah bulan berakhir (WIB) dan setiap pertemuan yang selesai sudah punya entri |
| Melihat honor per pertemuan dan total | Halaman Earnings: setiap pertemuan dengan status (akan datang, perlu entri, menunggu persetujuan, disetujui), proyeksi, total bulanan dan total keseluruhan |

### 5.3 Siswa

| Permintaan soal | Implementasi |
| --- | --- |
| Mendaftar kelas dan menerima invoice paket | _Find a class_ → _Enroll_ (pilih ukuran paket) → invoice terbit dan kursi ditahan 48 jam |
| Setelah lunas: jadwal, logbook disetujui, sisa jam | Halaman _My classes_: bar sisa jam, jadwal mendatang, absensi, logbook yang sudah disetujui, unduh invoice dan kuitansi |

Alur lengkap (daftar → bayar → jadwal → logbook → approve → honor → siswa membaca logbook) berjalan otomatis di CI sebagai Playwright happy path (`web/e2e/happy-path.spec.ts`).

### 5.4 Tampilan aplikasi

![Dashboard admin (1280px, English)](screenshots/admin-dashboard-1280-en.png)

![Jadwal tutor (1280px, English)](screenshots/tutor-schedule-1280-en.png)

![Laporan keuangan admin (1280px, Bahasa Indonesia)](screenshots/admin-reports-1280-id.png)

![Beranda siswa di ponsel (375px, Bahasa Indonesia)](screenshots/student-home-375-id.png)

## 6. Aturan (Rules)

> **Prinsip:** aturan yang harus tahan terhadap _race condition_ ditegakkan di **database**; alur multi-langkah di **service**; visibilitas di **repository dan DTO per peran**. Service tetap melakukan pre-check agar pesan error ramah; jika pre-check kalah balapan, constraint database menolak dan error-nya dipetakan ke kode yang sama.

| Aturan di soal | Ditegakkan di | Bukti |
| --- | --- | --- |
| Tidak boleh mendaftar ganda | Unique index `enrollments_active_unique`: satu enrollment hidup per siswa per kelas | pgTAP `03_enrollments`, integrasi `enrollment.test.ts` |
| Tidak boleh melebihi kapasitas | Trigger kapasitas dengan _row lock_ pada kelas (aman saat dua siswa mendaftar bersamaan) | pgTAP `03_enrollments`, skenario "kelas penuh" |
| Waktu dalam WIB (UTC+7) | Fungsi `app.wib_month()`; komponen web `DateTimeInputWIB` dan `DateTimeWIB` | migrasi `invariant_triggers` |
| Waktu selesai harus setelah waktu mulai | `CHECK (ends_at > starts_at)` | pgTAP `04_lessons` |
| Pertemuan tutor tidak boleh bentrok | Exclusion constraint `lessons_no_tutor_overlap` (`EXCLUDE USING gist` pada `tstzrange`), berlaku juga antar kelas berbeda dan saat request bersamaan | pgTAP `04_lessons`, `lessons.test.ts` |
| Satu logbook per kelas per bulan | Constraint `logbooks_one_per_month unique (class_id, month)` | pgTAP `05_logbooks` |
| Satu entri per pertemuan yang sudah selesai | Unique per pertemuan dan trigger yang menolak entri untuk pertemuan yang belum selesai | pgTAP `05_logbooks` |
| Entri berisi topik, aktivitas, observasi tutor, rekomendasi | Kolom `NOT NULL` dan validasi DTO | `logbooks.test.ts` |
| Hanya admin yang menyetujui logbook | Route approve hanya ada di router admin (`r.admin.post('/logbooks/:id/approve')`) dan state machine logbook | `logbooks.test.ts` |
| Logbook yang disetujui read-only | Trigger `LOGBOOK_LOCKED` pada logbook dan entrinya | pgTAP `05_logbooks` |
| Siswa hanya melihat kelas yang dibayar; tutor hanya kelas miliknya | Repository ter-scope per peran. Tutor melihat nama, status dan sisa jam siswa di kelasnya sendiri (jam, bukan uang) | test integrasi visibility, `lessons.test.ts` |
| Logbook tersembunyi dari siswa sampai disetujui, **termasuk lewat API** | Query siswa hanya mengambil logbook berstatus approved. Data API Supabase dikunci (schema `app` tidak diekspos, RLS aktif tanpa policy, grant dicabut), sehingga anon key publik tidak bisa membaca tabel | pgTAP `01_lockdown`, test API |
| Honor = tutor rate × jam, sekali per pertemuan di logbook yang disetujui | `EarningsCalculator` di lapisan domain; constraint jumlah `round(menit × rate / 60)` | Quick tour dan e2e: 90 menit × Rp100.000 = Rp150.000 |
| Approve ulang tidak menambah honor | Constraint `tutor_earnings_once unique (lesson_id)`, tabel honor append-only, status approved terminal | pgTAP `05_logbooks`, `logbooks.test.ts` |
| Hanya admin dan tutor terkait yang melihat honor; tutor tidak pernah melihat student rate | DTO respons per peran; test _visibility_ memindai **setiap** respons tutor dan siswa mencari field uang yang terlarang | integrasi `listing-*.test.ts` |
| Pembayaran disimulasikan, tanpa gateway | Admin menandai lunas dengan metode dan referensi | `enrollment.test.ts` |

## 7. Keputusan yang harus diambil

Lima keputusan terbuka dari soal masing-masing dipilih, ditegakkan di sistem, dan dicatat di DECISIONS.md (D1–D5).

### 7.1 Cara menghitung invoice dan pemakaian jam (D1)

- **Pilihan:** invoice = jam paket × student rate saat invoice terbit. Keduanya disimpan sebagai _snapshot_ di invoice dan dijaga `CHECK amount = hours × rate_snapshot`, sehingga perubahan tarif tidak mengubah invoice lama.
- **Pemakaian jam:** jam mulai dihitung saat lunas. Setiap pertemuan yang selesai dan tidak dibatalkan memotong durasi penuhnya dari setiap enrollment yang aktif, sebesar `min(durasi, sisa)`, melalui `hour_ledger` yang append-only. Saldo tidak bisa negatif (dijaga trigger).
- **Kapan dihitung:** settlement berjalan di awal setiap request yang membaca saldo, sebelum pembayaran diposting, dan lewat cron harian yang hanya merapikan status.
- **Ditolak:** potong jam berdasarkan kehadiran. Kursi sudah dipesan dan tutor tetap dibayar, sehingga margin menjadi tidak bisa diprediksi. Absensi tetap dicatat, tetapi tidak mengubah potongan.
- **Bukti:** skenario 15, 20, 22, 31; pgTAP `03_enrollments`.

### 7.2 Admin mengubah tarif, kapasitas atau tutor saat sudah ada siswa yang membayar (D2)

- **Student rate dan ukuran paket:** hanya berlaku untuk invoice baru.
- **Tutor rate:** berlaku untuk pertemuan yang mulai setelah perubahan; pertemuan lama memakai snapshot.
- **Kapasitas:** tidak boleh diturunkan di bawah jumlah kursi yang terisi.
- **Ganti tutor:** pertemuan mendatang ikut pindah dalam satu transaksi; ditolak (beserta daftar pertemuan yang bentrok) bila tutor baru tidak tersedia.
- **Pengaman:** setiap perubahan punya **pratinjau dampak** yang menjalankan rencana yang sama dengan penyimpanan, dan dicatat di audit log.
- **Ditolak:** menghitung ulang harga invoice yang sudah terbit (siswa melihat harga berubah setelah setuju), atau mengeluarkan siswa diam-diam saat kapasitas diturunkan.
- **Bukti:** skenario 16, 18, 19, 24.

### 7.3 Siswa kehabisan jam, atau pertemuan dibatalkan setelah dijadwalkan (D3)

- **Hampir habis:** sisa di bawah 180 menit (`low_balance_minutes`, bisa diatur) → invoice top-up terbit **satu kali**.
- **Habis:** sisa 0 → enrollment berstatus `exhausted`, kursi ditahan 7 hari, jadwal mendatang disembunyikan; lewat itu → `ended`. Top-up yang dibayar mengaktifkan kembali.
- **Invoice pertama tidak dibayar:** kursi ditahan 48 jam, lalu invoice di-void dan kursi dilepas.
- **Batal (cancel):** sebelum pertemuan mulai, oleh tutor atau admin, wajib alasan; tidak memotong jam.
- **Void:** setelah pertemuan selesai, hanya admin; menulis ledger pembalik sehingga jam siswa kembali.
- **Kunci bulan:** bulan yang logbook-nya sudah disubmit atau disetujui terkunci untuk penjadwalan.
- **Ditolak:** membiarkan saldo negatif lalu menagih tunggakan, karena pertemuan yang tidak dibayar justru yang ingin dihentikan.
- **Bukti:** skenario 3, 15, 20, 21, 22, 25; pgTAP `04_lessons`.

### 7.4 Admin menemukan masalah di logbook yang disubmit (D4)

- **Pilihan:** admin menekan **Request changes** dengan catatan wajib (dan catatan per entri opsional); tutor memperbaiki lalu submit ulang.
- Admin **tidak pernah** mengedit teks tutor, agar penulis yang dibaca orang tua tetap jelas.
- **Alur status:** `draft → submitted → (changes_requested → submitted)* → approved`. Approved bersifat final dan dikunci trigger. Bulan baru bisa disubmit setelah bulan itu berakhir dalam WIB.
- **Ditolak:** admin mengedit entri langsung.
- **Bukti:** skenario 9, 10, 11, 12, 29 dan test integrasi request-changes.

### 7.5 Bagaimana invoice menjadi Paid, siapa yang menandai, dan apakah bisa dibatalkan (D5)

- **Pilihan:** hanya admin yang menandai lunas, dengan metode dan nomor referensi (simulasi, tanpa gateway).
- Siswa bisa menekan **I've paid** dengan referensi transfer. Ini hanya memasukkan invoice ke antrean admin; status tidak berubah.
- **Revert:** hanya admin, wajib alasan, dan hanya jika jam dari paket itu belum terpakai. Jika sudah terpakai, jalurnya adalah refund (credit note).
- Invoice yang belum dibayar bisa di-void dengan alasan. Nomor `INV-YYYY-NNNNN` berasal dari sequence dan tidak pernah dipakai ulang.
- Setiap pembayaran adalah _posting_ ledger tersendiri, sehingga invoice yang di-revert lalu dibayar lagi tidak menggandakan jam.
- **Ditolak:** siswa menandai invoice-nya sendiri lunas; revert setelah jam terpakai (akan menghapus jam yang sudah dipakai).
- **Bukti:** skenario 17, 23 dan test claim, void serta pembayaran ganda.

### 7.6 Keputusan tambahan (D6–D10)

| Kode | Keputusan |
| --- | --- |
| D6 Katalog | Siswa hanya melihat nama, deskripsi, nama tutor, jam paket, harga dan sisa kursi. Jadwal, daftar siswa dan logbook tersembunyi sampai lunas |
| D7 Satu logbook per kelas | Semua siswa membaca logbook yang sama, sehingga form entri mengingatkan tutor menulis tentang kelompok. Orang tua membaca lewat login anak karena soal tidak meminta akun orang tua |
| D8 Arsip kelas | Hanya bisa bila tidak ada enrollment hidup dan tidak ada pertemuan mendatang; kelas arsip keluar dari katalog dan read-only |
| D9 Panjang pertemuan | 30–240 menit, kelipatan 15 menit (bisa diatur), agar potongan jam berupa menit bulat dan honor berupa rupiah bulat |
| D10 Akun dan koreksi | Tidak ada sign-up mandiri; admin membuat akun dengan password sekali pakai dan bisa menonaktifkan akun. Sengketa diselesaikan dengan penyesuaian jam beralasan (maksimal satu pertemuan); koreksi lebih besar lewat refund atau invoice baru |

## 8. Improvement sendiri

Soal meminta improvement yang menyelesaikan masalah nyata dari bagian _How the business works_, dengan penjelasan siapa yang terbantu, kenapa dipilih dibanding opsi lain, dan apa yang ditinggalkan. Ketiganya bukan perubahan kosmetik.

### 8.1 I1 — Ledger jam, paket fleksibel, refund, absensi dan pengingat

- **Masalah:** "Admin tidak bisa dengan mudah tahu sisa jam tiap siswa."
- **Siapa yang terbantu:** admin (sisa jam semua siswa di satu halaman, daftar jam hampir habis di dashboard), siswa (bar sisa jam dan setiap potongan terkait pertemuannya), bisnis (top-up terbit sebelum jam habis).
- **Kenapa dipilih:** kolom penghitung tidak bisa menjelaskan dirinya sendiri; ledger bisa ditelusuri baris per baris.
- **Desain:** ledger append-only dengan kunci unik per (enrollment, pertemuan, jenis) dan per (invoice, jenis, posting); settlement satu statement SQL per pertemuan di bawah advisory lock.
- **Kasus tepi:** pertemuan sebelum aktivasi tidak memotong; pembayaran men-settle kelas dulu sehingga paket baru tidak membayar pertemuan saat siswa tidak punya jam; void mengembalikan jam dan mengaktifkan kembali siswa yang kehabisan jam.
- **Termasuk:** sisa jam per siswa juga terlihat oleh tutor kelasnya (tanpa uang), sehingga tutor tidak menjadwalkan pertemuan yang belum dibayar; pilihan ukuran paket per kelas, absensi per siswa, refund sebagai credit note `CN-YYYY-NNNNN` (dibayarkan atau disimpan sebagai kredit akun yang otomatis dipakai di invoice berikutnya), notifikasi in-app/email/WhatsApp dengan retry.
- **Ditinggalkan:** payment gateway (dilarang soal) dan rekonsiliasi bank otomatis.

### 8.2 I2 — Laporan honor tutor, payout dan slip gaji

- **Masalah:** "Tutor bertanya ke admin setiap bulan berapa honornya."
- **Siapa yang terbantu:** tutor (tahu honor setiap pertemuan dan alasannya tanpa bertanya), admin (tidak ada lagi tanya-jawab bulanan), keuangan (potongan pajak tersimpan di setiap baris payout).
- **Kenapa dipilih:** total bulanan saja tidak bisa menjelaskan dirinya, dan spreadsheet payroll bisa berbeda dari yang disetujui. Satu fungsi menghitung pratinjau dan posting; payout hanya dibuat setelah semua logbook bulan itu disetujui, jadi yang dibayar sama dengan yang disetujui.
- **Termasuk:** payout bulanan per tutor (bruto, potongan, neto) dan slip gaji PDF bertema Star Generation. PPh 21 bergantung status pajak tiap tutor, jadi tarifnya diatur keuangan (bawaan 0, dicetak "belum diatur").
- **Ditinggalkan:** transfer lewat API bank dan pelaporan e-Bupot.

### 8.3 I3 — Profitabilitas kelas, overhead, forecast dan tren

- **Masalah:** "Admin tidak bisa tahu apakah sebuah kelas menguntungkan."
- **Siapa yang terbantu:** admin dan pemilik (kelas mana yang menghasilkan, perlu menaikkan harga atau mengisi kursi dulu).
- **Desain:** **Margin** persis definisi soal: yang dibayar siswa dikurangi refund dan honor tutor yang disetujui. Di sampingnya **Profit so far** berbasis akrual (PSAK 72 / IFRS 15): jam yang sudah diajarkan × student rate dikurangi honor semua pertemuan yang sudah diajar. Uang muka (dibayar tetapi belum diajarkan) ditampilkan terpisah. Overhead dialokasikan menurut jam mengajar; forecast bulan depan dari jadwal; grafik tren bulanan.
- **Kenapa dipilih:** margin saja melonjak saat approval dan menganggap uang muka sebagai profit. Tabel profit per paket di form kelas mencegah harga rugi sebelum ada yang membayar.
- **Ditinggalkan:** anggaran multi-cabang.

## 9. Contoh lengkap dengan angka

Kelas Math Olympiad — Group A: kapasitas 2, paket 12 jam, student rate Rp150.000/jam, tutor rate Rp100.000/jam, tutor Ayu Lestari.

| No | Kejadian | Akibat di sistem |
| --- | --- | --- |
| 1 | Citra dan Dimas mendaftar | Dua invoice, masing-masing 12 × Rp150.000 = **Rp1.800.000**. Kelas penuh (2/2) |
| 2 | Eka mencoba mendaftar | Ditolak: **kelas penuh** |
| 3 | Admin menandai kedua invoice lunas | Uang masuk **Rp3.600.000**; masing-masing siswa punya **12 jam** |
| 4 | Ayu mengajar 5 pertemuan @ 90 menit; satu pertemuan berikutnya dibatalkan | 7,5 jam terpakai per siswa, sisa **4,5 jam**. Pertemuan yang dibatalkan tidak memotong jam |
| 5 | Sebelum logbook disetujui | Honor disetujui Rp0. **Margin (soal)** Rp3.600.000. **Profit so far** = 15 jam × Rp150.000 − 5 × Rp150.000 = **Rp1.500.000**. Uang muka Rp1.350.000 |
| 6 | Ayu menulis 4 entri bulan pertama dan submit | Admin melihat pratinjau: 4 × (1,5 jam × Rp100.000) = **Rp600.000** |
| 7 | Admin menyetujui | Honor tercatat Rp600.000; approve ulang ditolak. **Margin (soal)** = Rp3.600.000 − Rp600.000 = **Rp3.000.000** |
| 8 | Admin membuat payout bulan itu | Ayu: Rp600.000 − pajak Rp0 = **Rp600.000**; slip gaji PDF tersedia |
| 9 | Halaman Earnings Ayu bulan berikutnya | Sudah diajar, belum disetujui: **Rp150.000**; pertemuan yang belum terjadi belum dihitung |

## 10. Tema visual

| Token soal | Nilai | Implementasi |
| --- | --- | --- |
| Navy | `#2F3F5F` | `--color-navy`: teks utama, sidebar, tombol utama |
| Gold | `#F1C019` | `--color-gold`: aksen, highlight, status aktif (selalu sebagai latar atau border dengan teks navy agar kontras memenuhi WCAG) |
| Surface | `#FAFDFF` | Latar kartu dan halaman |
| Cloud | `#E0E2E7` / `#6E7585` | Border / teks redup |
| Status | `#0AB848` / `#FF2819` | Sukses (Paid, Approved) / destruktif |
| Tipografi dan bentuk | DM Sans, radius kartu 6px | `next/font/google` di `web/src/app/layout.tsx`; radius di token |

**Organisasi design system:** token hanya ada di `web/src/app/globals.css`. Lint menolak warna hex mentah di file lain, dan unit test `globals.test.ts` memeriksa setiap pasangan teks/latar terhadap WCAG AA. Komponen dasar ada di `web/src/components/ui` (Button, Card, Badge, StatusBadge, Table, Dialog, ConfirmDialog, Field, DateTimeInputWIB, Money, HoursBar, Empty/Error/Skeleton, PageHeader, Sidebar, Toast, LanguageSwitcher), dan semuanya bisa dilihat di halaman **`/design-system`**. Label dan warna status dibaca dari endpoint `/meta/codes`, tidak ditulis langsung di web.

## 11. Arsitektur dan model data

### 11.1 Model data

Semua tabel berada di schema Postgres `app`. Status (enrollment, invoice, lesson, logbook) adalah tabel referensi dengan flag perilaku (`is_live`, `is_open`, `tutor_can_edit`, `is_final`), bukan ENUM, sehingga status bisa ditambah tanpa migrasi. Angka yang bisa diatur ada di `app_settings`.

| Tabel | Isi | Relasi utama |
| --- | --- | --- |
| `profiles` | Pengguna dan perannya (admin, tutor, siswa) | Terhubung ke akun Supabase Auth |
| `classes` | Kelas: nama, tutor, kapasitas, paket | Satu tutor (`profiles`) per kelas |
| `class_rates` | Student rate dan tutor rate | Satu per kelas |
| `class_packages` | Ukuran paket yang ditawarkan | Banyak per kelas |
| `enrollments` | Pendaftaran siswa ke kelas | Kelas × siswa; satu yang hidup |
| `invoices` | Tagihan paket dan top-up | Banyak per enrollment; satu yang terbuka |
| `hour_ledger` | Mutasi jam (kredit saat lunas, debit per pertemuan, pembalik, penyesuaian) | Per enrollment, terkait pertemuan atau invoice |
| `lessons` | Pertemuan terjadwal | Per kelas; tidak boleh bentrok per tutor |
| `attendance` | Kehadiran per siswa per pertemuan | Per pertemuan |
| `logbooks` | Logbook bulanan | Satu per kelas per bulan WIB |
| `logbook_entries` | Entri per pertemuan | Satu per pertemuan yang sudah selesai |
| `logbook_reviews` | Riwayat review (request changes, approve) | Per logbook |
| `tutor_earnings` | Honor yang diposting saat approve | Satu per pertemuan |
| `tutor_payouts` | Payout bulanan tutor | Per tutor per bulan |
| `refunds`, `account_credits` | Credit note dan kredit akun siswa | Per enrollment / per siswa |
| `class_costs` | Overhead per kelas atau bersama | Per kelas atau umum |
| `notifications` | Outbox notifikasi | Per pengguna |
| `audit_log` | Jejak setiap aksi uang dan persetujuan | Per pelaku |

![Model data: lima kelompok tabel dan relasi utamanya](report-assets/model-data.png)

Diagram ER lengkap (Mermaid) ada di ARCHITECTURE.md.

### 11.2 Di mana aturan bisnis ditegakkan, dan kenapa

![Arsitektur dan lapisan penegakan aturan](report-assets/arsitektur.png)

| Lapisan | Yang dijaga | Alasan |
| --- | --- | --- |
| Database (`supabase/migrations`) | Unique (satu enrollment hidup, satu invoice terbuka, honor sekali per pertemuan), CHECK, exclusion constraint bentrok tutor, trigger kapasitas dengan row lock, kunci bulan WIB, trigger immutability dan append-only, saldo tidak negatif | Berlaku untuk setiap penulis data dan tahan race condition |
| Service (`api/src/modules/*`) | Alur dan transisi status (state machine), snapshot tarif, kepemilikan, penahanan kursi, settlement, audit | Logika multi-langkah butuh satu transaksi dan kode yang mudah dibaca |
| Repository ter-scope dan DTO per peran | Baris dan kolom mana yang boleh dilihat tiap peran | Penyembunyian per kolom per peran tidak bisa dilakukan dengan RLS saja |
| Lockdown Data API | Schema `app` tidak diekspos, RLS aktif tanpa policy, grant dicabut | Anon key bersifat publik; tidak ada yang boleh membaca tabel tanpa lewat API |

### 11.3 Pola yang dipakai dan masalah yang diselesaikan

| Pola | Masalah di soal |
| --- | --- |
| Ledger jam append-only | Admin tahu sisa jam; setiap jam bisa ditelusuri |
| Exclusion constraint pada `tstzrange` | Jadwal tutor tidak bentrok, termasuk saat request bersamaan |
| Honor unik per pertemuan dan append-only | Approve ulang tidak menambah honor |
| Unit of Work dan dependency injection (`container.ts`) | Satu transaksi per alur; service diuji unit tanpa database |
| Transaction pooler dan advisory lock | Instance serverless berbagi Postgres dengan aman; settlement berjalan satu per satu |
| Notification outbox | Notifikasi hanya terkirim untuk perubahan yang sudah commit; kegagalan dicoba ulang |
| Feature flag di `app_settings` | Setiap ekstensi tersembunyi sampai test-nya lulus, sehingga aplikasi bisa dirilis setelah setiap fase |
| PDF dibuat di memori (pdfkit) | Invoice, kuitansi, credit note, slip gaji tanpa file storage yang perlu diamankan |

## 12. Cara menjalankan

**Dengan Supabase CLI (butuh Docker):**

```bash
git clone https://github.com/theCrudify/sg-classes.git
cd sg-classes
npm run setup   # install, start Supabase, env, reset db
npm run dev     # api di http://localhost:4000, web di http://localhost:3000
```

**Tanpa Docker (Postgres lokal dan stand-in Supabase Auth):**

```bash
npm ci
node scripts/local/setup.mjs   # Postgres :54329, schema + seed, env
node scripts/local/auth.mjs    # login di :54321, biarkan jalan
npm run dev                    # api :4000, web :3000
```

**Tur cepat (± 5 menit, seed dasar):**

1. Login sebagai Citra lalu Dimas: _Find a class_ → _Enroll_ di Math Olympiad — Group A. Masing-masing mendapat invoice Rp1.800.000 dan kursi ditahan 48 jam.
2. Login sebagai Eka: kelas menampilkan _This class is full_.
3. Admin → _Invoices_ → _Mark as paid_ pada invoice Dimas.
4. Dimas → _My classes_: tersisa 12 dari 12 jam.
5. Ayu → _Schedule_: tambahkan pertemuan 90 menit di bulan lalu (WIB), buka logbook bulan itu, tulis entri, _Submit for approval_.
6. Admin → _Logbooks_ → buka: pratinjau honor menampilkan Rp150.000; _Approve_.
7. Ayu → _Earnings_: pertemuan berstatus Approved, Rp150.000. Dimas membuka kelas dan membaca logbook.
8. Ganti bahasa EN / ID di header; pilihan tersimpan di akun.

Tur ini dijalankan otomatis di CI sebagai Playwright happy path.

## 13. Submission

| Permintaan soal | Status | Lokasi |
| --- | --- | --- |
| Repo GitHub dengan schema dan seed SQL | ✅ | `supabase/migrations/*.sql` (10 migrasi), `supabase/seed.sql` |
| Commit bertahap ("we read the history") | ✅ | 162 commit, 45 PR ter-merge per fase, tag `stop-1-schema`, `stop-3-brief-complete`, `stop-4-extensions` |
| README.md: setup dari clone baru dan login seed | ✅ | README.md: jalur Supabase CLI (Docker) dan jalur tanpa Docker |
| ARCHITECTURE.md (± 1 halaman): diagram data model, letak aturan bisnis dan alasannya, organisasi design system | ✅ | ARCHITECTURE.md: diagram ER Mermaid, tabel lapisan penegakan aturan, bagian design system (± 790 kata, sekitar 1,5 halaman bila dicetak) |
| DECISIONS.md: jawaban tiap keputusan, improvement, rencana hari berikutnya | ✅ | DECISIONS.md: D1–D10, I1–I3, deviasi dari spec, next steps |
| Dokumen pendukung | ✅ | docs/SPEC.md (spesifikasi dan 48 skenario, diperbarui sesuai kondisi kode terkini), docs/PROSES-BISNIS.md dan .docx (proses bisnis dalam Bahasa Indonesia), docs/DEPLOY.md |
| Aplikasi yang bisa diakses online (bukan syarat PDF; target dari rencana kerja) | ⚠️ Sedang berjalan | Build API untuk Vercel sudah diperbaiki (PR #46); PR #45 "deploy on Vercel" masih terbuka. Panduan di docs/DEPLOY.md (Supabase Singapore dan dua proyek Vercel `sin1`) |

## 14. Pengujian

| Jenis | Cakupan | Perintah |
| --- | --- | --- |
| Unit dan integrasi API (Vitest + supertest; login dengan akun seed lewat Supabase Auth di CI) | 43 file test; 47 dari 48 skenario penerimaan di SPEC Part E | `npm run check` |
| pgTAP (menyerang constraint dan trigger langsung lewat SQL) | 55 test di 5 file: lockdown, seed, enrollment, lessons, logbook | `supabase test db` |
| Visibility | Memindai setiap respons tutor dan siswa untuk field uang terlarang | bagian dari `npm run check` |
| Jumlah query | Membuktikan jumlah query list tetap dari 1 sampai 50 baris (tanpa N+1) | bagian dari `npm run check` |
| End-to-end (Playwright) | Tur cepat lengkap (skenario 28) dan screenshot tiap halaman di 375px dan 1280px, EN dan ID | `npm run e2e -w web` |

> Semua berjalan di GitHub Actions pada setiap pull request. Run terakhir di `main` (merge PR #46, 4 Desember 2026 12:55 WIB) **sukses**.

## 15. Riwayat pengerjaan

| Waktu (WIB) | PR | Isi |
| --- | --- | --- |
| 3 Des 17:36 | #1 | Monorepo, scaffold API, CI, spesifikasi |
| 3 Des 17:39–17:47 | #2–#3 | Schema inti dan constraint, trigger invariant, lockdown Data API, seed, pgTAP (tag `stop-1-schema`) |
| 3 Des sore | #4–#13 | API (enrollment, invoice, lesson, logbook, earnings, laporan) dan tiga tampilan web; isi soal lengkap (tag `stop-3-brief-complete`) |
| 3 Des 19:58–20:42 | #14–#18 | Ekstensi: paket dan refund, notifikasi, payout dan slip gaji, overhead dan forecast, akun dan koreksi (tag `stop-4-extensions`) |
| 3 Des 20:44–21:41 | #19–#24 | Dokumentasi final, jalan lokal tanpa Docker, penyegaran desain, tabel data, skema Prisma |
| 4 Des 06:05–09:09 | #25–#32 | Halaman logbook, tema sesuai soal, batas penyesuaian jam, bahasa sederhana, margin soal dan profit akrual |
| 4 Des 09:43–11:19 | #33–#39 | Unduhan PDF, dokumen proses bisnis (MD dan Word), DECISIONS lengkap, screenshot README |
| 4 Des 11:30–12:34 | #40–#43 | Kalender jadwal tutor, form fokus, daftar siswa per kelas, cari/urut/halaman semua tabel lewat API |
| 4 Des 12:37–12:55 | #44, #46 | Tutor melihat sisa jam siswa dan peringatan saat menjadwalkan; perbaikan build API untuk Vercel (#45 deploy masih terbuka) |

## 16. Perbedaan dari rencana kerja awal

Pekerjaan dibangun dari rencana kerja (build prompt) yang lebih luas dari PDF soal. Semua perbedaan di bawah ini **tidak melanggar PDF soal**; masing-masing dicatat di DECISIONS.md atau docs/SPEC.md beserta alasannya.

| Rencana awal | Kondisi sekarang | Alasan | Dampak ke soal |
| --- | --- | --- | --- |
| Data layer `pg` tanpa ORM | Prisma, dengan migrasi SQL tetap sebagai sumber kebenaran | Diputuskan pemilik proyek; schema Prisma hanya hasil introspeksi | Tidak ada; soal tidak mengatur data layer |
| Deploy di fase 9 | Sedang berjalan (PR #45) | Mesin pengembangan tanpa Docker; pengembangan dijaga di database lokal dan CI | Tidak ada; soal tidak mewajibkan deploy |
| Tutor tidak melihat jam siswa | Tutor melihat sisa jam siswa di kelasnya, dalam jam | Tanpa itu tutor bisa menjadwalkan pertemuan yang belum dibayar | Sesuai soal: tutor tetap tidak melihat student rate, invoice, revenue atau margin |
| Pagination berbasis cursor untuk semua daftar | Tabel memakai nomor halaman dengan cari dan urut di API; jadwal dan notifikasi tetap memakai cursor | Tabel bisa diurutkan per kolom, yang tidak bisa diikuti cursor | Tidak ada |
| Hanya break-even seats di form kelas | Break-even seats ditambah tabel profit per paket | Lebih mudah dibaca admin saat menentukan harga | Tidak ada; margin tetap definisi soal |
| `supabase/config.toml` | `supabase/config.jsonc` | Supabase CLI terbaru menulis JSONC; sign-up tetap mati | Tidak ada |

Spesifikasi di repo (docs/SPEC.md) sudah diperbarui agar sama dengan perilaku kode: visibilitas jam untuk tutor, definisi margin dan "Profit so far", aturan pagination, dan delapan endpoint yang sebelumnya belum tercatat.

## 17. Yang belum dikerjakan dan rencana berikutnya

1. **Menyelesaikan deploy:** merge PR #45, lalu Supabase hosted di Singapore dan dua proyek Vercel sesuai docs/DEPLOY.md, URL live di README, dan script smoke test (`npm run smoke`) yang disebut DEPLOY.md tetapi belum dibuat. Sampai itu selesai, reviewer menjalankan aplikasi secara lokal.
2. **Akun orang tua:** saat ini orang tua membaca logbook lewat login anak (D7).
3. **Laporan rekening per siswa:** kredit parsial lintas beberapa invoice dihitung per invoice; statement of account akan lebih jelas.
4. **Impor mutasi bank** untuk mencocokkan referensi transfer dengan invoice yang diklaim secara otomatis.
5. **Ekspor payroll** (CSV payout per bulan) untuk keuangan.

> **Catatan:** laporan ini mencerminkan isi branch `main` pada merge PR #46 (4 Desember 2026 12:55 WIB).
