# Sociolla Smart-Match — Proyek Akademik (UAS)

> Prototipe akademik untuk UAS dengan konsep studi kasus beauty retail. Bukan aplikasi resmi Sociolla dan tidak memakai logo resmi. Data produk berasal dari `data/makeup_9_brand.csv` (33 produk, 9 brand); stok, rating, penjualan, dan atribut turunan yang tidak tersedia di sumber adalah **estimasi/placeholder demo**.

Aplikasi web rekomendasi makeup: scan wajah di browser (privasi terjaga), koreksi hasil, rekomendasi gaya, dan **Smart Budget Bundle** dengan budget nominal atau tanpa budget.

Spesifikasi lengkap: `SPEC.md` (di luar repo) dan aturan kerja di `AGENTS.md`.

## Menjalankan dari nol

Prasyarat: Node.js 24 LTS, npm, dan database PostgreSQL (Neon).

```bash
# 1. Install dependency (menjalankan prisma generate otomatis)
npm install

# 2. Siapkan file environment
#    Salin .env.example menjadi .env, lalu isi DATABASE_URL & DIRECT_URL (Neon),
#    AUTH_SECRET, dan kredensial admin. Buat AUTH_SECRET acak:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Push skema PostgreSQL ke Neon + seed (33 produk 9 brand dari data/products.csv,
#    akun admin dari .env, penjualan dummy, sesi scan + persetujuan analitik dummy)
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
npm run start          # jalankan hasil build (http://localhost:3000)
npm run start:https    # preview HTTPS lokal (self-signed) untuk akses kamera, default https://localhost:3443
npm run cert:https     # buat ulang sertifikat self-signed lokal di .cert/ (opsional: -- --force)
npm run import:products # impor ulang data/products.csv (aman diulang)
npm run generate:undertone # buat ulang CSV dummy latih/uji undertone (deterministik)
npm run convert:makeup   # olah ulang data/makeup_9_brand.csv → data/products.csv (file_gambar, harga, atribut turunan)
```

## Status fase
- [x] Fase 1 — Setup proyek, skema database, importer CSV, seed
- [x] Fase 2 — Bundle engine + unit test (`lib/bundle-engine.ts`, halaman `/bundle` dengan input manual)
- [x] Fase 3 — Face scan (kamera/upload/preset sample/input manual), quality gate, classifier undertone k-NN, koreksi manual, halaman `/scan` `/result` `/style`
- [x] Fase 4 — Membership (register/login email + password bcrypt, session cookie httpOnly), Add to Cart, `/cart` (ubah jumlah & hapus), simpan look di perangkat
- [x] Fase 5 — Admin: login terpisah, dashboard, katalog (CRUD produk/shade + aturan bundle), tinjauan/label, audit log append-only
- [x] Fase 6 — Promo produk kurang laku (consent analitik, segmen agregat, usulan & approval, bundle promo di `/bundle`), evaluasi AI `/admin/eval`, perapian UI, README

## Catatan Fase 3
- Model & WASM MediaPipe disimpan di `public/mediapipe/` (Face Landmarker berjalan di browser; foto tidak pernah dikirim/di-log).
- Preset sample di `/scan?mode=preset` memakai **data sintetis dummy** (landmark & CIELAB sintetis), bukan foto orang.
- Data latih/uji classifier undertone ada di `public/data/undertone_{train,test}.csv` (semua `is_dummy=true`, dibuat oleh `scripts/generate-undertone-data.ts`).
- Semua ambang batas (quality gate, skintone, k-NN, bentuk wajah, confidence, style match) ada di `lib/config.ts`.
- Hasil scan yang dikirim ke server hanya: bentuk wajah, undertone, skintone, confidence, flag cahaya, dan sampel warna CIELAB (JSON) — lihat `POST /api/scan` dan `POST /api/scan/[id]/corrections`.
- Evaluasi AI di `/admin/eval` (akurasi, precision/recall/F1, confusion matrix, rincian per kondisi cahaya) tersedia sejak Fase 6 — lihat bagian Catatan Fase 6.

