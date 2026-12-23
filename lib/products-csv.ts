import { parse } from "csv-parse/sync";
import {
  CATEGORIES,
  SKINTONES,
  STYLES,
  UNDERTONES,
  type Category,
  type Skintone,
  type Style,
  type Undertone,
} from "./constants";

export const PRODUCT_CSV_COLUMNS = [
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
] as const;

export const PRODUCT_IMAGE_FILE_RE = /^gambar\/[a-z0-9]+(?:-[a-z0-9]+)*\.jpg$/;

export type ProductCsvShade = {
  shadeName: string;
  hex: string;
  undertones: Undertone[];
  skintones: Skintone[];
  styleTags: Style[];
  priceIdr: number;
  stockQty: number;
};

export type ProductCsvGroup = {
  brand: string;
  name: string;
  category: Category;
  rating: number;
  isHero: boolean;
  dupeGroup: string | null;
  sourceUrl: string | null;
  /** Path file gambar relatif terhadap root, mis. "gambar/brand-produk.jpg". */
  fileGambar: string | null;
  /** true bila baris ditandai data contoh/dummy (URL example.invalid atau kosong). */
  isDummy: boolean;
  shades: ProductCsvShade[];
};

export class ProductCsvError extends Error {
  errors: string[];

  constructor(errors: string[]) {
    super(`CSV produk tidak valid:\n- ${errors.join("\n- ")}`);
    this.name = "ProductCsvError";
    this.errors = errors;
  }
}

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const DUMMY_URL_RE = /(example\.invalid|\.invalid(\/|$)|dummy)/i;

