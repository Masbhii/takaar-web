# MASTER PROMPT — Takar, Update 1: UX dan Alur Kerja untuk Orang Awam (Front-end)

> **Cara pakai:** tambahan untuk `MASTER_PROMPT_TAKAR.md`. Paste **U0** sekali, lalu kerjakan **U1 → U6** berurutan; review hasil tiap fase. Laporan tiap fase: `Done / Decisions made / Open issues / Next`. Aturan PART 0 asli (peran, protokol berpikir, gate, D1–D22) tetap berlaku.
> **Konteks:** prompt induk menetapkan Takar sebagai backend-only dan "front-end" sebagai Out of scope. Front-end sekarang sudah ada (dashboard, barang, riwayat, peringatan, stok opname, cetak label). Update ini **mengubah ruang lingkup**: front-end masuk (catat di Decision Log D23). **Tidak ada perubahan kontrak API dan tidak ada fungsi yang dihapus.** Yang diubah hanya bahasa, struktur navigasi, alur, dan tampilan.
> **Dasar:** ulasan tangkapan layar versi saat ini. Temuan: semua label berbahasa Inggris dan penuh istilah teknis ("Movements", "Delta", "Balance", "Reference", "Opname", "Acknowledge", "Preview Completion"); tidak terlihat tombol untuk **mencatat barang masuk/keluar** (pekerjaan harian utama) di Beranda, Barang, maupun Riwayat; dua angka mirip di Beranda ("Low-Stock Items 3" dan "Open Alerts 2") tanpa penjelasan; stok opname menuntut memilih barang satu per satu dari dropdown tanpa kemajuan; cetak label memakai konsep "slot mulai" yang sulit dipahami tanpa penjelasan dan tanpa pratinjau; tampilan memakai palet ungu-indigo bawaan yang terkesan templat.
> **Tidak ada kode referensi yang sudah dijalankan untuk bagian ini.** Isinya spesifikasi dan kriteria penerimaan. Tes ditulis lebih dulu; angka uji kegunaan di U6 adalah **target**, bukan klaim.
> **Catatan referensi UI:** Animata dan anime.js dipakai **hanya bila** pemeriksaan repo membuktikan front-end memakai React/Next.js. Pakai hemat (maks 3 komponen Animata yang dihias ulang agar tidak berwarna ungu/pink bawaan; anime.js hanya untuk perubahan keadaan). Jika front-end bukan React, abaikan bagian itu dan tulis alasannya di laporan. **Jangan mengganti framework front-end yang sudah ada.**

---

# U0 — Konteks tambahan (paste first)

## U0.1 Cerita produk dalam bahasa awam (dasar semua teks di UI)
Takar adalah **buku catatan stok gudang**. Alurnya lima langkah dan UI harus membuatnya terlihat:
1. **Daftarkan barang** (nama, kode/SKU, satuan, batas minimum).
2. **Catat barang masuk dan keluar.** Setiap perubahan tercatat permanen di riwayat (tidak bisa dihapus; salah catat diperbaiki dengan koreksi).
3. **Lihat peringatan** saat stok menipis (sampai atau di bawah batas minimum).
4. **Hitung stok fisik berkala** (stok opname): hitung barang di rak, bandingkan dengan catatan, lalu terapkan selisihnya.
5. **Cetak label** barcode atau QR untuk ditempel pada barang atau rak.