## Catatan Fase 4
- Auth customer: `/register` (khusus CUSTOMER, tanpa pendaftaran admin mandiri), `/login`, logout dari header. Password di-hash `bcryptjs`; sesi memakai token HMAC-SHA256 bertanda tangan `AUTH_SECRET` di cookie `httpOnly` `sm_session` (lama sesi dari `SESSION_TTL_HOURS`, default 168 jam). Tidak ada tabel Session tambahan.
- **Login terpadu (customer + admin):** satu halaman `/login` untuk semua peran. Email admin selalu berformat `(name)@smartmatch.local` (mis. `merchandiser@smartmatch.local`, `beautyadvisor@smartmatch.local`). Jika email yang dimasukkan berakhiran `@smartmatch.local`, sistem otomatis memperlakukannya sebagai login admin; jika password benar dan role admin, sesi dibuat dan pengguna langsung diarahkan ke `/admin/dashboard`. `/admin/login` dialihkan ke `/login`. Pendaftaran mandiri dengan domain `@smartmatch.local` ditolak. Seed memvalidasi format email admin dari `.env`.
- **Upload gambar produk (admin katalog):** pada `/admin/catalog` → **Edit Produk** (Merchandiser) tersedia tombol upload gambar JPG/PNG/WebP maks. 3 MB. Gambar disimpan di database (`Product.imageData` + `imageMimeType`, nama file mengikuti aturan `gambar/<merek>-<nama-produk>.jpg`) sehingga persisten di Vercel/serverless, langsung ditampilkan lewat `/gambar/[filename]` (prioritas: gambar DB → file lokal `gambar/` → placeholder), dan dicatat di audit log. Hanya Merchandiser yang dapat upload (Beauty Advisor 403, guest 401).
- `/bundle` (halaman **Rekomendasi**): sistem merekomendasikan produk makeup per kategori (base, setting powder, lip, eyeshadow, blush, highlighter) sesuai profil hasil analisis, gaya open type, dan budget — budget kosong berarti **unlimited** (produk terbaik per kategori). Bundle kini **pilihan sekunder "Ambil Bundle Lebih Hemat"** di bawah rekomendasi utama, berisi produk kurang laku / stok lama yang dicentang **bundle-able** oleh admin. Guest yang menekan Add to Cart diarahkan ke `/login` (atau `/register`) dengan parameter `next`, lalu kembali ke halaman yang sama dan item otomatis masuk keranjang (aksi tertunda disimpan sementara di `localStorage`, kedaluwarsa 24 jam).
- **Tombol keranjang cepat (ikon keranjang pink):** di ujung kanan bawah setiap kartu produk pada `/katalog`, produk pilihan di beranda `/`, dan kartu item pada `/bundle` terdapat tombol bulat pink dengan ikon keranjang (`app/ProductCartButton.tsx`). Klik langsung menambahkan produk ke keranjang (pada katalog/beranda memakai shade tersedia dengan harga terendah via `lib/product-cart.ts`; pada bundle memakai shade item tersebut). Guest disimpan pilihannya di `localStorage` lalu diarahkan ke `/login?next=...` (dengan tautan daftar akun yang mempertahankan `next`); setelah masuk/daftar, `PendingCartAutoAdd` di halaman tujuan otomatis memasukkan item ke keranjang. Setelah berhasil, tombol menampilkan centang dan tautan **Lihat keranjang**.
- `/cart`: ubah jumlah (1–99 dan tidak melebihi stok) dan hapus item; **tanpa checkout/pembayaran**. Harga & stok selalu dihitung ulang di server dari database. Di ringkasan keranjang terdapat tombol **Tambah Produk?** menuju `/katalog` (menggantikan tombol "Kembali ke Bundle" & "Pilih Gaya Lain").
- Akses: `POST /api/cart/items` menolak guest (401) dan peran admin (403); `/cart` mengarahkan guest ke `/login?next=/cart`. Helper RBAC `lib/roles.ts` (`canAccessAdmin`, `canUseCart`) disiapkan untuk halaman admin Fase 5.
- **Simpan look** di `/bundle`: menyimpan maksimal 5 look terakhir di `localStorage` (`smartmatch:looks`) tanpa foto — bisa dipakai guest maupun customer.
- Login customer & admin kini terpadu di `/login` (`/api/auth/login`): email berdomain `@smartmatch.local` otomatis diproses sebagai admin (redirect `/admin/dashboard`). Lihat catatan revisi di bawah.

