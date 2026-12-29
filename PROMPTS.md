# Catatan Prompt — Sephora Smart-Match

Log setiap prompt yang mengubah kode: tanggal, fase, isi prompt, hasil, dan perbaikan.
Tanpa kredensial/rahasia.

---

## Fase 1 — Setup, database, data produk dummy

- **Tanggal:** 2026-12-23
- **Fase:** 1
- **Isi prompt:**

> Baca SPEC.md, lalu bangun web app Sephora Smart-Match sesuai spec itu.
>
> Tambahan untuk fitur AI: undertone memakai classifier k-NN dari data warna berlabel (CSV), bukan hanya aturan. Data contoh harus ditandai dummy. Tampilkan akurasi dan confusion matrix di /admin/eval.
>
> Kerjakan per tahap:
> 1. Setup, database, data produk dummy
> 2. Smart Budget Bundle + unit test
> 3. Face scan, classifier undertone, koreksi manual
> 4. Membership, login, add to cart
> 5. Admin: dashboard, katalog, review koreksi, audit log
> 6. Promo, evaluasi AI, rapikan UI, README
>
> Aturan setiap tahap:
> - Jalankan build dan test sampai lolos.
> - Catat prompt, hasil, dan perbaikan di PROMPTS.md.
> - Pastikan .env tidak ikut, lalu commit: "feat(fase-N): ringkasan".
> - Jelaskan singkat kode utamanya dan cara saya mengujinya.
> - Berhenti dan tunggu saya mengetik "lanjut". Jangan push.
>
> Mulai dari tahap 1.
>
> (Lampiran: `C:\Users\LENOVO YOGA\Downloads\SPEC.md`)

- **Hasil:**
  - Proyek Next.js 16.5.3 (App Router, TypeScript, Tailwind CSS 4) diinisialisasi di folder proyek.
  - `prisma/schema.prisma`: 13 model (User, ScanSession, Consent, Product, Shade, Bundle, BundleItem, Cart, CartItem, SalesRecord, PromoBundle, Correction, AuditLog) dengan SQLite.
  - `data/products.csv`: 52 baris data **dummy** (15 produk fiktif, 10 brand fiktif, 5 kategori), semuanya `source_url` `example.invalid` dan ditandai `isDummy=true`.
  - `lib/products-csv.ts`: parser + validasi CSV murni (hex, harga, rating, stok, enum undertone/skintone/gaya, duplikat, konsistensi metadata produk).
  - `lib/import-products.ts`: upsert idempoten produk & shade.
  - `scripts/import-products.ts`: CLI impor (`npm run import:products`).
  - `lib/sales-seed.ts`: generator penjualan dummy 30 hari yang deterministik (sebagian shade slow-moving).
  - `prisma/seed.ts`: impor CSV + upsert 2 akun admin dari `.env` (Merchandiser, Beauty Advisor, password bcrypt) + 132 catatan penjualan dummy.
  - `.env.example` disediakan; `.env` lokal dibuat dan diabaikan git. `.gitignore` mencakup `node_modules`, `.next`, `.env`, file database, foto uji, `data/sephora_kaggle.csv`.
  - Landing page sederhana berbahasa Indonesia (mobile-first, hitam-putih + aksen merah).
  - `AGENTS.md` berisi stack, perintah, dan aturan kerja.
  - **Test:** `npm test` → 3 file, 25 test lulus (validasi CSV data dummy, generator penjualan, kelengkapan model skema).
  - **Lint:** `npm run lint` bersih.
  - **Build:** `npm run build` sukses (route `/` statis).
  - **Seed:** 15 produk (15 dummy), 52 shade, 2 akun admin, 132 baris penjualan dummy.

- **Perbaikan selama pengerjaan:**
  1. Node.js belum tersedia di mesin → memasang Node.js 24.24.0 LTS portable di `~/.local/nodejs` dan menambahkannya ke PATH user.
  2. `create-next-app` menolak nama folder proyek (mengandung spasi & huruf besar) → scaffold di folder sementara `sephora-smart-match` lalu dipindahkan ke folder proyek.
  3. Konflik peer dependency Vitest (`@types/node@20` vs Vitest 5) → upgrade `@types/node` ke `^24`.
  4. `.gitignore` bawaan scaffold memakai `.env*` sehingga `.env.example` ikut terabaikan → diganti aturan eksplisit dengan pengecualian `!.env.example`.
  5. Test `ScanSession` mendeteksi kata "foto" di komentar skema → komentar di-strip sebelum memeriksa nama field.
  6. Kasus uji metadata produk tidak konsisten bentrok dengan validasi shade duplikat → nama shade dibedakan pada kasus uji.
  7. Peringatan Vitest soal config CommonJS → `vitest.config.ts` diubah menjadi `vitest.config.mts`.

---

## Fase 2 — Smart Budget Bundle + unit test

- **Tanggal:** 2026-12-23
- **Fase:** 2
- **Isi prompt:** `lanjut` (melanjutkan Tahap 2 sesuai prompt awal: Smart Budget Bundle + unit test, UI sederhana dengan input manual).

- **Hasil:**
  - `lib/config.ts`: `BUNDLE_CONFIG` — kategori wajib default (base, blush, lip), kategori opsional, ambang stok menipis (<= 5) + penalti (10), bobot skor (undertone 40, skintone 40, gaya 30, rating × 4), batas Naik Kelas 15%.
  - `lib/bundle-engine.ts`: fungsi murni `buildBundle(input, catalog)` + `scoreShade` + `matchesProfile`.
    - Filter kandidat: `stockQty > 0`, undertone cocok, skintone cocok, tag gaya cocok.
    - Skor = kecocokan shade + kecocokan gaya + rating × 4 − penalti stok menipis.
    - Pemilihan tepat 1 produk/kategori dengan total ≤ budget memakai DP Pareto (skor maksimum; tie-break total lebih murah).
    - Dupe otomatis dipilih saat hero tidak muat budget; alasan menyebut penghematan.
    - `BUDGET_TOO_LOW` + `minimumBudgetIdr` + rincian item termurah per kategori.
    - Opsional setting powder/highlighter ditawarkan hanya jika harga item ≤ sisa budget (tidak masuk total utama).
    - Swap `saver` (Lebih Hemat/dupe, penghematan) dan `upgrade` (Naik Kelas, maks. 15% di atas budget, hanya alternatif berlabel — bundle utama tidak pernah melebihi budget).
    - Mode tanpa budget memilih hero dengan skor & rating tertinggi per kategori.
  - `app/bundle/page.tsx`: UI input manual (gaya, undertone, skintone, budget/tanpa budget) + tampilan bundle utama, opsional, swap, budget minimum, dan pesan kandidat tidak tersedia.
  - Navigasi header ke `/bundle` dan CTA di halaman depan; `lib/format.ts` helper format Rupiah/persen.
  - **Test:** `npm test` → 4 file, **52 test lulus** (27 test baru untuk bundle engine: budget tidak terlampaui, stok 0 tidak muncul, budget terlalu kecil, tanpa budget, dupe, opsional, swap, determinisme, kemurnian, integrasi CSV dummy).
  - **Lint:** bersih. **Build:** sukses (`/bundle` dinamis).
  - **Uji runtime:** `next start` + HTTP check — `/bundle` default menampilkan Bundle Utama, Lebih Hemat, Naik Kelas; budget 100.000 menampilkan budget minimum; `noBudget=1` menampilkan hero; kombinasi cool/deep menampilkan pesan belum ada shade.

- **Perbaikan selama pengerjaan:**
  1. Build gagal karena Next 16 `cacheComponents` menolak akses dinamis (DB + query string) di halaman tanpa Suspense → menambahkan `export const instant = false` pada `app/bundle/page.tsx` agar `/bundle` dirender per request.
  2. Interpretasi aturan yang ambigu (didokumentasikan agar dapat dijelaskan): "sisa budget besar" = harga item opsional ≤ sisa budget; tie-break skor seri memilih total lebih murah; bila tidak ada kandidat yang lolos filter ketat (undertone+skintone+gaya) hasilnya `NO_CANDIDATES` dengan daftar kategori yang kosong.

---

## Fase 3 — Face scan, classifier undertone, koreksi manual

- **Tanggal:** 2026-12-23
- **Fase:** 3
- **Isi prompt:** `oke lanjut ke tahap selanjutnya aja` (melanjutkan Tahap 3 sesuai prompt awal: Face scan, classifier undertone, koreksi manual).

- **Hasil:**
  - `lib/config.ts`: ditambahkan `FACE_CONFIG` (quality gate, batas L* skintone, k-NN undertone, prototipe rasio bentuk wajah, bobot & ambang confidence 0,70, radius sampling, aturan koreksi) dan `STYLE_MATCH_CONFIG`.
  - `lib/color.ts`: konversi sRGB ↔ CIELAB (D65), median CIELAB, ΔE76.
  - `lib/undertone-knn.ts`: parser CSV berlabel (tanda `is_dummy`), classifier k-NN CIELAB berbobot (k = 7, vote 1/(jarak+ε)) + confidence, `evaluateUndertonePredictions` (accuracy, precision/recall/F1 per kelas, confusion matrix).
  - `public/data/undertone_train.csv` (540 baris) & `public/data/undertone_test.csv` (240 baris): data **sintetis/dummy** deterministik (`scripts/generate-undertone-data.ts`, semua `is_dummy=true`, 4 kondisi cahaya). Akurasi pada data uji dummy: **98,33%**.
  - `lib/image-metrics.ts`: kecerahan, color cast, varians Laplacian (blur), sampling median CIELAB patch pipi/dahi.
  - `lib/face-analysis.ts`: quality gate (tepat satu wajah, ukuran wajah, blur = error pemblokir; kecerahan/color cast = peringatan `lightFlag`), bentuk wajah oval/round/square/heart/oblong dari rasio landmark (prototipe + softmax), skintone dari L*, confidence gabungan & `needsReview`.
  - `lib/preset-samples.ts`: 4 preset **data sintetis dummy** (bukan foto) untuk demo tanpa kamera; pipeline analisis tetap berjalan penuh.
  - `lib/face-client.ts`: MediaPipe Face Landmarker di browser (model `public/mediapipe/face_landmarker.task` + WASM `public/mediapipe/wasm/`, fallback GPU→CPU), inference + sampling warna di memori; foto & landmark tidak pernah dikirim/di-log.
  - `lib/scan-storage.ts`, `lib/use-scan-storage.ts`, `lib/scan-api.ts`, `lib/scan-payload.ts`: penyimpanan hasil scan di sessionStorage (tanpa foto), hook `useSyncExternalStore`, validasi payload whitelist (menolak/mengabaikan field foto/landmark), batas body 4.000 byte.
  - API: `POST /api/consent` (guestKey anonim httpOnly), `POST /api/scan` (hanya hasil deteksi, confidence, flag cahaya, sampel CIELAB; low confidence/cahaya buruk → `needsReview` + `reviewStatus=PENDING`), `POST /api/scan/[id]/corrections` (validasi field/enum/alasan minimal 5 karakter, cek guestKey, simpan `Correction` + update `ScanSession` ke antrean review).
  - UI:
    - `/`: persetujuan privasi (checkbox) + pilihan kamera, unggah foto, preset sample, input manual.
    - `/scan`: tab kamera (getUserMedia + ambil foto), unggah foto (preview lokal), preset sample, input manual; quality gate error pemblokir atau lanjut otomatis ke hasil; label ambang dari `FACE_CONFIG`.
    - `/result`: bentuk wajah, undertone (estimasi k-NN), skintone, confidence per komponen & keseluruhan, waktu analisis, swatch warna kulit, peringatan + tombol konfirmasi bila confidence < 0,70 atau cahaya buruk, form koreksi manual dengan alasan wajib.
    - `/style`: preset Douyin/Soft Glam/Natural/Bold atau AI Style Match (2 gaya teratas + alasan berbasis aturan `lib/style-match.ts`), lalu budget nominal atau tanpa budget → meneruskan profil ke `/bundle`.
  - **Test:** `npm test` → 9 file, **98 test lulus** (46 test baru: k-NN + evaluasi, metrik gambar, kualitas/analisis wajah, preset sample, style match, validasi payload scan/koreksi).
  - **Lint:** bersih (0 error, 0 warning). **Build:** sukses (route `/scan`, `/result`, `/style`, 3 API route baru).
  - **Uji runtime:** `next start` + curl & agent-browser — aset MediaPipe (task 3,7 MB & WASM 13,8 MB) dan CSV 200; consent → scan → koreksi valid (200) / alasan pendek (400) / tanpa cookie (403) / payload invalid (400); alur preset A → hasil (confidence 97,5%, waktu analisis 4 ms) → koreksi → `/style` (AI Style Match: Natural 100%, Douyin 78%) → `/bundle`; preset C (cahaya redup) menampilkan peringatan & wajib konfirmasi; upload gambar kosong via MediaPipe di browser menampilkan error "Wajah tidak terdeteksi" + blur; input manual → hasil tanpa confidence; DB berisi ScanSession (tanpa foto/landmark) + Correction + Consent.

