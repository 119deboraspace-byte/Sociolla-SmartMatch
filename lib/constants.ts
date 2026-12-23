// Konstanta domain yang dipakai bersama server & klien.
// Semua ambang batas analisis (scan, k-NN, dsb.) akan dipusatkan
// di lib/config.ts mulai Fase 3.

export const CATEGORIES = [
  "base",
  "blush",
  "lip",
  "setting_powder",
  "highlighter",
  "eyeshadow",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  base: "Base",
  blush: "Blush",
  lip: "Lip",
  setting_powder: "Setting Powder",
  highlighter: "Highlighter",
  eyeshadow: "Eyeshadow",
};

export const OPTIONAL_CATEGORIES: Category[] = ["setting_powder", "highlighter"];

export const UNDERTONES = ["cool", "neutral", "warm"] as const;
export type Undertone = (typeof UNDERTONES)[number];
export const UNDERTONE_LABELS: Record<Undertone, string> = {
  cool: "Cool",
  neutral: "Neutral",
  warm: "Warm",
};

export const SKINTONES = ["fair", "light", "medium", "tan", "deep"] as const;
export type Skintone = (typeof SKINTONES)[number];
export const SKINTONE_LABELS: Record<Skintone, string> = {
  fair: "Fair",
  light: "Light",
  medium: "Medium",
  tan: "Tan",
  deep: "Deep",
};

export const STYLES = ["douyin", "soft_glam", "natural", "bold"] as const;
export type Style = (typeof STYLES)[number];
export const STYLE_LABELS: Record<Style, string> = {
  douyin: "Douyin",
  soft_glam: "Soft Glam",
  natural: "Natural",
  bold: "Bold",
};

export const FACE_SHAPES = ["oval", "round", "square", "heart", "oblong"] as const;
export type FaceShape = (typeof FACE_SHAPES)[number];
export const FACE_SHAPE_LABELS: Record<FaceShape, string> = {
  oval: "Oval",
  round: "Bulat",
  square: "Kotak",
  heart: "Hati",
  oblong: "Memanjang",
};

export const USER_ROLES = ["CUSTOMER", "BEAUTY_ADVISOR", "MERCHANDISER"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_ROLES: UserRole[] = ["BEAUTY_ADVISOR", "MERCHANDISER"];

export const LOW_STOCK_THRESHOLD = 5;
