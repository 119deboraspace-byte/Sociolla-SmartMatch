import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildBundle,
  matchesProfile,
  scoreShade,
  type BundleInput,
  type BundleShade,
} from "@/lib/bundle-engine";
import { parseProductsCsv } from "@/lib/products-csv";

const PROFILE: Pick<BundleInput, "style" | "undertone" | "skintone"> = {
  style: "soft_glam",
  undertone: "warm",
  skintone: "medium",
};

const makeShade = (overrides: Partial<BundleShade> & Pick<BundleShade, "shadeId" | "category">): BundleShade => ({
  productId: `prod-${overrides.shadeId}`,
  brand: "Brand Uji",
  productName: `Produk ${overrides.shadeId}`,
  shadeName: `Shade ${overrides.shadeId}`,
  hex: "#D8A983",
  undertones: ["warm"],
  skintones: ["medium"],
  styleTags: ["soft_glam"],
  priceIdr: 100000,
  stockQty: 10,
  rating: 4.5,
  isHero: false,
  dupeGroup: null,
  ...overrides,
});

const catalog: BundleShade[] = [
  // BASE
  makeShade({
    shadeId: "base-hero",
    productId: "prod-base-hero",
    brand: "Auralis",
    productName: "Silk Veil Foundation",
    category: "base",
    priceIdr: 300000,
    rating: 4.8,
    isHero: true,
    dupeGroup: "base-silk",
  }),
  makeShade({
    shadeId: "base-dupe",
    productId: "prod-base-dupe",
    brand: "Nusa Glow",
    productName: "Second Skin Tint",
    category: "base",
    priceIdr: 150000,
    rating: 4.4,
    dupeGroup: "base-silk",
  }),
  makeShade({
    shadeId: "base-lowstock",
    productId: "prod-base-lowstock",
    brand: "Mirae Beauty",
    productName: "Cloud Cushion",
    category: "base",
    priceIdr: 280000,
    rating: 4.8,
    stockQty: 3,
  }),
  makeShade({
    shadeId: "base-oos",
    productId: "prod-base-oos",
    brand: "Stok Habis",
    productName: "Habis Foundation",
    category: "base",
    priceIdr: 50000,
    rating: 5,
    stockQty: 0,
  }),
  makeShade({
    shadeId: "base-cool",
    productId: "prod-base-cool",
    brand: "Undertone Lain",
    productName: "Cool Foundation",
    category: "base",
    undertones: ["cool"],
    priceIdr: 90000,
    rating: 4.9,
  }),
  // BLUSH
  makeShade({
    shadeId: "blush-hero",
    productId: "prod-blush-hero",
    brand: "Sekar Studio",
    productName: "Petal Blush",
    category: "blush",
    priceIdr: 200000,
    rating: 4.7,
    isHero: true,
    dupeGroup: "blush-petal",
  }),
  makeShade({
    shadeId: "blush-dupe",
    productId: "prod-blush-dupe",
    brand: "Pijar Lab",
    productName: "Blur Cheek Tint",
    category: "blush",
    priceIdr: 90000,
    rating: 4.3,
    dupeGroup: "blush-petal",
  }),
  makeShade({
    shadeId: "blush-alt",
    productId: "prod-blush-alt",
    brand: "Velvet & Co",
    productName: "Velvet Cheek Cream",
    category: "blush",
    priceIdr: 180000,
    rating: 4.5,
    dupeGroup: "blush-velvet",
  }),
  // LIP
  makeShade({
    shadeId: "lip-hero",
    productId: "prod-lip-hero",
    brand: "Monika Atelier",
    productName: "Satin Kiss Lipstick",
    category: "lip",
    priceIdr: 250000,
    rating: 4.8,
    isHero: true,
    dupeGroup: "lip-satin",
  }),
  makeShade({
    shadeId: "lip-dupe",
    productId: "prod-lip-dupe",
    brand: "Tinta Beauty",
    productName: "Juicy Lip Stain",
    category: "lip",
    priceIdr: 80000,
    rating: 4.4,
    dupeGroup: "lip-satin",
  }),
  // OPSIONAL
  makeShade({
    shadeId: "powder-hero",
    productId: "prod-powder-hero",
    brand: "Auralis",
    productName: "Soft Focus Powder",
    category: "setting_powder",
    priceIdr: 300000,
    rating: 4.7,
    isHero: true,
    dupeGroup: "powder-soft",
  }),
  makeShade({
    shadeId: "powder-dupe",
    productId: "prod-powder-dupe",
    brand: "Nusa Glow",
    productName: "Rice Veil Powder",
    category: "setting_powder",
    priceIdr: 120000,
    rating: 4.3,
    dupeGroup: "powder-soft",
  }),
  makeShade({
    shadeId: "glow-hero",
    productId: "prod-glow-hero",
    brand: "Sekar Studio",
    productName: "Moon Glow Highlighter",
    category: "highlighter",
    priceIdr: 200000,
    rating: 4.6,
    isHero: true,
    dupeGroup: "glow-moon",
  }),
  makeShade({
    shadeId: "glow-dupe",
    productId: "prod-glow-dupe",
    brand: "Pijar Lab",
    productName: "Dew Drop Highlighter",
    category: "highlighter",
    priceIdr: 90000,
    rating: 4.2,
    dupeGroup: "glow-moon",
  }),
];