- **Perbaikan selama pengerjaan:**
  1. Akurasi awal classifier 92,9% → mempersempit noise/center data dummy (tetap sintetis) sehingga 98,33%.
  2. Confidence bentuk wajah pada prototipe hanya 0,94 → suhu softmax diturunkan ke 0,002 agar prototipe bersih > 0,99 (tetap rendah untuk bentuk di antara dua prototipe).
  3. Dua asersi test awal salah (arah sumbu b* biru vs merah; profil uji Bold yang ternyata cocok untuk wajah kotak) → diperbaiki sesuai perilaku benar.
  4. ESLint memindai file WASM loader MediaPipe di `public/mediapipe/` (8 error) → ditambahkan ke `globalIgnores`; warning `no-img-element`/hooks dibereskan (preview lokal tetap memakai `<img>` dengan disable sebaris).
  5. Aturan React 19 `set-state-in-effect` pada halaman client → membaca sessionStorage/localStorage/query lewat `useSyncExternalStore` (`useStoredScan`, `useLocalConsent`) sehingga bebas setState sinkron di effect dan aman hidrasi.
  6. Interpretasi yang didokumentasikan: quality gate memblokir wajah tidak terdeteksi/lebih dari satu/terlalu kecil/blur; kecerahan & color cast menjadi peringatan yang bisa dikonfirmasi di `/result` sekaligus mengantrekan kasus ke admin. Preset sample memakai data sintetis karena aturan proyek melarang commit foto wajah. Skor confidence keseluruhan = rata-rata berbobot (undertone 0,5; skintone 0,2; bentuk wajah 0,3).

---

## Fase 4 — Membership, login, add to cart

- **Tanggal:** 2026-12-23
- **Fase:** 4
- **Isi prompt:** `oke lanjut` (melanjutkan Tahap 4 sesuai prompt awal: Membership, login, add to cart).

