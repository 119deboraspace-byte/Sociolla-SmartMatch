// Konversi data sumber 9 brand (data/makeup_9_brand.csv, level produk) menjadi
// data/products.csv (level shade) yang dipakai importer & seed aplikasi.
//
// - Kolom `file_gambar` diisi ulang: "gambar/" + slug(merek + nama produk) + ".jpg".
// - Harga USD dikonversi ke IDR memakai USD_TO_IDR_RATE di .env (estimasi).
// - Kolom yang tidak tersedia di data sumber (hex, undertone, skintone, style_tags,
//   rating, stok, hero, dupe_group) diturunkan secara deterministik sebagai
//   placeholder/estimasi agar cocok dengan skema aplikasi.
//
// Jalankan: npx tsx scripts/convert-makeup-csv.ts

import "dotenv/config";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "csv-parse/sync";
import {
  SKINTONES,
  UNDERTONES,
  type Category,
  type Skintone,
  type Style,
  type Undertone,
} from "../lib/constants";

type SourceRow = {
  brand: string;
  kategori: string;
  nama_produk: string;
  shade: string;
  harga_normal: string;
  harga_promo: string;
  mata_uang: string;
  url_sumber: string;
  catatan: string;
  file_gambar: string;
};

const SOURCE_PATH = resolve(process.cwd(), "data", "makeup_9_brand.csv");
const OUTPUT_PATH = resolve(process.cwd(), "data", "products.csv");

const USD_RATE = (() => {
  const raw = Number(process.env.USD_TO_IDR_RATE);
  return Number.isFinite(raw) && raw > 0 ? raw : 16000;
})();

function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mapCategory(raw: string): Category {
  const key = raw.trim().toLowerCase();
  if (key === "complexion") return "base";
  if (key === "lip") return "lip";
  if (key === "blush") return "blush";
  if (key === "eyeshadow") return "eyeshadow";
  throw new Error(`Kategori tidak dikenal: "${raw}"`);
}

function inferHex(category: Category, shadeName: string): string {
  const s = shadeName.toLowerCase();
  if (category === "base") {
    if (/porcelain|fair|cool|\b13c\b|\b15c\b|\b17c\b|\b13n|\b00\b|\b01\b|\b02\b|1\.5|clear|light/.test(s)) return "#F1D2BE";
    if (/ivory|vanilla|\b21n|\b21\b/.test(s)) return "#EFCDB4";
    if (/beige|sand|natural|medium|\b23n|\b25n|almond|\b04\b/.test(s)) return "#D8A983";
    if (/tan|honey|warm|caramel/.test(s)) return "#B97F58";
    if (/deep|cocoa|espresso|dark/.test(s)) return "#7C4A32";
    return "#D8A983";
  }
  if (category === "lip") {
    if (/red|crimson|cherry|brick|ruby/.test(s)) return "#B52438";
    if (/berry|plum|mulberry|grape|mauve|raspberry|fig|purple|lavender/.test(s)) return "#8E3A5C";
    if (/coral|apricot|peach|tangerine|orange/.test(s)) return "#E07A63";
    if (/nude|beige|caramel|oat|butternut|mocha|choco|brown|nutty|toffee/.test(s)) return "#A4654E";
    if (/pink|rose|petal|candy|baby|ballet|salmon|strawberry/.test(s)) return "#D9788C";
    if (/terracotta|spiced|warm/.test(s)) return "#C05A3E";
    return "#C4515F";
  }
  if (category === "blush") {
    if (/berry|plum|cherry|grape|raspberry|mulberry|fig/.test(s)) return "#B34A6B";
    if (/peach|apricot|coral|tangerine|summer/.test(s)) return "#F08A72";
    if (/rose|petal|pink|strawberry|candy/.test(s)) return "#E57A96";
    if (/nude|beige|choco|caramel|brown|mocha|toasted/.test(s)) return "#C5806A";
    if (/red|chilli|blaze|brick|terracotta|mauve/.test(s)) return "#C94B4B";
    return "#E28B86";
  }
  if (category === "eyeshadow") {
    if (/red velvet/.test(s)) return "#9E2B32";
    if (/orange velvet/.test(s)) return "#D27945";
    if (/pink|cherry|rose/.test(s)) return "#D58AA0";
    return "#B07A62";
  }
  return "#F3D9E6";
}