const input = (budgetIdr: number | null, extra: Partial<BundleInput> = {}): BundleInput => ({
  ...PROFILE,
  budgetIdr,
  ...extra,
});

describe("scoreShade & matchesProfile", () => {
  it("menghitung skor = shade match + gaya + rating - penalti stok menipis", () => {
    const hero = catalog.find((s) => s.shadeId === "base-hero")!;
    const scored = scoreShade(hero, PROFILE);
    // 40 (undertone) + 40 (skintone) + 30 (gaya) + 4.8*4 (19.2) = 129.2
    expect(scored.score).toBe(129.2);
    expect(scored.breakdown).toEqual({
      shadeMatch: 80,
      styleMatch: 30,
      ratingScore: 19.2,
      lowStockPenalty: 0,
    });
  });

  it("memberi penalti untuk stok menipis (<= 5)", () => {
    const lowStock = catalog.find((s) => s.shadeId === "base-lowstock")!;
    const scored = scoreShade(lowStock, PROFILE);
    expect(scored.breakdown.lowStockPenalty).toBe(10);
    // rating sama dengan hero (4.8) tetapi kena penalti 10
    expect(scored.score).toBe(119.2);
  });

  it("menolak shade stok 0, undertone lain, atau gaya lain", () => {
    expect(matchesProfile(catalog.find((s) => s.shadeId === "base-oos")!, PROFILE)).toBe(false);
    expect(matchesProfile(catalog.find((s) => s.shadeId === "base-cool")!, PROFILE)).toBe(false);
    expect(matchesProfile(catalog.find((s) => s.shadeId === "base-hero")!, PROFILE)).toBe(true);
    expect(
      matchesProfile(catalog.find((s) => s.shadeId === "base-hero")!, {
        ...PROFILE,
        style: "douyin",
      }),
    ).toBe(false);
  });
});

