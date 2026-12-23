import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PRODUCT_CSV_COLUMNS,
  ProductCsvError,
  parseProductsCsv,
  splitPipeList,
} from "@/lib/products-csv";

const csvPath = resolve(process.cwd(), "data/products.csv");
const csvContent = readFileSync(csvPath, "utf8");
const header = csvContent.split(/\r?\n/)[0];

const validRow =
  "Auralis,Silk Veil Foundation,base,Porcelain 01,#F3D7C4,cool,fair,natural|soft_glam,389000,4.8,22,true,base-silk,https://example.invalid/dummy/test";

function csv(...rows: string[]) {
  return [header, ...rows].join("\n");
}

describe("data/products.csv (data dummy)", () => {
  const lines = csvContent.trim().split(/\r?\n/);

  it("memiliki 40-60 baris data contoh", () => {
    expect(lines.length - 1).toBeGreaterThanOrEqual(40);
    expect(lines.length - 1).toBeLessThanOrEqual(60);
  });

  it("memiliki kolom yang persis sesuai spesifikasi", () => {
    expect(lines[0].split(",")).toEqual([...PRODUCT_CSV_COLUMNS]);
  });

  it("dapat di-parse tanpa error validasi", () => {
    const groups = parseProductsCsv(csvContent);
    expect(groups.length).toBeGreaterThan(0);
    const shadeCount = groups.reduce((sum, g) => sum + g.shades.length, 0);
    expect(shadeCount).toBe(lines.length - 1);
  });

  it("semua produk ditandai dummy dan memakai brand fiktif", () => {
    const groups = parseProductsCsv(csvContent);
    for (const group of groups) {
      expect(group.isDummy, `${group.brand} — ${group.name}`).toBe(true);
      expect(group.sourceUrl ?? "").toMatch(/example\.invalid/);
    }
  });

  it("setiap shade memiliki hex valid, harga > 0, stok >= 0, dan tags yang dikenal", () => {
    const groups = parseProductsCsv(csvContent);
    for (const group of groups) {
      expect(group.shades.length).toBeGreaterThan(0);
      for (const shade of group.shades) {
        expect(shade.hex).toMatch(/^#[0-9A-F]{6}$/);
        expect(shade.priceIdr).toBeGreaterThan(0);
        expect(shade.stockQty).toBeGreaterThanOrEqual(0);
        expect(shade.undertones.length).toBeGreaterThan(0);
        expect(shade.skintones.length).toBeGreaterThan(0);
        expect(shade.styleTags.length).toBeGreaterThan(0);
      }
    }
  });

  it("memiliki produk hero dan dupe yang berbagi dupe_group", () => {
    const groups = parseProductsCsv(csvContent);
    const heroGroups = groups.filter((g) => g.isHero && g.dupeGroup);
    expect(heroGroups.length).toBeGreaterThan(0);
    for (const hero of heroGroups) {
      const dupes = groups.filter(
        (g) => !g.isHero && g.dupeGroup === hero.dupeGroup,
      );
      expect(dupes.length, `dupe untuk ${hero.dupeGroup}`).toBeGreaterThan(0);
    }
  });

  it("mencakup kategori base, blush, lip, setting_powder, highlighter", () => {
    const groups = parseProductsCsv(csvContent);
    const categories = new Set(groups.map((g) => g.category));
    expect(categories).toEqual(
      new Set(["base", "blush", "lip", "setting_powder", "highlighter"]),
    );
  });
});

describe("parseProductsCsv — validasi", () => {
  it("mengelompokkan beberapa shade ke satu produk", () => {
    const groups = parseProductsCsv(
      csv(
        validRow,
        "Auralis,Silk Veil Foundation,base,Sand 03,#D8A983,warm,light|medium,natural,389000,4.8,14,true,base-silk,https://example.invalid/dummy/test",
      ),
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].shades.map((s) => s.shadeName)).toEqual([
      "Porcelain 01",
      "Sand 03",
    ]);
    expect(groups[0].shades[1].skintones).toEqual(["light", "medium"]);
  });

  it("menolak kolom wajib yang hilang", () => {
    const bad = csvContent.split("\n")[0].replace(",source_url", "") + "\n" + validRow;
    expect(() => parseProductsCsv(bad)).toThrow(ProductCsvError);
  });

  it("menolak hex tidak valid", () => {
    const bad = validRow.replace("#F3D7C4", "merah");
    expect(() => parseProductsCsv(csv(bad))).toThrow(/hex/);
  });

  it("menolak harga 0 / negatif / bukan angka", () => {
    expect(() => parseProductsCsv(csv(validRow.replace(",389000,", ",0,")))).toThrow(/price_idr/);
    expect(() => parseProductsCsv(csv(validRow.replace(",389000,", ",-5,")))).toThrow(/price_idr/);
    expect(() => parseProductsCsv(csv(validRow.replace(",389000,", ",abc,")))).toThrow(/price_idr/);
  });

  it("menolak undertone tidak dikenal", () => {
    expect(() =>
      parseProductsCsv(csv(validRow.replace(",cool,fair,", ",olive,fair,"))),
    ).toThrow(/undertone/);
  });

  it("menolak shade duplikat pada produk yang sama", () => {
    expect(() => parseProductsCsv(csv(validRow, validRow))).toThrow(/duplikat/);
  });

  it("menolak metadata produk yang tidak konsisten antar shade", () => {
    const bad = validRow
      .replace("Porcelain 01", "Porcelain 02")
      .replace(",4.8,", ",4.1,");
    expect(() => parseProductsCsv(csv(validRow, bad))).toThrow(/rating/);
  });

  it("menandai produk non-dummy bila source_url bukan URL dummy", () => {
    const real = validRow.replace(
      "https://example.invalid/dummy/test",
      "https://katalog.contoh.id/produk/1",
    );
    const groups = parseProductsCsv(csv(real));
    expect(groups[0].isDummy).toBe(false);
  });
});

describe("splitPipeList", () => {
  it("memecah daftar dengan pemisah pipa, trim, lowercase", () => {
    expect(splitPipeList(" Warm | neutral |COOL ")).toEqual([
      "warm",
      "neutral",
      "cool",
    ]);
    expect(splitPipeList("")).toEqual([]);
  });
});
