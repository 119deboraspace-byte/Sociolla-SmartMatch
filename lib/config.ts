import type { Category, FaceShape, Skintone, Style, Undertone } from "./constants";

/**
 * Semua ambang batas aplikasi dipusatkan di file ini:
 * - BUNDLE_CONFIG: Smart Budget Bundle
 * - FACE_CONFIG: quality gate scan, analisis bentuk wajah, skintone,
 *   classifier k-NN undertone, confidence, sampling warna, dan koreksi
 * - STYLE_MATCH_CONFIG: aturan "AI Style Match" (2 gaya teratas + alasan)
 */
export const BUNDLE_CONFIG = {
  /** Kategori wajib default bila gaya tidak menentukan lain. */
  defaultRequiredCategories: ["base", "blush", "lip"] as Category[],
  /** Kategori yang hanya ditawarkan sebagai opsional. */
  optionalCategories: ["setting_powder", "highlighter"] as Category[],
  /** Stok <= nilai ini dianggap menipis dan kena penalti skor. */
  lowStockThreshold: 5,
  /** Penalti skor untuk shade dengan stok menipis. */
  lowStockPenalty: 10,
  /** Bobot komponen skor kandidat. */
  weights: {
    undertoneMatch: 40,
    skintoneMatch: 40,
    styleMatch: 30,
    ratingMultiplier: 4,
  },
  /** "Naik Kelas" maksimal sekian persen di atas budget. */
  upgradeMaxOverBudgetRatio: 0.15,
} as const;

export const FACE_CONFIG = {
  /** Resolusi maksimum gambar yang diolah di browser (sisi terpanjang, px). */
  analysisMaxDimension: 512,
  /** Quality gate pada /scan. */
  quality: {
    /** Jumlah wajah yang diharapkan untuk lolos gate. */
    expectedFaceCount: 1,
    /** Batas bawah/atas kecerahan rata-rata (0..1, luminance relatif). */
    minBrightness: 0.28,
    maxBrightness: 0.92,
    /** Batas maksimum color cast: (max rata-rata kanal - min) / 255. */
    maxColorCast: 0.1,
    /** Batas minimum varians Laplacian (gambar 0..255) — di bawah ini dianggap blur. */
    minBlurVariance: 40,
    /** Batas minimum luas kotak wajah terhadap luas gambar (0..1). */
    minFaceAreaRatio: 0.04,
  },
  /** Klasifikasi skintone dari median L* (CIELAB, D65). */
  skintone: {
    /** L* >= fairMinL → fair; di bawah tanMinL → deep. */
    fairMinL: 65,
    lightMinL: 57,
    mediumMinL: 47,
    tanMinL: 36,
    /** Jarak L* dari ambang terdekat agar confidence = 1. */
    confidenceMarginL: 6,
  },
  /** Classifier k-NN undertone pada nilai CIELAB. */
  undertone: {
    /** Jumlah tetangga terdekat. */
    k: 7,
    /** Bobot vote = 1 / (jarak + epsilon). */
    distanceEpsilon: 0.5,
    /** Bobot fitur untuk jarak Euclidean berbobot (L*, a*, b*). */
    featureWeights: { L: 0.3, a: 1, b: 1 },
  },
  /** Bentuk wajah: pencocokan fitur rasio ke prototipe (aturan rasio geometris). */
  faceShape: {
    /**
     * Prototipe rasio:
     * - heightWidth: tinggi wajah (dahi–dagu) / lebar tulang pipi
     * - jawCheek: lebar rahang / lebar tulang pipi
     * - foreheadCheek: lebar dahi / lebar tulang pipi
     */
    prototypes: {
      oval: { heightWidth: 1.38, jawCheek: 0.8, foreheadCheek: 0.9 },
      round: { heightWidth: 1.15, jawCheek: 0.92, foreheadCheek: 0.92 },
      square: { heightWidth: 1.25, jawCheek: 0.97, foreheadCheek: 0.95 },
      heart: { heightWidth: 1.35, jawCheek: 0.72, foreheadCheek: 1.02 },
      oblong: { heightWidth: 1.62, jawCheek: 0.82, foreheadCheek: 0.88 },
    } satisfies Record<FaceShape, { heightWidth: number; jawCheek: number; foreheadCheek: number }>,
    featureWeights: { heightWidth: 1, jawCheek: 1.2, foreheadCheek: 1 },
    /** Suhu softmax atas jarak kuadrat (semakin kecil semakin tegas). */
    temperature: 0.002,
  },
  /** Confidence keseluruhan = rata-rata berbobot komponen; ambang < 0.70 → peringatan + antrean admin. */
  confidence: {
    threshold: 0.7,
    weights: { undertone: 0.5, skintone: 0.2, faceShape: 0.3 },
  },
  /** Radius patch pengambilan sampel warna (rasio terhadap lebar wajah). */
  sampling: {
    cheekPatchRadiusRatio: 0.06,
    foreheadPatchRadiusRatio: 0.07,
  },
  /** Aturan koreksi manual. */
  correction: {
    minReasonLength: 5,
    maxReasonLength: 300,
  },
} as const;