describe("buildBundle — dengan budget", () => {
  it("tidak pernah melebihi budget dan memilih 1 produk per kategori wajib", () => {
    const result = buildBundle(input(700000), catalog);
    expect(result.status).toBe("OK");
    expect(result.totalIdr).toBeLessThanOrEqual(700000);
    expect(result.items.map((i) => i.category)).toEqual(["base", "blush", "lip"]);
    expect(result.totalIdr).toBe(result.items.reduce((s, i) => s + i.priceIdr, 0));
    expect(result.leftoverIdr).toBe(700000 - result.totalIdr);
  });

  it("memilih kombinasi skor tertinggi; bila skor seri pilih total lebih murah", () => {
    // 700k: base-hero + blush-hero + lip-dupe (580k, skor 383.6)
    // seri dengan base-hero + blush-dupe + lip-hero (640k, skor 383.6)
    const result = buildBundle(input(700000), catalog);
    expect(result.items.map((i) => i.shadeId)).toEqual([
      "base-hero",
      "blush-hero",
      "lip-dupe",
    ]);
    expect(result.totalIdr).toBe(580000);
    expect(result.leftoverIdr).toBe(120000);
  });

  it("tidak pernah menampilkan shade stok 0 di semua bagian hasil", () => {
    const result = buildBundle(input(700000), catalog);
    const all = [
      ...result.items,
      ...result.optionals,
      ...(result.saver?.items ?? []),
      ...(result.upgrade?.items ?? []),
    ];
    expect(all.length).toBeGreaterThan(0);
    for (const item of all) {
      expect(item.stockQty).toBeGreaterThan(0);
      expect(item.shadeId).not.toBe("base-oos");
    }
  });

  it("memakai dupe ketika merek utama tidak muat budget", () => {
    const result = buildBundle(input(350000), catalog);
    expect(result.status).toBe("OK");
    expect(result.totalIdr).toBeLessThanOrEqual(350000);
    const base = result.items.find((i) => i.category === "base")!;
    expect(base.shadeId).toBe("base-dupe");
    expect(base.badge).toBe("Dupe");
    expect(base.reason.toLowerCase()).toContain("dupe");
    const blush = result.items.find((i) => i.category === "blush")!;
    expect(blush.shadeId).toBe("blush-dupe");
    expect(blush.priceIdr).toBeLessThan(200000);
  });

  it("menyebut merek utama tidak muat bila harga hero sendiri di atas budget", () => {
    const smallCatalog: BundleShade[] = [
      makeShade({
        shadeId: "h-base",
        productId: "p-hero",
        brand: "Auralis",
        productName: "Hero Mahal",
        category: "base",
        priceIdr: 500000,
        rating: 4.9,
        isHero: true,
        dupeGroup: "g1",
      }),
      makeShade({
        shadeId: "d-base",
        productId: "p-dupe",
        brand: "Nusa Glow",
        productName: "Dupe Murah",
        category: "base",
        priceIdr: 150000,
        rating: 4.4,
        dupeGroup: "g1",
      }),
    ];
    const result = buildBundle(
      { ...PROFILE, budgetIdr: 200000, requiredCategories: ["base"] },
      smallCatalog,
    );
    expect(result.status).toBe("OK");
    expect(result.items[0].shadeId).toBe("d-base");
    expect(result.items[0].reason).toContain("tidak muat budget");
    expect(result.totalIdr).toBe(150000);
  });

  it("menampilkan budget minimum bila budget terlalu kecil", () => {
    const result = buildBundle(input(319999), catalog);
    expect(result.status).toBe("BUDGET_TOO_LOW");
    expect(result.items).toEqual([]);
    expect(result.totalIdr).toBe(0);
    expect(result.minimumBudgetIdr).toBe(320000); // 150k + 90k + 80k
    expect(result.minimumBudgetItems.map((i) => i.shadeName)).toHaveLength(3);
    expect(result.minimumBudgetItems.map((i) => i.category)).toEqual([
      "base",
      "blush",
      "lip",
    ]);
    expect(result.message).toContain("Rp320.000");
  });

  it("menerima budget yang persis sama dengan total minimum", () => {
    const result = buildBundle(input(320000), catalog);
    expect(result.status).toBe("OK");
    expect(result.totalIdr).toBe(320000);
    expect(result.leftoverIdr).toBe(0);
    expect(result.optionals).toEqual([]);
    expect(result.saver).toBeNull();
  });

  it("menolak budget negatif atau tidak valid sebagai budget terlalu kecil", () => {
    expect(buildBundle(input(-1000), catalog).status).toBe("BUDGET_TOO_LOW");
    expect(buildBundle(input(Number.NaN), catalog).status).toBe("BUDGET_TOO_LOW");
  });

  it("menawarkan setting powder / highlighter opsional hanya bila sisa budget cukup", () => {
    const result = buildBundle(input(700000), catalog);
    // sisa 120.000: powder-dupe (120k) dan glow-dupe (90k) muat; hero tidak muat
    expect(result.optionals.map((i) => i.shadeId)).toEqual(["powder-dupe", "glow-dupe"]);
    for (const optional of result.optionals) {
      expect(optional.optional).toBe(true);
      expect(optional.badge).toBe("Opsional");
      expect(optional.priceIdr).toBeLessThanOrEqual(result.leftoverIdr!);
    }
    // opsional tidak menambah total bundle utama
    expect(result.totalIdr).toBe(580000);
  });

  it("tidak menawarkan opsional bila sisa budget tidak cukup", () => {
    const result = buildBundle(input(400000), catalog);
    // main semua dupe = 320k, sisa 80k < harga opsional termurah (90k)
    expect(result.totalIdr).toBe(320000);
    expect(result.leftoverIdr).toBe(80000);
    expect(result.optionals).toEqual([]);
  });

  it("menyediakan swap Lebih Hemat (dupe) tanpa mengubah bundle utama", () => {
    const result = buildBundle(input(700000), catalog);
    expect(result.saver).not.toBeNull();
    const saver = result.saver!;
    expect(saver.mode).toBe("SAVER");
    expect(saver.totalIdr).toBeLessThan(result.totalIdr);
    expect(saver.differenceIdr).toBe(result.totalIdr - saver.totalIdr);
    expect(saver.items.find((i) => i.category === "base")!.shadeId).toBe("base-dupe");
    expect(saver.items.find((i) => i.category === "blush")!.shadeId).toBe("blush-dupe");
    // bundle utama tetap tidak berubah
    expect(result.items.map((i) => i.shadeId)).toEqual([
      "base-hero",
      "blush-hero",
      "lip-dupe",
    ]);
  });

  it("menyediakan swap Naik Kelas maksimal 15% di atas budget dan berlabel", () => {
    const result = buildBundle(input(700000), catalog);
    expect(result.upgrade).not.toBeNull();
    const upgrade = result.upgrade!;
    expect(upgrade.mode).toBe("UPGRADE");
    expect(upgrade.totalIdr).toBeGreaterThan(700000);
    expect(upgrade.totalIdr).toBeLessThanOrEqual(Math.floor(700000 * 1.15));
    expect(upgrade.differenceIdr).toBe(upgrade.totalIdr - 700000);
    expect(upgrade.overBudgetRatio).not.toBeNull();
    expect(upgrade.overBudgetRatio!).toBeLessThanOrEqual(0.15);
    expect(upgrade.label).toContain("Naik Kelas");
    expect(upgrade.label).toContain("di atas budget");
    expect(upgrade.items.map((i) => i.shadeId)).toEqual([
      "base-hero",
      "blush-hero",
      "lip-hero",
    ]);
    // bundle utama tetap <= budget
    expect(result.totalIdr).toBeLessThanOrEqual(700000);
  });

  it("tidak menawarkan Naik Kelas bila harga terbaik melebihi batas 15% atau skor tidak lebih tinggi", () => {
    // 600k: kandidat di atas budget (640k) berskor sama dengan bundle utama -> tidak ditawarkan
    const tie = buildBundle(input(600000), catalog);
    expect(tie.status).toBe("OK");
    expect(tie.totalIdr).toBeLessThanOrEqual(600000);
    expect(tie.upgrade).toBeNull();

    // 320k: semua hero 750k jauh di atas 320k*1.15 = 368k -> tidak ada upgrade
    const exact = buildBundle(input(320000), catalog);
    expect(exact.upgrade).toBeNull();
  });

  it("menghormati kategori wajib kustom", () => {
    const result = buildBundle(
      input(500000, { requiredCategories: ["base", "lip"] }),
      catalog,
    );
    expect(result.status).toBe("OK");
    expect(result.items.map((i) => i.category)).toEqual(["base", "lip"]);
    expect(result.totalIdr).toBeLessThanOrEqual(500000);
  });
});

