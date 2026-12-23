# Sephora Smart-Match — Proyek Akademik (UAS)

> Prototipe akademik untuk UAS. **Tidak berafiliasi resmi dengan Sephora.** Semua brand, produk, harga, stok, dan penjualan adalah **data dummy/fiktif**.

Aplikasi web rekomendasi makeup: scan wajah di browser (privasi terjaga), koreksi hasil, rekomendasi gaya, dan **Smart Budget Bundle** dengan budget nominal atau tanpa budget.

Spesifikasi lengkap: `SPEC.md` (di luar repo) dan aturan kerja di `AGENTS.md`.

## Menjalankan dari nol

Prasyarat: Node.js 24 LTS dan npm.

```bash
# 1. Install dependency (menjalankan prisma generate otomatis)
npm install

# 2. Siapkan file environment
#    Salin .env.example menjadi .env, lalu isi AUTH_SECRET dan kredensial admin.
#    Buat AUTH_SECRET acak:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Buat database SQLite + seed (produk dummy, akun admin dari .env, penjualan dummy)
npm run db:setup

# 4. Jalankan mode pengembangan
npm run dev
# buka http://localhost:3000
```

Perintah lain:

```bash
npm test               # unit test (Vitest)
npm run lint           # ESLint
npm run build          # build produksi
npm run start          # jalankan hasil build
npm run import:products # impor ulang data/products.csv (aman diulang)
npm run generate:undertone # buat ulang CSV dummy latih/uji undertone (deterministik)
```

## Status fase
- [x] Fase 1 — Setup proyek, skema database, importer CSV, seed
- [x] Fase 2 — Bundle engine + unit test (`lib/bundle-engine.ts`, halaman `/bundle` dengan input manual)
- [x] Fase 3 — Face scan (kamera/upload/preset sample/input manual), quality gate, classifier undertone k-NN, koreksi manual, halaman `/scan` `/result` `/style`
- [x] Fase 4 — Membership (register/login email + password bcrypt, session cookie httpOnly), Add to Cart, `/cart` (ubah jumlah & hapus), simpan look di perangkat
- [x] Fase 5 — Admin: login terpisah, dashboard, katalog (CRUD produk/shade + aturan bundle), tinjauan/label, audit log append-only
- [ ] Fase 6 — Promo, evaluasi AI (/admin/eval), perapian UI, README

## Catatan Fase 3
- Model & WASM MediaPipe disimpan di `public/mediapipe/` (Face Landmarker berjalan di browser; foto tidak pernah dikirim/di-log).
- Preset sample di `/scan?mode=preset` memakai **data sintetis dummy** (landmark & CIELAB sintetis), bukan foto orang.
- Data latih/uji classifier undertone ada di `public/data/undertone_{train,test}.csv` (semua `is_dummy=true`, dibuat oleh `scripts/generate-undertone-data.ts`).
- Semua ambang batas (quality gate, skintone, k-NN, bentuk wajah, confidence, style match) ada di `lib/config.ts`.
- Hasil scan yang dikirim ke server hanya: bentuk wajah, undertone, skintone, confidence, flag cahaya, dan sampel warna CIELAB (JSON) — lihat `POST /api/scan` dan `POST /api/scan/[id]/corrections`.
- Evaluasi AI di `/admin/eval` (precision/recall/F1, confusion matrix) dijadwalkan pada Fase 6; fungsi evaluasi sudah tersedia di `lib/undertone-knn.ts`.