## Catatan Fase 5 (Admin)
- Login admin memakai halaman terpadu `/login` (email `(name)@smartmatch.local`); `/admin/login` dialihkan ke `/login`. Hanya akun seed dari `.env` (Beauty Advisor & Merchandiser) yang dibuat sebagai admin; tidak ada pendaftaran admin mandiri. Customer yang membuka halaman admin diarahkan ke `/admin/ditolak`; guest ke `/login?next=...`.
- Semua halaman & API admin divalidasi di server (`lib/admin-guard.ts`): `requireAdminPage` / `requireAdminApi` → 401 untuk guest, 403 untuk customer / peran yang tidak diizinkan.
- **Matriks peran:**
  - Dashboard & Audit: Beauty Advisor + Merchandiser.
  - Tinjauan (`/admin/reviews`): keduanya bisa melihat; memberi label benar + alasan hanya **Beauty Advisor**.
  - Katalog (`/admin/catalog`): CRUD produk, shade, harga, dupe group, dan aturan bundle hanya **Merchandiser**; **Beauty Advisor** hanya bisa update stok.
- `/admin/dashboard`: shade paling sering direkomendasikan (dari `BundleItem`) vs stok, daftar stok menipis (≤ ambang aktif), override rate, budget fit rate, add-to-cart rate, low-stock reco rate. Definisi tiap rasio tertulis di kartu metrik & `lib/admin-metrics.ts`.
- `/admin/catalog`: CRUD produk & shade, update stok cepat, editor aturan bundle (`BUNDLE_CONFIG`). Dilengkapi **search bar katalog admin** (filter instan berdasarkan brand, nama produk, kategori, nama shade, atau hex; tombol Reset & empty state) agar Merchandiser dapat langsung menemukan produk yang ingin diedit tanpa scroll. Perubahan aturan disimpan ke tabel `AppSetting` di database (key `bundle_rules`; fallback ke default) sehingga persisten di serverless/Vercel dan langsung dipakai `/bundle` & `/cart` pada request berikutnya. Aturan dupe memakai `dupeGroup` tiap produk.
- `/admin/reviews`: menampilkan kasus confidence < 0,70, cahaya buruk, atau dikoreksi customer; hanya hasil deteksi & sampel warna (tanpa foto). Label admin disimpan sebagai `Correction` tipe `ADMIN_LABEL`, status scan menjadi `LABELED`.
- `/admin/audit`: membaca `AuditLog` append-only (aktor, waktu, objek, nilai lama, nilai baru, alasan); tidak ada endpoint ubah/hapus log.
- Semua aksi tulis admin dicatat ke audit log: login admin, CRUD produk/shade, update stok, perubahan aturan bundle, dan label tinjauan.

