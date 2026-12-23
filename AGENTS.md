# AGENTS.md — Sociolla Smart-Match (Proyek Akademik UAS)

Prototipe akademik dengan konsep studi kasus beauty retail; **bukan aplikasi resmi Sociolla**. Jangan memakai logo resmi Sociolla.

## Stack
- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- Prisma 6 + PostgreSQL (Neon) — `DATABASE_URL` (pooled di Vercel) & `DIRECT_URL` (langsung, untuk migrasi/seed)
- Auth email + password: `bcryptjs` (kompatibel bcrypt) + session cookie `httpOnly`
- Face Landmarker `@mediapipe/tasks-vision` di browser; model & WASM disimpan di `public/`
- Vitest untuk unit test, `tsx` untuk script/seed
- Tanpa API AI berbayar; rekomendasi memakai aturan yang bisa dijelaskan

## Perintah
```bash
npm install
npm run db:setup         # prisma db push + seed (produk dummy, akun admin, penjualan dummy)
npm run import:products  # impor ulang data/products.csv (idempoten)
npm run dev              # http://localhost:3000
npm run build            # build produksi
npm run start            # jalankan hasil build (http://localhost:3000)
npm run start:https      # preview HTTPS lokal self-signed (default https://localhost:3443) — kamera di LAN
npm run cert:https       # buat sertifikat self-signed .cert/ (opsional)
npm run convert:makeup   # olah ulang data/makeup_9_brand.csv -> data/products.csv (file_gambar dll)
npm run lint             # eslint
npm test                 # vitest run
```

## Struktur penting
- `data/makeup_9_brand.csv` — data sumber 33 produk 9 brand (dengan kolom `file_gambar`)
- `data/products.csv` — 119 baris level shade hasil `npm run convert:makeup`; kolom `file_gambar` = `gambar/<merek>-<nama-produk>.jpg`; atribut yang tidak ada di sumber (hex, undertone, skintone, style_tags, rating, stok, hero, dupe_group) adalah estimasi/placeholder deterministik
- `gambar/` — tempat gambar produk (nama file sesuai `file_gambar`); bila belum ada, route `app/gambar/[filename]/route.ts` memberi placeholder SVG
- `prisma/schema.prisma` — 13 model: User, ScanSession, Consent, Product, Shade, Bundle, BundleItem, Cart, CartItem, SalesRecord, PromoBundle, Correction, AuditLog
- `prisma/seed.ts` — seed admin dari `.env` + impor produk + penjualan dummy
- `lib/products-csv.ts` — parser + validasi CSV murni (dipakai importer & test)
- `lib/import-products.ts` — upsert produk/shade ke database
- `lib/sales-seed.ts` — generator penjualan dummy deterministik
- `lib/constants.ts` — kategori, undertone, skintone, gaya, peran
- `lib/config.ts` — semua ambang batas (`BUNDLE_CONFIG`, `FACE_CONFIG`, `STYLE_MATCH_CONFIG`)
- `lib/bundle-engine.ts` — fungsi murni Smart Budget Bundle (`buildBundle`, `scoreShade`, `matchesProfile`)
- `lib/color.ts` — konversi sRGB ↔ CIELAB (D65), median CIELAB, ΔE76
- `lib/undertone-knn.ts` — parser CSV + classifier k-NN undertone + evaluasi (confusion matrix, F1)
- `lib/image-metrics.ts` — kecerahan, color cast, varians Laplacian, sampling warna patch kulit
- `lib/face-analysis.ts` — quality gate, bentuk wajah dari rasio landmark, skintone, confidence
- `lib/face-client.ts` — pipeline MediaPipe Face Landmarker di browser (tanpa kirim foto)
- `lib/preset-samples.ts` — 4 preset sample **sintetis dummy** (demo tanpa kamera)
- `lib/style-match.ts` — aturan "AI Style Match" (2 gaya teratas + alasan)
- `lib/scan-storage.ts`, `lib/use-scan-storage.ts`, `lib/scan-api.ts`, `lib/scan-payload.ts` — penyimpanan lokal hasil scan (tanpa foto) + validasi API
- `public/mediapipe/` — model Face Landmarker + WASM (disalin dari `@mediapipe/tasks-vision`)
- `public/data/undertone_{train,test}.csv` — data latih/uji dummy classifier undertone (`scripts/generate-undertone-data.ts`)
- `scripts/start-https.mjs`, `scripts/generate-cert.mjs` — server preview HTTPS lokal & sertifikat self-signed `.cert/` (diabaikan git)
- `scripts/convert-makeup-csv.ts`, `app/gambar/[filename]/route.ts`, `app/ProductThumb.tsx` — konversi data 9 brand, penyaji gambar + placeholder dari folder `gambar/`, komponen thumbnail produk
- `app/api/consent`, `app/api/scan`, `app/api/scan/[id]/corrections` — API consent, simpan hasil scan, koreksi manual
- `app/scan`, `app/result`, `app/style` — UI scan, hasil & koreksi, pilih gaya & budget
- `lib/auth-token.ts`, `lib/auth-validation.ts`, `lib/password.ts`, `lib/auth.ts`, `lib/roles.ts` — token sesi HMAC, validasi auth, bcrypt, session cookie, RBAC
- `app/api/auth/{register,login,logout,me}` — API membership customer (cookie httpOnly `sm_session`)
- `lib/cart-payload.ts`, `lib/cart-service.ts`, `lib/cart-storage.ts`, `lib/use-location-search.ts` — validasi & layanan keranjang, aksi Add to Cart guest tertunda, hook query string
- `app/api/cart`, `app/api/cart/items`, `app/api/cart/items/[id]` — API keranjang (GET/POST/PATCH/DELETE)
- `app/login`, `app/register`, `app/cart`, `app/HeaderUser.tsx`, `app/AddToCartButton.tsx` — UI login/register, keranjang, status login header, tombol Add to Cart
- `app/bundle/PendingCartAutoAdd.tsx`, `app/bundle/SaveLookButton.tsx` — auto-add setelah login & simpan look di localStorage
- `app/katalog/page.tsx` — katalog semua produk (harga IDR + pilihan shade); beranda & bundle menampilkan harga dan pilihan shade (rekomendasi ditandai)
- `lib/i18n.ts`, `app/LanguageProvider.tsx`, `app/LanguageToggle.tsx`, `app/SideSparkles.tsx` — kamus & penerjemah DOM ID/EN, tombol bahasa di header, ornamen sparkle silver di sisi background
- `lib/admin-guard.ts`, `lib/admin-validation.ts`, `lib/admin-metrics.ts`, `lib/audit.ts`, `lib/bundle-rules.ts` — guard server admin, validasi katalog/review, metrik dashboard, audit append-only, aturan bundle yang dapat diubah
- `app/api/admin/{login,rules,products,shades,reviews}` — API admin (login terpisah, CRUD katalog, stok, aturan bundle, label tinjauan)
- `app/admin/login`, `app/admin/ditolak`, `app/admin/(protected)/{dashboard,catalog,reviews,audit}` — UI admin terpisah dengan validasi peran di server
- `lib/promo-builder.ts`, `lib/promo-service.ts`, `lib/eval.ts` — aturan & layanan promo slow-moving/approval/segmen agregat, evaluasi prediksi (confusion matrix, F1, per kondisi cahaya)
- `app/api/consent/analytics`, `app/api/admin/promo`, `app/api/admin/promo/[id]/decision` — API persetujuan analitik terpisah & usulan/approval promo
- `app/admin/(protected)/{promo,eval}`, `app/style/AnalyticsConsentToggle.tsx` — UI promo admin, evaluasi AI (CSV upload + uji lokal foto), toggle consent analitik
- `prisma/seed.ts` — termasuk `seedAnalyticsDummy` (89 sesi scan + 92 consent ANALYTICS dummy untuk demo promo)
- `lib/format.ts` — helper format Rupiah/persen
- `app/bundle/page.tsx` — UI Smart Budget Bundle (profil dari scan atau manual, Add to Cart, simpan look)

