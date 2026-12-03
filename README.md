# Takar Web

Aplikasi web **buku catatan stok gudang** yang terhubung 1:1 dengan **Takaar Inventory API** (`v1.0.0`, Spring Boot 3.5 + PostgreSQL 16). Dibangun dengan React 19, TypeScript (`strict: true`), Tailwind CSS v4, dan TanStack Query.

## Untuk Pengguna Awam

Takar dirancang agar staf gudang dapat langsung bekerja tanpa menghafal istilah teknis. Seluruh pekerjaan harian mengikuti lima langkah sederhana:

1. **Daftarkan barang** — masukkan nama barang, kode SKU, satuan (`pcs`, `box`, `pack`, `roll`, `pair`), batas minimum, dan stok awal opsional di menu **Barang**.
2. **Catat barang masuk dan keluar** — tekan tombol **Catat Stok** dari layar mana pun, pilih barang, tekan **Barang Masuk** atau **Barang Keluar**, pilih alasan cepat, lihat pratinjau sisa (`Sisa sekarang 40 -> setelah dicatat 35`), lalu simpan. Catatan lama tidak pernah dihapus; salah catat diperbaiki lewat **Koreksi**.
3. **Pantau stok menipis** — buka **Stok Menipis** untuk melihat daftar barang yang perlu segera diisi ulang, lengkap dengan tombol langsung **Catat barang masuk** serta riwayat peringatan yang bisa ditandai sudah ditangani.
4. **Hitung stok fisik berkala** — buka **Hitung Stok Fisik (Stok Opname)** dan ikuti penuntun 4 langkah (**Mulai -> Hitung -> Periksa -> Selesai**) dengan input angka langsung di tiap baris, penghitung kemajuan, dan mode hitung buta otomatis untuk Staf.
5. **Cetak label** — buka **Cetak Label**, pilih barang, tentukan jenis **Barcode (Code 128)** atau **Kode QR**, atur posisi stiker jika lembar sudah terpakai sebagian, lalu pratinjau dan unduh PDF siap cetak.

## Batasan yang Jujur

- **Satu gudang:** belum mendukung multi-gudang atau perpindahan antar lokasi.
- **Kuantitas bilangan bulat:** stok hanya dicatat sebagai bilangan bulat (belum mendukung pecahan seperti `1.5 kg`).
- **Tanpa harga & pemindai kamera bawaan:** fokus pada kuantitas fisik; pemindaian barcode menggunakan alat pemindai USB/Bluetooth yang bertindak sebagai keyboard.
- **Pengelolaan akun di backend:** pembuatan akun dan penetapan peran (`Admin`, `Staf`, `Pengamat`) dilakukan melalui backend/admin.

## Matriks Hak Akses Peran

| Fitur / Tindakan | `Admin` | `Staf` | `Pengamat` |
|---|---|---|---|
| Melihat Beranda, Barang, Riwayat Stok, Stok Menipis, Panduan | Ya | Ya | Ya |
| Menambah, mengubah, menonaktifkan, mengaktifkan barang | Ya | Tidak | Tidak |
| Mencatat Barang Masuk, Barang Keluar, dan Koreksi | Ya | Ya | Tidak |
| Menandai peringatan stok menipis sebagai sudah ditangani | Ya | Tidak | Tidak |
| Memulai sesi hitung stok, memasukkan hasil hitung, memeriksa selisih | Ya | Ya | Tidak |
| Menerapkan & menyelesaikan atau membatalkan sesi hitung stok | Ya | Tidak | Tidak |
| Membuat dan mengunduh label Barcode / QR PDF | Ya | Ya | Tidak |

## Studi Kasus Rekayasa

### 1. Mengubah antarmuka secara menyeluruh tanpa mengubah kontrak API
- **Bukti terukur:** 0 perubahan endpoint atau DTO dari kontrak API `v1.0.0`, 100% paritas fitur tercatat di [docs/PARITY.md](docs/PARITY.md), 39 tes otomatis di 7 berkas (termasuk pemindai istilah Inggris terlarang di `src/copy/LanguageAndNav.test.tsx` dan pengujian rasio kontras WCAG AA >= 4.5:1 di `src/theme/DesignTokens.test.ts`).
- **Trade-off yang ditolak:** Menolak menambah endpoint khusus front-end (misalnya endpoint gabungan "buat barang + stok awal"). Sebagai gantinya, UI mengurutkan dua panggilan API secara eksplisit (`POST /api/v1/items` lalu `POST /api/v1/items/{id}/movements` dengan `Idempotency-Key`) dan menampilkan pemulihan kegagalan sebagian secara jujur (D23).

### 2. Uji kegunaan dengan 3 orang non-IT
- **Status jujur:** Protokol 5 tugas dan target terukur (`<= 60 detik` untuk catatan pertama; `>= 2/3` berhasil tanpa bantuan) sudah disiapkan di [docs/QA.md](docs/QA.md), namun pengujian dengan peserta manusia belum dijalankan pada tahap ini.
- **Trade-off yang ditolak:** Menolak mengarang angka atau testimoni pengguna fiktif di dokumentasi; lembar pengamatan dibiarkan terbuka untuk diisi dari sesi uji nyata.

### 3. Apa yang sempat salah selama pengembangan
- **Bentrok label tombol & saringan yang tertangkap tes:** Saat mengganti saringan jenis di `Riwayat Stok` menjadi chip (`Masuk` / `Keluar` / `Koreksi`), tes otomatis langsung gagal karena tombol `Keluar` di bilah atas (sign out) memiliki teks yang sama dengan chip saringan `Keluar`, dan chip `Koreksi` bertabrakan dengan tombol aksi baris `Koreksi`. Masalah ini diselesaikan dengan memisahkan konteks aksesibilitas (`role="group"` berlabel untuk saringan dan cakupan tabel untuk aksi baris), sehingga pengguna pembaca layar maupun pengujian tidak lagi mengalami ambiguitas.

## Menjalankan Secara Lokal

### Prasyarat
- Node.js `>= 22`
- Backend **Takaar Inventory API** berjalan di `http://localhost:8080` dengan `CORS_ORIGINS=http://localhost:5173`

### Instalasi & Jalankan
```bash
npm ci
cp .env.example .env
npm run dev
```

Buka `http://localhost:5173`.

### Quality Gates
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Seluruh gate berjalan otomatis di GitHub Actions melalui [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Deployment

```bash
VITE_API_BASE_URL=https://api.domain-anda.com npm run build
```

- **Vercel:** SPA fallback tersedia di [vercel.json](vercel.json).
- **Netlify / Cloudflare Pages:** SPA fallback tersedia di [public/_redirects](public/_redirects).
- Pastikan `CORS_ORIGINS` di backend mencakup origin front-end produksi Anda.
