// Validasi payload admin: produk, shade, stok, dan label tinjauan. Fungsi murni.

import { FACE_CONFIG } from "./config";
import {
  CATEGORIES,
  FACE_SHAPES,
  SKINTONES,
  STYLES,
  UNDERTONES,
  type Category,
  type FaceShape,
  type Skintone,
  type Style,
  type Undertone,
} from "./constants";

export type AdminValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && (options as readonly string[]).includes(value);
}

function parseEnumList<T extends string>(
  value: unknown,
  options: readonly T[],
  label: string,
): { value: T[] } | { error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { error: `${label} wajib dipilih minimal satu.` };
  }
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of value) {
    if (!isOneOf(item, options)) return { error: `${label} berisi nilai tidak dikenal.` };
    if (seen.has(item)) continue;
    seen.add(item);
    result.push(item);
  }
  return { value: result };
}

function parseText(value: unknown, label: string, min: number, max: number): { value: string } | { error: string } {
  if (typeof value !== "string") return { error: `${label} wajib diisi.` };
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length < min) return { error: `${label} minimal ${min} karakter.` };
  if (trimmed.length > max) return { error: `${label} maksimal ${max} karakter.` };
  return { value: trimmed };
}

export type ProductPayload = {
  brand: string;
  name: string;
  category: Category;
  priceIdr: number;
  rating: number;
  isHero: boolean;
  isBundleable: boolean;
  dupeGroup: string | null;
};

export function validateProductPayload(value: unknown): AdminValidationResult<ProductPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };

  const brand = parseText(record.brand, "Brand", 1, 80);
  if ("error" in brand) return { ok: false, error: brand.error };
  const name = parseText(record.name, "Nama produk", 1, 120);
  if ("error" in name) return { ok: false, error: name.error };
  if (!isOneOf(record.category, CATEGORIES)) return { ok: false, error: "Kategori tidak valid." };
  if (
    typeof record.priceIdr !== "number" ||
    !Number.isInteger(record.priceIdr) ||
    record.priceIdr <= 0 ||
    record.priceIdr > 100_000_000
  ) {
    return { ok: false, error: "Harga produk harus bilangan bulat 1–100.000.000 rupiah." };
  }
  if (typeof record.rating !== "number" || !Number.isFinite(record.rating) || record.rating < 0 || record.rating > 5) {
    return { ok: false, error: "Rating harus berupa angka 0–5." };
  }
  if (typeof record.isHero !== "boolean") return { ok: false, error: "isHero harus boolean." };
  const isBundleable = record.isBundleable === undefined ? false : record.isBundleable;
  if (typeof isBundleable !== "boolean") return { ok: false, error: "isBundleable harus boolean." };

  let dupeGroup: string | null = null;
  if (record.dupeGroup !== null && record.dupeGroup !== undefined) {
    if (typeof record.dupeGroup !== "string") return { ok: false, error: "dupeGroup harus teks atau null." };
    const trimmed = record.dupeGroup.trim();
    if (trimmed.length > 60) return { ok: false, error: "dupeGroup maksimal 60 karakter." };
    dupeGroup = trimmed.length > 0 ? trimmed : null;
  }

  return {
    ok: true,
    data: {
      brand: brand.value,
      name: name.value,
      category: record.category,
      priceIdr: record.priceIdr,
      rating: record.rating,
      isHero: record.isHero,
      isBundleable,
      dupeGroup,
    },
  };
}