## U0.2 Prinsip desain (berlaku untuk semua fase)
1. **Satu tugas, satu layar, satu tombol utama.** Pekerjaan harian (catat masuk/keluar) maksimal 3 ketukan dari mana pun.
2. **Bahasa Indonesia sehari-hari.** Istilah teknis hanya muncul bersama penjelasan satu kalimat. Semua teks UI berada di satu berkas teks (`copy/id.ts`); tidak ada string yang ditulis langsung di komponen. Kode, nama variabel, komit, dan kode error API tetap Inggris.
3. **Selalu tunjukkan akibatnya sebelum menyimpan** ("Stok sekarang 40 → setelah dicatat 35").
4. **Kesalahan menjelaskan dan menunjukkan jalan keluar**, bukan hanya menolak.
5. **Tidak ada status hanya dengan warna.** Setiap status memakai teks dan ikon.
6. **Layar kecil dulu.** Staf gudang memakai ponsel atau tablet: target sentuh ≥ 44 px, teks isi ≥ 16 px, tabel berubah menjadi kartu di lebar sempit.
7. **Peran terlihat, tidak membingungkan.** Tombol yang tidak boleh dipakai peran saat ini disembunyikan, atau dinonaktifkan dengan alasan ("Hanya Admin yang bisa menyelesaikan hitung stok").
8. **Fungsi tidak berkurang.** Tabel paritas fitur (U6) wajib lengkap.

## U0.3 Decision Log tambahan (lanjutan D1–D22)
| # | Topik | Keputusan |
|---|---|---|
| D23 | Ruang lingkup | Front-end masuk ruang lingkup; API tidak berubah. Jika sebuah alur butuh dua panggilan API (mis. buat barang + stok awal), UI mengurutkan keduanya dan menangani kegagalan sebagian secara jujur ("Barang dibuat, tetapi stok awal belum tercatat. Coba lagi?"). |
| D24 | Kamus istilah | Lihat U1.1. Satu istilah untuk satu konsep di seluruh aplikasi. |
| D25 | Waktu | Tampilkan waktu dalam zona waktu perangkat (default Asia/Jakarta, label "WIB") dan ubah ke UTC saat memanggil API. Label "(UTC)" dihapus dari filter. Format: "28 Nov 2026, 13.19". |
| D26 | Koreksi, bukan hapus | Riwayat tidak bisa diubah (D3/D8). Tombol **Koreksi** pada satu catatan membuka pencatatan baru bertipe koreksi dengan keterangan otomatis "Koreksi atas catatan #id" dan tampilan sebelum→sesudah. Tidak ada tombol hapus atau edit. |
| D27 | Kunci idempotensi | UI membuat `Idempotency-Key` baru setiap kali dialog catat stok dibuka, dan memakai ulang kunci yang sama untuk percobaan ulang/ketuk ganda pada dialog yang sama. Setelah sukses, dialog baru memakai kunci baru. |
| D28 | Hitung buta | Pada layar hitung stok fisik, opsi "Sembunyikan stok sistem saat menghitung" **aktif secara default** untuk peran STAFF (mengurangi bias penghitung). Hanya tampilan; API tidak berubah. |
| D29 | Identitas visual | Palet dan tipografi baru yang bukan ungu/indigo bawaan: satu warna aksen tegas, permukaan netral hangat, warna status (aman, menipis, habis, nonaktif) dengan kontras AA. Token warna di satu berkas. Tidak ada gradasi dekoratif atau daftar emoji. Logo teks sederhana. |
| D30 | Bantuan | Panduan singkat satu halaman (lima alur), pop-over "Apa ini?" pada istilah, dan daftar periksa "Mulai di sini" untuk pengguna baru. Tur interaktif opsional, dapat dilewati, maksimal 5 langkah; status "sudah dilihat" disimpan di penyimpanan peramban dengan `try/catch` dan UI tetap benar bila gagal. |

---

