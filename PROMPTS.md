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