/** Aturan autentikasi email + password (bcrypt + session cookie httpOnly). */
export const AUTH_CONFIG = {
  sessionCookieName: "sm_session",
  /** AUTH_SECRET minimal sekian karakter (HMAC-SHA256). */
  minSecretLength: 32,
  /** Lama sesi default (jam) bila SESSION_TTL_HOURS tidak diisi. */
  defaultSessionTtlHours: 168,
  bcryptRounds: 12,
  passwordMinLength: 8,
  /** bcrypt hanya memakai 72 byte pertama password. */
  passwordMaxLength: 72,
  nameMinLength: 2,
  nameMaxLength: 60,
  emailMaxLength: 254,
  maxBodyBytes: 4000,
} as const;

/** Aturan keranjang (tanpa checkout/pembayaran). */
export const CART_CONFIG = {
  minQuantity: 1,
  maxQuantity: 99,
  maxItemsPerAdd: 10,
  maxReasonLength: 300,
  /** localStorage key untuk aksi Add to Cart guest yang tertunda sampai login. */
  pendingStorageKey: "smartmatch:pending-cart",
  pendingMaxAgeMs: 24 * 60 * 60 * 1000,
} as const;

/** Rekomendasi produk utama & input budget (bukan bundle). */
export const RECOMMENDATION_CONFIG = {
  /** Urutan kategori yang direkomendasikan (satu produk per kategori bila tersedia). */
  categories: ["base", "setting_powder", "lip", "eyeshadow", "blush", "highlighter"] as Category[],
  /** Kelipatan praktis pilihan cepat budget (Rp). */
  budgetStepIdr: 50_000,
  budgetSuggestionsIdr: [300_000, 500_000, 700_000, 1_000_000, 1_500_000, 2_000_000],
  descriptionMaxLength: 300,
  /** Bobot tambahan kedekatan warna base dengan tone kulit hasil scan (rasio dari bobot skintone). */
  colorFitWeightRatio: 0.75,
  /** ΔE di atas nilai ini dianggap tidak dekat (bonus kedekatan warna = 0). */
  colorFitDeltaEMax: 35,
  heroBonus: 4,
} as const;

/**
 * Bundle sekunder "Ambil Bundle Lebih Hemat": hanya produk yang dicentang
 * bundle-able oleh admin DAN kurang laku (sell-through rendah) atau stok lama (stok besar).
 */
export const CLEARANCE_CONFIG = {
  maxSellThrough: 0.2,
  minStock: 5,
  /** Stok di atas/ sama dengan nilai ini dianggap stok lama (proxy umur stok). */
  highStockThreshold: 30,
  /** Jumlah hari jendela penjualan untuk menghitung sell-through. */
  windowDays: 30,
} as const;

/** Aturan promo produk kurang laku (slow-moving) & evaluasi AI. */
export const PROMO_CONFIG = {
  /** Jendela penjualan (hari) untuk menghitung sell-through. */
  windowDays: 30,
  /** Slow-moving bila sell-through < 20% ... */
  maxSellThrough: 0.2,
  /** ... dan stok > 5. */
  minStock: 5,
  /** Admin hanya melihat segmen agregat dengan minimal 10 sesi berpersetujuan analitik. */
  minSegmentSessions: 10,
  defaultDiscountPercent: 15,
  minDiscountPercent: 1,
  maxDiscountPercent: 50,
  maxBudgetIdr: 1_000_000_000,
  maxNoteLength: 300,
} as const;

/** Aturan halaman evaluasi AI (/admin/eval). */
export const EVAL_CONFIG = {
  /** Batas ukuran file CSV evaluasi yang dibaca di browser (byte). */
  maxCsvBytes: 2 * 1024 * 1024,
  /** Jumlah baris maksimum yang diproses untuk evaluasi. */
  maxRows: 5000,
} as const;

/** Aturan "AI Style Match" berbasis aturan yang dapat dijelaskan (bukan API berbayar). */
export const STYLE_MATCH_CONFIG = {
  weights: { faceShape: 2, undertone: 1.5, skintone: 1 },
  styles: {
    douyin: {
      faceShapes: ["round", "heart", "oval"] as FaceShape[],
      undertones: ["cool", "neutral"] as Undertone[],
      skintones: ["fair", "light"] as Skintone[],
      summary: "Look lembut dengan fokus pipi dan mata, cocok untuk wajah bersudut lembut.",
    },
    soft_glam: {
      faceShapes: ["oval", "heart", "round"] as FaceShape[],
      undertones: ["neutral", "warm"] as Undertone[],
      skintones: ["light", "medium"] as Skintone[],
      summary: "Look elegan seimbang dengan warna netral hangat dan highlight halus.",
    },
    natural: {
      faceShapes: ["oval", "round", "oblong"] as FaceShape[],
      undertones: ["neutral", "warm", "cool"] as Undertone[],
      skintones: ["light", "medium", "tan"] as Skintone[],
      summary: "Tampilan sehari-hari yang ringan dan menyatu dengan warna kulit.",
    },
    bold: {
      faceShapes: ["square", "heart", "oblong"] as FaceShape[],
      undertones: ["warm", "neutral"] as Undertone[],
      skintones: ["tan", "deep", "medium"] as Skintone[],
      summary: "Kontras kuat di bibir dan mata untuk wajah dengan struktur tegas.",
    },
  } satisfies Record<
    Style,
    {
      faceShapes: FaceShape[];
      undertones: Undertone[];
      skintones: Skintone[];
      summary: string;
    }
  >,
} as const;
