import { describe, expect, it } from "vitest";
import type { BundleShade } from "@/lib/bundle-engine";
import {
  buildClearanceBundle,
  buildProductRecommendations,
  buildRecommendationCandidates,
  isClearanceEligible,
  referenceSkinLab,
  scoreRecommendationCandidate,
  type RecommendationInput,
} from "@/lib/recommendation";

const makeShade = (overrides: Partial<BundleShade> & Pick<BundleShade, "shadeId" | "category">): BundleShade => ({
  productId: `prod-${overrides.shadeId}`,
  brand: "Brand Uji",
  productName: `Produk ${overrides.shadeId}`,
  shadeName: `Shade ${overrides.shadeId}`,
  hex: "#D8AD86",
  undertones: ["warm"],
  skintones: ["medium"],
  styleTags: ["soft_glam", "natural"],
  priceIdr: 100000,
  stockQty: 20,
  rating: 4.5,
  isHero: false,
  dupeGroup: null,
  ...overrides,
});

const warmMedium: RecommendationInput = {
  style: "soft_glam",
  undertone: "warm",
  skintone: "medium",
  budgetIdr: null,
};

const catalog: BundleShade[] = [
  // BASE: warna & label selaras (fair cool, light neutral, medium warm, deep warm)
  makeShade({
    shadeId: "base-fair-cool",
    category: "base",
    hex: "#F4D6C8",
    undertones: ["cool"],
    skintones: ["fair", "light"],
    isHero: true,
  }),
  makeShade({
    shadeId: "base-light-neutral",
    category: "base",
    hex: "#E7C2A6",
    undertones: ["neutral"],
    skintones: ["light", "medium"],
  }),
  makeShade({
    shadeId: "base-medium-warm",
    category: "base",
    hex: "#C39266",
    undertones: ["warm"],
    skintones: ["medium", "tan"],
    priceIdr: 180000,
  }),
  makeShade({
    shadeId: "base-deep-warm",
    category: "base",
    hex: "#7C4A32",
    undertones: ["warm"],
    skintones: ["deep"],
    priceIdr: 150000,
  }),
  makeShade({ shadeId: "base-oos", category: "base", stockQty: 0 }),
  // Kategori lain
  makeShade({
    shadeId: "powder-1",
    category: "setting_powder",
    hex: "#F3E5D8",
    undertones: ["neutral", "warm", "cool"],
    skintones: ["fair", "light", "medium", "tan", "deep"],
    styleTags: ["soft_glam", "natural", "douyin", "bold"],
    priceIdr: 90000,
  }),
  makeShade({ shadeId: "lip-1", category: "lip", hex: "#B52438", undertones: ["warm", "neutral"], skintones: ["medium", "tan"], priceIdr: 120000 }),
  makeShade({ shadeId: "lip-2", category: "lip", hex: "#D9788C", undertones: ["cool"], skintones: ["fair", "light"], priceIdr: 80000 }),
  makeShade({ shadeId: "eye-1", category: "eyeshadow", hex: "#B07A62", undertones: ["warm"], skintones: ["light", "medium", "tan"], styleTags: ["soft_glam", "bold", "natural", "douyin"], priceIdr: 140000 }),
  makeShade({ shadeId: "blush-1", category: "blush", hex: "#F08A72", undertones: ["warm"], skintones: ["light", "medium", "tan"], priceIdr: 110000 }),
  // Kandidat bundle hemat (slow-moving / stok besar)
  makeShade({
    shadeId: "slow-base",
    category: "base",
    hex: "#B07A52",
    undertones: ["warm"],
    skintones: ["tan"],
    priceIdr: 85000,
    stockQty: 25,
    isBundleable: true,
    unitsSold: 2,
  }),
  makeShade({
    shadeId: "slow-lip",
    category: "lip",
    hex: "#B52438",
    undertones: ["warm"],
    skintones: ["tan", "deep"],
    priceIdr: 60000,
    stockQty: 35,
    isBundleable: true,
    unitsSold: 1,
  }),
  makeShade({
    shadeId: "slow-blush-not-bundleable",
    category: "blush",
    hex: "#F08A72",
    undertones: ["warm"],
    skintones: ["medium", "tan"],
    priceIdr: 50000,
    stockQty: 22,
    isBundleable: false,
    unitsSold: 0,
  }),
  makeShade({
    shadeId: "bundleable-fast-mover",
    category: "blush",
    hex: "#F08A72",
    undertones: ["warm"],
    skintones: ["medium", "tan"],
    priceIdr: 50000,
    stockQty: 4,
    isBundleable: true,
    unitsSold: 80,
  }),
];

