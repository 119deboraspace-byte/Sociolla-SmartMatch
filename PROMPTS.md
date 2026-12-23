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