# U1 — Bahasa, navigasi, dan kerangka halaman
**Goal:** pengguna paham tiap menu tanpa penjelasan lisan.
**Tasks**
1. **Kamus istilah (`copy/id.ts`)**, pakai persis:
   | Sekarang | Jadi | Penjelasan satu kalimat (pop-over) |
   |---|---|---|
   | Dashboard | **Beranda** | |
   | Items | **Barang** | Daftar semua barang di gudang. |
   | Movements | **Riwayat Stok** | Catatan semua barang masuk dan keluar. Tidak bisa dihapus. |
   | Alerts | **Stok Menipis** | Barang yang sisanya sudah sampai batas minimum. |
   | Stock Opname | **Hitung Stok Fisik** (judul: "Hitung Stok Fisik (Stok Opname)") | Menghitung barang di rak lalu mencocokkannya dengan catatan di aplikasi. |
   | Label Printing | **Cetak Label** | |
   | IN / OUT / ADJUSTMENT / OPNAME_ADJUSTMENT | **Masuk / Keluar / Koreksi / Hasil hitung fisik** | |
   | Delta / Balance | **Perubahan / Sisa** | |
   | Reorder Level | **Batas minimum** | Saat sisa sama dengan atau di bawah angka ini, Anda diingatkan. |
   | Reference / Actor / Reason | **Nomor acuan / Dicatat oleh / Keterangan** | |
   | Acknowledge | **Tandai sudah ditangani** | |
   | Preview Completion | **Lihat dulu perubahannya** | |
   | Counted Qty / System Qty / Variance | **Hasil hitung / Menurut catatan / Selisih** | |
   | Low Stock / In Stock / Inactive | **Menipis / Aman / Habis (0) / Nonaktif** | |
2. **Navigasi berbasis tugas.** Menu kiri (desktop) dan bilah bawah (ponsel, 4 item utama: Beranda, Catat, Barang, Stok Menipis; sisanya di "Lainnya"): Beranda · **Catat Stok** (tombol utama, menonjol) · Barang · Stok Menipis · Hitung Stok Fisik · Cetak Label · Riwayat Stok · Panduan. Tombol **Catat Stok** juga ada di header setiap halaman.
3. Judul tiap halaman diikuti **satu kalimat tujuan** ("Barang apa saja yang ada, dan berapa sisanya"). Keadaan kosong menjelaskan langkah pertama dengan satu tombol.
4. Komponen status tunggal `StockStatus` (teks + ikon + warna) dipakai di seluruh halaman: Aman, Menipis, Habis, Nonaktif.
5. Peran: bilah atas menampilkan nama dan peran dalam bahasa awam ("Admin", "Staf", "Pengamat").
**Acceptance:** tidak ada teks Inggris yang terlihat kecuali nama merek dan SKU; semua istilah di kamus dipakai konsisten (tes yang memindai teks tampilan terhadap daftar istilah terlarang); navigasi dapat dipakai dengan keyboard; bilah bawah berfungsi di lebar 360 px.

# U2 — Catat Stok (alur harian) dan halaman Barang
**Goal:** mencatat barang masuk atau keluar semudah mengirim pesan.
**Tasks**
1. **Dialog/halaman "Catat Stok"** (dari header, dari baris barang, dari Beranda):
   - Langkah 1: pilih barang dengan kolom cari (SKU atau nama, hasil langsung; barang nonaktif tidak muncul). Bila dibuka dari baris barang, barang sudah terpilih.
   - Langkah 2: dua tombol besar **Barang Masuk** / **Barang Keluar** (bukan dropdown). Kuantitas dengan tombol − / + dan input angka (bilangan bulat saja, D4).
   - **Alasan cepat** berupa chip yang bergantung pada arah: Masuk (Pembelian, Retur dari pelanggan, Stok awal, Lainnya); Keluar (Penjualan, Dipakai internal, Rusak/hilang, Lainnya). Kolom keterangan dan nomor acuan opsional (mis. "SO-1004").
   - Pratinjau di bagian bawah: "**Sisa sekarang 40 → setelah dicatat 35**". Bila keluar melebihi sisa, tombol simpan dinonaktifkan dengan pesan "Sisa hanya 12. Kurangi jumlah, atau catat barang masuk dulu."
   - Simpan → notifikasi sukses yang menyebut barang dan sisa baru, dengan tautan "Lihat di riwayat" dan "Catat lagi". Percobaan ulang dan ketuk ganda aman (D27).
   - Kesalahan dari API dipetakan dari `code` ke kalimat awam dengan tindakan berikutnya (tabel di U1 copy deck: `INSUFFICIENT_STOCK`, `ITEM_INACTIVE`, `VALIDATION_FAILED`, `UNAUTHENTICATED`, `FORBIDDEN`, `INTERNAL_ERROR`, gangguan jaringan).