## Catatan Fase 6 (Promo, Evaluasi AI, perapian UI)
- **Persetujuan analitik terpisah** di halaman `/style`: checkbox opsional, tidak dicentang secara default, bisa dicabut kapan saja (centang ulang/hapus centang). Menolak atau mencabut tidak mengurangi layanan. Disimpan di tabel `Consent` tipe `ANALYTICS` (guestKey/userId, `granted`, `revokedAt`); status terbaru yang dipakai. API: `GET/POST /api/consent/analytics`.
- **Slow-moving** (`lib/promo-builder.ts`, `lib/config.ts` `PROMO_CONFIG`): sell-through = unit terjual 30 hari ÷ (unit terjual + stok saat ini); slow-moving bila sell-through < 20% **dan** stok > 5. Daftar + segmen agregat tampil di `/admin/promo`.
- **Segmen agregat:** hanya sesi scan dari perangkat/user yang persetujuan analitiknya aktif; dikelompokkan per undertone & skintone; admin hanya melihat segmen dengan **minimal 10 sesi**. Segmen di bawah ambang atau yang persetujuannya dicabut tidak ditampilkan.
- **Usulan & approval promo:** Merchandiser membuat usulan bundle promo (`POST /api/admin/promo`) untuk shade slow-moving + segmen agregat yang cocok + budget + diskon 1–50%. Sistem menyusun bundle dari shade slow-moving (berlabel **Promo**, harga diskon) + kategori lain via mesin bundle yang sama sehingga tetap cocok undertone/skintone/gaya dan total ≤ budget. Usulan berstatus `PROPOSED`; hanya Merchandiser yang dapat **Approve/Reject** (`POST /api/admin/promo/[id]/decision`). Beauty Advisor hanya bisa melihat halaman promo. Semua aksi tercatat di audit log.
- **Bundle promo di `/bundle`:** promo `APPROVED` yang segmen, gaya, budget, dan stoknya cocok tampil sebagai bagian **Promo** berlabel `Promo` dengan harga coret + harga promo, dan tombol Add to Cart — Bundle Promo. Penambahan ke keranjang memakai harga promo yang sudah disetujui (divalidasi server terhadap config promo; item yang diubah ditolak) dan tetap dibatasi stok. Promo dengan mode `PROMO` menghasilkan `Bundle.mode = PROMO`.
- **Seed analitik dummy:** `npm run db:seed` menambahkan 89 sesi scan + 92 catatan `Consent` ANALYTICS dummy deterministik (`guestKey` berawalan `seed-analytics-`) untuk 8 segmen: 5 segmen memenuhi ambang (11–14 sesi), 3 segmen di bawah ambang/tercabut sehingga tidak tampil di admin. Data ini aman dibuat ulang saat seed dijalankan lagi.
- **`/admin/eval`:** 
  - Menampilkan evaluasi default classifier undertone k-NN pada dataset dummy: data latih 540 & uji 240 baris terpisah (semua `is_dummy=true`), akurasi ±98,3%, macro F1, precision/recall/F1 per kelas, confusion matrix, dan rincian per kondisi cahaya (normal, dim, warm_light, cool_light).
  - Unggah CSV sendiri berisi kolom `actual,predicted,light_condition` (kolom cahaya opsional; alias `label_benar`, `prediksi`, `kondisi_cahaya` didukung) — diproses di browser, tidak diunggah ke server.
  - **Mode uji lokal dari foto:** pilih foto lokal → klik Analisis Lokal (MediaPipe + kNN di browser) → isi label benar & kondisi cahaya → tambahkan ke daftar uji lokal untuk melihat metrik. Foto tidak diunggah/di-simpan dan langsung dibuang dari memori setelah ditambahkan.
- **Perapian UI:** langkah alur di beranda diperbarui (4 langkah termasuk promo & keranjang), navigasi admin ditambah Promo & Evaluasi AI, label dan pesan konsisten berbahasa Indonesia.
- Spesifikasi menyebut importer `data/sephora_kaggle.csv` bila berkas tersedia; berkas tersebut tidak disertakan di repo ini sehingga skrip importer Kaggle belum dibuat. Slot `.gitignore` sudah disiapkan untuk berkas itu.

