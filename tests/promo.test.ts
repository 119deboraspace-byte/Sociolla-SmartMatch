import { describe, expect, it } from "vitest";
import type { BundleShade } from "@/lib/bundle-engine";
import { DEFAULT_BUNDLE_RULES, type BundleRules } from "@/lib/bundle-rules";
import { validateCartAddPayload } from "@/lib/cart-payload";
import {
  buildPromoConfig,
  computeSellThrough,
  isSlowMoving,
  parsePromoConfig,
  promoMatchesProfile,
  selectActivePromosForProfile,
  validatePromoDecisionPayload,
  validatePromoProposalPayload,
  type PromoConfig,
} from "@/lib/promo-builder";

const makeShade = (overrides: Partial<BundleShade> & Pick<BundleShade, "shadeId" | "category">): BundleShade => ({
  productId: `prod-${overrides.shadeId}`,
  brand: "Brand Uji",
  productName: `Produk ${overrides.shadeId}`,
  shadeName: `Shade ${overrides.shadeId}`,
  hex: "#D8A983",
  undertones: ["warm"],
  skintones: ["medium"],
  styleTags: ["natural"],
  priceIdr: 100000,
  stockQty: 20,
  rating: 4.5,
  isHero: false,
  dupeGroup: null,
  ...overrides,
});

const catalog: BundleShade[] = [
  makeShade({ shadeId: "base-1", category: "base", priceIdr: 120000 }),
  makeShade({ shadeId: "blush-slow", category: "blush", shadeName: "Slow Blush", priceIdr: 200000, stockQty: 25, styleTags: ["natural", "soft_glam"] }),
  makeShade({ shadeId: "lip-1", category: "lip", priceIdr: 150000, styleTags: ["natural"] }),
  makeShade({ shadeId: "powder-slow", category: "setting_powder", shadeName: "Slow Powder", priceIdr: 100000, stockQty: 15, styleTags: ["natural"] }),
  makeShade({ shadeId: "cool-base", category: "base", undertones: ["cool"], skintones: ["fair"], styleTags: ["natural"] }),
];

describe("slow-moving (sell-through)", () => {
  it("menghitung sell-through = terjual / (terjual + stok)", () => {
    expect(computeSellThrough(10, 40)).toBeCloseTo(0.2, 5);
    expect(computeSellThrough(0, 20)).toBe(0);
    expect(computeSellThrough(0, 0)).toBe(0);
  });

  it("slow-moving bila sell-through < 20% dan stok > 5", () => {
    expect(isSlowMoving(5, 30)).toBe(true); // 14.3%, stok 30
    expect(isSlowMoving(10, 40)).toBe(false); // tepat 20% bukan < 20%
    expect(isSlowMoving(0, 5)).toBe(false); // stok tidak > 5
    expect(isSlowMoving(0, 6)).toBe(true);
    expect(isSlowMoving(50, 10)).toBe(false);
  });
});