2. **Koreksi** (D26): tombol pada baris riwayat dan pada notifikasi sukses ("Salah catat? Koreksi") membuka dialog yang sama dengan jenis Koreksi dan keterangan otomatis. Penjelasan satu kalimat: "Catatan lama tetap ada sebagai bukti; koreksi dicatat sebagai baris baru."
3. **Halaman Barang:** kolom: Barang (nama + SKU kecil), Satuan, **Sisa**, **Batas minimum**, Status (`StockStatus`), dan **aksi baris**: Masuk, Keluar, Cetak label, Detail. Filter chip: Semua · Aman · Menipis · Nonaktif. Bilah progres kecil sisa terhadap batas minimum (tambahan, bukan pengganti teks).
4. **Formulir Barang Baru** (ADMIN): kolom dengan petunjuk ("SKU: kode unik barang, huruf besar, angka, dan tanda hubung"), pilihan satuan cepat (pcs, box, pack, roll, pair) + isian bebas, **Batas minimum** dengan penjelasan, dan **Stok awal (opsional)** yang membuat catatan Masuk "Stok awal" (D23). Kegagalan sebagian dijelaskan jujur.
5. **Detail barang:** ringkasan, riwayat khusus barang, perubahan data (audit) dalam kalimat ("Admin mengubah batas minimum dari 10 menjadi 15"), tombol Nonaktifkan/Aktifkan dengan dialog konfirmasi yang menjelaskan akibatnya ("Barang nonaktif tidak bisa dicatat atau dihitung, tetapi riwayatnya tetap ada").
**Tes:** komponen untuk setiap keadaan dialog; e2e: catat keluar melebihi sisa ditolak dengan pesan yang benar; ketuk ganda pada Simpan menghasilkan satu catatan; koreksi menghasilkan satu baris Koreksi dan sisa benar; peran VIEWER tidak melihat tombol catat.
**Acceptance:** mencatat satu barang keluar dari Beranda ≤ 3 ketukan setelah barang terpilih; semua alur dapat dijalankan dengan keyboard; tidak ada perubahan pada kontrak API.

# U3 — Hitung Stok Fisik (stok opname) sebagai panduan langkah demi langkah
**Goal:** staf yang belum pernah melakukan stok opname dapat menyelesaikannya tanpa pendamping.
**Tasks**
1. **Penjelasan di awal** (satu kartu yang bisa ditutup): "Hitung barang di rak, masukkan hasilnya, lihat selisihnya, lalu terapkan. Barang yang tidak dihitung tidak berubah."
2. **Penuntun 4 langkah dengan indikator kemajuan** (Mulai → Hitung → Periksa → Selesai):
   - **Mulai:** nama sesi terisi otomatis ("Hitung stok 1 Des 2026"), dapat diubah. Hanya satu sesi terbuka (jika ada, tampilkan "Lanjutkan" alih-alih "Mulai").
   - **Hitung:** daftar semua barang aktif dengan kolom cari, **input angka langsung di tiap baris** (bukan dropdown), simpan otomatis atau dengan Enter, penanda "Sudah dihitung", filter **Belum dihitung / Sudah / Ada selisih**, dan penghitung kemajuan "7 dari 10 barang dihitung". Opsi D28 (hitung buta). Hitung ulang cukup dengan mengubah angkanya.
   - **Periksa** (memakai endpoint preview): ringkasan dalam kalimat: "Akan mengubah 2 barang: USB-C Braided Cable 2m — menurut catatan 40, hasil hitung 38, akan dikurangi 2." Daftar barang yang tidak dihitung ditulis jelas "tidak berubah". Konflik (`OPNAME_CONFLICT`) dijelaskan per barang ("Tidak bisa menerapkan selisih untuk X karena sisa saat ini 3, sedangkan pengurangan 5. Hitung ulang barang ini."), dengan tombol kembali ke Hitung.
   - **Selesai:** hanya ADMIN yang dapat menerapkan; tombol dengan dialog konfirmasi yang menyebut jumlah barang dan akibatnya. STAFF melihat "Minta Admin untuk menyelesaikan" dan tetap dapat memasukkan hasil hitung. Setelah sukses: ringkasan hasil dan tautan ke riwayat.