## Revisi sistem rekomendasi, gaya open type, budget & bundle sekunder
- **Himbauan pencahayaan sebelum foto** (`app/scan/ScanClient.tsx`): panel catatan di mode unggah foto & kamera berisi tips pencahayaan putih/netral, hindari backlight/lampu berwarna, wajah polos tanpa filter — agar estimasi undertone/skintone dan shade AI akurat.
- **Urutan halaman hasil (`/result`)**: bagian **Koreksi manual** kini tampil sebelum **Langkah berikutnya**; tombol **Scan Ulang** dan **Atur Gaya & Budget** ditumpuk dalam kolom selebar sama (`sm:w-56`, keduanya `w-full h-11`) sehingga ukuran lebar, tinggi, padding, dan font identik (224 × 44 px pada layar desktop).
- **Gaya makeup open type** (`lib/makeup-styles.ts`, `app/style/StyleClient.tsx`): pengguna bebas menulis deskripsi gaya (textarea) atau mengklik contoh tren 2025–2026; tidak lagi dibatasi radio preset. AI Style Match berbasis aturan (tanpa API berbayar) memetakan kata kunci Indonesia/Inggris ke 13 tren (Clean Girl, Glass Skin, Soft Glam, Latte, Cloud Skin, Douyin/K-Beauty, Strawberry Girl, Coquette, Crimson Lips/Statement Liner, Smoky Grunge, Mob Wife, Frosted Icy, Dopamine Playful), lalu menggabungkannya dengan skor profil wajah (bentuk wajah, undertone, skintone). Jika deskripsi kosong, AI memilih tren paling cocok dari hasil analisis wajah. Referensi tren disusun dari sumber edukasi terbuka: Pinterest Beauty Trend Report 2026, Allure 2026, Harper's Bazaar 2026, Vogue 2026, Female Daily Editorial 2026, fin.co.id 2026, Trenasia 2025 — bukan scraping situs brand.
- **Budget praktis & unlimited** (`lib/config.ts` `RECOMMENDATION_CONFIG`): input budget dengan tombol ± Rp50.000 dan tombol **Unlimited**; kolom kosong = **budget unlimited** (sistem memilih produk terbaik yang tetap sesuai analisis). Pilihan cepat kelipatan Rp50.000 dihapus sesuai revisi tampilan; kartu AI Style Match hanya menampilkan gaya dasar produk tanpa keterangan tambahan.
- **Akurasi shade hasil analisis** (`lib/recommendation.ts`, `lib/color.ts` `hexToLab`): rekomendasi base memakai **ΔE76 CIELAB** antara hex shade dan `skinLab` hasil scan (dikirim lewat query `skinL/skinA/skinB`; fallback ke tone referensi bila input manual). Filter kandidat dilonggarkan (skor berbobot, tidak lagi wajib cocok semua tag) sehingga tidak mudah kosong; data turunan shade base di `scripts/convert-makeup-csv.ts` diperbaiki agar mengikuti kode shade cushion (C = cool, N = neutral, W = warm; mis. 13N1, 21N, 23N, 25N) untuk undertone, skintone, dan hex.
- **Rekomendasi utama dinamis** (`lib/recommendation.ts` `buildProductRecommendations`): setiap tren di `lib/makeup-styles.ts` punya daftar `categories` sendiri (mis. Clean Girl → base/blush/lip; Smoky Grunge → base/eyeshadow/lip) sehingga kategori yang disarankan mengikuti look pilihan + hasil analisis, bukan daftar kategori tetap. Satu produk terbaik per kategori yang tersedia (dengan alokasi budget optimal bila budget terbatas), alasan skor transparan, tombol keranjang pink per produk, dan tombol **Tambah Semua Rekomendasi ke Keranjang**. Kategori tanpa produk (mis. Setting Powder/Highlighter belum ada di 33 produk sumber) tidak ditampilkan sebagai kartu kosong; otomatis muncul bila produk kategori itu ditambahkan admin. **Penataan harga:** blok Total Rekomendasi ditempatkan di kanan atas sebagai kartu ringkas (tetap sejajar judul, tidak turun ke bawah), dan harga tiap kartu produk berada di baris tersendiri (`bg-surface`) di bawah judul/shade dengan tinggi judul diseragamkan (`min-h` 2 baris) sehingga baris harga & rating antar kartu sejajar rapi.
- **Special Promo (bundle sekunder "Ambil Bundle Lebih Hemat")** (`lib/recommendation.ts` `buildClearanceBundle`, `lib/config.ts` `CLEARANCE_CONFIG`): secara internal hanya memakai shade dari produk yang dicentang **Bundle-able** oleh admin DAN tergolong kurang laku (sell-through < 20%, stok > 5) atau stok lama (stok ≥ 30). Dipilih tetap dengan kecocokan look/profil/budget, diutamakan yang harganya ≤ rekomendasi utama di kategori yang sama agar benar-benar lebih hemat. **Tampilan user tidak menyebut produk stok lama / bundle-able / admin** — eyebrow berlabel **Special Promo**, badge item "Hemat" (Hero tetap Hero), tanpa paragraf stok lama; detail bundle-able hanya terlihat di `/admin/catalog`. Ditambahkan ke keranjang dengan mode `SAVER`. Form "Sesuaikan gaya & budget" di `/bundle` tidak lagi menampilkan tombol "Tampilkan Rekomendasi" (Enter pada input tetap memperbarui lewat submit tersembunyi) dan teks "Rekomendasi utama tetap dihitung…" dihapus.
- **Admin centang bundle-able** (`prisma/schema.prisma` `Product.isBundleable`): checkbox **Bundle-able** di form Tambah/Edit Produk `/admin/catalog` (khusus Merchandiser), tersimpan di database & audit log; seed menandai default 17 produk non-hero kurang laku/stok lama sebagai bundle-able hanya bila belum ada produk bundle-able (tidak menimpa pilihan admin).