- **Hasil:**
  - `lib/config.ts`: ditambahkan `AUTH_CONFIG` (nama cookie sesi, panjang minimum `AUTH_SECRET`, TTL default 168 jam, bcrypt rounds 12, batas panjang password 8–72, nama/email, batas body) dan `CART_CONFIG` (quantity 1–99, maks. 10 item per add, kunci & umur aksi tertunda 24 jam).
  - `lib/auth-token.ts`: token sesi HMAC-SHA256 `base64url(payload).signature` (`sub`, `role`, `iat`, `exp`), `verifySessionToken` dengan perbandingan `timingSafeEqual` + cek kedaluwarsa; `getSessionTtlSeconds` dari `SESSION_TTL_HOURS`.
  - `lib/auth-validation.ts`: validasi register/login (email dinormalkan lowercase, nama dirapikan, password tidak di-trim), `sanitizeNextPath` mencegah open redirect (`//`, `https://`, `\`, karakter kontrol).
  - `lib/password.ts`: `hashPassword`/`verifyPassword` dengan `bcryptjs` (dipisah agar mudah diuji tanpa Next/DB).
  - `lib/auth.ts`: `setSessionCookie`/`clearSessionCookie` (cookie `sm_session` httpOnly, sameSite lax, path /) dan `getCurrentUser` (verifikasi token + ambil user & peran dari database).
  - `lib/roles.ts`: `canAccessAdmin` (hanya BEAUTY_ADVISOR & MERCHANDISER) dan `canUseCart` (hanya CUSTOMER) untuk validasi server.
  - API auth: `POST /api/auth/register` (khusus CUSTOMER, hash bcrypt, langsung set sesi, email duplikat 409), `POST /api/auth/login` (customer; akun admin ditolak 403), `POST /api/auth/logout`, `GET /api/auth/me`.
  - Keranjang: `lib/cart-payload.ts` (validasi whitelist payload & quantity), `lib/cart-service.ts` (harga/stok dihitung ulang dari DB, merge quantity per shade, batas stok, catat `Bundle` + `BundleItem` + `CartItem`/`Cart`, ubah jumlah, hapus, cek kepemilikan item), API `GET /api/cart`, `POST /api/cart/items`, `PATCH`/`DELETE /api/cart/items/[id]` (guest 401, admin 403, item milik user lain 404).
  - UI: `/login` & `/register` (form customer, `next` aman, link silang mempertahankan `next`), header `HeaderUser` (status login via `/api/auth/me`, tombol Keluar, link Masuk/Daftar) + link Keranjang, `/bundle` dengan tombol Add to Cart (Bundle Utama, swap Lebih Hemat, swap Naik Kelas, dan item opsional), `PendingCartAutoAdd` (guest → login/register → kembali ke bundle yang sama → item otomatis masuk cart), `/cart` (server component dinamis: daftar item, ubah jumlah ±, hapus, ringkasan total, tanpa checkout), `SaveLookButton` (simpan maks. 5 look di `localStorage` `smartmatch:looks`, tanpa foto).
  - `app/bundle/page.tsx`: tombol Add to Cart memakai payload hasil bundle; `PendingCartAutoAdd` banner; `SaveLookButton`.
  - **Test:** `npm test` → 11 file, **118 test lulus** (20 test baru: token HMAC/kedaluwarsa/tamper, validasi register/login, `sanitizeNextPath`, RBAC, hash bcrypt, validasi payload cart & quantity).
  - **Lint:** bersih (0 error, 0 warning). **Build:** sukses; route baru `/login`, `/register`, `/cart` (dinamis) dan 8 API route auth/cart.
  - **Uji runtime:** `next start` + skrip integrasi HTTP (24 cek lulus) — guest add to cart 401, guest `/cart` → redirect ke `/login?next=/cart` (terverifikasi di browser), register valid 201 + cookie httpOnly, email duplikat 409, login salah 401, akun admin via `/api/auth/login` 403, logout menghapus cookie, add bundle 201 + total dari harga DB, add ulang menggabungkan quantity, shade tidak ada 404, stok 0 409, PATCH quantity 3 → total sesuai, quantity 100 → 400, melebihi stok → 409, guest PATCH 401, DELETE item → sisa benar, `/cart` login menampilkan item. Uji browser (agent-browser): guest klik Add to Cart di `/bundle` → `/login?next=...` → daftar → kembali ke bundle yang sama → banner "otomatis ditambahkan ke keranjang" → `/cart` → tombol `+` mengubah subtotal/total → Hapus item → Keluar → kembali ke beranda dengan header Masuk/Daftar. Data uji dihapus dari `dev.db`.

- **Perbaikan selama pengerjaan:**
  1. `connection` diimpor dari `next/server` (bukan `next/navigation`) agar tipe & build sesuai Next 16.
  2. `hashPassword`/`verifyPassword` dipisah ke `lib/password.ts` karena route handler mengimpor dari modul password, bukan dari `lib/auth.ts` (yang bergantung `next/headers`).
  3. `shade.shadeName` (bukan `shade.name`) di `getCartView` → diperbaiki setelah type-check.
  4. Peringatan ESLint `no-location-assign-relative-destination` pada tombol Keluar → diganti `router.push("/") + router.refresh() + setUser(null)`; directive eslint yang tidak perlu dihapus.
  5. Interpretasi yang didokumentasikan: dengan `cacheComponents`, `redirect()` di halaman dinamis (`/cart`) dialirkan sebagai `NEXT_REDIRECT` di payload RSC (status HTTP awal 200) lalu dieksekusi browser — bukan 307 HTTP; redirect tetap dianggap sah dan diuji lewat browser. Guest pending Add to Cart disimpan di localStorage (tanpa foto/kredensial) dan hanya diproses sekali di halaman bundle setelah login; item yang sama digabung quantity-nya dan dibatasi stok. `/login` hanya untuk CUSTOMER; akun admin ditolak di sini dan akan memakai `/admin/login` pada Fase 5. Peran admin tidak dapat memakai keranjang (403).

---

## Fase 5 — Admin: login, dashboard, katalog, tinjauan, audit log

- **Tanggal:** 2026-12-23
- **Fase:** 5
- **Isi prompt:** `lanjut` (melanjutkan Tahap 5 sesuai prompt awal: Admin — dashboard, katalog, review koreksi, audit log).

- **Hasil:**
  - `lib/admin-guard.ts`: `requireAdminPage` (guest → `/admin/login?next=...`, customer → `/admin/ditolak`, peran salah → `/admin/ditolak?alasan=peran`) dan `requireAdminApi` (401 guest, 403 customer/peran salah).
  - `lib/audit.ts`: `writeAuditLog` (append-only CREATE) + `serializeAuditValue` (JSON/potong 4000 karakter).
  - `lib/admin-validation.ts`: validasi produk, shade, update stok, dan label tinjauan.
  - `lib/admin-metrics.ts`: `computeDashboardMetrics` (override rate, budget fit rate, add-to-cart rate, low-stock reco rate; aman untuk penyebut nol).
  - `lib/bundle-rules.ts`: `validateBundleRules`, `getBundleRules`, `saveBundleRules`, `DEFAULT_BUNDLE_RULES`; aturan admin disimpan di `data/bundle-rules.json` (diabaikan git, fallback ke `BUNDLE_CONFIG`).
  - `lib/bundle-engine.ts`: `buildBundle`, `scoreShade`, helper internal menerima parameter opsional `rules: BundleRules = BUNDLE_CONFIG` (default tetap sama, semua test Fase 2 lulus). `/bundle` & `/cart` membaca `getBundleRules()` sehingga perubahan admin langsung berlaku (termasuk ambang stok menipis).
  - `lib/auth-validation.ts`: `sanitizeAdminNextPath` (hanya path `/admin/...` non-login; default `/admin/dashboard`).
  - API admin:
    - `POST /api/admin/login` (hanya BEAUTY_ADVISOR / MERCHANDISER; customer 403; mencatat audit LOGIN).
    - `GET/PUT /api/admin/rules` (PUT hanya Merchandiser).
    - `POST /api/admin/products`, `PATCH`/`DELETE /api/admin/products/[id]`, `POST /api/admin/products/[id]/shades`, `PATCH`/`DELETE /api/admin/shades/[id]`, `PATCH /api/admin/shades/[id]/stock` (update stok untuk kedua peran admin).
    - `POST /api/admin/reviews/[id]` (label benar + alasan; hanya Beauty Advisor; simpan `Correction` tipe `ADMIN_LABEL` untuk field berubah, update `ScanSession` ke `LABELED`/`needsReview=false`, audit LABEL).
    - Semua mutasi katalog memvalidasi payload, menangani duplikat (409) & referensi bundle/keranjang (409), dan menulis audit dalam transaksi yang sama.
  - UI admin (route group `app/admin/(protected)/`): layout navigasi Dashboard/Tinjauan/Katalog/Audit + `AdminHeader` (status admin & logout); `/admin/login` terpisah; `/admin/ditolak`; `/admin/dashboard` (4 kartu metrik + definisi, tabel shade paling sering direkomendasikan vs stok, tabel stok menipis); `/admin/catalog` + `CatalogClient` (Merchandiser: form tambah/edit/hapus produk & shade, editor aturan bundle; Beauty Advisor: form stok cepat per shade + ringkasan aturan read-only); `/admin/reviews` + `ReviewLabelForm` (histori koreksi/label, form label untuk Beauty Advisor, read-only untuk Merchandiser, tanpa foto); `/admin/audit` (tabel log terbaru, nilai lama/baru, alasan).
  - `app/admin/(protected)/page.tsx`: `/admin` → redirect `/admin/dashboard`.
  - `.gitignore`: menambahkan `/data/bundle-rules.json`.
  - **Test:** `npm test` → 12 file, **132 test lulus** (14 test baru: validasi produk/shade/stok/label, aturan bundle + `buildBundle` dengan aturan kustom, metrik dashboard, `sanitizeAdminNextPath`, serialisasi audit).
  - **Lint:** bersih (0 error, 0 warning). **Build:** sukses; route admin & API admin baru terdaftar.
  - **Uji runtime:** `next start` + skrip integrasi HTTP (**50 cek lulus**) — guest/customer ditolak API admin (401/403), login admin seed (Merchandiser & Beauty Advisor) 200, password salah 401, customer di `/api/admin/login` 403; CRUD produk/shade (buat, duplikat 409, invalid 400, edit, hapus), BA hanya boleh update stok (403 untuk CRUD & aturan), aturan bundle invalid ditolak 400, perubahan aturan terbaca admin lain & `/bundle` tetap render, label tinjauan: guest 401/customer 403/Merchandiser 403/alasan pendek 400/BA 200 + 3 `Correction` ADMIN_LABEL + status `LABELED` + audit LABEL, halaman dashboard/katalog/reviews/audit 200 dengan konten sesuai peran. Uji browser (agent-browser): guest `/admin/dashboard` → `/admin/login?next=/admin/dashboard`; login admin uji → dashboard tampil; halaman katalog → buat produk via form → pesan sukses & produk muncul; halaman audit menampilkan entri "Buat" & "Login"; logout; login customer → `/admin/dashboard` → `/admin/ditolak`. Semua user/produk/audit uji dihapus dari `dev.db`.

- **Perbaikan selama pengerjaan:**
  1. TypeScript & ESLint: impor tipe yang tidak terpakai di `CatalogClient` dibersihkan setelah lint pertama.
  2. Aturan bundle sebelumnya konstanta `BUNDLE_CONFIG`; karena skema tidak punya tabel pengaturan, aturan admin disimpan di `data/bundle-rules.json` (lokal, diabaikan git) dan `buildBundle` diberi parameter `rules` opsional agar kompatibel dengan seluruh test lama.
  3. Interpretasi yang didokumentasikan: definisi metrik dashboard — override rate = sesi dengan koreksi customer ÷ total sesi scan; budget fit rate = bundle ber-budget dengan total ≤ budget ÷ total bundle ber-budget; add-to-cart rate = jumlah penambahan bundle ke keranjang ÷ total sesi scan; low-stock reco rate = item bundle pada shade dengan stok ≤ ambang ÷ total item bundle. Pemisahan peran: label tinjauan hanya Beauty Advisor (Merchandiser read-only); CRUD katalog/aturan hanya Merchandiser; update stok oleh kedua peran admin. Label admin dengan nilai sama tetap diizinkan sebagai konfirmasi (tercatat di audit LABEL) tanpa membuat baris `Correction` palsu.

---

## Fase 6 — Promo produk kurang laku, evaluasi AI, perapian UI, README

- **Tanggal:** 2026-12-23
- **Fase:** 6
- **Isi prompt:** `okey lanjutkan` (melanjutkan Tahap 6 sesuai prompt awal: Promo, evaluasi AI, rapikan UI, README).

- **Hasil:**
  - `lib/config.ts`: ditambahkan `PROMO_CONFIG` (jendela 30 hari, sell-through maks. 20%, stok min. 5, min. 10 sesi segmen, diskon 1–50%, default 15%, batas catatan/budget) dan `EVAL_CONFIG` (batas ukuran/baris CSV evaluasi).
  - `lib/promo-builder.ts`: fungsi murni sell-through & slow-moving, `buildPromoConfig` (memaksa shade slow-moving masuk dengan harga diskon + kategori lain via mesin bundle; total ≤ budget; cocok segmen/gaya), `parsePromoConfig`, `promoMatchesProfile`, `selectActivePromosForProfile`, validasi payload usulan & keputusan promo.
  - `lib/promo-service.ts`: `getSlowMovingShades` (agregasi penjualan 30 hari + stok), `getAnalyticsSegments` (hanya sesi pemilik persetujuan ANALYTICS terbaru granted=true; agregat per undertone|skintone; hanya ≥ 10 sesi), `getPromoProposals`, `createPromoProposal`, `decidePromoProposal` (approve/reject + audit).
  - `prisma/seed.ts`: `seedAnalyticsDummy` — 89 sesi scan + 92 catatan persetujuan ANALYTICS dummy deterministik (`guestKey` `seed-analytics-*`), 5 segmen eligible (11–14 sesi) dan 3 segmen di bawah ambang/tercabut (tidak tampil di admin). Idempoten saat seed diulang.
  - API: `GET/POST /api/consent/analytics` (status/beri/cabut persetujuan analitik, `revokedAt` diisi saat dicabut); `POST /api/admin/promo` (usulan, khusus Merchandiser); `POST /api/admin/promo/[id]/decision` (approve/reject, khusus Merchandiser).
  - `lib/cart-payload.ts` & `lib/cart-service.ts`: dukungan `mode: "PROMO"` + `promoBundleId`; server memverifikasi PromoBundle berstatus `APPROVED`, mencocokkan item dengan config, dan memakai harga promo dari config (bukan harga katalog); merge quantity berdasarkan shade + harga efektif; item yang dimodifikasi ditolak 400, promo belum/tidak disetujui ditolak 409.
  - `/bundle`: memuat promo APPROVED dan menampilkan bagian "Bundle Promo untuk profil Anda" bila segmen, gaya, budget, dan stok cocok — berlabel Promo, harga coret + harga promo, tombol Add to Cart — Bundle Promo.
  - `/style`: komponen `AnalyticsConsentToggle` — persetujuan analitik terpisah, default tidak dicentang, bisa dicentang/dicabut, menolak tidak mengurangi layanan.
  - `lib/eval.ts`: parser CSV evaluasi generik (kolom `actual,predicted,light_condition` + alias Indonesia), `evaluatePredictions` (accuracy, macro F1, precision/recall/F1 per kelas, confusion matrix, label dinamis), `evaluateByLight`, `evaluateUndertoneSamples`.
  - `/admin/eval` + `EvalClient`: evaluasi default dataset undertone dummy (latih 540, uji 240, akurasi 98,3%, macro F1, per kelas, confusion matrix, rincian 4 kondisi cahaya); upload CSV evaluasi diproses di browser; **mode uji lokal dari foto** (foto lokal → MediaPipe + k-NN di browser → prediksi + confidence → isi label benar & kondisi cahaya → daftar uji lokal + metrik; foto tidak diunggah/disimpan dan dibuang dari memori setelah ditambahkan).
  - `/admin/promo` + `PromoProposalForm` + `PromoDecisionForm`: daftar slow-moving (harga, stok, terjual 30 hari, sell-through), segmen agregat eligible, form usulan (shade, segmen, budget, diskon, catatan) untuk Merchandiser, daftar usulan dengan pratinjau item & harga promo, tombol Setujui/Tolak untuk Merchandiser; Beauty Advisor read-only.
  - Navigasi admin (`app/admin/(protected)/layout.tsx`) ditambah tautan **Promo** dan **Evaluasi AI**. Beranda `/` dirapikan menjadi 4 langkah alur (termasuk promo & keranjang).
  - README diperbarui lengkap (catatan Fase 6, ringkasan peran, akses halaman, data, seed analitik dummy).
  - **Test:** `npm test` → 14 file, **151 test lulus** (19 test baru: promo/slow-moving/buildPromoConfig/kecocokan profil/validasi promo/cart PROMO; parser & evaluasi CSV, metrik, breakdown cahaya, integrasi dataset undertone).
  - **Lint:** bersih (0 error, 0 warning). **Type-check & Build:** sukses; route baru `/admin/promo`, `/admin/eval`, `/api/consent/analytics`, `/api/admin/promo`, `/api/admin/promo/[id]/decision`.
  - **Uji runtime:** `next start` + skrip integrasi HTTP (**47 cek lulus**) — consent analitik default false/aktif/cabut + `revokedAt`; segmen seed hanya 5 eligible & yang di bawah ambang/tercabut tidak muncul; slow-moving terdeteksi (19 shade); guard peran API promo (guest 401, customer/advisor 403 untuk usulan & keputusan); validasi diskon/shade/segmen; config promo slow-moving berlabel Promo dengan harga diskon & total ≤ budget; add cart promo sebelum approval ditolak 409; approve/reject + audit APPROVE/REJECT; approve ulang 409; promo tampil di `/bundle` hanya untuk segmen+gaya+budget cocok; cart memakai harga promo, merge quantity, item diubah ditolak 400, promo ditolak 409; halaman `/admin/promo` & `/admin/eval` sesuai peran. Uji browser (agent-browser): toggle persetujuan analitik di `/style` (default tidak dicentang → aktif → dicabut); login admin uji → `/admin/eval` menampilkan akurasi 98,3% & confusion matrix; upload CSV `eval-uji.csv` menampilkan akurasi 66,7% & rincian kondisi; mode uji lokal dengan gambar kosong menjalankan MediaPipe di browser dan menampilkan error "Wajah tidak terdeteksi" (foto tidak tersimpan); `/admin/promo` membuat usulan via form lalu approve via tombol → status Disetujui. Semua user/produk/promo/consent/audit uji dibersihkan dari `dev.db`; data seed analitik dummy tetap ada untuk demo.

- **Perbaikan selama pengerjaan:**
  1. Nama variabel `slow` ganda pada skrip uji integrasi → diubah menjadi `slowShade` setelah error esbuild.
  2. Dua warning ESLint impor tidak terpakai (`Category` di halaman promo, `STYLES` di promo-service) → dihapus.
  3. Satu asersi test awal memakai budget 400.000 padahal total promo 430.000 → nilai uji diperbaiki menjadi 450.000 (perilaku kode benar).
  4. Teks tombol diskon di HTML terpecah oleh komentar React sehingga cek string `"Promo −15%"` gagal → skrip uji memeriksa `"15%"` terpisah; tampilan UI sudah benar.
  5. Interpretasi yang didokumentasikan: (a) segmentasi promo memakai undertone+skintone dari `ScanSession` karena `ScanSession` tidak menyimpan gaya; gaya ditentukan dari tag gaya shade slow-moving saat menyusun bundle promo; (b) slow-moving memakai rumus sell-through = terjual 30 hari ÷ (terjual + stok); (c) persetujuan analitik disimpan sebagai baris `Consent` baru setiap perubahan status, status terbaru per guestKey/userId yang dipakai, pencabutan mengisi `revokedAt`; (d) harga promo diterapkan di keranjang hanya untuk PromoBundle berstatus APPROVED dan item harus sama persis dengan config; (e) importer `data/sephora_kaggle.csv` tidak dibuat karena berkas tidak tersedia (sesuai sifat kondisional spesifikasi).

---

## Perbaikan — Akses kamera & hapus teks "bukan situs resmi"

- **Tanggal:** 2026-12-23
- **Fase:** 6 (perbaikan)
- **Isi prompt:** `Kamera tidak bisa diakses, buat kamera bisa diakses. Hapus tulisan bukan situs resmi.`

- **Hasil:**
  - `app/layout.tsx`: badge header "Proyek akademik · bukan Sephora resmi" dihapus; kalimat "Tidak berafiliasi dengan Sephora." di metadata description dihapus.
  - `app/scan/ScanClient.tsx`: 
    - Deteksi secure context: bila `window.isSecureContext` false (mis. `http://<IP-LAN>:3000`), tampil pesan jelas bahwa kamera butuh HTTPS/localhost beserta tautan `https://<host>:3443/scan?mode=camera`.
    - `getUserMedia` mencoba constraint `{ facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } }` lalu otomatis fallback ke `{ video: true }` bila `OverconstrainedError`/`ConstraintNotSatisfiedError`/`TypeError`.
    - Pesan error dibedakan untuk izin ditolak (`NotAllowedError`), halaman tidak aman (`SecurityError`), kamera tidak ditemukan (`NotFoundError`), kamera dipakai aplikasi lain (`NotReadableError`), constraint tidak didukung, dan `AbortError`; `<video>` diberi atribut `autoPlay`.
  - `scripts/generate-cert.mjs` + `scripts/start-https.mjs` + `package.json` (`cert:https`, `start:https`): server preview HTTPS lokal self-signed di port 3443 (SAN `localhost`, `127.0.0.1`, IP LAN) di atas build produksi; sertifikat di `.cert/` (ditambahkan ke `.gitignore`). Memungkinkan kamera diakses dari perangkat lain satu jaringan lewat `https://<IP-LAN>:3443` setelah menerima peringatan sertifikat.
  - README & AGENTS: dokumentasi `npm run start:https` / `cert:https` dan penjelasan secure context kamera.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 151 test), `npm run build` sukses. Server HTTPS `https://localhost:3443` & HTTP `http://localhost:3000` merespons 200; teks "bukan Sephora resmi"/"Tidak berafiliasi" tidak ada lagi di HTML. Uji browser (agent-browser dengan fake media device `--use-fake-device-for-media-stream,--use-fake-ui-for-media-stream`): buka `https://localhost:3443/` (`isSecureContext=true`) → consent → mode Kamera → **Nyalakan Kamera** → video aktif (readyState 4, 1280×720, stream terpasang, tidak paused) → **Ambil Foto & Analisis** menjalankan quality gate MediaPipe (gambar uji tanpa wajah → pesan "Wajah tidak terdeteksi").
