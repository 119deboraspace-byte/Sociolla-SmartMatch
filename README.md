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
- [ ] Fase 4 — Membership, login, cart
- [ ] Fase 5 — Admin: dashboard, katalog, review, audit log
- [ ] Fase 6 — Promo, evaluasi AI (/admin/eval), perapian UI, README

## Catatan Fase 3
- Model & WASM MediaPipe disimpan di `public/mediapipe/` (Face Landmarker berjalan di browser; foto tidak pernah dikirim/di-log).
- Preset sample di `/scan?mode=preset` memakai **data sintetis dummy** (landmark & CIELAB sintetis), bukan foto orang.
- Data latih/uji classifier undertone ada di `public/data/undertone_{train,test}.csv` (semua `is_dummy=true`, dibuat oleh `scripts/generate-undertone-data.ts`).
- Semua ambang batas (quality gate, skintone, k-NN, bentuk wajah, confidence, style match) ada di `lib/config.ts`.
- Hasil scan yang dikirim ke server hanya: bentuk wajah, undertone, skintone, confidence, flag cahaya, dan sampel warna CIELAB (JSON) — lihat `POST /api/scan` dan `POST /api/scan/[id]/corrections`.
- Evaluasi AI di `/admin/eval` (precision/recall/F1, confusion matrix) dijadwalkan pada Fase 6; fungsi evaluasi sudah tersedia di `lib/undertone-knn.ts`.

## Data
- `data/products.csv` — 52 baris contoh (15 produk, brand fiktif) siap diganti data kurasi.
- `data/sephora_kaggle.csv` — opsional, diabaikan git, diolah oleh skrip importer Kaggle (Fase 6).
- Stok dan penjualan (`SalesRecord`) selalu dummy.
- Swatch produk memakai warna `hex`, bukan foto produk.