describe("kedekatan warna base dengan tone kulit (ΔE)", () => {
  it("referensi CIELAB mengikuti skintone & undertone", () => {
    const warm = referenceSkinLab("medium", "warm");
    const cool = referenceSkinLab("fair", "cool");
    expect(warm.b).toBeGreaterThan(cool.b);
    expect(cool.L).toBeGreaterThan(warm.L);
  });

  it("memilih shade base yang paling dekat dengan tone kulit hasil analisis", () => {
    const fairCoolSkinLab = referenceSkinLab("fair", "cool");
    const fairCandidates = buildRecommendationCandidates(
      "base",
      catalog,
      { ...warmMedium, undertone: "cool", skintone: "fair", skinLab: fairCoolSkinLab },
      undefined,
    );
    expect(fairCandidates[0].shade.shadeId).toBe("base-fair-cool");

    const warmMediumSkinLab = referenceSkinLab("medium", "warm");
    const warmCandidates = buildRecommendationCandidates(
      "base",
      catalog,
      { ...warmMedium, skinLab: warmMediumSkinLab },
      undefined,
    );
    expect(warmCandidates[0].shade.shadeId).toBe("base-medium-warm");
    expect(warmCandidates[0].colorDeltaE).not.toBeNull();
    expect(warmCandidates[0].colorFitScore).toBeGreaterThan(0);
    expect(warmCandidates[0].score).toBeGreaterThan(warmCandidates[0].baseScore);
  });

  it("shade stok habis tidak pernah menjadi kandidat", () => {
    const ids = buildRecommendationCandidates("base", catalog, warmMedium).map((c) => c.shade.shadeId);
    expect(ids).not.toContain("base-oos");
  });

  it("skor kandidat memasukkan bonus hero & kedekatan warna", () => {
    const candidate = scoreRecommendationCandidate(
      catalog.find((shade) => shade.shadeId === "base-fair-cool")!,
      { ...warmMedium, undertone: "cool", skintone: "fair" },
    );
    expect(candidate.heroBonus).toBeGreaterThan(0);
    expect(candidate.score).toBe(Math.round((candidate.baseScore + candidate.colorFitScore + candidate.heroBonus) * 100) / 100);
  });
});

describe("buildProductRecommendations — rekomendasi produk utama", () => {
  it("budget unlimited merekomendasikan produk terbaik per kategori yang tersedia", () => {
    const result = buildProductRecommendations(warmMedium, catalog);
    expect(result.status).toBe("OK");
    expect(result.input.budgetIdr).toBeNull();
    expect(result.leftoverIdr).toBeNull();
    expect(result.items.map((item) => item.category)).toEqual([
      "base",
      "setting_powder",
      "lip",
      "eyeshadow",
      "blush",
    ]);
    const base = result.items.find((item) => item.category === "base")!;
    expect(base.shadeId).toBe("base-medium-warm");
    expect(base.reason).toMatch(/ΔE/);
    expect(result.totalIdr).toBe(result.items.reduce((sum, item) => sum + item.priceIdr, 0));
    const highlighter = result.categories.find((category) => category.category === "highlighter")!;
    expect(highlighter.status).toBe("NO_PRODUCTS");
    expect(highlighter.message).toMatch(/Belum ada produk/i);
    expect(result.categories.every((category) => category.status !== "OVER_BUDGET" || category.category === "highlighter")).toBe(true);
  });

  it("kategori tanpa produk di katalog dilaporkan NO_PRODUCTS tanpa menggagalkan kategori lain", () => {
    const result = buildProductRecommendations(warmMedium, catalog);
    const powder = result.categories.find((category) => category.category === "setting_powder")!;
    expect(powder.status).toBe("RECOMMENDED");
    expect(powder.item?.shadeId).toBe("powder-1");
    const highlighter = result.categories.find((category) => category.category === "highlighter")!;
    expect(highlighter.status).toBe("NO_PRODUCTS");
    expect(highlighter.item).toBeNull();
  });

  it("budget terbatas: total tidak melebihi budget dan kategori yang tak muat diberi status", () => {
    const result = buildProductRecommendations({ ...warmMedium, budgetIdr: 300000 }, catalog);
    expect(result.status).toBe("OK");
    expect(result.totalIdr).toBeLessThanOrEqual(300000);
    expect(result.leftoverIdr).toBe(300000 - result.totalIdr);
    expect(result.items.length).toBeGreaterThan(0);
    for (const category of result.categories) {
      if (category.status === "RECOMMENDED") {
        expect(result.items.some((item) => item.category === category.category)).toBe(true);
      } else if (category.status === "OVER_BUDGET") {
        expect(category.item).toBeNull();
        expect(category.cheapestPriceIdr).not.toBeNull();
        expect(category.message).toBeTruthy();
      }
    }
    const eye = result.categories.find((category) => category.category === "eyeshadow")!;
    expect(eye.status).toBe("OVER_BUDGET");
    expect(eye.message).toMatch(/belum dipilih|melebihi budget/i);
  });

  it("budget sangat kecil menghasilkan EMPTY dengan pesan produk termurah", () => {
    const result = buildProductRecommendations({ ...warmMedium, budgetIdr: 1000 }, catalog);
    expect(result.status).toBe("EMPTY");
    expect(result.items).toEqual([]);
    expect(result.totalIdr).toBe(0);
    expect(result.message).toMatch(/termurah/i);
    expect(result.categories.every((category) => category.status !== "RECOMMENDED")).toBe(true);
  });

  it("kategori rekomendasi dinamis mengikuti look yang diminta", () => {
    const result = buildProductRecommendations({ ...warmMedium, categories: ["base", "lip"] }, catalog);
    expect(result.status).toBe("OK");
    expect(result.items.map((item) => item.category)).toEqual(["base", "lip"]);
    expect(result.categories.map((category) => category.category)).toEqual(["base", "lip"]);
    expect(result.totalIdr).toBe(
      result.items.reduce((sum, item) => sum + item.priceIdr, 0),
    );
  });

  it("deterministik dan tidak mengubah katalog", () => {
    const snapshot = JSON.stringify(catalog);
    const first = buildProductRecommendations(warmMedium, catalog);
    const second = buildProductRecommendations(warmMedium, catalog);
    expect(first).toEqual(second);
    expect(JSON.stringify(catalog)).toBe(snapshot);
  });
});

