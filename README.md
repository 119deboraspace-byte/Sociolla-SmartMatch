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
```

## Status fase
- [x] Fase 1 — Setup proyek, skema database, importer CSV, seed
- [x] Fase 2 — Bundle engine + unit test (`lib/bundle-engine.ts`, halaman `/bundle` dengan input manual)
- [ ] Fase 3 — Face scan, classifier undertone, koreksi manual
- [ ] Fase 4 — Membership, login, cart
- [ ] Fase 5 — Admin: dashboard, katalog, review, audit log
- [ ] Fase 6 — Promo, evaluasi AI, perapian UI, README

## Data
- `data/products.csv` — 52 baris contoh (15 produk, brand fiktif) siap diganti data kurasi.
- `data/sephora_kaggle.csv` — opsional, diabaikan git, diolah oleh skrip importer Kaggle (Fase 6).
- Stok dan penjualan (`SalesRecord`) selalu dummy.
- Swatch produk memakai warna `hex`, bukan foto produk.