## Aturan kerja (wajib)
1. Kerjakan per fase sesuai `SPEC.md`. Setelah tiap fase: jalankan build dan test, catat di `PROMPTS.md`, commit dengan format `feat(fase-N): ringkasan` / `fix(fase-N): ringkasan`, lalu **berhenti dan tunggu "lanjut"**. Jangan `git push`, `git reset --hard`, atau mengubah riwayat.
2. Jangan membuat fitur di luar spesifikasi. Jika ambigu, tanyakan.
3. Jangan menaruh API key atau password di kode. Gunakan `.env` (diabaikan git) dan sediakan `.env.example`.
4. Teks antarmuka berbahasa Indonesia. Desain mobile-first, bersih, palet pink pastel `#F8C4E1` + putih + plum gelap (`#1f141a`) dengan aksen berry `#c91f70`. Wordmark Sociolla di header memakai aset yang diberikan pengguna (`public/brand/sociolla-wordmark.png`) khusus demo akademik; jangan mengklaim afiliasi resmi.
5. Foto wajah & landmark diproses di browser; tidak pernah dikirim ke server, disimpan, atau ditulis ke log. Jangan commit `.env`, kredensial, database, atau foto wajah/foto uji.
6. Data produk/brand di `data/products.csv` berasal dari `data/makeup_9_brand.csv` yang diberikan pengguna; kolom harga/stok/rating/atribut turunan adalah estimasi/placeholder demo. Jangan scraping situs merek; gambar produk diletakkan pengguna di folder `gambar/` (selama belum ada, tampilkan placeholder).
7. Semua ambang batas analisis wajah diletakkan di satu file konfigurasi (`lib/config.ts`).

## Next.js agent rules (dihasilkan otomatis oleh Next.js)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