export type ShadePayload = {
  shadeName: string;
  hex: string;
  undertones: Undertone[];
  skintones: Skintone[];
  styleTags: Style[];
  /** Diskon persentase terhadap harga default produk (0–100). */
  discountPercent: number;
  stockQty: number;
};

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function validateShadePayload(value: unknown): AdminValidationResult<ShadePayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };

  const shadeName = parseText(record.shadeName, "Nama shade", 1, 80);
  if ("error" in shadeName) return { ok: false, error: shadeName.error };
  if (typeof record.hex !== "string" || !HEX_PATTERN.test(record.hex.trim())) {
    return { ok: false, error: "Hex harus berformat #RRGGBB." };
  }
  const undertones = parseEnumList(record.undertones, UNDERTONES, "Undertone");
  if ("error" in undertones) return { ok: false, error: undertones.error };
  const skintones = parseEnumList(record.skintones, SKINTONES, "Skintone");
  if ("error" in skintones) return { ok: false, error: skintones.error };
  const styleTags = parseEnumList(record.styleTags, STYLES, "Tag gaya");
  if ("error" in styleTags) return { ok: false, error: styleTags.error };

  if (
    typeof record.discountPercent !== "number" ||
    !Number.isInteger(record.discountPercent) ||
    record.discountPercent < 0 ||
    record.discountPercent > 100
  ) {
    return { ok: false, error: "Diskon shade harus bilangan bulat 0–100 persen." };
  }
  if (
    typeof record.stockQty !== "number" ||
    !Number.isInteger(record.stockQty) ||
    record.stockQty < 0 ||
    record.stockQty > 1_000_000
  ) {
    return { ok: false, error: "Stok harus bilangan bulat 0–1.000.000." };
  }

  return {
    ok: true,
    data: {
      shadeName: shadeName.value,
      hex: record.hex.trim().toUpperCase(),
      undertones: undertones.value,
      skintones: skintones.value,
      styleTags: styleTags.value,
      discountPercent: record.discountPercent,
      stockQty: record.stockQty,
    },
  };
}

export type StockPayload = { stockQty: number; reason: string | null };

/** Update stok cepat (Beauty Advisor & Merchandiser). */
export function validateStockPayload(value: unknown): AdminValidationResult<StockPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };
  if (
    typeof record.stockQty !== "number" ||
    !Number.isInteger(record.stockQty) ||
    record.stockQty < 0 ||
    record.stockQty > 1_000_000
  ) {
    return { ok: false, error: "Stok harus bilangan bulat 0–1.000.000." };
  }
  if (record.reason !== undefined && record.reason !== null && typeof record.reason !== "string") {
    return { ok: false, error: "Alasan harus berupa teks." };
  }
  const reasonRaw = typeof record.reason === "string" ? record.reason.trim() : "";
  if (reasonRaw.length > 300) return { ok: false, error: "Alasan maksimal 300 karakter." };
  return { ok: true, data: { stockQty: record.stockQty, reason: reasonRaw.length > 0 ? reasonRaw : null } };
}

export type ReviewLabelPayload = {
  faceShape: FaceShape;
  undertone: Undertone;
  skintone: Skintone;
  reason: string;
};

/** Label benar dari admin untuk antrean tinjauan (alasan wajib). */
export function validateReviewLabelPayload(value: unknown): AdminValidationResult<ReviewLabelPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };
  if (!isOneOf(record.faceShape, FACE_SHAPES)) return { ok: false, error: "Bentuk wajah tidak valid." };
  if (!isOneOf(record.undertone, UNDERTONES)) return { ok: false, error: "Undertone tidak valid." };
  if (!isOneOf(record.skintone, SKINTONES)) return { ok: false, error: "Skintone tidak valid." };
  if (typeof record.reason !== "string") return { ok: false, error: "Alasan wajib diisi." };
  const reason = record.reason.trim();
  if (reason.length < FACE_CONFIG.correction.minReasonLength) {
    return { ok: false, error: `Alasan label minimal ${FACE_CONFIG.correction.minReasonLength} karakter.` };
  }
  if (reason.length > FACE_CONFIG.correction.maxReasonLength) {
    return { ok: false, error: `Alasan label maksimal ${FACE_CONFIG.correction.maxReasonLength} karakter.` };
  }
  return {
    ok: true,
    data: { faceShape: record.faceShape, undertone: record.undertone, skintone: record.skintone, reason },
  };
}