describe("buildPromoConfig", () => {
  const baseInput = {
    slowShade: catalog[1],
    segment: { undertone: "warm" as const, skintone: "medium" as const },
    budgetIdr: 500000,
    discountPercent: 20,
    catalog,
    rules: DEFAULT_BUNDLE_RULES,
  };

  it("memaksa shade slow-moving masuk dengan harga diskon dan total <= budget", () => {
    const result = buildPromoConfig(baseInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const config = result.config;
    expect(config.style).toBe("natural");
    expect(config.promoPriceIdr).toBe(160000);
    expect(config.originalPriceIdr).toBe(200000);
    expect(config.items[0].shadeId).toBe("blush-slow");
    expect(config.items[0].priceIdr).toBe(160000);
    expect(config.items[0].originalPriceIdr).toBe(200000);
    expect(config.items[0].badge).toBe("Promo");
    expect(config.items[0].optional).toBe(false);
    expect(config.items.map((i) => i.category).sort()).toEqual(["base", "blush", "lip"]);
    expect(config.totalIdr).toBe(160000 + 120000 + 150000);
    expect(config.totalIdr).toBeLessThanOrEqual(baseInput.budgetIdr);
    expect(parsePromoConfig(JSON.stringify(config))).toEqual(config);
    expect(config.items.every((item) => item.hex.startsWith("#"))).toBe(true);
  });

  it("shade berkategori opsional menjadi item opsional dalam bundle promo", () => {
    const rules: BundleRules = { ...DEFAULT_BUNDLE_RULES, optionalCategories: ["setting_powder", "highlighter"] };
    const result = buildPromoConfig({
      ...baseInput,
      slowShade: catalog[3],
      budgetIdr: 600000,
      discountPercent: 10,
      rules,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.items[0].category).toBe("setting_powder");
    expect(result.config.items[0].optional).toBe(true);
    expect(result.config.items[0].priceIdr).toBe(90000);
    expect(result.config.items.map((i) => i.category).sort()).toEqual(["base", "blush", "lip", "setting_powder"]);
    expect(result.config.totalIdr).toBeLessThanOrEqual(600000);
  });

  it("menolak segmen tidak cocok, stok tidak layak, dan budget kurang", () => {
    expect(buildPromoConfig({ ...baseInput, segment: { undertone: "cool", skintone: "medium" } }).ok).toBe(false);
    expect(buildPromoConfig({ ...baseInput, segment: { undertone: "warm", skintone: "fair" } }).ok).toBe(false);
    expect(buildPromoConfig({ ...baseInput, slowShade: makeShade({ shadeId: "x", category: "blush", stockQty: 5 }) }).ok).toBe(false);
    const lowBudget = buildPromoConfig({ ...baseInput, budgetIdr: 100000 });
    expect(lowBudget.ok).toBe(false);
    if (!lowBudget.ok) expect(lowBudget.error).toMatch(/budget/i);
    const tooSmall = buildPromoConfig({ ...baseInput, budgetIdr: 300000 });
    expect(tooSmall.ok).toBe(false);
    if (!tooSmall.ok) expect(tooSmall.error).toMatch(/minimum/i);
  });
});

describe("promo cocok profil, budget, dan stok", () => {
  const built = buildPromoConfig({
    slowShade: catalog[1],
    segment: { undertone: "warm", skintone: "medium" },
    budgetIdr: 500000,
    discountPercent: 20,
    catalog,
    rules: DEFAULT_BUNDLE_RULES,
  });
  const config = (built.ok ? built.config : null) as PromoConfig;
  const profile = { style: "natural" as const, undertone: "warm" as const, skintone: "medium" as const };

  it("mencocokkan segmen, gaya, dan budget", () => {
    expect(config).not.toBeNull();
    expect(promoMatchesProfile(config, { ...profile, budgetIdr: 450000 })).toBe(true);
    expect(promoMatchesProfile(config, { ...profile, budgetIdr: config.totalIdr })).toBe(true);
    expect(promoMatchesProfile(config, { ...profile, budgetIdr: config.totalIdr - 1 })).toBe(false);
    expect(promoMatchesProfile(config, { ...profile, budgetIdr: null })).toBe(true);
    expect(promoMatchesProfile(config, { ...profile, style: "bold", budgetIdr: 500000 })).toBe(false);
    expect(promoMatchesProfile(config, { ...profile, undertone: "cool", budgetIdr: 500000 })).toBe(false);
    expect(promoMatchesProfile(config, { ...profile, skintone: "fair", budgetIdr: 500000 })).toBe(false);
  });

  it("selectActivePromosForProfile memfilter status, profil, dan stok", () => {
    const shadesById = new Map(catalog.map((shade) => [shade.shadeId, shade]));
    const rows = [
      { id: "ok", title: "Promo OK", status: "APPROVED", config: JSON.stringify(config) },
      { id: "proposed", title: "Masih usulan", status: "PROPOSED", config: JSON.stringify(config) },
      { id: "rejected", title: "Ditolak", status: "REJECTED", config: JSON.stringify(config) },
      { id: "rusak", title: "Rusak", status: "APPROVED", config: "{bukan json" },
    ];
    const offers = selectActivePromosForProfile(rows, { ...profile, budgetIdr: 500000 }, shadesById);
    expect(offers.map((offer) => offer.id)).toEqual(["ok"]);
    expect(selectActivePromosForProfile(rows, { ...profile, budgetIdr: 100000 }, shadesById)).toHaveLength(0);
    const outOfStock = new Map(shadesById);
    outOfStock.set("base-1", { ...catalog[0], stockQty: 0 });
    expect(selectActivePromosForProfile(rows, { ...profile, budgetIdr: 500000 }, outOfStock)).toHaveLength(0);
  });
});

describe("validasi promo & cart PROMO", () => {
  it("validasi payload usulan promo", () => {
    const valid = {
      shadeId: "blush-slow",
      segment: { undertone: "warm", skintone: "medium" },
      budgetIdr: 500000,
      discountPercent: 15,
      note: "  Dorong minggu ini  ",
    };
    expect(validatePromoProposalPayload(valid)).toEqual({
      ok: true,
      data: {
        shadeId: "blush-slow",
        segment: { undertone: "warm", skintone: "medium" },
        budgetIdr: 500000,
        discountPercent: 15,
        note: "Dorong minggu ini",
      },
    });
    expect(validatePromoProposalPayload({ ...valid, discountPercent: 0 }).ok).toBe(false);
    expect(validatePromoProposalPayload({ ...valid, discountPercent: 51 }).ok).toBe(false);
    expect(validatePromoProposalPayload({ ...valid, budgetIdr: -1 }).ok).toBe(false);
    expect(validatePromoProposalPayload({ ...valid, budgetIdr: 1.5 }).ok).toBe(false);
    expect(validatePromoProposalPayload({ ...valid, segment: { undertone: "x", skintone: "medium" } }).ok).toBe(false);
    expect(validatePromoProposalPayload({ ...valid, shadeId: " " }).ok).toBe(false);
    expect(validatePromoProposalPayload({ ...valid, note: "x".repeat(301) }).ok).toBe(false);
  });

  it("validasi keputusan promo", () => {
    expect(validatePromoDecisionPayload({ decision: "APPROVE", note: "ok" })).toEqual({
      ok: true,
      data: { decision: "APPROVE", note: "ok" },
    });
    expect(validatePromoDecisionPayload({ decision: "REJECT" })).toEqual({
      ok: true,
      data: { decision: "REJECT", note: null },
    });
    expect(validatePromoDecisionPayload({ decision: "MAYBE" }).ok).toBe(false);
    expect(validatePromoDecisionPayload({ decision: "APPROVE", note: 123 }).ok).toBe(false);
  });

  it("payload cart PROMO wajib menyertakan promoBundleId; mode lain menolaknya", () => {
    const base = {
      style: "natural",
      budgetIdr: 500000,
      mode: "PROMO",
      promoBundleId: "promo-1",
      items: [{ shadeId: "blush-slow", role: "blush", optional: false, reason: "Promo" }],
    };
    const promo = validateCartAddPayload(base);
    expect(promo.ok).toBe(true);
    if (promo.ok) expect(promo.data.promoBundleId).toBe("promo-1");
    expect(validateCartAddPayload({ ...base, promoBundleId: null }).ok).toBe(false);
    expect(validateCartAddPayload({ ...base, promoBundleId: "x".repeat(65) }).ok).toBe(false);
    expect(validateCartAddPayload({ ...base, mode: "MAIN" }).ok).toBe(false);
    const main = validateCartAddPayload({ ...base, mode: "MAIN", promoBundleId: undefined });
    expect(main.ok).toBe(true);
    if (main.ok) expect(main.data.promoBundleId).toBeNull();
  });
});