## Revisi pilih shade customer & harga tunggal produk + diskon persentase per shade
- **Pilih shade tanpa rekomendasi** (`app/ProductShadeCart.tsx`): pada `/katalog` (chip shade interaktif dengan badge diskon & shade terpilih) dan kartu "Sekilas produk pilihan" di beranda (dropdown "Pilih shade"), customer memilih sendiri shade yang akan masuk keranjang sebelum menekan tombol keranjang pink. Payload keranjang mengikuti shade pilihan (guest tetap disimpan di `localStorage` lalu diarahkan login/daftar). Sebaliknya, kartu produk di halaman **Rekomendasi** (`/bundle`) tetap langsung memakai **shade rekomendasi** tanpa picker, sesuai hasil analisis.
- **Harga tunggal produk**: harga kini disimpan di `Product.priceIdr` (harga default produk), bukan lagi per shade. Di `/admin/catalog`, form produk memiliki input **Harga default produk (Rp)**; form shade tidak lagi memiliki input harga, melainkan **Diskon shade (%)** (0–100 terhadap harga default). `Shade.priceIdr` dihapus setelah migrasi (kolom lama dibackfill ke `Product.priceIdr` & `Shade.discountPercent`, lalu `prisma db push --accept-data-loss`).
- **Perhitungan harga efektif** (`lib/pricing.ts` `computeShadePriceIdr`): harga shade = `round(harga default produk × (100 − diskon shade) / 100)`. Contoh: harga default Rp500.000, shade diskon 10% → Rp450.000. Dipakai konsisten di katalog/beranda (range harga & harga terpilih), keranjang (`lib/cart-service.ts` menghitung ulang di server), promo slow-moving (`lib/promo-service.ts`), rekomendasi/bundle (`/bundle`), seed penjualan, dashboard admin, dan tampilan katalog admin (harga efektif + keterangan diskon).
- **Validasi admin**: `validateProductPayload` mewajibkan `priceIdr` bilangan bulat 1–100.000.000; `validateShadePayload` mewajibkan `discountPercent` bilangan bulat 0–100. API `POST/PATCH /api/admin/products` & `POST/PATCH /api/admin/shades` diperbarui; test `tests/pricing.test.ts` (3 test) + `tests/admin.test.ts` diperbarui.