describe("buildBundle — tanpa budget", () => {
  it("memilih hero products dengan skor dan rating tertinggi", () => {
    const result = buildBundle(input(null), catalog);
    expect(result.status).toBe("OK");
    expect(result.items.map((i) => i.shadeId)).toEqual([
      "base-hero",
      "blush-hero",
      "lip-hero",
    ]);
    for (const item of result.items) {
      expect(item.isHero).toBe(true);
      expect(item.badge).toBe("Hero");
      expect(item.reason).toContain("Hero");
    }
    expect(result.totalIdr).toBe(750000);
    expect(result.leftoverIdr).toBeNull();
    expect(result.saver).toBeNull();
    expect(result.upgrade).toBeNull();
  });

  it("menawarkan opsional terbaik tanpa terikat budget", () => {
    const result = buildBundle(input(null), catalog);
    expect(result.optionals.map((i) => i.shadeId)).toEqual(["powder-hero", "glow-hero"]);
    expect(result.optionals.every((i) => i.optional)).toBe(true);
  });

  it("jatuh ke kandidat skor tertinggi bila kategori tidak punya hero", () => {
    const noHero = catalog.filter((s) => s.category !== "blush" || !s.isHero);
    const result = buildBundle(input(null), noHero);
    const blush = result.items.find((i) => i.category === "blush")!;
    // blush-alt: 40+40+30+4.5*4 = 128.0 > blush-dupe: 40+40+30+4.3*4 = 127.2
    expect(blush.shadeId).toBe("blush-alt");
    expect(blush.isHero).toBe(false);
  });
});

