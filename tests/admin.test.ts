import { describe, expect, it } from "vitest";
import { computeDashboardMetrics } from "@/lib/admin-metrics";
import {
  validateProductPayload,
  validateReviewLabelPayload,
  validateShadePayload,
  validateStockPayload,
} from "@/lib/admin-validation";
import { serializeAuditValue } from "@/lib/audit";
import { sanitizeAdminNextPath } from "@/lib/auth-validation";
import { buildBundle, type BundleShade } from "@/lib/bundle-engine";
import { DEFAULT_BUNDLE_RULES, validateBundleRules, type BundleRules } from "@/lib/bundle-rules";
import { BUNDLE_CONFIG } from "@/lib/config";

describe("validasi produk admin", () => {
  it("menerima payload produk valid dan merapikan dupeGroup", () => {
    const result = validateProductPayload({
      brand: "  Auralis ",
      name: "  Silk   Veil ",
      category: "base",
      priceIdr: 389000,
      rating: 4.8,
      isHero: true,
      isBundleable: true,
      dupeGroup: "  base-silk ",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({
        brand: "Auralis",
        name: "Silk Veil",
        category: "base",
        priceIdr: 389000,
        rating: 4.8,
        isHero: true,
        isBundleable: true,
        dupeGroup: "base-silk",
      });
    }
  });

  it("menerima dupeGroup kosong menjadi null", () => {
    const result = validateProductPayload({
      brand: "A",
      name: "B",
      category: "lip",
      priceIdr: 100000,
      rating: 0,
      isHero: false,
      dupeGroup: "   ",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.dupeGroup).toBeNull();
      expect(result.data.isBundleable).toBe(false);
    }
  });

  it("menolak produk dengan kategori/harga/rating/field tidak valid", () => {
    const base = { brand: "A", name: "B", category: "base", priceIdr: 100000, rating: 4, isHero: false, dupeGroup: null };
    expect(validateProductPayload({ ...base, brand: " " }).ok).toBe(false);
    expect(validateProductPayload({ ...base, name: "" }).ok).toBe(false);
    expect(validateProductPayload({ ...base, category: "maskara" }).ok).toBe(false);
    expect(validateProductPayload({ ...base, priceIdr: 0 }).ok).toBe(false);
    expect(validateProductPayload({ ...base, priceIdr: -1 }).ok).toBe(false);
    expect(validateProductPayload({ ...base, priceIdr: 100.5 }).ok).toBe(false);
    expect(validateProductPayload({ ...base, priceIdr: "100000" }).ok).toBe(false);
    expect(validateProductPayload({ ...base, rating: 5.1 }).ok).toBe(false);
    expect(validateProductPayload({ ...base, rating: "4" }).ok).toBe(false);
    expect(validateProductPayload({ ...base, isHero: "ya" }).ok).toBe(false);
    expect(validateProductPayload({ ...base, isBundleable: "ya" }).ok).toBe(false);
    expect(validateProductPayload({ ...base, dupeGroup: "x".repeat(61) }).ok).toBe(false);
    expect(validateProductPayload(null).ok).toBe(false);
  });
});

describe("validasi shade admin", () => {
  const valid = {
    shadeName: "Medium Warm 03",
    hex: "#d8a983",
    undertones: ["warm", "neutral", "warm"],
    skintones: ["medium"],
    styleTags: ["soft_glam", "natural"],
    discountPercent: 10,
    stockQty: 24,
  };

  it("menerima shade valid, uppercase hex, dan dedupe daftar", () => {
    const result = validateShadePayload(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.hex).toBe("#D8A983");
      expect(result.data.undertones).toEqual(["warm", "neutral"]);
      expect(result.data.discountPercent).toBe(10);
    }
  });

  it("menolak hex salah, daftar kosong, enum asing, diskon/stok tidak valid", () => {
    expect(validateShadePayload({ ...valid, hex: "D8A983" }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, hex: "#12345G" }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, undertones: [] }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, skintones: ["biru"] }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, styleTags: [] }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, discountPercent: -1 }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, discountPercent: 100.5 }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, discountPercent: 101 }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, stockQty: -2 }).ok).toBe(false);
    expect(validateShadePayload({ ...valid, shadeName: " " }).ok).toBe(false);
  });
});