## Data
- `data/makeup_9_brand.csv` — data sumber 33 produk dari 9 brand (Laneige, Judydoll, Espoir, TIRTIR, Maybelline, Rose All Day, Holika Holika, Skintific, Amuse) dengan kolom `file_gambar`; **semua `mata_uang` sudah IDR** dan `harga_normal`/`harga_promo` sudah dikonversi dari USD memakai `USD_TO_IDR_RATE` (baris tanpa harga memakai estimasi rata-rata kategori).
- `data/products.csv` — hasil ekspansi level shade (119 baris) yang dipakai importer/seed; kolom terakhir `file_gambar` berisi `gambar/<merek>-<nama-produk>.jpg` (huruf kecil, tanda hubung); seluruh `price_idr` dalam Rupiah.
- `scripts/convert-makeup-csv.ts` (`npm run convert:makeup`) — mengisi ulang kolom `file_gambar` dari merek+nama produk, mengonversi semua harga CSV ke IDR (USD→IDR, estimasi untuk harga kosong), dan menurunkan atribut yang tidak tersedia di data sumber (hex, undertone, skintone, style_tags, rating, stok, hero, dupe_group) secara deterministik. Kategori `Complexion→base`, `Lip→lip`, `Blush→blush`, `Eyeshadow→eyeshadow`. Untuk kategori base, kode shade cushion (mis. `13C`, `13N1`, `21N`, `23N`, `25N`) dibaca lebih dulu: C = cool, N = neutral, W = warm; nomor shade menentukan rentang hex & skintone.
- `app/katalog/page.tsx` (`/katalog`) — halaman katalog semua produk dengan judul **"Ayo Temukan Produk Favorit Kamu!"** dan **search bar customer** (GET `?q=...`, multi-kata, mencari nama produk, brand, kategori, dan nama shade; menampilkan jumlah hasil, tombol Cari/Reset, serta empty state "Produk tidak ditemukan"): harga IDR, pilihan shade per produk (dengan swatch, stok habis dicoret), badge hero, tombol keranjang pink di ujung kanan bawah tiap kartu; ditautkan dari navigasi header & beranda. `app/ProductCartButton.tsx` + `lib/product-cart.ts` dipakai juga di kartu produk beranda dan kartu item bundle.
- Beranda (`/`) urutan bagiannya: hero carousel + intro → **Sekilas produk pilihan** (tanpa label "Katalog dummy") → **Langkah 1 / persetujuan privasi sebelum scan** (`HomeActions`) → **Sudah punya hasil scan?** → 4 kartu alur aplikasi (Scan di perangkat, Quality gate & hasil, Gaya terbuka & budget, Rekomendasi & keranjang) di paling bawah. `/bundle` menampilkan **Rekomendasi Makeup untuk Kamu** (kategori dinamis sesuai look) di bagian utama, lalu **Special Promo / Ambil Bundle Lebih Hemat** di bawahnya, diikuti promo yang disetujui Merchandiser (bila ada) dan tombol simpan look.
- `gambar/` — folder gambar produk (nama file sesuai `file_gambar`). Selama file belum ada, route `app/gambar/[filename]/route.ts` menampilkan placeholder SVG otomatis; begitu file JPG ditambahkan ke folder ini, gambar langsung tampil tanpa build ulang.
- Aturan bundle hasil edit Merchandiser disimpan di tabel `AppSetting` database (bukan file lokal).
- `public/data/undertone_{train,test}.csv` — data latih/uji dummy classifier undertone.
- Penjualan (`SalesRecord`), stok, rating, dan seed analitik `seed-analytics-*` selalu dummy.
- `public/banners/*.jpg` — 5 banner hero carousel beranda (TIRTIR, espoir, Holika Holika, JUNG SAEM MOOL, JUDYDOLL) dari gambar yang diberikan pengguna untuk keperluan demo; slide ke-5 JUDYDOLL memakai `judydoll-spf-50-powder.jpg` (gambar SPF 50+ PA+++ Powder 24-Hour Oil Control yang diberikan pengguna); komponen `app/HeroCarousel.tsx` (auto-slide 5,5 detik, jeda saat hover/fokus, tombol jeda/lanjut, panah, dot, keyboard ←/→, swipe sentuh, reduced-motion).
- `public/brand/sociolla-wordmark.png` — wordmark Sociolla transparan hasil ekstrak dari gambar referensi `sociolla 3.jpe` yang diberikan pengguna; dipakai di header di sebelah teks "Smart-Match" (Playfair Display italic, warna pink accent). Palet dasar web mengikuti gambar tersebut: pink pastel `#F8C4E1`, plum gelap `#1f141a`, aksen berry `#c91f70`.
- `app/SideSparkles.tsx` — ornamen bintang/sparkle silver-bling sebagai **background yang menyebar di seluruh halaman** (tampil mulai `lg`): 39 sparkle 12–28 px tersebar merata di seluruh lebar & tinggi viewport, berada di lapisan `fixed z-0` dengan `pointer-events-none` (konten utama `z-10`, header `z-20`) sehingga hanya menghiasi di belakang konten/tulisan. Gradasi silver/pink/white lembut, outline & drop-shadow halus, animasi twinkle opacity **0,20–0,46** (reduced-motion 0,36), glow sisi 0,28.
- `lib/i18n.ts`, `app/LanguageProvider.tsx`, `app/LanguageToggle.tsx` — fitur ganti bahasa **ID / EN** (tombol di header sebelah Daftar/Masuk); preferensi disimpan di `localStorage` (`smartmatch:lang`), teks Indonesia asli diterjemahkan otomatis di browser termasuk konten dinamis dan atribut form, lalu dipulihkan saat kembali ke ID.
- Swatch warna `hex` tetap dipakai sebagai aksen varian shade di atas gambar produk.

