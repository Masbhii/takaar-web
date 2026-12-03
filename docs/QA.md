# Catatan QA, Kasus Tepi, dan Protokol Uji Kegunaan — Takar Web

## 1. Status Gate Otomatis

- `npm run lint`: lulus (ESLint `strictTypeChecked`, zero `any`, `no-console`)
- `npm run typecheck`: lulus (`tsc --noEmit`, `"strict": true`)
- `npm test`: lulus (39 tes di 7 berkas Vitest + Testing Library + MSW)
- `npm run build`: lulus (Vite production build tanpa peringatan ukuran chunk)

## 2. Matriks Kasus Tepi (Lampiran U-A)

| # | Kasus Tepi | Status | Penjelasan / Bukti |
|---|---|---|---|
| 1 | Nama barang sangat panjang di kartu ponsel | Ditangani di UI + perlu cek manual 360px | `ItemsPage.tsx` memakai `min-w-0` dan tata letak kartu vertikal (`md:hidden`) agar teks membungkus rapi tanpa gulir horizontal. |
| 2 | 500 barang di daftar hitung (pencarian & kemajuan) | Pemeriksaan manual | Penyaringan `allRows` di `OpnameSessionPage.tsx` berjalan sinkron di memori; endpoint `listItems` saat ini mengambil hingga `limit: 100` per permintaan awal (dapat ditambah tombol muat lagi bila katalog aktif > 100). |
| 3 | Sesi hitung dengan 0 barang dihitung lalu "Periksa" | Ditangani di UI | `OpnameSessionPage.tsx` menampilkan pesan `"Belum ada barang yang dihitung. Kembali ke langkah Hitung untuk memasukkan hasil hitung."` dan tombol `Terapkan & Selesaikan` tetap nonaktif. |
| 4 | Hasil hitung sama dengan catatan (selisih 0) | Ditangani di UI & teruji | `OpnameSessionPage.tsx` langkah Periksa menampilkan `"Semua barang yang dihitung sama dengan catatan sistem (selisih 0). Tidak ada perubahan stok."` (`AlertsAndOpname.test.tsx`). |
| 5 | Jaringan putus saat Simpan lalu ketuk lagi (D27) | Tes otomatis | `MovementsFeature.test.tsx` memverifikasi header `Idempotency-Key` yang identik dikirim ulang saat klik `Coba lagi` dan menampilkan toast aman saat `Idempotency-Replayed: true`. |
| 6 | Dua staf mencatat barang yang sama bersamaan | Tes otomatis | `MovementsFeature.test.tsx` memverifikasi respons `409 INSUFFICIENT_STOCK` menampilkan sisa terbaru (`available`) vs jumlah diminta (`requested`) serta arahan mengurangi jumlah. |
| 7 | Token kedaluwarsa di tengah pengisian formulir | Sebagian (tercatat jujur) | Respons `401 UNAUTHENTICATED` otomatis membersihkan sesi dan mengarahkan ke `/login` (`AuthFlow.test.tsx`). Penyimpanan draf formulir lintas-login belum diimplementasikan (tercatat sebagai batasan v1.1.0). |
| 8 | Barang dinonaktifkan saat sedang dihitung | Ditangani di UI | `OpnameSessionPage.tsx` tetap menampilkan baris yang sudah dihitung dari `session.lines`; penolakan `409 ITEM_INACTIVE` dari API dipetakan ke pesan bahasa Indonesia oleh `ProblemBanner`. |
| 9 | Peran `VIEWER` membuka tautan langsung ke aksi tulis | Tes otomatis | `/labels` menampilkan kartu akses dibatasi untuk `Pengamat` (`LabelsFeature.test.tsx`); tombol tulis di `ItemsPage`, `ItemDetailPage`, `AlertsPage`, dan `OpnameSessionPage` disembunyikan atau dinonaktifkan dengan alasan. |
| 10 | Zona waktu tengah malam di filter tanggal | Tes otomatis | `MovementsFeature.test.tsx` memverifikasi `2026-11-26T23:30:00Z` tampil sebagai `27 Nov 2026` WIB dan filter tanggal lokal `2026-11-26` dikirim ke API sebagai `2026-11-25T17:00:00.000Z`. |
| 11 | Layar sempit 320 px | Pemeriksaan manual | Navigasi bawah 5 kolom (`MobileBottomNav`), kartu barang `md:hidden`, dan dialog lembar bawah (`ModalDialog`) disiapkan; perlu verifikasi visual langsung di DevTools 320 px / 360 px. |

## 3. Uji Kegunaan dengan 3 Orang (Status: Belum Dijalankan)

**Catatan jujur:** Pengujian langsung dengan 3 peserta non-IT belum dijalankan di lingkungan pengembangan ini. Tidak ada hasil yang dikarang. Gunakan protokol di bawah saat menguji dengan backend lokal yang sudah di-seed:

### Daftar Tugas (tanpa bantuan lisan)
- **(a)** Catat 5 barang keluar karena penjualan *(target: <= 60 detik pada catatan pertama)*
- **(b)** Tambah barang baru dengan stok awal *(target: >= 2 dari 3 orang berhasil)*
- **(c)** Temukan barang yang stoknya menipis dan catat barang masuk *(target: >= 2 dari 3 orang berhasil)*
- **(d)** Lakukan hitung stok fisik untuk 3 barang sampai selesai *(target: >= 2 dari 3 orang berhasil)*
- **(e)** Cetak 8 label QR mulai dari stiker ke-4 *(target: >= 2 dari 3 orang berhasil)*

### Lembar Pencatatan Hasil

| Peserta | Tugas (a) | Tugas (b) | Tugas (c) | Tugas (d) | Tugas (e) | Titik Ragu Utama |
|---|---|---|---|---|---|---|
| Peserta 1 | Belum diuji | Belum diuji | Belum diuji | Belum diuji | Belum diuji | — |
| Peserta 2 | Belum diuji | Belum diuji | Belum diuji | Belum diuji | Belum diuji | — |
| Peserta 3 | Belum diuji | Belum diuji | Belum diuji | Belum diuji | Belum diuji | — |
