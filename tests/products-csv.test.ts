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
  "Auralis,Silk Veil Foundation,base,Porcelain 01,#F3D7C4,cool,fair,natural|soft_glam,389000,4.8,22,true,base-silk,https://example.invalid/dummy/test,gambar/auralis-silk-veil-foundation.jpg";

function csv(...rows: string[]) {
  return [header, ...rows].join("\n");
}

describe("data/products.csv (9 brand)", () => {
  const lines = csvContent.trim().split(/\r?\n/);
  const groups = parseProductsCsv(csvContent);

  it("memiliki 33 produk dari 9 brand dengan total 119 baris shade", () => {
    expect(groups).toHaveLength(33);
    expect(new Set(groups.map((g) => g.brand)).size).toBe(9);
    expect(lines.length - 1).toBe(119);
  });

  it("memiliki kolom file_gambar di akhir header", () => {
    expect(lines[0].split(",")).toEqual([...PRODUCT_CSV_COLUMNS]);
    expect(PRODUCT_CSV_COLUMNS[PRODUCT_CSV_COLUMNS.length - 1]).toBe("file_gambar");
  });

  it("dapat di-parse tanpa error validasi", () => {
    expect(groups.length).toBeGreaterThan(0);
    const shadeCount = groups.reduce((sum, g) => sum + g.shades.length, 0);
    expect(shadeCount).toBe(lines.length - 1);
  });

  it("setiap produk memiliki file_gambar gambar/<slug>.jpg sesuai merek dan nama produk", () => {
    for (const group of groups) {
      const slug = `${group.brand} ${group.name}`
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      expect(group.fileGambar, `${group.brand} — ${group.name}`).toBe(`gambar/${slug}.jpg`);
      expect(group.fileGambar).toMatch(/^gambar\/[a-z0-9]+(?:-[a-z0-9]+)*\.jpg$/);
    }
  });

  it("setiap shade memiliki hex valid, harga > 0, stok >= 0, tags, dan sumber", () => {
    for (const group of groups) {
      expect(group.shades.length).toBeGreaterThan(0);
      expect(group.sourceUrl ?? "").toMatch(/^https?:\/\//);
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
    const heroGroups = groups.filter((g) => g.isHero && g.dupeGroup);
    expect(heroGroups.length).toBeGreaterThan(0);
    for (const hero of heroGroups) {
      const dupes = groups.filter((g) => !g.isHero && g.dupeGroup === hero.dupeGroup);
      expect(dupes.length, `dupe untuk ${hero.dupeGroup}`).toBeGreaterThan(0);
    }
  });

  it("mencakup kategori base, blush, lip, eyeshadow", () => {
    const categories = new Set(groups.map((g) => g.category));
    expect(categories).toEqual(new Set(["base", "blush", "lip", "eyeshadow"]));
  });
});

describe("parseProductsCsv — validasi", () => {
  it("mengelompokkan beberapa shade ke satu produk", () => {
    const groups = parseProductsCsv(
      csv(
        validRow,
        "Auralis,Silk Veil Foundation,base,Sand 03,#D8A983,warm,light|medium,natural,389000,4.8,14,true,base-silk,https://example.invalid/dummy/test,gambar/auralis-silk-veil-foundation.jpg",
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

  it("menolak file_gambar kosong atau formatnya salah", () => {
    expect(() =>
      parseProductsCsv(csv(validRow.replace(",gambar/auralis-silk-veil-foundation.jpg", ","))),
    ).toThrow(/file_gambar/);
    expect(() =>
      parseProductsCsv(csv(validRow.replace("gambar/auralis-silk-veil-foundation.jpg", "gambar/Auralis Silk Veil.jpg"))),
    ).toThrow(/file_gambar/);
    expect(() =>
      parseProductsCsv(csv(validRow.replace("gambar/auralis-silk-veil-foundation.jpg", "gambar/auralis.png"))),
    ).toThrow(/file_gambar/);
  });

  it("menolak file_gambar berbeda antar shade produk yang sama", () => {
    const bad = validRow.replace("Porcelain 01", "Sand 03").replace("gambar/auralis-silk-veil-foundation.jpg", "gambar/auralis-lain.jpg");
    expect(() => parseProductsCsv(csv(validRow, bad))).toThrow(/file_gambar/);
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