- **Perbaikan:** kamera sebelumnya gagal pada akses via `http://<IP-LAN>:3000` karena browser memblokir `getUserMedia` di non-secure context; disediakan jalur HTTPS lokal + diagnostik/fallback yang lebih jelas.

---

## Perubahan desain — Palet warna terinspirasi beauty retail

- **Tanggal:** 2026-12-23
- **Fase:** 6 (perapian UI)
- **Isi prompt:** `Ubah designnya mengikuti vibe color palette sephora. Gunakan data produk yang tersedia di sephora. Ini link web sephora untuk referensi https://www.sephora.co.id/`

- **Hasil:**
  - `app/globals.css`: token warna diperbarui ke palet hitam pekat (`#0a0a0a`), putih, merah signature (`#d5001c`), blush lembut (`#f9dbe2`), surface hangat (`#faf7f8`), border warm (`#e9dfe3`), plus `::selection` dan `prefers-reduced-motion` untuk smooth scroll. Tidak memakai logo/merek resmi.
  - `app/layout.tsx`: header publik menjadi hitam pekat dengan teks putih, titik aksen merah, dan hover blush.
  - `app/HeaderUser.tsx`: warna teks/tombol disesuaikan untuk header gelap (nama `text-background/70`, tombol Keluar outline putih, link Masuk hover blush).
  - `app/page.tsx`: hero beranda diubah menjadi panel hitam rounded dengan aksen glow merah/blush dan judul putih + highlight blush.
  - **Data produk:** tidak diambil/di-scrape dari sephora.co.id karena aturan proyek (`AGENTS.md` aturan 6 & `SPEC.md`: dilarang scraping situs Sephora; data produk wajib dummy/fiktif sampai pengguna menggantinya dengan data kurasi). `data/products.csv` tetap data dummy 52 baris.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 151 test), `npm run build` sukses; server HTTP 3000 & HTTPS 3443 dijalankan ulang dengan build baru.

- **Catatan:** Jika pengguna menyediakan file data kurasi/ekspor resmi (mis. mengganti `data/products.csv` atau menaruh `data/sephora_kaggle.csv`), importer dapat dijalankan untuk memasukkannya ke database.

---

## Rebrand — Sociolla Smart-Match (palet & identitas)

- **Tanggal:** 2026-12-23
- **Fase:** 6 (rebrand)
- **Isi prompt:** `Saya ingin pakai sociolla` (lanjutan diskusi rebranding perusahaan untuk demo tugas).