function inferUndertone(text: string): Undertone {
  const s = text.toLowerCase();
  if (/\bcool\b/.test(s)) return "cool";
  if (/\bwarm\b/.test(s)) return "warm";
  if (/\bneutral\b/.test(s)) return "neutral";
  if (/porcelain|fair|pink|rose|berry|blueberry|grape|grapefruit|cherry|strawberry|raspberry|plum|mauve|lavender|winter|icy|frost|jelly|baby|ballet|petal|clear|candy/.test(s)) return "cool";
  if (/golden|gold|honey|tan|sand|peach|apricot|coral|terracotta|brick|caramel|choco|chocolate|mocha|brown|fig|orange|tangerine|amber|sunset|bronze|nutty|oat|butternut|mango|vanilla|chai|spiced|cinnamon|red|beige/.test(s)) return "warm";
  return "neutral";
}

function inferSkintones(text: string, category: Category): Skintone[] {
  if (category !== "base") return [...SKINTONES];
  const s = text.toLowerCase();
  if (/deep|cocoa|espresso|\b3[0-9]\b/.test(s)) return ["tan", "deep"];
  if (/tan|honey|caramel|\b25n/.test(s)) return ["medium", "tan"];
  if (/sand|beige|natural|almond|\b23n|\b04\b|medium|neutral/.test(s)) return ["light", "medium", "tan"];
  if (/ivory|vanilla|\b21n|\b21\b|\b02\b/.test(s)) return ["fair", "light", "medium"];
  if (/fair|porcelain|clear|cool|light|\b13|\b15|\b17|\b00\b|\b01\b|1\.5/.test(s)) return ["fair", "light"];
  return [...SKINTONES];
}

function inferStyleTags(productName: string, category: Category): Style[] {
  const s = productName.toLowerCase();
  if (category === "eyeshadow") return ["soft_glam", "bold", "douyin", "natural"];
  const tags = new Set<Style>(["natural", "soft_glam"]);
  if (category === "base") {
    if (/glow|cushion|jelly|dew|lumi|airyfit|skin tint|veil|hydrating|brightening/.test(s)) tags.add("douyin");
    if (/matte|velvet|cover|superstay|perfect|blur|stay|long/.test(s)) tags.add("bold");
  } else if (category === "lip") {
    if (/tint|gloss|glow|juicy|serum|balm|water|jelly|dew|petal|peach|pink|candy|glowy/.test(s)) tags.add("douyin");
    if (/matte|velvet|vinyl|ink|satin|cream|cushion|red|cherry|plum|mocha|choco|brown|caramel|glaze/.test(s)) tags.add("bold");
  } else if (category === "blush") {
    tags.add("douyin");
    if (/berry|plum|cherry|red|brick|terracotta|chilli|blaze|mauve|glow|flush|sun/.test(s)) tags.add("bold");
  }
  return [...tags];
}

function escapeCsv(value: string | number | boolean): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvLine(values: Array<string | number | boolean>): string {
  return values.map(escapeCsv).join(",");
}