3. **Batalkan sesi** dipindah ke menu sekunder dengan konfirmasi ("Stok tidak berubah"); bukan tombol utama bersebelahan dengan "Lihat dulu".
4. Daftar sesi: tampilkan kemajuan dan status dalam kata awam (Berjalan, Selesai, Dibatalkan).
**Tes:** e2e satu sesi penuh (mulai, hitung 3 barang, periksa, selesai oleh admin); konflik disimulasikan (barang keluar saat menghitung); STAFF tidak dapat menyelesaikan dan melihat pesan yang benar; penghitung kemajuan benar; mode hitung buta menyembunyikan "Menurut catatan" sampai barang dihitung.
**Acceptance:** seluruh perilaku D6 tidak berubah (preview sama dengan hasil penyelesaian); tidak ada langkah yang memerlukan memilih barang dari dropdown.

# U4 — Beranda, Stok Menipis, dan Riwayat Stok
**Goal:** pengguna tahu apa yang perlu dikerjakan hari ini dan dapat menelusuri apa yang terjadi.
**Tasks**
1. **Beranda "Hari ini":** baris kartu tindakan besar: **Catat barang masuk**, **Catat barang keluar**, **Stok menipis (3)**, **Hitung stok fisik** ("Sedang berjalan — lanjutkan" atau "Mulai"), **Cetak label**. Di bawahnya ringkasan: jumlah barang aktif, stok menipis, dan catatan terakhir (10 baris, kolom disederhanakan). Dua angka yang tadinya membingungkan digabung: kartu **"Stok menipis: 3 barang"** dengan keterangan kecil "2 belum ditandai ditangani".
2. Daftar periksa **"Mulai di sini"** untuk instalasi baru (tampil hanya bila belum ada barang atau riwayat): 1 Tambah barang · 2 Isi stok awal · 3 Atur batas minimum · 4 Catat barang masuk/keluar pertama. Centang otomatis dari data nyata (bukan dari penyimpanan peramban).
3. **Stok Menipis:** satu halaman, bukan dua tab. Bagian atas: **"Perlu diisi ulang sekarang"** (daftar langsung: nama, sisa, batas minimum, "kurang 3 dari batas") dengan tombol **Catat barang masuk**. Bagian bawah (dilipat): **"Riwayat peringatan"** dengan filter Belum ditangani / Sudah ditangani / Semua, dan tombol **Tandai sudah ditangani** (ADMIN) dengan penjelasan: "Menandai peringatan sebagai selesai. Jika stok turun lagi di bawah batas, peringatan baru muncul." Penjelasan satu kalimat tentang dua daftar yang berbeda ("Daftar atas selalu mengikuti stok saat ini. Riwayat mencatat setiap kali stok turun melewati batas.").
4. **Riwayat Stok:** kolom: Waktu (D25), Barang (nama + SKU), Jenis (pil: Masuk/Keluar/Koreksi/Hasil hitung fisik dengan ikon dan tanda + atau −), Perubahan, Sisa, Dicatat oleh, Keterangan (nomor acuan dipindah ke detail baris yang dapat dibuka). Filter: Jenis (chip), Dari/Sampai (pemilih tanggal lokal), dan pencarian barang. Nilai bawaan "SEED-…" tidak boleh muncul sebagai teks acuan produksi (data awal contoh memakai keterangan yang wajar). Kotak ekspor tidak ditambahkan (di luar ruang lingkup).
5. Semua daftar memakai kursor keyset yang sudah ada (D10) dengan tombol "Muat lagi" dan teks "Menampilkan N dari semua yang dimuat" (tidak mengaku total yang tidak diketahui).
**Tes:** e2e dan komponen: Beranda dengan data kosong, dengan stok menipis, dengan sesi hitung berjalan; tandai ditangani menghapus dari riwayat belum-ditangani tetapi tidak dari daftar langsung bila stok masih di bawah batas; filter riwayat; zona waktu (data 23.30 UTC tampil sebagai hari berikutnya di WIB, dan filter tanggal mengonversi dengan benar).
**Acceptance:** angka di Beranda cocok dengan halaman tujuannya; tidak ada dua angka berbeda yang tampak menggambarkan hal yang sama tanpa penjelasan.