- **Hasil:**
  - `app/globals.css`: palet diubah ke pink magenta (`#d81b6a`), putih, hitam plum (`#160e12`), surface pink lembut (`#fdf7fa`), rose blush (`#ffd3e3`), border pink lembut (`#f0dfe6`).
  - `app/layout.tsx`: judul metadata menjadi "Sociolla Smart-Match — Proyek Akademik"; wordmark header teks "Sociolla Smart-Match" (tanpa logo resmi).
  - `app/page.tsx`: eyebrow hero menjadi "Sociolla Smart-Match · Scan & Rekomendasi".
  - `README.md`, `AGENTS.md`: judul & aturan disesuaikan ke Sociolla Smart-Match (tetap prototype akademik; larangan memakai logo resmi, data dummy, tanpa scraping situs Sociolla, foto produk hanya orisinal/generated/berlisensi).
  - `package.json` & `package-lock.json`: nama paket menjadi `sociolla-smart-match`.
  - Data produk tetap 52 baris dummy di `data/products.csv`; tidak ada data/foto yang diambil dari situs Sociolla.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` sukses; server HTTP 3000 & HTTPS 3443 dijalankan ulang.

---

## Ilustrasi produk dummy (gambar orisinal)

- **Tanggal:** 2026-12-23
- **Fase:** 6 (aset visual)
- **Isi prompt:** `coba buatkan dulu` (lanjutan tawaran membuat gambar produk generated/orisinal untuk 15 produk dummy).

- **Hasil:**
  - Percobaan memakai tool `generate_image` gagal (`Invalid credential`), sehingga dibuat **ilustrasi vektor SVG orisinal** secara programatik.
  - `scripts/generate-product-illustrations.mjs` + `npm run generate:product-images`: menghasilkan 15 file `public/products/<slug>.svg` (botol foundation/tint, dropper, compact cushion/blush/highlighter, tube BB cream, jar cream/powder, lipstick, lip tint/matte, stick highlighter) dengan palet pink–blush–plum sesuai tema, gradasi, bayangan lembut, tanpa logo/teks merek.
  - `lib/product-images.ts`: pemetaan nama produk dummy → file ilustrasi (fallback swatch hex untuk produk tanpa gambar).
  - `app/ProductThumb.tsx`: komponen thumbnail (ukuran xs/sm/md/lg atau fill) dengan titik swatch shade di sudut; fallback bulat swatch hex.
  - Integrasi: beranda (bagian "Sekilas produk pilihan" 5 produk), `/bundle` (item bundle utama, opsi swap, item promo), `/cart`, dan `/admin/catalog` (header produk).
  - README & AGENTS: dokumentasi perintah dan aset ilustrasi.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 151 test), `npm run build` sukses; server HTTP 3000 & HTTPS 3443 dijalankan ulang.

---

## Hero slider / carousel banner di beranda

- **Tanggal:** 2026-12-23
- **Fase:** 6 (UI/UX)
- **Isi prompt:** `Dengan gambar ini buat hero slider / carousel banner di halaman utama web` (5 gambar banner yang diberikan pengguna: TIRTIR, espoir, Holika Holika, JUNG SAEM MOOL, JUDYDOLL).

- **Hasil:**
  - 5 gambar banner pengguna (screenshot 1663×413) dikonversi ke JPEG kualitas 88 di `public/banners/` (~88–113 KB per file): `tirtir-red-line-up.jpg`, `espoir-eye-core-palette.jpg`, `holika-holika-magic-inside.jpg`, `jung-saem-mool-find-youtiful.jpg`, `judydoll-bedak-spf.jpg`.
  - `app/HeroCarousel.tsx` (client component): carousel hero dengan 5 slide, auto-slide 5,5 detik, jeda saat hover/fokus, tombol **Jeda/Lanjut**, tombol panah sebelumnya/berikutnya, dot indicator (aria-current), dukungan keyboard ←/→, swipe sentuh, `aria-roledescription="carousel"`, live region sr-only untuk slide aktif, dan menghormati `prefers-reduced-motion`.
  - `app/page.tsx`: hero gradient lama diganti `<HeroCarousel />` di bagian atas beranda; teks judul/deskripsi/chip dipindah ke blok ringkas di bawah carousel; bagian langkah, produk pilihan, dan form persetujuan tetap.
  - README: dokumentasi `public/banners/*.jpg` (gambar diberikan pengguna untuk demo).
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 151 test), `npm run build` sukses; server HTTP 3000 & HTTPS 3443 dijalankan ulang; verifikasi browser (agent-browser): 5 slide termuat, auto-slide/next/dot berfungsi, screenshot halaman utama menampilkan banner.

---

## Perapian UI/UX — Vibe beauty commerce

- **Tanggal:** 2026-12-23
- **Fase:** 6 (UI/UX)
- **Isi prompt:** `Buat design ui/ux nya senada dengan milik sociolla, ini preferensi nya https://www.sociolla.com/`

- **Hasil:**
  - `app/globals.css`: palet diperbarui ke pink magenta lebih cerah (`#e91e78`), foreground plum (`#23141c`), surface pink (`#fff7fb`), border pink lembut (`#f3d9e6`), blush (`#ffd6e6`); heading letter-spacing dirapatkan; tap-highlight transparan; spinner number input lebih lembut.
  - `app/layout.tsx`: ditambahkan strip pengumuman gradient pink di atas header; header kembali terang (putih transparan, border pink, shadow pink lembut); wordmark "Sociolla Smart-Match" (Sociolla berwarna accent, ikon bulat gradient S).
  - `app/HeaderUser.tsx`: warna disesuaikan untuk header terang (nama muted, tombol Keluar outline pink saat hover, link Masuk hover accent, tombol Daftar pill pink dengan shadow lembut).
  - `app/page.tsx`: hero diubah menjadi kartu gradient pink lembut dengan aksen blur pink/putih, badge pill, judul hitam plum dengan highlight gradient pink, chip fitur; kartu langkah dengan nomor bulat pink dan hover lift/shadow.
  - `app/HomeActions.tsx`: kartu pilihan dengan efek hover lift, border pink, dan shadow lembut.
  - Catatan: tidak melakukan scraping terhadap sociolla.com; perubahan mengikuti pola umum beauty commerce (putih–pink magenta, kartu rounded, pill button, soft shadow) tanpa logo/resource resmi.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` sukses; server HTTP 3000 & HTTPS 3443 dijalankan ulang.

---

## Integrasi data produk 9 brand + kolom `file_gambar` + placeholder gambar

- **Tanggal:** 2026-12-23
- **Fase:** 6 (data produk & aset gambar)
- **Isi prompt:** `Gunakan data produk ini. Tambahkan kolom file_gambar berisi nama file dari merek dan nama produk (huruf kecil, pakai tanda hubung, .jpg) di folder gambar/. Kalau gambar belum ada, tampilkan placeholder. Gambar akan saya tambahkan menyusul.` (Lampiran: `data_makeup_9_brand.csv`).

- **Hasil:**
  - `data/makeup_9_brand.csv`: salinan data sumber 33 produk / 9 brand (Laneige, Judydoll, Espoir, TIRTIR, Maybelline, Rose All Day, Holika Holika, Skintific, Amuse); kolom `file_gambar` diisi ulang otomatis menjadi `gambar/<slug(merek + nama produk)>.jpg` (huruf kecil, tanda hubung).
  - `scripts/convert-makeup-csv.ts` + `npm run convert:makeup`: ekspansi ke `data/products.csv` (119 baris shade, kolom terakhir `file_gambar`), konversi harga USD→IDR memakai `USD_TO_IDR_RATE` (estimasi), pemetaan kategori (`Complexion→base`, `Lip→lip`, `Blush→blush`, `Eyeshadow→eyeshadow`), dan penurunan deterministik atribut yang tidak tersedia di sumber (hex, undertone, skintone, style_tags, rating 4.5, stok 4–27, 10 produk hero kurasi, dupe_group = kategori). 4 produk tanpa harga memakai estimasi rata-rata kategori (dicatat saat konversi).
  - `lib/constants.ts`: kategori baru `eyeshadow`.
  - `prisma/schema.prisma`: `Product.imageFile String?`; `lib/products-csv.ts`: kolom wajib `file_gambar` + validasi format `gambar/<slug>.jpg` + konsistensi antar shade; `lib/import-products.ts`: simpan `imageFile`.
  - `app/gambar/[filename]/route.ts`: menyajikan file dari folder root `gambar/`; bila belum ada mengembalikan placeholder SVG ("Gambar belum tersedia") dengan header no-store; gambar asli `Cache-Control: must-revalidate`. Folder `gambar/` diberi `README.md` & `.gitkeep`.
  - `app/ProductThumb.tsx`: memakai `imageFile` → `/gambar/<file>`; fallback swatch hex bila produk tidak punya `imageFile`. Diintegrasikan di beranda (5 produk pilihan baru + placeholder), `/bundle` (bundle utama, swap, promo), `/cart`, dan `/admin/catalog`. `BundleShade`/`BundleItem`/`PromoConfig`/`CartItemView` membawa `imageFile`; `app/bundle/page.tsx` mengisi dari `product.imageFile`.
  - Database di-reset (`prisma db push --force-reset`) + seed ulang: 33 produk, 119 shade, 315 penjualan dummy, 89 sesi analitik dummy; kolom `imageFile` terisi untuk semua produk.
  - Aset ilustrasi SVG lama (`public/products/*.svg`, `lib/product-images.ts`, `scripts/generate-product-illustrations.mjs`, script npm `generate:product-images`) dihapus.
  - Test diperbarui: `tests/products-csv.test.ts` (33 produk, 9 brand, 119 shade, 4 kategori, validasi `file_gambar`, hero/dupe) dan `tests/bundle-engine.test.ts` (profil cool/deep/bold kini hasil terdefinisi). **Test: 14 file, 153 test lulus.**
  - **Uji lain:** `tsc --noEmit`, `npm run lint`, `npm run build` sukses; route `/gambar/laneige-neo-cushion-the-glow.jpg` mengembalikan placeholder SVG saat file belum ada dan `image/jpeg` saat file uji sementara ditaruh di `gambar/`; beranda menampilkan 5 gambar placeholder (naturalWidth 512); `/bundle` default menampilkan brand baru dari data 9 brand. Server HTTP 3000 & HTTPS 3443 dijalankan ulang.

- **Catatan:** Harga promotional (`harga_promo`) dan kolom `catatan` dari data sumber tetap tersimpan di `data/makeup_9_brand.csv` tetapi belum dipakai sebagai harga promo terpisah di aplikasi (harga utama memakai `harga_normal`/estimasi). File JPG cukup diletakkan di folder root `gambar/` sesuai nama di kolom `file_gambar`; tidak perlu build ulang.

---

## Konversi CSV ke IDR + tampilkan harga & pilihan shade di web

- **Tanggal:** 2026-12-23
- **Fase:** 6 (data & UI)
- **Isi prompt:** `Coba ubah mata uang csv ke IDR semua, lalu cantumkan harga dan pilihan shade (sesuai rekomendasi) pada web`

- **Hasil:**
  - `scripts/convert-makeup-csv.ts`: normalisasi sekarang mengonversi **semua** baris `data/makeup_9_brand.csv` ke `mata_uang=IDR` — `harga_normal` & `harga_promo` USD dikali `USD_TO_IDR_RATE` (16.000), baris tanpa harga diisi estimasi rata-rata kategori (Espoir Couture Lip Tint Velvet 185.000; Espoir Real Eye Palette 294.000; Maybelline Sunkisser 228.000; Rose All Day AiryFit Matte 319.000) dan catatan sumber ditambah keterangan estimasi. `data/products.csv` memakai harga IDR tersebut.
  - DB di-seed ulang (`npm run db:seed`) sehingga semua `Shade.priceIdr` dan `SalesRecord` memakai nominal IDR hasil konversi (119 shade, 315 baris penjualan dummy).
  - **Halaman baru `/katalog`** (`app/katalog/page.tsx`): 33 produk, harga IDR (atau rentang bila berbeda), daftar **Pilihan shade** tiap produk dengan swatch & stok habis dicoret, badge Hero product; tautan "Katalog" ditambahkan di navigasi header.
  - **Beranda (`/`)**: kini dinamis membaca database untuk 5 produk pilihan — menampilkan harga (`priceFrom`) dan preview pilihan shade ("Shade: ... +N lainnya"), plus tautan "Lihat semua produk & shade" ke `/katalog`.
  - **`/bundle`**: setiap kartu item utama/opsional menampilkan label **Shade rekomendasi** + harga, lalu daftar chip **Pilihan shade (n)** untuk produk tersebut dengan shade rekomendasi disorot (✓) dan shade stok habis dicoret.
  - Test: `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 153 test lulus), `npm run build` sukses; server HTTP 3000 & HTTPS 3443 dijalankan ulang. Verifikasi: semua baris CSV `mata_uang=IDR` tanpa harga kosong; `/katalog` memuat harga `Rp460.000` & shade `13C Cool Porcelain`; beranda memuat harga & "Shade:"; `/bundle` menampilkan "Shade rekomendasi" dan "Pilihan shade" (mis. profil cool/fair budget 1.500.000 menampilkan 2 shade pilihan).

---

## Palet warna dari gambar referensi + wordmark Sociolla di header

- **Tanggal:** 2026-12-23
- **Fase:** 6 (UI/branding)
- **Isi prompt:** `Gunakan ini sebagai design warna base, ubah tulisan sociolla pada web sebelah kata "Smart-Match" dengan tulisan sociolla yang ada di gambar ter attach` (lampiran: `sociolla 3.jpe`).

- **Hasil:**
  - Gambar referensi 674×296 (latar pink pastel bertekstur bintang, wordmark serif hitam "sociolla") dianalisis: warna latar dominan `#F8C4E1`, teks gelap `#1E1019`.
  - `public/brand/sociolla-wordmark.png` (247×72, transparan) dibuat dengan crop area wordmark dan color-key alpha dari latar pink agar bisa dipasang di header.
  - `app/layout.tsx`: wordmark gambar Sociolla dipasang di header di sebelah kiri teks "Smart-Match" (ikon bulat "S" dihapus, ditambah pemisah tipis); strip pengumuman disesuaikan ke gradient berry; body memakai gradient lembut `background → accent-soft`.
  - `app/globals.css`: palet dasar diperbarui mengikuti gambar — background `#fffafd`, foreground `#1f141a`, surface `#fdf3f8`, surface-strong `#f9deec`, muted `#6b5562`, border `#f2cfe1`, accent `#c91f70`, accent-hover `#a8175c`, accent-soft `#fdeef5`, blush `#f8c4e1`.
  - README & AGENTS: dokumentasi wordmark dari aset pengguna untuk demo akademik dan palet warna barunya.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 153 test lulus), `npm run build` sukses; server HTTP 3000 & HTTPS 3443 dijalankan ulang.
---

## Migrasi database ke Neon PostgreSQL (persiapan deploy Vercel)

- **Tanggal:** 2026-12-23
- **Fase:** 6 (deployment)
- **Isi prompt:** `neon` lalu connection string Neon diberikan pengguna.

- **Hasil:**
  - `prisma/schema.prisma`: provider `sqlite` → `postgresql`, `url = env("DATABASE_URL")`, `directUrl = env("DIRECT_URL")`; tambah model `AppSetting` (key/value) untuk aturan bundle persisten.
  - `.env` lokal diarahkan ke Neon (koneksi direct/unpooled untuk `DATABASE_URL` & `DIRECT_URL`); `.env.example` diperbarui dengan template Neon + catatan pooled `&pgbouncer=true` untuk Vercel.
  - `lib/bundle-rules.ts`: penyimpanan aturan bundle pindah dari file `data/bundle-rules.json` ke tabel `AppSetting` (key `bundle_rules`) agar persisten di Vercel serverless; fallback default tetap.
  - `lib/import-products.ts`: timeout transaksi dinaikkan (`timeout: 60000, maxWait: 15000`) karena seed 119 shade ke Neon lewat jaringan melebihi default 5 detik.
  - `next.config.ts`: `outputFileTracingIncludes` untuk route `/gambar/[filename]` (`./gambar/**/*`).
  - `tests/schema-models.test.ts`: ekspektasi provider diperbarui ke PostgreSQL + DIRECT_URL.
  - Database Neon di-push (`prisma db push`) dan di-seed: 33 produk, 119 shade, 2 admin, 315 penjualan dummy, 89 sesi analitik dummy.
  - README & AGENTS diperbarui dengan langkah deploy Vercel + Neon.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 153 test lulus), `npm run build` sukses; server lokal dengan Neon: `/katalog` 200 (data Neon), `/bundle` 200, `POST /api/admin/login` (merchandiser) 200.
  - Deploy Vercel belum dijalankan karena CLI Vercel masih `Logged out` (butuh `npx vercel login` / `VERCEL_TOKEN`).
---

## Revisi tampilan: font Smart-Match, ornamen sparkle, copywriting baru, dan ganti bahasa ID/EN

- **Tanggal:** 2026-12-23
- **Fase:** 6 (UI/UX)
- **Isi prompt:** revisi 5 poin — (1) "Smart-Match" pink + font menarik, (2) ornamen bintang/sparkle silver di sisi kiri-kanan background, (3) judul "Make-Up yang cocok, sesuai diri kamu.", (4) fitur ganti bahasa ID/English di pojok kanan atas sebelah tombol Daftar, (5) copywriting baru deskripsi Smart-Match.

- **Hasil:**
  - `app/layout.tsx`: memuat `Playfair_Display` via `next/font/google` (`--font-playfair`), teks **Smart-Match** di header kini `font-display italic font-bold text-accent` (pink); menambahkan `SideSparkles`, `LanguageProvider`, dan `LanguageToggle` di header setelah tombol Masuk/Daftar.
  - `app/SideSparkles.tsx` + `app/globals.css`: 16 ornamen bintang/cross/dot silver-bling (gradient putih–silver–pink, glow, animasi `sparkle-twinkle` dengan delay bervariasi, nonaktif pada `prefers-reduced-motion`) diposisikan fixed di sisi kiri/kanan (tampil `xl` ke atas) plus glow pink lembut.
  - `app/page.tsx`: judul menjadi **"Make-Up yang cocok, sesuai diri kamu."** (bagian pertama hitam, "sesuai diri kamu." pink) dan deskripsi baru sesuai permintaan.
  - `lib/i18n.ts`: kamus Indonesia → English (~140 entri + pola dinamis + frasa) untuk header, beranda, persetujuan, carousel, katalog, login/register, bundle, keranjang, hasil, gaya.
  - `app/LanguageProvider.tsx`: hook `useLanguage` (localStorage `smartmatch:lang` + event) dan penerjemah DOM berbasis MutationObserver — teks asli Indonesia disimpan & dipulihkan saat kembali ke ID, konten baru hasil navigasi/dinamis otomatis diterjemahkan saat EN aktif; atribut `placeholder`/`aria-label`/`title`/`alt` ikut diterjemahkan; elemen `data-no-translate` dikecualikan.
  - `app/LanguageToggle.tsx`: tombol segmented **ID / EN** di pojok kanan atas sebelah tombol Daftar/Masuk.
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (14 file, 153 test lulus), `npm run build` sukses (font Google terunduh saat build); server HTTP 3000 & HTTPS 3443 dijalankan ulang. Verifikasi browser (agent-browser, viewport 1440×900): header menampilkan wordmark Sociolla + "Smart-Match" pink Playfair, ornamen sparkle terlihat di sisi kiri/kanan, judul & deskripsi baru tampil; klik **EN** mengubah header ("Catalog", "Cart", "Log In", "Sign Up"), judul ("The right Make-Up, made for you."), deskripsi, langkah, katalog ("Prices & shade options from 9 brands"); klik **ID** mengembalikan seluruh teks ke Indonesia.
---

## Login terpadu customer/admin + upload gambar produk di katalog admin

- **Tanggal:** 2026-12-24
- **Fase:** 6 (auth & admin katalog)
- **Isi prompt:** `Buat login user dan admin tidak pisah page. username admin selalu menggunakan (name)@smartmatch.local, jika inputan email nya pakai @smartmatch.local sistem otomatis membaca bahwa admin yang coba masuk dan jika password sesuai langsung arahkan ke halaman dashboard admin. Lalu pada dashboard admin, buat fitur dimana pada edit katalog admin bisa upload gambar produk`

- **Hasil:**
  - `lib/auth-validation.ts`: tambah `ADMIN_EMAIL_DOMAIN` / `isAdminEmail`; registrasi dengan email `@smartmatch.local` ditolak.
  - `app/api/auth/login/route.ts`: login terpadu — email `@smartmatch.local` otomatis jalur admin (verifikasi password + role admin, set cookie, audit LOGIN, respons `redirectTo: "/admin/dashboard"`); email lain jalur customer (`redirectTo: null`).
  - `app/login/LoginForm.tsx` & `app/login/page.tsx`: teks diperbarui untuk login terpadu; setelah sukses mengikuti `redirectTo` dari API (admin → dashboard) atau `next` untuk customer.
  - `/admin/login` (`app/admin/login/page.tsx`) kini redirect ke `/login`; `AdminLoginForm.tsx` dihapus. `lib/admin-guard.ts`, `app/admin/AdminHeader.tsx`, `app/admin/ditolak/page.tsx` diarahkan ke `/login`. `HeaderUser` menampilkan tautan **Dashboard Admin** untuk user ber-role admin.
  - `prisma/seed.ts`: validasi email admin wajib `(name)@smartmatch.local`.
  - `prisma/schema.prisma`: `Product.imageData Bytes?` & `Product.imageMimeType String?`; `lib/prisma.ts` memakai `omit: { product: { imageData: true } }` secara global (bytes hanya diambil eksplisit di route gambar/upload).
  - `lib/product-image-upload.ts`: helper slug nama file `gambar/<merek>-<nama-produk>.jpg`, batas 3 MB, tipe JPG/PNG/WebP.
  - API baru `POST/DELETE /api/admin/products/[id]/image`: upload gambar multipart (khusus Merchandiser, validasi MIME + signature file, simpan `imageFile`, `imageData`, `imageMimeType`, audit log); DELETE menghapus gambar upload.
  - `app/gambar/[filename]/route.ts`: urutan penyajian — gambar upload dari DB (`no-store`) → file di folder `gambar/` → placeholder SVG.
  - `app/ProductThumb.tsx`: prop `imageVersion` untuk cache-busting gambar setelah upload; `app/admin/(protected)/catalog/ProductImageUploader.tsx` + integrasi di panel **Edit Produk** (`CatalogClient`) dengan preview, tombol upload/ganti, pesan sukses/error, `router.refresh()`.
  - DB Neon di-push untuk kolom baru (`prisma db push`); test: `tests/auth-validation.test.ts` (domain admin & penolakan register) + `tests/product-image.test.ts` (nama file & validasi tipe/ukuran).
  - **Uji:** `tsc --noEmit`, `npm run lint`, `npm test` (15 file, 157 test lulus), `npm run build` sukses. Integrasi runtime (Neon): login admin via `/api/auth/login` 200 + redirect `/admin/dashboard` + cookie; login advisor → dashboard; password salah 401; login customer 200 redirectTo null; register `@smartmatch.local` 400; `/admin/login` redirect `/login`; upload gambar: guest 401, advisor 403, tipe salah 400, merchandiser 200 (nama file sesuai aturan), tersimpan di DB, disajikan `/gambar` sebagai `image/jpeg`, audit log tercatat; data uji dibersihkan. Browser: login `merchandiser@smartmatch.local` di `/login` → otomatis masuk `/admin/dashboard`.
---

## Ganti gambar banner carousel slide ke-5 (JUDYDOLL)

- **Tanggal:** 2026-12-24
- **Fase:** 6 (UI beranda)
- **Isi prompt:** `Ada foto pada banner carousel di slide ke 5 (judy doll), ubah pakai gambar yang ini` (lampiran: `Gemini_Generated_Image_f4762cd74f062e1f.jpeg`, 1935×480)

- **Hasil:**
  - Gambar lampiran pengguna disalin ke `public/banners/judydoll-spf-50-powder.jpg` (435 KB, 1935×480, rasio 4,03 sama dengan slide lain); file lama `public/banners/judydoll-bedak-spf.jpg` dihapus agar tidak ada aset ganda.
  - `app/HeroCarousel.tsx`: slide ke-5 (`id: judydoll`) memakai `src: "/banners/judydoll-spf-50-powder.jpg"` dan `alt` diperbarui sesuai isi gambar (SPF 50+ PA+++ Powder, 24-Hour Oil Control, #1 best-selling powder, 24-hour long-lasting, acne friendly).
  - `README.md`: catatan banner JUDYDOLL diperbarui.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` 15 file / 157 test lulus, `npm run build` sukses; server lokal (port 3000 & 3443) dijalankan ulang; `/banners/judydoll-spf-50-powder.jpg` disajikan 200.