## Catatan Fase 4
- Auth customer: `/register` (khusus CUSTOMER, tanpa pendaftaran admin mandiri), `/login`, logout dari header. Password di-hash `bcryptjs`; sesi memakai token HMAC-SHA256 bertanda tangan `AUTH_SECRET` di cookie `httpOnly` `sm_session` (lama sesi dari `SESSION_TTL_HOURS`, default 168 jam). Tidak ada tabel Session tambahan.
- `/bundle`: tombol **Add to Cart** untuk Bundle Utama, opsi swap (Lebih Hemat / Naik Kelas), dan tiap item opsional. Guest yang menekan Add to Cart diarahkan ke `/login` (atau `/register`) dengan parameter `next`, lalu kembali ke bundle yang sama dan item otomatis masuk keranjang (aksi tertunda disimpan sementara di `localStorage`, kedaluwarsa 24 jam).
- `/cart`: ubah jumlah (1–99 dan tidak melebihi stok) dan hapus item; **tanpa checkout/pembayaran**. Harga & stok selalu dihitung ulang di server dari database.
- Akses: `POST /api/cart/items` menolak guest (401) dan peran admin (403); `/cart` mengarahkan guest ke `/login?next=/cart`. Helper RBAC `lib/roles.ts` (`canAccessAdmin`, `canUseCart`) disiapkan untuk halaman admin Fase 5.
- **Simpan look** di `/bundle`: menyimpan maksimal 5 look terakhir di `localStorage` (`smartmatch:looks`) tanpa foto — bisa dipakai guest maupun customer.
- Akun admin dari seed tidak dapat login lewat `/api/auth/login` (403); login admin terpisah dibuat pada Fase 5 di `/admin/login`.

## Catatan Fase 5 (Admin)
- `/admin/login` terpisah dari login customer; hanya akun seed dari `.env` (Beauty Advisor & Merchandiser). Tidak ada pendaftaran admin mandiri. Customer yang membuka halaman admin diarahkan ke `/admin/ditolak`; guest ke `/admin/login?next=...`.
- Semua halaman & API admin divalidasi di server (`lib/admin-guard.ts`): `requireAdminPage` / `requireAdminApi` → 401 untuk guest, 403 untuk customer / peran yang tidak diizinkan.
- **Matriks peran:**
  - Dashboard & Audit: Beauty Advisor + Merchandiser.
  - Tinjauan (`/admin/reviews`): keduanya bisa melihat; memberi label benar + alasan hanya **Beauty Advisor**.
  - Katalog (`/admin/catalog`): CRUD produk, shade, harga, dupe group, dan aturan bundle hanya **Merchandiser**; **Beauty Advisor** hanya bisa update stok.
- `/admin/dashboard`: shade paling sering direkomendasikan (dari `BundleItem`) vs stok, daftar stok menipis (≤ ambang aktif), override rate, budget fit rate, add-to-cart rate, low-stock reco rate. Definisi tiap rasio tertulis di kartu metrik & `lib/admin-metrics.ts`.
- `/admin/catalog`: CRUD produk & shade, update stok cepat, editor aturan bundle (`BUNDLE_CONFIG`). Perubahan aturan disimpan ke `data/bundle-rules.json` (file lokal, diabaikan git; fallback ke default) dan langsung dipakai `/bundle` & `/cart` pada request berikutnya. Aturan dupe memakai `dupeGroup` tiap produk.
- `/admin/reviews`: menampilkan kasus confidence < 0,70, cahaya buruk, atau dikoreksi customer; hanya hasil deteksi & sampel warna (tanpa foto). Label admin disimpan sebagai `Correction` tipe `ADMIN_LABEL`, status scan menjadi `LABELED`.
- `/admin/audit`: membaca `AuditLog` append-only (aktor, waktu, objek, nilai lama, nilai baru, alasan); tidak ada endpoint ubah/hapus log.
- Semua aksi tulis admin dicatat ke audit log: login admin, CRUD produk/shade, update stok, perubahan aturan bundle, dan label tinjauan.

## Data
- `data/products.csv` — 52 baris contoh (15 produk, brand fiktif) siap diganti data kurasi.
- `data/sephora_kaggle.csv` — opsional, diabaikan git, diolah oleh skrip importer Kaggle (Fase 6).
- Stok dan penjualan (`SalesRecord`) selalu dummy.
- Swatch produk memakai warna `hex`, bukan foto produk.