export function splitPipeList(value: string): string[] {
  return value
    .split("|")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function parseInteger(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : null;
}

function parseBoolean(value: string): boolean | null {
  const v = value.trim().toLowerCase();
  if (v === "true") return true;
  if (v === "false") return false;
  return null;
}

type RawRecord = Record<string, string>;

/**
 * Mem-parse isi `data/products.csv` menjadi daftar produk + shade-nya.
 * Melempar `ProductCsvError` berisi semua kesalahan validasi sekaligus.
 */
export function parseProductsCsv(content: string): ProductCsvGroup[] {
  const errors: string[] = [];
  let headerChecked = false;

  let records: RawRecord[];
  try {
    records = parse(content, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      columns: (header: string[]) => {
        headerChecked = true;
        const missing = PRODUCT_CSV_COLUMNS.filter((c) => !header.includes(c));
        const extra = header.filter(
          (c) => !(PRODUCT_CSV_COLUMNS as readonly string[]).includes(c),
        );
        if (missing.length > 0) errors.push(`Kolom wajib hilang: ${missing.join(", ")}`);
        if (extra.length > 0) errors.push(`Kolom tidak dikenal: ${extra.join(", ")}`);
        return header;
      },
    }) as RawRecord[];
  } catch (err) {
    throw new ProductCsvError([
      `Gagal mem-parse CSV: ${err instanceof Error ? err.message : String(err)}`,
    ]);
  }

  if (!headerChecked) throw new ProductCsvError(["CSV kosong / tidak memiliki header"]);
  if (errors.length > 0) throw new ProductCsvError(errors);

  const groups = new Map<string, ProductCsvGroup>();
  const groupMeta = new Map<
    string,
    { line: number; category: string; rating: string; isHero: string; dupeGroup: string; sourceUrl: string; fileGambar: string }
  >();
  const seenShades = new Set<string>();

  records.forEach((rec, idx) => {
    const line = idx + 2;
    const rowErrors: string[] = [];
    const at = (field: string) => `baris ${line} (${field})`;

    const brand = (rec.brand ?? "").trim();
    const name = (rec.product_name ?? "").trim();
    const shadeName = (rec.shade_name ?? "").trim();

    if (!brand) rowErrors.push(`${at("brand")}: wajib diisi`);
    if (!name) rowErrors.push(`${at("product_name")}: wajib diisi`);
    if (!shadeName) rowErrors.push(`${at("shade_name")}: wajib diisi`);

    const category = (rec.category ?? "").trim().toLowerCase();
    if (!(CATEGORIES as readonly string[]).includes(category)) {
      rowErrors.push(`${at("category")}: "${category}" tidak dikenal (pakai: ${CATEGORIES.join("|")})`);
    }

    const hexRaw = (rec.hex ?? "").trim();
    if (!HEX_RE.test(hexRaw)) rowErrors.push(`${at("hex")}: "${hexRaw}" bukan warna hex #RRGGBB`);
    const hex = hexRaw.toUpperCase();

    const undertones = splitPipeList(rec.undertone ?? "");
    if (undertones.length === 0) rowErrors.push(`${at("undertone")}: wajib diisi`);
    const badUnder = undertones.filter((u) => !(UNDERTONES as readonly string[]).includes(u));
    if (badUnder.length > 0)
      rowErrors.push(`${at("undertone")}: nilai tidak dikenal ${badUnder.join(", ")} (pakai: ${UNDERTONES.join("|")})`);

    const skintones = splitPipeList(rec.skintone ?? "");
    if (skintones.length === 0) rowErrors.push(`${at("skintone")}: wajib diisi`);
    const badSkin = skintones.filter((s) => !(SKINTONES as readonly string[]).includes(s));
    if (badSkin.length > 0)
      rowErrors.push(`${at("skintone")}: nilai tidak dikenal ${badSkin.join(", ")} (pakai: ${SKINTONES.join("|")})`);

    const styleTags = splitPipeList(rec.style_tags ?? "");
    if (styleTags.length === 0) rowErrors.push(`${at("style_tags")}: wajib diisi`);
    const badStyle = styleTags.filter((s) => !(STYLES as readonly string[]).includes(s));
    if (badStyle.length > 0)
      rowErrors.push(`${at("style_tags")}: nilai tidak dikenal ${badStyle.join(", ")} (pakai: ${STYLES.join("|")})`);

    const priceIdr = parseInteger(rec.price_idr ?? "");
    if (priceIdr === null || priceIdr <= 0) rowErrors.push(`${at("price_idr")}: harus bilangan bulat > 0`);

    const ratingRaw = (rec.rating ?? "").trim();
    const rating = Number(ratingRaw);
    if (!ratingRaw || !Number.isFinite(rating) || rating < 0 || rating > 5) {
      rowErrors.push(`${at("rating")}: harus angka 0-5`);
    }

    const stockQty = parseInteger(rec.stock_qty ?? "");
    if (stockQty === null) rowErrors.push(`${at("stock_qty")}: harus bilangan bulat >= 0`);

    const isHeroRaw = (rec.is_hero ?? "").trim();
    const isHero = parseBoolean(isHeroRaw);
    if (isHero === null) rowErrors.push(`${at("is_hero")}: harus "true" atau "false"`);

    const fileGambar = (rec.file_gambar ?? "").trim();
    if (!fileGambar) {
      rowErrors.push(`${at("file_gambar")}: wajib diisi`);
    } else if (!PRODUCT_IMAGE_FILE_RE.test(fileGambar)) {
      rowErrors.push(
        `${at("file_gambar")}: "${fileGambar}" harus berformat gambar/<nama-file-huruf-kecil-tanda-hubung>.jpg`,
      );
    }

    if (rowErrors.length > 0 || priceIdr === null || stockQty === null || isHero === null) {
      errors.push(...rowErrors);
      return;
    }

    const dupeGroup = (rec.dupe_group ?? "").trim() || null;
    const sourceUrl = (rec.source_url ?? "").trim() || null;
    const isDummy = !sourceUrl || DUMMY_URL_RE.test(sourceUrl);

    const key = `${brand.toLowerCase()}||${name.toLowerCase()}`;
    const shadeKey = `${key}||${shadeName.toLowerCase()}`;
    if (seenShades.has(shadeKey)) {
      errors.push(`baris ${line}: shade "${shadeName}" duplikat untuk produk "${brand} — ${name}"`);
      return;
    }
    seenShades.add(shadeKey);

    const existing = groups.get(key);
    if (existing) {
      const meta = groupMeta.get(key)!;
      if (meta.category !== category) {
        errors.push(`baris ${line}: kategori "${category}" berbeda dengan baris ${meta.line} (${meta.category}) untuk produk yang sama`);
        return;
      }
      if (Number(meta.rating) !== rating) {
        errors.push(`baris ${line}: rating berbeda dengan baris ${meta.line} untuk produk yang sama`);
        return;
      }
      if (parseBoolean(meta.isHero) !== isHero) {
        errors.push(`baris ${line}: is_hero berbeda dengan baris ${meta.line} untuk produk yang sama`);
        return;
      }
      if (meta.fileGambar !== fileGambar) {
        errors.push(`baris ${line}: file_gambar berbeda dengan baris ${meta.line} untuk produk yang sama`);
        return;
      }
    } else {
      groupMeta.set(key, {
        line,
        category,
        rating: String(rating),
        isHero: isHeroRaw,
        dupeGroup: dupeGroup ?? "",
        sourceUrl: sourceUrl ?? "",
        fileGambar,
      });
      groups.set(key, {
        brand,
        name,
        category: category as Category,
        rating,
        isHero,
        dupeGroup,
        sourceUrl,
        fileGambar,
        isDummy,
        shades: [],
      });
    }

    const group = groups.get(key)!;
    group.shades.push({
      shadeName,
      hex,
      undertones: undertones as Undertone[],
      skintones: skintones as Skintone[],
      styleTags: styleTags as Style[],
      priceIdr,
      stockQty,
    });
  });

  if (errors.length > 0) throw new ProductCsvError(errors);
  if (groups.size === 0) throw new ProductCsvError(["Tidak ada baris produk di CSV"]);

  return [...groups.values()];
}