# U5 — Cetak Label, identitas visual, dan mode ponsel
**Goal:** cetak label tanpa bingung, dan tampilan yang punya karakter.
**Tasks**
1. **Cetak Label dalam 3 langkah:** (1) **Pilih barang** (kolom cari, "Pilih semua yang terlihat", jumlah terpilih); (2) **Atur label:** jenis dengan kalimat pemilihan ("Barcode: untuk dipindai alat barcode. QR: untuk dipindai kamera ponsel."), jumlah per barang, dan bagian **"Lembar stiker sudah terpakai sebagian?"** yang tertutup secara default; saat dibuka menampilkan gambar lembar dan kalimat "Klik stiker pertama yang masih kosong"; kata "slot" tidak dipakai; (3) **Pratinjau dan cetak:** tampilkan PDF dalam bingkai di halaman (dari respons API; pratinjau halaman pertama minimal), ringkasan "4 label, 1 halaman", tombol **Unduh PDF**, dan tip "Cetak dengan skala 100% / ukuran sebenarnya agar posisinya pas". Batas 500 ditulis wajar ("Maksimal 500 label sekali cetak"); bila terlampaui, pesan menunjukkan berapa yang perlu dikurangi.
2. Barang nonaktif: keputusan Phase 7 induk dipertahankan; tampilkan tanda "Nonaktif" bila ditampilkan.
3. **Identitas visual (D29):** definisikan token warna, tipografi (satu keluarga huruf yang terbaca di layar kecil), jarak, radius, dan bayangan di satu berkas; hapus warna ungu/indigo bawaan; tombol utama satu gaya tegas; tabel yang tenang dengan baris yang cukup tinggi. **Mode gelap tidak wajib** dan hanya dikerjakan bila tidak memperlambat; jika ada, token terpisah. Ikon dari satu set ikon saja.
4. **Gerak (jika React/Next):** anime.js hanya untuk (a) angka Beranda berubah halus saat data berubah, (b) baris riwayat baru menyorot sebentar, (c) pergantian langkah penuntun. Animata maksimal tiga komponen yang dihias ulang. `prefers-reduced-motion` mematikan semuanya.
5. **Ponsel:** bilah bawah (U1), tabel menjadi kartu, dialog Catat Stok menjadi lembar dari bawah, input angka memakai `inputmode="numeric"`, area sentuh ≥ 44 px, tidak ada gulir horizontal pada 360 px (kecuali pratinjau sheet label yang diberi penjelasan).
6. **Halaman Panduan:** lima alur singkat (Daftarkan barang; Catat masuk/keluar; Baca stok menipis; Hitung stok fisik; Cetak label), masing-masing 3–5 kalimat dan tangkapan layar nyata dari fixture. Tidak ada teks penuh hype.
**Tes:** e2e cetak label (pilih, atur, pratinjau muncul, unduh); pengecekan aksesibilitas otomatis (axe) pada setiap halaman utama dengan nol pelanggaran serius; tes tata letak 360/768/1280 px (tangkapan layar pembanding disimpan); kontras AA untuk semua status (dihitung dengan skrip, bukan ditebak).
**Acceptance:** pratinjau PDF tampil dari data nyata; tidak ada warna ungu/indigo bawaan tersisa (cari di token dan di kelas utilitas); lulus pemeriksaan aksesibilitas; tampilan ponsel dapat dipakai untuk alur Catat Stok dan Hitung Stok Fisik.

