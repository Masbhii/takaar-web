# Tabel Paritas Fitur — Takar Web (v1.0.0 -> v1.1.0)

Dokumen ini memastikan tidak ada layar, aksi, atau invarian API dari versi awal (`v1.0.0`) yang hilang setelah pembaruan UX berbahasa Indonesia (`v1.1.0`). Kontrak API `v1.0.0` tidak berubah sama sekali (D23).

| Layar / Aksi (v1.0.0) | Lokasi Baru (v1.1.0) | Endpoint API | Bukti Tes Otomatis |
|---|---|---|---|
| Login (`Sign in`) & validasi `401 UNAUTHENTICATED` | `/login` (`Masuk`) | `POST /api/v1/auth/login` | `src/features/auth/AuthFlow.test.tsx` |
| Auto-redirect ke `/login` saat belum login / token kedaluwarsa / `401` runtime | `ProtectedRoute` + `apiRequest` | Semua endpoint terproteksi | `src/features/auth/AuthFlow.test.tsx` |
| `Sign out` & bersihkan cache/sesi | Bilah atas › `Keluar` | — | `src/features/auth/AuthFlow.test.tsx` |
| Indikator kesehatan server (`/actuator/health`) | Bilah atas › `Server aktif` / `Server tidak terjangkau` | `GET /actuator/health` | `src/features/auth/AuthFlow.test.tsx` |
| `Dashboard` ringkasan KPI & 10 mutasi terakhir | `/` (`Beranda` › kartu `Hari ini` + kartu gabungan `Stok menipis` + 10 catatan terakhir) | `GET /api/v1/items`, `/alerts/low-stock`, `/alerts`, `/opname/sessions`, `/movements` | `src/features/items/ItemsFeature.test.tsx` |
| Daftar `Items`, pencarian `q`, filter status/low-stock, paginasi keyset `Load more` | `/items` (`Barang` › chip `Semua`/`Aman`/`Menipis`/`Nonaktif`, `Muat lagi`) | `GET /api/v1/items` | `src/features/items/ItemsFeature.test.tsx` |
| `+ New Item` (`ADMIN`), validasi SKU & `409 SKU_ALREADY_EXISTS` | `/items` › `Tambah Barang` (ditambah pilihan satuan cepat & `Stok awal` opsional D23) | `POST /api/v1/items` (+ `POST .../movements` opsional) | `src/features/items/ItemsFeature.test.tsx`, `src/features/movements/MovementsFeature.test.tsx` |
| `Item Detail`, `Edit`, `Deactivate` / `Reactivate` (`ADMIN`) | `/items/:id` (`Detail Barang` › `Ubah`, `Nonaktifkan` / `Aktifkan kembali`) | `GET / PATCH / POST /api/v1/items/{id}` | `src/features/items/ItemsFeature.test.tsx` |
| `Master-Data Audit Trail` (`changes` diff) | `/items/:id` › tab `Perubahan Data` (kalimat bahasa Indonesia) | `GET /api/v1/items/{id}/audit` | `src/features/items/ItemsFeature.test.tsx` |
| `Record Movement` (`IN`/`OUT`/`ADJUSTMENT`) + `Idempotency-Key` retry & `Idempotency-Replayed` toast | Tombol global `Catat Stok` (sidebar, header, bilah bawah), Beranda, baris `Barang` (`Masuk`/`Keluar`), dan `Detail Barang` | `POST /api/v1/items/{id}/movements` | `src/features/movements/MovementsFeature.test.tsx` |
| Penanganan `409 INSUFFICIENT_STOCK` (`available` vs `requested`) & `409 ITEM_INACTIVE` | `RecordStockDialog` (blokir proaktif + detail sisa tersedia vs diminta) | `POST /api/v1/items/{id}/movements` | `src/features/movements/MovementsFeature.test.tsx` |
| `Movements` global ledger + filter tipe & tanggal + keyset pagination | `/movements` (`Riwayat Stok` › chip `Semua`/`Masuk`/`Keluar`/`Koreksi`, tanggal WIB->UTC, tombol `Koreksi`, `Muat lagi`) | `GET /api/v1/movements` | `src/features/movements/MovementsFeature.test.tsx` |
| `Alerts` — `Live Low Stock` & `Alert History` + `Acknowledge` (`ADMIN`) | `/alerts` (`Stok Menipis` satu halaman: `Perlu diisi ulang sekarang` + panel lipat `Riwayat peringatan` › `Tandai sudah ditangani`) | `GET /api/v1/alerts/low-stock`, `GET /api/v1/alerts`, `POST /api/v1/alerts/{id}/acknowledge` | `src/features/opname/AlertsAndOpname.test.tsx` |
| `Stock Opname` — daftar sesi, `+ Start Opname Session`, `409 OPNAME_ALREADY_OPEN` | `/opname` (`Hitung Stok Fisik` › `Mulai Hitung Stok` / `Lanjutkan hitung`) | `GET / POST /api/v1/opname/sessions` | `src/features/opname/AlertsAndOpname.test.tsx` |
| `Opname Session` — input hitung, `Preview Completion`, konflik `OPNAME_CONFLICT`, hitung ulang, `Complete` / `Cancel` (`ADMIN`) | `/opname/:id` (penuntun 4 langkah `Mulai -> Hitung -> Periksa -> Selesai`, input langsung per baris, mode hitung buta D28, menu sekunder `Batalkan sesi`) | `GET / PUT / GET preview / POST complete / POST cancel` | `src/features/opname/AlertsAndOpname.test.tsx` |
| `Label Printing` — pilih barang, `CODE128`/`QR`, `copies`, `startPosition` grid 3x8, batas 500, PDF preview & download | `/labels` (`Cetak Label` 3 langkah + bagian lipat `Lembar stiker sudah terpakai sebagian?` + pratinjau & `Unduh PDF`) | `GET /api/v1/labels/pdf` | `src/features/labels/LabelsFeature.test.tsx` |
| Pembatasan peran (`ADMIN` / `STAFF` / `VIEWER`) | Di seluruh halaman & navigasi (`Admin` / `Staf` / `Pengamat`) | Header `Authorization: Bearer` | Semua berkas tes fitur + `src/copy/LanguageAndNav.test.tsx` |
| Bebas istilah Inggris terlarang & kontras warna AA (D29) | Kamus `src/copy/id.ts` & token `src/theme/tokens.ts` | — | `src/copy/LanguageAndNav.test.tsx`, `src/theme/DesignTokens.test.ts` |