describe("validasi stok & label tinjauan", () => {
  it("validasi stok cepat", () => {
    expect(validateStockPayload({ stockQty: 12 })).toEqual({ ok: true, data: { stockQty: 12, reason: null } });
    expect(validateStockPayload({ stockQty: 0, reason: "  habis  " })).toEqual({
      ok: true,
      data: { stockQty: 0, reason: "habis" },
    });
    expect(validateStockPayload({ stockQty: -1 }).ok).toBe(false);
    expect(validateStockPayload({ stockQty: 1.5 }).ok).toBe(false);
    expect(validateStockPayload({ stockQty: 5, reason: 123 }).ok).toBe(false);
    expect(validateStockPayload({ stockQty: 5, reason: "x".repeat(301) }).ok).toBe(false);
  });

  it("validasi label benar admin (alasan wajib)", () => {
    const valid = { faceShape: "oval", undertone: "cool", skintone: "fair", reason: "  Dicek ulang  " };
    expect(validateReviewLabelPayload(valid)).toEqual({
      ok: true,
      data: { faceShape: "oval", undertone: "cool", skintone: "fair", reason: "Dicek ulang" },
    });
    expect(validateReviewLabelPayload({ ...valid, faceShape: "segitiga" }).ok).toBe(false);
    expect(validateReviewLabelPayload({ ...valid, undertone: "hijau" }).ok).toBe(false);
    expect(validateReviewLabelPayload({ ...valid, skintone: "ultra" }).ok).toBe(false);
    const short = validateReviewLabelPayload({ ...valid, reason: "ok" });
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.error).toMatch(/minimal/i);
  });
});

describe("validasi aturan bundle", () => {
  it("menerima default BUNDLE_CONFIG dan aturan kustom", () => {
    const defaultResult = validateBundleRules({ ...BUNDLE_CONFIG });
    expect(defaultResult.ok).toBe(true);
    const custom: BundleRules = {
      defaultRequiredCategories: ["base"],
      optionalCategories: ["blush", "lip"],
      lowStockThreshold: 3,
      lowStockPenalty: 5,
      weights: { undertoneMatch: 20, skintoneMatch: 20, styleMatch: 10, ratingMultiplier: 2 },
      upgradeMaxOverBudgetRatio: 0.2,
    };
    const result = validateBundleRules(custom);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.lowStockThreshold).toBe(3);
  });

  it("menolak aturan tidak valid", () => {
    const base = {
      defaultRequiredCategories: ["base", "blush", "lip"],
      optionalCategories: ["setting_powder", "highlighter"],
      lowStockThreshold: 5,
      lowStockPenalty: 10,
      weights: { undertoneMatch: 40, skintoneMatch: 40, styleMatch: 30, ratingMultiplier: 4 },
      upgradeMaxOverBudgetRatio: 0.15,
    };
    expect(validateBundleRules({ ...base, defaultRequiredCategories: [] }).ok).toBe(false);
    expect(validateBundleRules({ ...base, defaultRequiredCategories: ["base", "base"] }).ok).toBe(false);
    expect(validateBundleRules({ ...base, defaultRequiredCategories: ["maskara"] }).ok).toBe(false);
    expect(validateBundleRules({ ...base, optionalCategories: ["lip"] }).ok).toBe(false);
    expect(validateBundleRules({ ...base, lowStockThreshold: 1.5 }).ok).toBe(false);
    expect(validateBundleRules({ ...base, lowStockPenalty: -1 }).ok).toBe(false);
    expect(validateBundleRules({ ...base, weights: { ...base.weights, styleMatch: -1 } }).ok).toBe(false);
    expect(validateBundleRules({ ...base, upgradeMaxOverBudgetRatio: 1.5 }).ok).toBe(false);
    expect(validateBundleRules(null).ok).toBe(false);
  });

  it("buildBundle menerapkan aturan kustom (kategori wajib/opsional)", () => {
    const makeShade = (shadeId: string, category: BundleShade["category"]): BundleShade => ({
      shadeId,
      productId: `prod-${shadeId}`,
      brand: "Brand Uji",
      productName: `Produk ${shadeId}`,
      category,
      shadeName: `Shade ${shadeId}`,
      hex: "#D8A983",
      undertones: ["warm"],
      skintones: ["medium"],
      styleTags: ["soft_glam"],
      priceIdr: 100000,
      stockQty: 10,
      rating: 4.5,
      isHero: false,
      dupeGroup: null,
    });
    const catalog = [makeShade("b", "base"), makeShade("bl", "blush"), makeShade("l", "lip")];
    const input = { style: "soft_glam" as const, undertone: "warm" as const, skintone: "medium" as const, budgetIdr: 500000 };
    expect(buildBundle(input, catalog).items).toHaveLength(3);

    const customRules: BundleRules = {
      ...DEFAULT_BUNDLE_RULES,
      defaultRequiredCategories: ["base"],
      optionalCategories: ["blush", "lip"],
    };
    const customResult = buildBundle(input, catalog, customRules);
    expect(customResult.items.map((item) => item.category)).toEqual(["base"]);
    expect(customResult.optionals.map((item) => item.category).sort()).toEqual(["blush", "lip"]);
  });
});