# U6 — Uji kegunaan, paritas fitur, dan dokumentasi
**Goal:** bukti bahwa orang awam benar-benar bisa memakainya, dan bahwa tidak ada fungsi yang hilang.
**Tasks**
1. **Tabel paritas fitur (`docs/PARITY.md`):** setiap layar/aksi versi lama → lokasi di versi baru → tes yang membuktikan (mis. "Acknowledge alert" → "Stok Menipis › Riwayat peringatan › Tandai sudah ditangani" → `alerts.e2e`). Tidak boleh ada baris kosong.
2. **Uji kegunaan dengan 3 orang yang belum pernah melihat Takar** (mis. keluarga atau teman di luar IT). Tugas, tanpa bantuan lisan: (a) catat 5 barang keluar karena penjualan; (b) tambah barang baru dengan stok awal; (c) temukan barang yang stoknya menipis dan catat barang masuk; (d) lakukan hitung stok fisik untuk 3 barang sampai selesai (dengan peran yang sesuai); (e) cetak 8 label QR mulai dari stiker ke-4. Catat per orang dan per tugas: berhasil/tidak, waktu, dan titik ragu. **Target (bukan klaim):** (a) ≤ 60 detik untuk catatan pertama; (b)–(e) ≥ 2 dari 3 orang berhasil tanpa bantuan. Perbaiki tiga titik ragu teratas lalu ulangi satu putaran singkat bila memungkinkan. Hasil jujur di `docs/QA.md`, termasuk yang tidak tercapai.
3. **README dan studi kasus:** bagian "Untuk pengguna awam" dengan tangkapan layar nyata (bukan mockup); alur lima langkah dalam gambar sederhana; batasan jujur (satu gudang, bilangan bulat, tanpa harga/pemindai, peran dibuat lewat admin). Poin studi kasus tambahan, masing-masing dengan angka terukur dan satu trade-off yang ditolak: (i) "mengubah antarmuka tanpa mengubah kontrak API" (jumlah tes API tidak berubah, paritas fitur lengkap); (ii) "uji kegunaan dengan 3 orang: apa yang ditemukan dan diperbaiki"; ditambah **satu cerita "apa yang salah"** yang benar-benar terjadi.
4. **Gate akhir:** semua gate induk (test, lint, build) + tes front-end + e2e + axe; tidak ada string Inggris di UI (tes pemindai); tidak ada kunci/rahasia di bundel front-end; tag `v1.1.0` bila v1.0.0 sudah dirilis.
**Acceptance:** `docs/PARITY.md` lengkap; `docs/QA.md` memuat hasil uji kegunaan nyata; setiap klaim README bersumber pada tes atau pengukuran; tangkapan layar asli tanpa data pribadi.

---

# Lampiran U-A — Kasus tepi (tiap butir = tes, pemeriksaan manual, atau "n/a" dengan alasan)
Nama barang sangat panjang di kartu ponsel · 500 barang di daftar hitung (pencarian dan kemajuan tetap cepat) · sesi hitung dengan 0 barang dihitung lalu "Periksa" (pesan "belum ada yang dihitung") · hasil hitung sama dengan catatan (selisih 0: tidak membuat perubahan, dijelaskan) · jaringan putus saat Simpan lalu ketuk lagi (D27) · dua staf mencatat barang yang sama bersamaan (sisa terbaru ditampilkan setelah penolakan) · token kedaluwarsa di tengah pengisian formulir (arahkan ke login tanpa kehilangan isian) · barang dinonaktifkan saat sedang dihitung · peran VIEWER membuka tautan langsung ke aksi tulis (pesan akses, bukan layar kosong) · zona waktu tengah malam di filter tanggal · layar sempit 320 px.