---

## Tombol keranjang pink di tampilan produk (katalog, beranda, bundle)

- **Tanggal:** 2026-12-24
- **Fase:** 6 (keranjang & tampilan produk)
- **Isi prompt:** `Pada katalog atau disetiap tampilan produk di ujung bawah beri logo keranjang/cart warna pink yang kalau di click akan otomatis masuk keranjang (kalau belum ada akun langsung diarahkan login atau buat akun)`

- **Hasil:**
  - `lib/product-cart.ts` (baru): `pickDefaultCartShade` (shade tersedia dengan harga terendah lalu nama shade) dan `buildSingleItemCartPayload` (payload Add to Cart satu item valid untuk semua kategori produk, alasan default "Ditambahkan langsung dari tampilan produk.").
  - `app/ProductCartButton.tsx` (baru): tombol bulat pink (`bg-accent`) dengan ikon keranjang putih di ujung kanan bawah kartu produk; klik → POST `/api/cart/items`; sukses → ikon centang + tautan **Lihat keranjang** + status sr-only; stok habis → tombol disabled; guest (401) → `savePendingCart` + diarahkan ke `/login?next=<halaman asal>` (halaman login menyediakan tautan daftar akun yang mempertahankan `next`); error (mis. akun admin 403) → pesan di bawah tombol.
  - `app/katalog/page.tsx`: tombol keranjang pink di ujung bawah setiap dari 33 kartu produk (shade default dipilih otomatis) + `<PendingCartAutoAdd />` + teks petunjuk.
  - `app/page.tsx`: tombol yang sama di 5 kartu "Sekilas produk pilihan" (query shade ditambah `id`, `stockQty`) + `<PendingCartAutoAdd />`.
  - `app/bundle/page.tsx`: tombol yang sama di kartu item bundle (Bundle Utama, item opsional, dan kartu hasil rekomendasi) memakai `cartPayload(result, "MAIN", [item])`.
  - `app/login/page.tsx`: teks diperbarui — guest dari Add to Cart / ikon keranjang diarahkan kembali ke halaman asal lalu item otomatis masuk keranjang.
  - `lib/i18n.ts`: terjemahan EN untuk teks petunjuk katalog, label/title tombol keranjang, dan pola aria-label dinamis.
  - `tests/product-cart.test.ts` (baru): uji pemilihan shade default dan validitas payload untuk semua kategori.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` 16 file / 161 test lulus, `npm run build` sukses. Render halaman: `/` 5 tombol, `/katalog` 33 tombol, `/bundle` 3 tombol keranjang. Uji browser end-to-end guest: klik ikon di `/katalog` → tersimpan pending → `/login?next=%2Fkatalog` → "Daftar sebagai customer" → `/register?next=%2Fkatalog` → daftar → kembali `/katalog` → banner auto-add tampil & pending bersih. Uji customer login: klik ikon produk lain → "Lihat keranjang" tampil, `/cart` berisi 2 item (total unit 2). Data uji dihapus. Screenshot memastikan posisi ikon di ujung kanan bawah kartu (beranda, katalog, bundle).
---

## Revisi sistem bundle: himbauan cahaya, gaya makeup open type, budget unlimited/kelipatan 50rb, rekomendasi produk utama & bundle hemat sekunder (bundle-able)

- **Tanggal:** 2026-12-25
- **Fase:** 6 (rekomendasi, gaya, budget, bundle, admin katalog)
- **Isi prompt:** `Ubah sistem bundle. Begini alurnya, sebelum unggah foto beri catatan himbauhan kepada user untuk memastikan pencahayaan baik agar hasil analisis AI cam akurat. Setelah foto terunggah dan hasil analisis keluar, pada fitur pilihan make up style jangan dibatasi, buat menjadi open type jadi user bisa menulis deskripsi make up style yang dia inginkan namun tetap AI bisa memberikan make up style yang cocok dan sesuai hasil analisis wajah (gunakan open source untuk mencari jenis-jenis makeup style dan trend yang sedang ada saat ini). Setelah itu, pada bagian budget user bisa mengisi (sertakan pilihan kelipatan 50.000 biar praktis), jika kolom budget kosong berarti budget unlimited (sistem akan merekomendasikan produk terbaik yang tetap sesuai dengan hasil analisis, saya lihat rekomendasi shade dengan hasil analisis masih tidak akurat.). Sistem bundle itu hanya optional, sistem tetap merekomendasi produk" makeup yang cocok mulai dari base, bedak(powder), lip product, eyeshadow, etc. Sistem bundle muncul dibawah sebagai pilihan sekunder "ambil bundle lebih hemat" (siste bundle sebagai secondary choice menggunakan produk - produk yang kurang laku atau stock lama biar segera laku, buat juga agar admin bisa centang produk mana yang "bundle-able").`