describe("metrik dashboard admin", () => {
  it("menghitung rasio dari input", () => {
    const metrics = computeDashboardMetrics({
      scanCount: 10,
      correctedScanCount: 3,
      budgetBundleCount: 8,
      budgetFitCount: 6,
      addToCartCount: 4,
      bundleItemCount: 20,
      lowStockBundleItemCount: 5,
    });
    expect(metrics.overrideRate).toBeCloseTo(0.3, 5);
    expect(metrics.budgetFitRate).toBeCloseTo(0.75, 5);
    expect(metrics.addToCartRate).toBeCloseTo(0.4, 5);
    expect(metrics.lowStockRecoRate).toBeCloseTo(0.25, 5);
  });

  it("mengembalikan 0 untuk penyebut nol", () => {
    const metrics = computeDashboardMetrics({
      scanCount: 0,
      correctedScanCount: 0,
      budgetBundleCount: 0,
      budgetFitCount: 0,
      addToCartCount: 0,
      bundleItemCount: 0,
      lowStockBundleItemCount: 0,
    });
    expect(metrics).toEqual({ overrideRate: 0, budgetFitRate: 0, addToCartRate: 0, lowStockRecoRate: 0 });
  });
});

describe("helper admin lainnya", () => {
  it("sanitizeAdminNextPath hanya mengizinkan path /admin non-login", () => {
    expect(sanitizeAdminNextPath("/admin/reviews?x=1")).toBe("/admin/reviews?x=1");
    expect(sanitizeAdminNextPath("/admin/catalog")).toBe("/admin/catalog");
    expect(sanitizeAdminNextPath("/admin/login")).toBe("/admin/dashboard");
    expect(sanitizeAdminNextPath("/admin/login?next=/admin/audit")).toBe("/admin/dashboard");
    expect(sanitizeAdminNextPath("/cart")).toBe("/admin/dashboard");
    expect(sanitizeAdminNextPath("https://evil.example/admin")).toBe("/admin/dashboard");
    expect(sanitizeAdminNextPath("//evil.example/admin")).toBe("/admin/dashboard");
    expect(sanitizeAdminNextPath(null)).toBe("/admin/dashboard");
  });

  it("serializeAuditValue: null, string, objek JSON, dan pemotongan", () => {
    expect(serializeAuditValue(null)).toBeNull();
    expect(serializeAuditValue(undefined)).toBeNull();
    expect(serializeAuditValue("teks")).toBe("teks");
    expect(serializeAuditValue({ a: 1 })).toBe('{"a":1}');
    const long = serializeAuditValue("x".repeat(5000));
    expect(long).not.toBeNull();
    expect(long!.length).toBe(4001);
    expect(long!.endsWith("…")).toBe(true);
  });
});