function main() {
  const rows = parse(readFileSync(SOURCE_PATH, "utf8"), {
    bom: true,
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as SourceRow[];

  // 1) Konversi SEMUA harga di sumber ke IDR (USD memakai USD_TO_IDR_RATE;
  //    baris tanpa harga memakai estimasi rata-rata kategori dalam IDR).
  const preliminary = rows.map((row) => {
    const category = mapCategory(row.kategori);
    const currency = (row.mata_uang || "").trim().toUpperCase();
    const normal = Number((row.harga_normal || "").trim());
    const promo = Number((row.harga_promo || "").trim());
    const toIdr = (value: number): number => (currency === "USD" ? Math.round(value * USD_RATE) : Math.round(value));
    const idrNormal = Number.isFinite(normal) && normal > 0 ? toIdr(normal) : null;
    const idrPromo = Number.isFinite(promo) && promo > 0 ? toIdr(promo) : null;
    return { row, category, idrNormal, idrPromo };
  });

  const knownByCategory = new Map<Category, number[]>();
  for (const item of preliminary) {
    if (item.idrNormal !== null) {
      const list = knownByCategory.get(item.category) ?? [];
      list.push(item.idrNormal);
      knownByCategory.set(item.category, list);
    }
  }
  const categoryAverage = new Map<Category, number>();
  for (const [category, list] of knownByCategory) {
    categoryAverage.set(
      category,
      Math.round(list.reduce((a, b) => a + b, 0) / list.length / 1000) * 1000,
    );
  }

  const estimatedPriceProducts: string[] = [];
  const sourceHeader = Object.keys(rows[0]);
  const normalizedSource: SourceRow[] = preliminary.map(({ row, category, idrNormal, idrPromo }) => {
    let hargaNormal = idrNormal;
    let catatan = (row.catatan || "").trim();
    if (hargaNormal === null) {
      hargaNormal = idrPromo ?? categoryAverage.get(category) ?? 150000;
      if (idrPromo === null) {
        estimatedPriceProducts.push(`${row.brand} — ${row.nama_produk}`);
        if (!/estimasi/i.test(catatan)) {
          catatan = catatan
            ? `${catatan}; Harga normal estimasi rata-rata kategori`
            : "Harga normal estimasi rata-rata kategori";
        }
      }
    }
    return {
      ...row,
      harga_normal: String(hargaNormal),
      harga_promo: idrPromo !== null ? String(idrPromo) : "",
      mata_uang: "IDR",
      catatan,
      file_gambar: `gambar/${slugify(`${row.brand} ${row.nama_produk}`)}.jpg`,
    };
  });

  // 2) Tulis ulang data/makeup_9_brand.csv: semua harga & mata_uang dalam IDR.
  const sourceCsv = [
    csvLine(sourceHeader),
    ...normalizedSource.map((row) =>
      csvLine(sourceHeader.map((key) => (row as unknown as Record<string, string>)[key] ?? "")),
    ),
  ].join("\n");
  writeFileSync(SOURCE_PATH, `${sourceCsv}\n`, "utf8");

  // 3) Ekspansi ke level shade untuk data/products.csv.
  // Daftar hero kurasi agar tiap kategori punya hero dan non-hero (untuk dupe).
  const HERO_PRODUCTS = new Set([
    "Laneige||Neo Cushion The Glow",
    "TIRTIR||Mask Fit Red Cushion 18g",
    "Rose All Day||The Realest AiryFit Glow Cushion",
    "Laneige||Lip Glowy Balm",
    "Maybelline||Superstay Vinyl Ink",
    "TIRTIR||Waterism Glow Tint",
    "Judydoll||Satin Glow Blush",
    "Rose All Day||Cheeky Flush Liquid Blush",
    "Holika Holika||Piece Matching Shadow Palette",
    "Judydoll||Glazed Beauty 4-Shade Eyeshadow Palette",
  ]);
  const productHeader = [
    "brand",
    "product_name",
    "category",
    "shade_name",
    "hex",
    "undertone",
    "skintone",
    "style_tags",
    "price_idr",
    "rating",
    "stock_qty",
    "is_hero",
    "dupe_group",
    "source_url",
    "file_gambar",
  ];
  const outLines: string[] = [productHeader.join(",")];
  let heroProducts = 0;

  for (const row of normalizedSource) {
    const brand = row.brand.trim();
    const productName = row.nama_produk.trim();
    const category = mapCategory(row.kategori);
    const normal = Number((row.harga_normal || "").trim());
    const priceIdr =
      Number.isFinite(normal) && normal > 0
        ? Math.round(normal)
        : (categoryAverage.get(category) ?? 150000);

    const isHero = HERO_PRODUCTS.has(`${brand}||${productName}`);
    if (isHero) heroProducts += 1;
    const dupeGroup = category;
    const styleTags = inferStyleTags(productName, category);
    const rawShades = (row.shade || "")
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const shades = rawShades.length > 0 ? rawShades : ["Standar"];

    const seenShades = new Set<string>();
    for (const shadeName of shades) {
      const shadeKey = shadeName.toLowerCase();
      if (seenShades.has(shadeKey)) continue;
      seenShades.add(shadeKey);

      const hex = inferHex(category, `${shadeName} ${productName}`);
      const undertone = inferUndertone(`${shadeName} ${productName}`);
      const skintones = inferSkintones(`${shadeName} ${productName}`, category);
      const stockQty = 4 + (hashString(`${brand}|${productName}|${shadeName}`) % 24);

      outLines.push(
        csvLine([
          brand,
          productName,
          category,
          shadeName,
          hex,
          undertone,
          skintones.join("|"),
          styleTags.join("|"),
          priceIdr,
          4.5,
          stockQty,
          isHero ? "true" : "false",
          dupeGroup,
          row.url_sumber.trim(),
          row.file_gambar,
        ]),
      );
    }
  }

  writeFileSync(OUTPUT_PATH, `${outLines.join("\n")}\n`, "utf8");

  console.log(`Sumber dinormalisasi (semua IDR): ${normalizedSource.length} produk (data/makeup_9_brand.csv)`);
  console.log(`data/products.csv: ${outLines.length - 1} baris shade, ${heroProducts} produk hero`);
  console.log(`Kurs USD→IDR: ${USD_RATE}`);
  if (estimatedPriceProducts.length > 0) {
    console.log("Harga kosong diisi estimasi rata-rata kategori (IDR):");
    for (const item of estimatedPriceProducts) console.log(`  - ${item}`);
  }
  void UNDERTONES;
}

main();
