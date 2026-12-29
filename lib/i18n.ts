// Kamus terjemahan UI Indonesia → English untuk fitur ganti bahasa.
// Pendekatan: teks asli (Indonesia) tetap dirender server; LanguageProvider
// menerjemahkan text node/atribut di browser saat bahasa "en" aktif dan
// mengembalikannya ke asli saat "id". Frasa yang tidak ada di kamus dibiarkan.

export type Language = "id" | "en";

export const LANGUAGE_STORAGE_KEY = "smartmatch:lang";
export const LANGUAGE_EVENT = "smartmatch:langchange";

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

const ID_EN: Record<string, string> = {
  // Layout / navigasi / footer
  "Sociolla Smart-Match · Scan wajah di perangkat · Rekomendasi makeup sesuai gaya & budget":
    "Sociolla Smart-Match · On-device face scan · Makeup recommendations for your style & budget",
  Katalog: "Catalog",
  Keranjang: "Cart",
  Rekomendasi: "Recommendations",
  "Himbauan pencahayaan sebelum foto": "Lighting advisory before photo",
  "Gaya makeup (open type)": "Makeup style (open type)",
  "Tulis gaya makeup impianmu, tentukan budget": "Describe your dream makeup style, set your budget",
  "Lihat Rekomendasi Makeup": "View Makeup Recommendations",
  "Rekomendasi Makeup untuk Kamu": "Makeup Recommendations for You",
  "Ambil Bundle Lebih Hemat": "Get the Save-More Bundle",
  "Budget unlimited": "Unlimited budget",
  "Tambah Semua Rekomendasi ke Keranjang": "Add All Recommendations to Cart",
  "Sesuaikan gaya & budget": "Adjust style & budget",
  "Special Promo": "Special Promo",
  "Tambah Produk?": "Add Product?",
  "Produk disarankan otomatis mengikuti gaya makeup pilihanmu, hasil analisis wajah, dan budget. Tidak wajib diambil semua — tambahkan produk yang kamu mau lewat ikon keranjang pink.":
    "Products are suggested automatically based on your chosen makeup style, face analysis, and budget. You do not have to take them all — add what you like via the pink cart icon.",
  Masuk: "Log In",
  Daftar: "Sign Up",
  Keluar: "Log Out",
  "Keluar…": "Logging out…",
  "Hai,": "Hi,",
  "Data produk, harga, stok, dan penjualan pada prototipe ini adalah data dummy. Foto wajah diproses di perangkat dan tidak pernah dikirim ke server.":
    "Product data, prices, stock, and sales in this prototype are dummy data. Face photos are processed on-device and are never sent to the server.",

  // Beranda
  "Sociolla Smart-Match · Scan & Rekomendasi": "Sociolla Smart-Match · Scan & Recommendations",
  "Make-Up yang cocok,": "The right Make-Up,",
  "sesuai diri kamu.": "made for you.",
  "Smart-Match menganalisis wajah di perangkat kamu untuk memperkirakan fitur wajah, undertone, dan skintone, lalu memberikan rekomendasi Make-Up look terbaik kamu dan produk yang cocok untuk gayamu. Rekomendasi penuh dalam satu unggahan.":
    "Smart-Match analyzes your face on your device to estimate your facial features, undertone, and skintone, then gives you the best Make-Up look recommendations and products that suit your style. Full recommendations in one upload.",
  "Scan di browser": "Scan in browser",
  "Privasi terjaga": "Privacy protected",
  "Smart Budget Bundle": "Smart Budget Bundle",
  "Scan di perangkat": "Scan on-device",
  "Kamera, unggah foto, preset contoh, atau input manual — diproses di browser, tanpa foto terkirim ke server.":
    "Camera, photo upload, sample presets, or manual input — processed in the browser, with no photo sent to the server.",
  "Quality gate & hasil": "Quality gate & results",
  "Tepat satu wajah, kecerahan, color cast, dan blur diperiksa. Bentuk wajah, skintone, dan estimasi undertone (k-NN) tampil dengan confidence.":
    "Exactly one face, brightness, color cast, and blur are checked. Face shape, skintone, and undertone estimate (k-NN) appear with confidence.",
  "Koreksi, gaya & promo": "Correction, style & promos",
  "Koreksi hasil dengan alasan wajib, pilih gaya (termasuk AI Style Match), dan lihat bundle promo yang sudah disetujui Merchandiser.":
    "Correct the result with a required reason, choose a style (including AI Style Match), and see promo bundles approved by the Merchandiser.",
  "Simpan & keranjang": "Save & cart",
  "Simpan look di perangkat atau masuk/daftar sebagai customer untuk Add to Cart, ubah jumlah, dan hapus item di keranjang.":
    "Save a look on your device or log in / sign up as a customer to Add to Cart, change quantities, and remove cart items.",
  "Katalog dummy": "Product catalog",
  "Sekilas produk pilihan": "Featured products",
  "Lihat semua produk & shade": "Browse all products & shades",
  "Ayo Temukan Produk Favorit Kamu!": "Let's Find Your Favorite Products!",
  "Temukan makeup favoritmu dari 9 brand — cari berdasarkan nama produk, brand, kategori, atau shade.":
    "Find your favorite makeup from 9 brands — search by product name, brand, category, or shade.",
  Cari: "Search",
  Reset: "Reset",
  "Produk tidak ditemukan": "No products found",
  "Lihat Semua Produk": "View All Products",
  "Cari produk, brand, kategori, atau shade…": "Search products, brands, categories, or shades…",
  "Ketik untuk mencari cepat tanpa scroll.": "Type to search quickly without scrolling.",
  "Lihat rekomendasi bundle": "See bundle recommendations",
  "Gambar produk diambil dari folder": "Product images are loaded from the",
  "Jika file belum tersedia, placeholder otomatis ditampilkan.":
    "If a file is not available yet, a placeholder is shown automatically.",
  "Sudah punya hasil scan?": "Already have a scan result?",
  "Lanjut langsung ke pemilihan gaya atau uji mesin Smart Budget Bundle dengan profil manual.":
    "Go straight to style selection or try the Smart Budget Bundle engine with a manual profile.",
  "Pilih gaya & budget": "Choose style & budget",
  "Coba Smart Budget Bundle": "Try Smart Budget Bundle",
  "Memuat…": "Loading…",

  // Persetujuan privasi (beranda)
  "Langkah 1": "Step 1",
  "Persetujuan privasi sebelum scan": "Privacy consent before scanning",
  "• Foto wajah dan landmark diproses sepenuhnya di browser Anda.":
    "• Your face photo and landmarks are processed entirely in your browser.",
  "• Foto tidak pernah dikirim ke server, tidak disimpan, dan tidak ditulis ke log.":
    "• Photos are never sent to the server, stored, or written to logs.",
  "• Yang dikirim ke server hanya hasil deteksi: bentuk wajah, estimasi undertone (k-NN), skintone, confidence, flag cahaya, dan sampel warna CIELAB — tanpa foto.":
    "• Only detection results are sent to the server: face shape, undertone estimate (k-NN), skintone, confidence, light flag, and CIELAB color samples — no photo.",
  "• Anda dapat mengoreksi hasil; alasan koreksi wajib diisi.":
    "• You can correct the result; a correction reason is required.",
  "Saya setuju foto wajah saya diproses di browser untuk analisis bentuk wajah, undertone, dan skintone.":
    "I agree that my face photo is processed in the browser for face shape, undertone, and skintone analysis.",
  "Buka kamera": "Open camera",
  "Ambil foto langsung dari kamera perangkat. Foto diproses di browser dan tidak dikirim ke server.":
    "Take a photo directly from your device camera. Photos are processed in the browser and not sent to the server.",
  "Unggah foto": "Upload photo",
  "Pilih foto wajah dari perangkat. Gambar hanya dibaca di browser untuk analisis.":
    "Choose a face photo from your device. The image is read only in the browser for analysis.",
  "Preset sample": "Sample preset",
  "Demo tanpa kamera memakai data sintetis (dummy). Pipeline analisis tetap berjalan penuh.":
    "Camera-free demo using synthetic (dummy) data. The full analysis pipeline still runs.",
  "Input manual": "Manual input",
  "Isi bentuk wajah, undertone, dan skintone sendiri tanpa analisis gambar.":
    "Enter your face shape, undertone, and skintone manually without image analysis.",
  "Mencatat persetujuan…": "Recording consent…",
  "Centang persetujuan di atas untuk mengaktifkan pilihan scan.":
    "Check the consent box above to enable scan options.",
  "Ambang confidence rendah <": "Low confidence threshold <",
  "atau cahaya buruk akan diminta konfirmasi dan masuk antrean tinjauan admin (tanpa foto).":
    "or poor lighting requires confirmation and enters the admin review queue (no photo).",

  // Carousel
  Jeda: "Pause",
  Lanjut: "Resume",
  "Banner sebelumnya": "Previous banner",
  "Banner berikutnya": "Next banner",
  "Jeda rotasi otomatis banner": "Pause automatic banner rotation",
  "Lanjutkan rotasi otomatis banner": "Resume automatic banner rotation",
  "Banner promo pilihan": "Featured promo banners",
  "Slider banner produk beauty": "Beauty product banner slider",

  // Katalog
  "Katalog produk": "Product catalog",
  "Harga & pilihan shade dari 9 brand": "Prices & shade options from 9 brands",
  "produk dengan": "products with",
  "pilihan shade. Semua harga dalam Rupiah (IDR); harga USD dari data sumber sudah dikonversi memakai kurs di":
    "shade options. All prices are in Rupiah (IDR); USD prices from the source data were converted using the rate in",
  "Shade yang direkomendasikan untuk profil Anda tampil di halaman bundle setelah scan.":
    "Recommended shades for your profile appear on the bundle page after scanning.",
  "Scan Wajah untuk Rekomendasi": "Scan Face for Recommendations",
  "Lihat Smart Budget Bundle": "View Smart Budget Bundle",
  "Pilihan shade": "Shade options",
  "Belum ada shade.": "No shades yet.",
  "Harga merupakan estimasi/konversi dari data sumber (USD → IDR) dan dapat berubah. Stok, rating, dan atribut turunan lain adalah data demo.":
    "Prices are estimates/converted from the source data (USD → IDR) and may change. Stock, ratings, and other derived attributes are demo data.",

  // Login / Register
  "Masuk ke akun Anda": "Log in to your account",
  "Masuk sebagai customer": "Log in as a customer",
  "Gunakan email dan password akun Anda. Setelah masuk Anda dapat menambah bundle ke keranjang.":
    "Use your account email and password. After logging in you can add bundles to your cart.",
  Email: "Email",
  Password: "Password",
  "Memproses…": "Processing…",
  "Belum punya akun?": "Don't have an account yet?",
  "Daftar sebagai customer": "Sign up as a customer",
  "Buat akun customer": "Create a customer account",
  "Daftar akun customer": "Sign up for a customer account",
  "Nama": "Name",
  "Password (minimal 8 karakter)": "Password (min 8 characters)",
  "Ulangi password": "Repeat password",

  // Bundle
  "Susun bundle sesuai profil dan budget": "Build a bundle for your profile and budget",
  "Profil dapat berasal dari hasil scan (halaman Gaya & Budget) atau diubah manual di sini. Mesin rekomendasi memilih satu produk per kategori wajib (base, blush, lip) dengan total tidak melebihi budget, plus opsi Lebih Hemat dan Naik Kelas.":
    "Your profile can come from the scan result (Style & Budget page) or be changed manually here. The recommendation engine picks one product per required category (base, blush, lip) with a total that does not exceed your budget, plus Save More and Upgrade options.",
  Gaya: "Style",
  "Tanpa budget (pilih hero terbaik)": "No budget (pick the best heroes)",
  "Hitung Bundle": "Build Bundle",
  "Bundle Utama": "Main Bundle",
  "Shade rekomendasi:": "Recommended shade:",
  "Stok menipis": "Low stock",
  "Opsional — sisa budget cukup": "Optional — enough budget left",
  "Opsi Swap": "Swap Options",
  "Lebih Hemat": "Save More",
  "Naik Kelas": "Upgrade",
  "Hemat": "Save",
  "Simpan look di perangkat": "Save look on your device",
  "Simpan Look": "Save Look",

  // Keranjang / scan / hasil umum
  "Keranjang belanja Anda": "Your shopping cart",
  "Keranjang masih kosong": "Your cart is empty",
  "Klik ikon keranjang pink di kanan bawah produk untuk langsung memasukkannya ke keranjang. Belum punya akun? Anda akan diarahkan ke halaman masuk atau daftar.":
    "Click the pink cart icon at the bottom right of a product to add it straight to your cart. No account yet? You will be directed to the sign-in or sign-up page.",
  "Tambah ke keranjang": "Add to cart",
  "Stok habis": "Out of stock",
  "Sudah masuk keranjang": "Added to cart",
  "Kurangi jumlah": "Decrease quantity",
  "Tambah jumlah": "Increase quantity",
  Hapus: "Remove",
  Total: "Total",
  "Menunggu tinjauan": "Pending review",
  "Sudah dilabeli": "Labeled",
  "Koreksi manual": "Manual correction",
  "Koreksi Hasil": "Correct Result",
  "Pilih Gaya & Budget": "Choose Style & Budget",
  "Scan Ulang": "Scan Again",
  "Profil wajah Anda": "Your face profile",
  "Confidence keseluruhan": "Overall confidence",
  "Bentuk wajah": "Face shape",
  Undertone: "Undertone",
  Skintone: "Skintone",
  "Simpan Koreksi": "Save Correction",
  Batal: "Cancel",
  "Pilih gaya makeup": "Choose a makeup style",
  "AI Style Match": "AI Style Match",
  Budget: "Budget",
  "Dengan budget": "With budget",
  "Tanpa budget": "No budget",
  "Susun Bundle": "Build Bundle",
  "Pilih Gaya, lalu tentukan budget": "Choose a style, then set your budget",
  "Pilih gaya, lalu tentukan budget": "Choose a style, then set your budget",
};