describe("bundle sekunder 'Ambil Bundle Lebih Hemat'", () => {
  it("hanya shade bundle-able yang kurang laku / stok besar yang layak", () => {
    const byId = new Map(catalog.map((shade) => [shade.shadeId, shade]));
    expect(isClearanceEligible(byId.get("slow-base")!)).toBe(true);
    expect(isClearanceEligible(byId.get("slow-lip")!)).toBe(true); // stok >= 30
    expect(isClearanceEligible(byId.get("slow-blush-not-bundleable")!)).toBe(false);
    expect(isClearanceEligible(byId.get("bundleable-fast-mover")!)).toBe(false);
    expect(isClearanceEligible(makeShade({ shadeId: "no-flag", category: "base", stockQty: 40, isBundleable: false }))).toBe(false);
    expect(isClearanceEligible(makeShade({ shadeId: "oos", category: "base", stockQty: 0, isBundleable: true }))).toBe(false);
  });

  it("memakai hanya produk yang dicentang bundle-able & menghitung hemat vs rekomendasi utama", () => {
    const primary = buildProductRecommendations(warmMedium, catalog);
    const clearance = buildClearanceBundle(warmMedium, catalog, undefined, primary);
    expect(clearance.status).toBe("OK");
    expect(clearance.items.map((item) => item.shadeId).sort()).toEqual(["slow-base", "slow-lip"]);
    expect(clearance.items.every((item) => item.badge !== "Promo")).toBe(true);
    expect(clearance.items[0].reason).toMatch(/bundle lebih hemat/i);
    expect(clearance.totalIdr).toBe(85000 + 60000);
    expect(clearance.comparisonTotalIdr).toBe(180000 + 120000);
    expect(clearance.savingsIdr).toBe(155000);
    expect(clearance.eligibleCount).toBe(2);
  });

  it("tanpa produk bundle-able mengembalikan EMPTY dengan pesan ramah pengguna", () => {
    const onlyNonBundleable = catalog.filter((shade) => !shade.isBundleable);
    const result = buildClearanceBundle(warmMedium, onlyNonBundleable);
    expect(result.status).toBe("EMPTY");
    expect(result.items).toEqual([]);
    expect(result.message).toMatch(/special promo/i);
    expect(result.message).not.toMatch(/bundle-able|stok lama|admin/i);
  });

  it("budget tidak cukup untuk bundle hemat mengembalikan EMPTY", () => {
    const result = buildClearanceBundle({ ...warmMedium, budgetIdr: 50000 }, catalog);
    expect(result.status).toBe("EMPTY");
    expect(result.message).toMatch(/termurah/i);
  });

  it("budget terbatas memilih subset yang muat", () => {
    const result = buildClearanceBundle({ ...warmMedium, budgetIdr: 100000 }, catalog);
    expect(result.status).toBe("OK");
    expect(result.totalIdr).toBeLessThanOrEqual(100000);
    expect(result.items.map((item) => item.shadeId)).toEqual(["slow-base"]);
  });
});
