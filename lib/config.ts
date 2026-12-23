import type { Category } from "./constants";

/**
 * Semua ambang batas aplikasi dipusatkan di file ini.
 * (Ambang scan wajah & classifier k-NN ditambahkan pada Fase 3.)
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