describe("buildBundle — kasus khusus & kemurnian", () => {
  it("mengembalikan NO_CANDIDATES beserta kategori yang tidak tersedia", () => {
    const result = buildBundle(
      { ...PROFILE, style: "douyin", budgetIdr: 700000 },
      catalog,
    );
    expect(result.status).toBe("NO_CANDIDATES");
    expect(result.items).toEqual([]);
    expect(result.missingCategories).toEqual(["base", "blush", "lip"]);
    expect(result.message).toContain("Belum ada shade");
  });

  it("tidak mengubah katalog input (fungsi murni) dan deterministik", () => {
    const snapshot = JSON.stringify(catalog);
    const first = buildBundle(input(700000), catalog);
    const second = buildBundle(input(700000), catalog);
    expect(JSON.stringify(catalog)).toBe(snapshot);
    expect(first).toEqual(second);
  });

  it("setiap item rekomendasi memiliki alasan singkat", () => {
    const result = buildBundle(input(700000), catalog);
    const all = [
      ...result.items,
      ...result.optionals,
      ...(result.saver?.items ?? []),
      ...(result.upgrade?.items ?? []),
    ];
    for (const item of all) {
      expect(item.reason.length).toBeGreaterThan(15);
      expect(item.reason).not.toMatch(/undefined|NaN/);
    }
  });
});

describe("integrasi data dummy data/products.csv", () => {
  const content = readFileSync(resolve(process.cwd(), "data/products.csv"), "utf8");
  const groups = parseProductsCsv(content);
  const shades: BundleShade[] = groups.flatMap((group) =>
    group.shades.map((shade, index) => ({
      shadeId: `${group.brand}-${group.name}-${shade.shadeName}-${index}`.replace(/\s+/g, "-"),
      productId: `${group.brand}-${group.name}`.replace(/\s+/g, "-"),
      brand: group.brand,
      productName: group.name,
      category: group.category,
      shadeName: shade.shadeName,
      hex: shade.hex,
      undertones: shade.undertones,
      skintones: shade.skintones,
      styleTags: shade.styleTags,
      priceIdr: shade.priceIdr,
      stockQty: shade.stockQty,
      rating: group.rating,
      isHero: group.isHero,
      dupeGroup: group.dupeGroup,
    })),
  );

  it("menghasilkan bundle valid untuk profil default warm/medium/soft_glam", () => {
    const result = buildBundle(
      { style: "soft_glam", undertone: "warm", skintone: "medium", budgetIdr: 700000 },
      shades,
    );
    expect(result.status).toBe("OK");
    expect(result.items).toHaveLength(3);
    expect(result.totalIdr).toBeLessThanOrEqual(700000);
    for (const item of [...result.items, ...result.optionals]) {
      expect(item.stockQty).toBeGreaterThan(0);
      expect(item.hex).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("mengembalikan BUDGET_TOO_LOW dengan nominal minimum untuk budget kecil", () => {
    const result = buildBundle(
      { style: "soft_glam", undertone: "warm", skintone: "medium", budgetIdr: 100000 },
      shades,
    );
    expect(result.status).toBe("BUDGET_TOO_LOW");
    expect(result.minimumBudgetIdr).toBeGreaterThan(100000);
    expect(result.minimumBudgetItems).toHaveLength(3);
  });

  it("mode tanpa budget memilih hero untuk semua kategori wajib", () => {
    const result = buildBundle(
      { style: "soft_glam", undertone: "warm", skintone: "medium", budgetIdr: null },
      shades,
    );
    expect(result.status).toBe("OK");
    expect(result.items.every((i) => i.isHero)).toBe(true);
  });

  it("mengembalikan hasil terdefinisi untuk profil cool/deep/bold pada katalog 9 brand", () => {
    const result = buildBundle(
      { style: "bold", undertone: "cool", skintone: "deep", budgetIdr: 700000 },
      shades,
    );
    expect(["OK", "NO_CANDIDATES", "BUDGET_TOO_LOW"]).toContain(result.status);
    if (result.status === "OK") {
      expect(result.items).toHaveLength(3);
      expect(result.totalIdr).toBeLessThanOrEqual(700000);
    }
  });
});