// Pola dinamis (regex) untuk teks bercampur angka/varian.
const PATTERNS: Array<[RegExp, string]> = [
  [/^Pilihan shade \((\d+)\)$/, "Shade options ($1)"],
  [/^(\d+) produk dengan$/, "$1 products with"],
  [/^Pilihan shade \((\d+)\)$/i, "Shade options ($1)"],
  [/^Hai, (.+)$/, "Hi, $1"],
  [/^Tampilkan banner (\d+): (.+)$/, "Show banner $1: $2"],
  [/^Banner (\d+) dari (\d+): (.+)$/, "Banner $1 of $2: $3"],
  [/^Tambah ke keranjang: (.+)$/, "Add to cart: $1"],
  [/^Tambah ke keranjang — (.+)$/, "Add to cart — $1"],
  [/^Stok habis: (.+)$/, "Out of stock: $1"],
  [/^(.+) sudah ditambahkan ke keranjang$/, "$1 has been added to your cart"],
  [/^(.+) berhasil ditambahkan ke keranjang\.$/, "$1 was successfully added to your cart."],
];

// Penggantian frasa untuk kalimat panjang yang dirender terpecah-pecah oleh JSX
// atau teks dinamis (mis. alasan rekomendasi engine).
const PHRASES: Array<[string, string]> = [
  ["Tambah Opsional ke Keranjang", "Add Optional to Cart"],
  ["Tambah Bundle Utama ke Keranjang", "Add Main Bundle to Cart"],
  ["Add to Cart — Bundle Utama", "Add to Cart — Main Bundle"],
  ["Add to Cart — Lebih Hemat", "Add to Cart — Save More"],
  ["Add to Cart — Naik Kelas", "Add to Cart — Upgrade"],
  ["Add to Cart — Bundle Promo", "Add to Cart — Promo Bundle"],
  ["Lihat keranjang", "View cart"],
  ["Skor tertinggi yang muat budget:", "Highest score within budget:"],
  ["Alternatif dupe dari", "Dupe alternative of"],
  ["lebih hemat", "savings"],
  ["Stok menipis (sisa", "Low stock (remaining"],
  ["undertone", "undertone"],
  ["cocok", "matches"],
  ["skintone", "skintone"],
  ["gaya", "style"],
  ["rating", "rating"],
  ["skor", "score"],
  ["Hero ", "Hero "],
  ["pilihan:", "pick:"],
  ["Tidak termasuk total bundle utama. Tawaran berlaku selama harga item tidak melebihi sisa budget", "Not included in the main bundle total. Offered while the item price does not exceed the remaining budget"],
  ["Shade yang direkomendasikan untuk profil Anda tampil di halaman bundle setelah scan.", "Recommended shades for your profile appear on the bundle page after scanning."],
  ["Hemat", "Save"],
  [" dari ", " of "],
  ["Rp", "Rp"],
];

function translateCore(core: string): string {
  if (!core) return core;
  const direct = ID_EN[core];
  if (direct) return direct;
  const normalized = normalize(core);
  const normalizedDirect = ID_EN[normalized];
  if (normalizedDirect) return normalizedDirect;
  for (const [pattern, replacement] of PATTERNS) {
    if (pattern.test(normalized)) return normalized.replace(pattern, replacement);
  }
  let text = core;
  for (const [from, to] of PHRASES) {
    if (text.includes(from)) text = text.split(from).join(to);
  }
  return text;
}

/** Terjemahkan teks Indonesia ke English; mengembalikan teks asli bila tidak ada padanan. */
export function translateIndonesian(text: string): string {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  if (!match) return text;
  const [, leading, core, trailing] = match;
  if (!core) return text;
  return `${leading}${translateCore(core)}${trailing}`;
}

export const translations = ID_EN;