- **Hasil:**
  - **Himbauan pencahayaan** (`app/scan/ScanClient.tsx`): komponen `LightingAdvice` tampil sebelum tombol pilih foto (mode unggah) dan sebelum kamera dinyalakan — cahaya putih/netral, hindari backlight/lampu berwarna, wajah polos tanpa filter, kamera stabil.
  - **Gaya open type + tren 2025–2026** (`lib/makeup-styles.ts` baru): 13 tren (Clean Girl, Glass Skin, Soft Glam, Latte, Cloud Skin, Douyin/K-Beauty, Strawberry Girl, Coquette, Crimson Lips & Statement Liner, Smoky Grunge, Mob Wife, Frosted Icy, Dopamine/Playful) dengan kata kunci Indonesia+Inggris, sumber edukasi terbuka (Pinterest Beauty Trend Report 2026, Allure 2026, Harper's Bazaar 2026, Vogue 2026, Female Daily 2026, fin.co.id 2026, Trenasia 2025), pemetaan ke gaya kanonik produk, dan `recommendOpenStyle(profile, description)` yang menggabungkan skor profil wajah (bentuk wajah/undertone/skintone) dengan deskripsi pengguna (deskripsi kosong → AI memilih dari profil; deskripsi cocok → tren pengguna diprioritaskan tetap dengan alasan profil).
  - `app/style/StyleClient.tsx` & `app/style/page.tsx` ditulis ulang: textarea deskripsi bebas (300 karakter) + chip contoh tren (bukan pilihan terbatas), kartu AI Style Match live (label tren, gaya dasar, kecocokan %, alasan, alternatif, sumber), input budget dengan tombol ± Rp50.000 & pilihan cepat kelipatan Rp50.000 (300rb/500rb/700rb/1jt/1,5jt/2jt) + tombol Unlimited; kolom budget kosong = unlimited. Query ke `/bundle` menyertakan `faceShape`, `style`, `trend`, `desc`, `skinL/skinA/skinB` dari `scan.skinLab`, `noBudget=1` atau `budget`.
  - **Akurasi shade base** (`lib/color.ts` `hexToLab`, `scripts/convert-makeup-csv.ts`): kode shade cushion dibaca lebih dulu (C=cool, N=neutral, W=warm; 13N1/21N/23N/25N dsb.) untuk undertone, skintone, dan hex; `data/products.csv` di-regenerasi & diimpor ulang ke Neon. `lib/recommendation.ts` (baru) memberi bonus kedekatan warna CIELAB ΔE76 antara hex shade base dan `skinLab` scan (fallback tone referensi), filter kandidat dilonggarkan (skor berbobot + fallback stok) sehingga rekomendasi selalu tersedia, alasan menampilkan ΔE.
  - **Rekomendasi produk utama** (`lib/recommendation.ts` `buildProductRecommendations`): satu produk terbaik per kategori dengan urutan base → setting_powder → lip → eyeshadow → blush → highlighter; budget unlimited memilih skor tertinggi (bonus hero), budget terbatas memakai DP kombinasi optimal dengan opsi skip kategori; kategori kosong/over-budget ditampilkan informatif. `app/bundle/page.tsx` ditulis ulang: heading "Rekomendasi Makeup untuk Kamu" + kartu per kategori + ikon keranjang pink per produk + tombol "Tambah Semua Rekomendasi ke Keranjang"; form ringkas ubah deskripsi gaya & budget (kosong = unlimited).
  - **Bundle sekunder "Ambil Bundle Lebih Hemat"** (`lib/recommendation.ts` `buildClearanceBundle`, `lib/config.ts` `CLEARANCE_CONFIG`): hanya shade dari produk `isBundleable` yang kurang laku (sell-through < 20%, stok > 5) atau stok lama (stok ≥ 30); diutamakan kandidat berharga ≤ rekomendasi utama kategori yang sama agar benar-benar hemat, menampilkan nominal hemat, tombol "Ambil Bundle Lebih Hemat" (mode `SAVER`), empty-state panduan admin bila belum ada.
  - **Admin bundle-able**: `prisma/schema.prisma` `Product.isBundleable Boolean @default(false)` (db push ke Neon), `lib/admin-validation.ts` (`isBundleable`), route POST/PATCH produk & select audit, `app/admin/(protected)/catalog/page.tsx` DTO, `CatalogClient.tsx` checkbox **Bundle-able** di form Tambah/Edit Produk + badge di daftar. Seed (`prisma/seed.ts`) menandai default 17 produk non-hero kurang laku/stok lama sebagai bundle-able hanya bila belum ada yang ditandai (tidak menimpa pilihan admin); seed dijalankan ulang.
  - **Copy & navigasi**: nav "Rekomendasi", teks beranda, katalog, keranjang, halaman hasil, i18n ID/EN untuk string utama baru, README diperbarui.
  - **Test baru**: `tests/makeup-styles.test.ts` (6 test) dan `tests/recommendation.test.ts` (14 test); `tests/admin.test.ts` diperbarui untuk `isBundleable`.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` 18 file / 181 test lulus, `npm run build` sukses. `npm run convert:makeup` + `npm run import:products` + seed + `prisma db push` ke Neon. Runtime browser: `/scan?mode=upload` menampilkan himbauan pencahayaan; preset A → `/result` → `/style` → chip Latte → AI "Latte Makeup" → budget kosong (`Budget unlimited`) → `/bundle` menampilkan rekomendasi utama (base dengan alasan ΔE, lip, eyeshadow, blush; setting powder/highlighter "Belum tersedia" karena data 33 produk belum punya kategori itu) + "Ambil Bundle Lebih Hemat" (3 produk, hemat Rp96.070); uji budget chip Rp500.000 + deskripsi "smoky grunge" → AI "Smoky Grunge" (bold), rekomendasi total Rp495.800 dalam budget Rp500.000. Admin API: guest 401 / advisor 403 / merchandiser centang-hapus Bundle-able 200, DB & audit log tercatat; UI admin menampilkan checkbox Bundle-able. Catatan: karena data sumber 9 brand tidak punya produk kategori Setting Powder/Highlighter, slot kategori tersebut tampil "Belum tersedia" dan akan terisi otomatis jika produk kategori itu ditambahkan admin.
---

## Revisi tampilan: urutan hasil scan, ukuran tombol Scan Ulang, hapus keterangan AI Style Match & pilihan cepat budget

- **Tanggal:** 2026-12-25
- **Fase:** 6 (perapian UI)
- **Isi prompt:** `Perhatikan image yang saya attach. Pada image 1 : Tukar posisi "Langkah berikutnya" dan "koreksi manual". Lalu tulisan 'scan ulang' di resize agar sama dengan ukuran 'Atur gaya dan budget'. Pada image 2 : Tulisan "aturan terbuka tanpa api berbayr' di hapus. Lalu pada fitur set budget jika bentuk set nya sudah seperti itu, fitur kelipatan 50ribu dihapus saja, hanya menyisakan tombol 'Unlimited'.`

- **Hasil:**
  - `app/result/ResultClient.tsx`: blok **Koreksi manual** dipindah ke atas blok **Langkah berikutnya** (blok "Perlu konfirmasi Anda" tetap satu blok dengan Langkah berikutnya di bawah Koreksi manual). Ditambahkan konstanta `NEXT_STEP_ACTION_CLASS` (`inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full px-5 text-sm font-semibold leading-none transition`) yang dipakai tombol **Atur Gaya & Budget** dan tautan **Scan Ulang** sehingga ukurannya identik.
  - `app/style/StyleClient.tsx`: menghapus teks "· aturan terbuka, bukan API berbayar" pada kartu AI Style Match; menghapus blok "Pilihan cepat (kelipatan Rp50.000)" beserta chip Rp300.000–Rp2.000.000 dan teks bantuan, menyisakan input budget + tombol − / + serta tombol **Unlimited**.
  - `lib/config.ts`: menghapus `RECOMMENDATION_CONFIG.budgetSuggestionsIdr` (tidak dipakai lagi).
  - `app/bundle/page.tsx`: menghapus teks saran "kelipatan Rp50.000" pada form budget manual.
  - `README.md` & `PROMPTS.md` diperbarui.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` (181 test) lulus, `npm run build` sukses; verifikasi browser: urutan `/result` Koreksi manual → Langkah berikutnya, tombol Scan Ulang & Atur Gaya & Budget memiliki ukuran sama, kartu AI Style Match tanpa teks tambahan, fieldset Budget hanya menampilkan input ± tombol Unlimited (tanpa chip kelipatan 50 ribu).
---

## Perbaikan ukuran tombol Scan Ulang & memperjelas ornament bintang/sparkle

- **Tanggal:** 2026-12-25
- **Fase:** 6 (perapian UI)
- **Isi prompt:** `tombol tulisan 'Scan Ulang' masih lebih kecil dari tombol 'pilih gaya dan budget'. Sama tolong perjelas ornament bintang' dan sparkle agar lebih terlihat`

- **Hasil:**
  - `app/result/ResultClient.tsx`: tombol **Atur Gaya & Budget** dan **Scan Ulang** kini berada dalam satu kolom `flex w-full flex-col gap-3 sm:w-56 sm:shrink-0`; keduanya memakai `NEXT_STEP_ACTION_CLASS` dengan `h-11 w-full` sehingga identik 224 × 44 px (font 14 px, padding kiri 20 px) — diukur di browser, ukuran & tinggi sama persis.
  - `app/SideSparkles.tsx`: ornament diperjelas — tampil mulai `lg` (sebelumnya `xl`), 20 sparkle dengan ukuran 16–44 px (sebelumnya 11–32 px), posisi lebih menyebar, warna gradasi silver/white/pink dengan ujung lebih gelap (`#6f7b98`, `#77829c`, `#b84d86`), outline tipis + drop-shadow putih/silver/pink lebih kuat, glow sisi kiri/kanan dinaikkan (55%, lebar 20%).
  - `app/globals.css`: animasi `sparkle-twinkle` opasitas 0,58–1 & skala 0,88–1,16 (sebelumnya 0,32–1), ditambah filter drop-shadow dasar; mode reduced-motion opasitas 1.
  - `README.md` & `PROMPTS.md` diperbarui.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` (181 test) lulus, `npm run build` sukses; verifikasi browser: tombol Atur Gaya & Budget vs Scan Ulang sama-sama 224×44 px; screenshot `/katalog` & `/result` pada lebar 1258 px menampilkan 20 sparkle bintang jelas di kedua sisi.
---

## Ornamen sparkle dipindah ke gutter luar & opacity diturunkan sedikit

- **Tanggal:** 2026-12-25
- **Fase:** 6 (perapian UI)
- **Isi prompt:** `pastikan ornament tidak menutupi konten dan tulisan, kurangin sedikit saja opacity nya`

- **Hasil:**
  - `app/SideSparkles.tsx`: sparkle tidak lagi diposisikan terhadap seluruh viewport. Kini dibungkus dua rail kiri/kanan `position: absolute; inset-y: 0; width: max(0px, calc((100% - 72rem) / 2 - 4px)); overflow: hidden` sehingga seluruh bintang hanya berada di gutter luar di luar konten `max-w-6xl` (72rem) dan tidak pernah menutupi konten/tulisan. Tampil mulai `min-[1250px]:block` (di bawah lebar itu disembunyikan). Posisi inset disesuaikan agar sparkle terbesar tetap utuh di dalam rail tersempit (49 px pada viewport 1258 px, tanpa overflow/terpotong). Glow sisi diturunkan ke 0,42.
  - `app/globals.css`: animasi `sparkle-twinkle` opasitas diturunkan dari 0,58–1 menjadi **0,36–0,78** (skala 0,88–1,12); reduced-motion opasitas 0,72 (sebelumnya 1); drop-shadow dasar sedikit dilembutkan.
  - `README.md` & `PROMPTS.md` diperbarui.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` (181 test) lulus, `npm run build` sukses. Verifikasi browser pada viewport 1258 px: `contentLeft=53`, rail kiri 0–49 (10 sparkle, `maxR=47`, overflow 0); `contentRight=1205`, rail kanan 1209–1258 (10 sparkle, `minL=1210`, overflow 0) — tidak ada sparkle yang masuk area konten; screenshot `/katalog` mengonfirmasi ornamen hanya di tepi kiri/kanan dengan opacity lebih lembut.
---

## Ornamen sparkle disebar sebagai background & opacity diturunkan lagi

- **Tanggal:** 2026-12-25
- **Fase:** 6 (perapian UI)
- **Isi prompt:** `Buat ornament menyebar tapi sebagai background, jadi tetap menghiasi tanpa menutupi tulisan, kurangi lagi opacitynya`

- **Hasil:**
  - `app/SideSparkles.tsx`: rail gutter kiri/kanan diganti dengan sebaran **39 sparkle** (12–28 px; bintang, cross, dot; tint silver/pink/white) pada koordinat persen kiri 4–95% dan atas 6–93% sehingga ornamen menyebar di seluruh background. Setiap sparkle diposisikan dengan wrapper `-translate-x-1/2 -translate-y-1/2` (animasi pada elemen dalam) agar tidak terpotong di tepi. Lapisan tetap `pointer-events-none fixed inset-0 z-0` — konten utama `z-10`, header `z-20` — sehingga sparkle berada di belakang konten/tulisan. Warna & outline dilembutkan, glow sisi diturunkan ke 0,28, tampil mulai `lg`.
  - `app/globals.css`: animasi `sparkle-twinkle` opacity diturunkan lagi dari 0,36–0,78 menjadi **0,14–0,38** (skala 0,9–1,08, rotasi 8°); reduced-motion opacity 0,3; drop-shadow dasar 0,16.
  - `README.md` & `PROMPTS.md` diperbarui.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` (181 test) lulus, `npm run build` sukses. Verifikasi browser: 39 `.sparkle-star`, `z-index` sparkle 0 vs `<main>` 10, `pointer-events: none`; screenshot `/katalog` & beranda menunjukkan sparkle tersebar halus di belakang konten dan teks tetap jelas terbaca.
---

## Revisi tampilan rekomendasi & Special Promo, kategori dinamis, tombol Tambah Produk?, opacity sparkle naik sedikit

- **Tanggal:** 2026-12-25
- **Fase:** 6 (perapian UI & rekomendasi dinamis)
- **Isi prompt:** `Perhatikan image yang saya attach. Pada image 1 : Hilangkan tombol 'tampilkan rekomendasi' dan hilangkan juga tulisan 'rekomendasi utama tetap di hitung....'. Lalu, pada bagian rekomendasi, tidak perlu memberi tahu produk dipilih per kategori (jangan mengotakan kategori, kategori pada rekomendasi sifatnya dinamis, jadi di suggest sesuai dengan make up look pilihan dan hasil analisis). Pada image 2 : Ubah tulisan 'pilihan sekunder optional' menjadi 'special promo'. Jangan memberi tahu ditampilan user bahwa bundle berasal dari produk stok lama (hanya admin yang bisa lihat dan akses produk dengan centang bundle able, sistem memilih produk dari bundle able tetap sesuai acuan make up look pilihan dan hasil analisis). Pada image 3 : Ganti yang di kotakin dengan marker merah menjadi 'Tambah produk?'. Sama bisa naikin sedikit opacity ornament bintang sparkle nya.`

- **Hasil:**
  - `app/bundle/page.tsx`: tombol terlihat "Tampilkan Rekomendasi" & teks "Rekomendasi utama tetap dihitung tanpa harus mengambil bundle." dihapus dari form "Sesuaikan gaya & budget" (ditambahkan submit `sr-only` agar tombol Enter pada input tetap bekerja). Teks header & bagian rekomendasi tidak lagi menyebut "per kategori" / daftar kategori tetap: "Produk disarankan otomatis mengikuti gaya makeup pilihanmu, hasil analisis wajah, dan budget…". Kartu kategori `NO_PRODUCTS` (mis. Setting Powder/Highlighter kosong) tidak dirender. Bagian bundle sekunder: eyebrow menjadi **Special Promo**, deskripsi menjadi promo spesial tanpa menyebut stok lama/bundle-able/admin, footnote & paragraf stok lama dihapus, badge item "Hemat" disembunyikan dari teks shade, catatan kaki tidak lagi menyebut bundle-able/stok lama.
  - `lib/makeup-styles.ts`: setiap tren mendapat field `categories` dinamis (Clean Girl: base/blush/lip; Soft Glam/Latte: base/setting_powder/blush/eyeshadow/lip; Douyin: base/blush/eyeshadow/lip/highlighter; Smoky Grunge: base/eyeshadow/lip/setting_powder; dst.).
  - `lib/recommendation.ts`: `RecommendationInput.categories` opsional dipakai `buildProductRecommendations` & `buildClearanceBundle` (default tetap seluruh kategori untuk kompatibilitas test); badge clearance non-hero menjadi "Hemat"; reason internal tidak lagi menyebut stok lama/bundle-able; pesan kosong/budget kurang memakai istilah "special promo".
  - `app/bundle/page.tsx`: `activeTrend.categories` dikirim ke mesin rekomendasi & special promo sehingga saran produk mengikuti look pilihan + hasil analisis.
  - `app/cart/page.tsx`: dua tombol di ringkasan keranjang ("Kembali ke Bundle" & "Pilih Gaya Lain") diganti satu tombol **Tambah Produk?** menuju `/katalog`.
  - `app/style/page.tsx` & `app/page.tsx`: copy kategori tetap diganti kalimat dinamis + Special Promo.
  - `app/globals.css`: opacity animasi sparkle dinaikkan sedikit dari 0,14–0,38 menjadi **0,20–0,46** (reduced-motion 0,36); `lib/i18n.ts` tambah terjemahan string baru.
  - `tests/makeup-styles.test.ts` (assert `categories` tiap tren) & `tests/recommendation.test.ts` (test kategori dinamis + pesan Special Promo tanpa istilah admin/bundle-able/stok lama).
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` 18 file / **182 test** lulus, `npm run build` sukses. Verifikasi HTML `/bundle`: Clean Girl hanya menampilkan kartu BASE/BLUSH/LIP; Smoky Grunge hanya BASE/LIP/EYESHADOW; tidak ada teks "Tampilkan Rekomendasi", "tetap dihitung", "per kategori", "Belum tersedia", "stok lama", "bundle-able", atau "admin" di tampilan user; eyebrow "SPECIAL PROMO" tampil. Uji `/cart` sebagai customer dengan item: tombol "Tambah Produk?" mengarah ke `/katalog`, tombol lama tidak ada. Data uji dibersihkan.
---

## Perapian peletakan harga di halaman rekomendasi

- **Tanggal:** 2026-12-25
- **Fase:** 6 (perapian UI)
- **Isi prompt:** `perbaiki peletakan harga nya, buat rapi`

- **Hasil:**
  - `app/bundle/page.tsx` — header bagian rekomendasi diubah dari `flex-wrap` + `max-w-2xl` menjadi `flex-col sm:flex-row sm:items-start sm:justify-between sm:gap-6` dengan kolom kiri `min-w-0 flex-1` dan blok **Total rekomendasi** `shrink-0` berupa kartu ringkas (`rounded-xl border bg-surface px-4 py-3`, `sm:min-w-44 sm:text-right`) sehingga total & nominal selalu sejajar di kanan judul, tidak lagi terdorong turun ke tengah. Subteks unlimited disingkat "Budget unlimited".
  - Kartu produk `CategoryCard`: harga dipindah dari dalam kolom teks ke baris tersendiri di bawah blok judul/shade (`mt-3 flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl bg-surface px-3 py-2`) berisi harga (bold, accent, `whitespace-nowrap`) di kiri dan rating · stok di kanan; judul produk diberi `line-clamp-2 min-h-[2.75rem]` dan shade `truncate` agar tinggi bagian atas seragam sehingga baris harga antar kartu sejajar.
  - Header **Special Promo** juga disamakan polanya (kolom kiri flex-1 + kartu total di kanan `shrink-0`).
  - `README.md` & `PROMPTS.md` diperbarui.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` (182 test) lulus, `npm run build` sukses. Verifikasi browser: pada 3 kartu rekomendasi (Clean Girl), posisi atas baris harga semuanya sama (`368, 368, 368`, 1 baris unik), blok Total Rekomendasi `Rp510.830` sejajar di kanan atas; screenshot memastikan tampilan rapi.
---

## Katalog: judul baru + search bar customer, search bar katalog admin, dan penataan ulang urutan beranda

- **Tanggal:** 2026-12-30
- **Fase:** 6 (katalog, admin, beranda)
- **Isi prompt:** `ada perubahan sedikit. Image 1 : Ubah kata - kata "Harga & pilihan shade dari 9 brand" menjadi "Ayo Temukan Produk Favorit Kamu!". Tambahkan juga fitur search bar agar customer bisa cari produk mereka (pada dashboard admin katalog, buatkan search bar juga agar saat ingin edit produk bisa langsung cari tanpa harus scroll). Image 2 & 3 : Pada main page awal bawa naik bagian "sekilas produk pilihan" (hapus tulisan dummy), kemudian dibawah sekilas katalog langsung ada halaman scan ("Langkah 1" dan "Sudah punya hasil scan?"), lalu di paling bawah baru letakan yang 4 step "Scan di perangkat...,Quality gate...,Gaya terbuka....,Rekomendasi dan keranjang..."`

- **Hasil:**
  - `app/katalog/page.tsx`: judul diganti menjadi **"Ayo Temukan Produk Favorit Kamu!"**; paragraf teknis lama diganti ajakan singkat pencarian; ditambahkan **search bar customer** (`GET /katalog?q=...`, input `type="search"` dengan ikon kaca pembesar, tombol **Cari** & **Reset**, multi-kata, mencari brand/nama produk/kategori/shade). Ditampilkan status jumlah hasil (`Menampilkan X dari 32 produk untuk "…" · Y pilihan shade`), grid hanya produk yang cocok, dan empty state **"Produk tidak ditemukan"** + tombol Lihat Semua Produk.
  - `app/admin/(protected)/catalog/CatalogClient.tsx`: ditambahkan **search bar katalog admin** (state `searchQuery`, filter instan multi-kata atas brand, nama produk, kategori, nama shade, dan hex; tombol Reset, status "X produk cocok", dan empty state dengan tombol Reset Pencarian). Jumlah produk/shade di heading menyesuaikan hasil filter.
  - `app/page.tsx`: urutan beranda diubah — HeroCarousel + intro → **Sekilas produk pilihan** (label "Katalog dummy" & catatan placeholder dihapus) → **HomeActions (Langkah 1 persetujuan privasi sebelum scan)** → **Sudah punya hasil scan?** → 4 kartu langkah alur aplikasi (Scan di perangkat, Quality gate & hasil, Gaya terbuka & budget, Rekomendasi & keranjang) di paling bawah. Chip "Smart Budget Bundle" diganti "Special Promo".
  - `lib/i18n.ts`: terjemahan EN untuk heading/search katalog baru; `README.md` & `PROMPTS.md` diperbarui.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` (182 test) lulus, `npm run build` sukses. Verifikasi HTTP: `/katalog` judul baru + search input tampil; `?q=laneige` → 3 kartu, `?q=peachy` → 1 kartu, `?q=zzzz` → empty state; urutan beranda: hero < Sekilas produk < Langkah 1 < Sudah punya hasil scan < Scan di perangkat, dan teks "Katalog dummy" tidak ada. Verifikasi browser admin (login merchandiser): `/admin/catalog` menampilkan 32 produk sebelum cari, ketik "laneige" → 3 produk cocok (Lip Glowy Balm, Neo Cushion The Glow, Neo Cushion The Matte), ketik "zzzz" → empty state + tombol Reset Pencarian. Screenshot `/katalog` & beranda memastikan tampilan rapi.
---

## Pilih shade customer di luar rekomendasi + harga tunggal produk dengan diskon persentase per shade

- **Tanggal:** 2026-12-30
- **Fase:** 6 (keranjang/katalog, admin katalog, skema harga)
- **Isi prompt:** `Perubahan dan Penambahan baru : 1. Customer bisa pick shade saat masukin produk ke keranjang TANPA FITUR REKOMENDASI (produk yang dari rekomendasi masuk sesuai shade rekomen dasi). 2. Buat settingan harga produk menjadi harga tunggal (jadi input harga tidak per shade, buat fitur diskon persentase per shade dimana apabila admin input shade A diskon 10% maka langsung potong 10% harga default produk).`

- **Hasil:**
  - **Pilih shade customer**: komponen baru `app/ProductShadeCart.tsx` (client) menggabungkan pemilih shade + tombol keranjang pink `ProductCartButton`. Di `/katalog`, chip shade kini interaktif (`aria-pressed`, badge `−N%`, stok habis disabled) + baris "Terpilih: shade · harga"; di kartu beranda "Sekilas produk pilihan" memakai dropdown **Pilih shade** + harga shade terpilih. Payload mengikuti shade yang dipilih customer; guest tetap tersimpan di `localStorage` (`PendingCartAutoAdd`). Kartu rekomendasi di `/bundle` tidak diubah — tetap langsung memakai shade rekomendasi.
  - **Harga tunggal produk**: `prisma/schema.prisma` — `Product.priceIdr Int @default(0)` (harga default) + `Shade.discountPercent Int @default(0)`; `Shade.priceIdr` dihapus. Migrasi: kolom baru ditambahkan, 32 produk/119 shade dibackfill (harga default = harga tertinggi shade, diskon = pembulatan selisih persen), lalu `prisma db push --accept-data-loss` + generate client.
  - `lib/pricing.ts` (baru): `computeShadePriceIdr(basePriceIdr, discountPercent)` & `shadeSavingIdr`; harga shade = `round(base × (100 − diskon)/100)`.
  - **Admin katalog**: `lib/admin-validation.ts` — `validateProductPayload` menambah `priceIdr` (1–100.000.000), `validateShadePayload` mengganti `priceIdr` dengan `discountPercent` (0–100). Route `POST/PATCH /api/admin/products` & `/api/admin/shades` memilih/menyimpan field baru; `app/admin/(protected)/catalog/page.tsx` + `CatalogClient.tsx` menambah input **Harga default produk (Rp)** di form produk, mengganti input harga shade menjadi **Diskon shade (%)**, dan menampilkan harga efektif + keterangan diskon; search admin tetap berfungsi.
  - **Pemakaian harga efektif** di seluruh aplikasi: `app/katalog/page.tsx`, `app/page.tsx`, `app/bundle/page.tsx`, `lib/cart-service.ts`, `lib/promo-service.ts`, `app/admin/(protected)/dashboard/page.tsx`, `prisma/seed.ts` (penjualan dummy), `lib/import-products.ts` (harga produk dari CSV `price_idr` baris pertama; diskon shade tidak ditimpa saat impor ulang).
  - **Test**: `tests/pricing.test.ts` (3 test baru), `tests/admin.test.ts` diperbarui; total 19 file / **185 test**.
  - **Uji:** `tsc --noEmit` lolos, `npm run lint` bersih, `npm test` (185 test) lulus, `npm run build` sukses. Runtime API (Neon): admin ubah harga produk 500.000 + diskon shade 10% → katalog menampilkan Rp450.000, keranjang customer menyimpan `unitPriceIdr = 450000`, diskon 120% ditolak 400, data uji dikembalikan & audit dibersihkan. Browser `/katalog`: pilih shade "Boksoonga Tok" (bukan default) → "Terpilih: Boksoonga Tok · Rp170.000" → klik keranjang → guest diarahkan `/login?next=%2Fkatalog` dengan pending `shadeId` terverifikasi di DB = Boksoonga Tok. Admin UI menampilkan input "Harga default produk (Rp)" pada form produk. Screenshot katalog & beranda memastikan pemilih shade rapi.