## Ringkasan peran
- **Guest:** scan, koreksi beralasan, tulis gaya open type + AI Style Match, rekomendasi produk makeup (& bundle hemat sekunder), simpan look di perangkat, memberi/mencabut persetujuan analitik; Add to Cart diarahkan ke login/register lalu item otomatis masuk keranjang.
- **Customer:** semua fitur guest + Add to Cart, `/cart` (ubah jumlah, hapus; tanpa checkout/pembayaran).
- **Beauty Advisor:** dashboard, melihat antrean tinjauan & memberi label benar + alasan, update stok, melihat promo (read-only), audit, evaluasi AI.
- **Merchandiser:** dashboard, CRUD katalog & aturan bundle/dupe, update stok, melihat tinjauan (read-only), membuat usulan & approve/reject promo, audit, evaluasi AI.

## Akses halaman
- Customer: `/`, `/scan`, `/result`, `/style`, `/bundle`, `/cart`, `/login`, `/register`.
- Admin (login `/admin/login`): `/admin/dashboard`, `/admin/reviews`, `/admin/catalog`, `/admin/promo`, `/admin/eval`, `/admin/audit`.

## Deploy ke Vercel (Neon Postgres)
- Database: PostgreSQL Neon. Di `.env` lokal gunakan koneksi **direct/unpooled** untuk `DATABASE_URL` dan `DIRECT_URL` agar `prisma db push`/seed lancar.
- Di Vercel (Project Settings → Environment Variables), set:
  - `DATABASE_URL` = connection string **pooled** Neon (tambahkan `&pgbouncer=true&connect_timeout=15`)
  - `DIRECT_URL` = connection string **direct/unpooled** Neon
  - `AUTH_SECRET`, `MERCHANDISER_EMAIL`, `MERCHANDISER_PASSWORD`, `BEAUTY_ADVISOR_EMAIL`, `BEAUTY_ADVISOR_PASSWORD`, `USD_TO_IDR_RATE`
- Jalankan dari folder proyek (setelah `npx vercel login` atau dengan `VERCEL_TOKEN`):
  ```bash
  npx vercel link        # buat/tautkan project
  npx vercel --prod      # build & deploy produksi
  ```
- Sebelum deploy: jalankan `npx prisma db push` + `npm run db:seed` dengan `DATABASE_URL`/`DIRECT_URL` Neon agar tabel & data awal tersedia.
- Gambar produk di folder `gambar/` ikut di-trace ke serverless lewat `outputFileTracingIncludes` di `next.config.ts`; commit file JPG yang ingin tampil (selain itu tetap placeholder). Aturan bundle disimpan di DB (`AppSetting`).

## Akses kamera & preview HTTPS
- Browser hanya mengizinkan kamera (`getUserMedia`) di **secure context**: `http://localhost:3000` atau halaman **HTTPS**. Membuka `http://<IP-LAN>:3000` dari perangkat lain akan memblokir kamera (aplikasi menampilkan petunjuk untuk membuka versi HTTPS atau localhost).
- Untuk menguji kamera dari perangkat lain satu jaringan, jalankan `npm run build` lalu `npm run start:https` (default port 3443). Sertifikat self-signed lokal dibuat otomatis di `.cert/` (diabaikan git, mencakup `localhost`, `127.0.0.1`, dan IP LAN mesin). Buka `https://<IP-LAN>:3443` lalu terima peringatan sertifikat di browser ("Lanjutkan ke situs"). Setelah itu izinkan kamera saat browser meminta.
- Di halaman `/scan` mode Kamera: tombol **Nyalakan Kamera** mencoba constraint ideal (kamera depan, 1280×720) lalu otomatis mencoba ulang dengan `{ video: true }` bila perangkat menolak constraint; pesan kesalahan dibedakan untuk izin ditolak, bukan secure context, kamera tidak ditemukan, kamera dipakai aplikasi lain, dan constraint tidak didukung.
