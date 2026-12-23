// Validasi payload keranjang. Fungsi murni (tanpa DB/cookie).

import { CART_CONFIG } from "./config";
import { CATEGORIES, STYLES, type Style } from "./constants";

export const CART_MODES = ["MAIN", "SAVER", "UPGRADE", "PROMO"] as const;
export type CartMode = (typeof CART_MODES)[number];

/** Peran item yang diizinkan di keranjang (kategori + varian opsional sesuai skema). */
export const CART_ITEM_ROLES = [
  ...CATEGORIES,
  "optional_setting_powder",
  "optional_highlighter",
] as const;
export type CartItemRole = (typeof CART_ITEM_ROLES)[number];

export type CartAddItemInput = {
  shadeId: string;
  role: CartItemRole;
  optional: boolean;
  reason: string;
};

export type CartAddPayload = {
  style: Style;
  budgetIdr: number | null;
  mode: CartMode;
  /** Wajib untuk mode PROMO; harus menunjuk PromoBundle berstatus APPROVED. */
  promoBundleId: string | null;
  items: CartAddItemInput[];
};

export type CartValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && (options as readonly string[]).includes(value);
}

/** Validasi payload Add to Cart (satu bundle atau satu item opsional). Harga dihitung ulang di server. */
export function validateCartAddPayload(value: unknown): CartValidationResult<CartAddPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };

  if (!isOneOf(record.style, STYLES)) return { ok: false, error: "Gaya tidak valid." };
  if (!isOneOf(record.mode, CART_MODES)) return { ok: false, error: "Mode bundle tidak valid." };

  let promoBundleId: string | null = null;
  if (record.promoBundleId !== undefined && record.promoBundleId !== null) {
    if (
      typeof record.promoBundleId !== "string" ||
      record.promoBundleId.trim().length === 0 ||
      record.promoBundleId.length > 64
    ) {
      return { ok: false, error: "promoBundleId tidak valid." };
    }
    promoBundleId = record.promoBundleId.trim();
  }
  if (record.mode === "PROMO" && promoBundleId === null) {
    return { ok: false, error: "Mode PROMO membutuhkan promoBundleId." };
  }
  if (record.mode !== "PROMO" && promoBundleId !== null) {
    return { ok: false, error: "promoBundleId hanya untuk mode PROMO." };
  }

  let budgetIdr: number | null = null;
  if (record.budgetIdr !== null && record.budgetIdr !== undefined) {
    if (
      typeof record.budgetIdr !== "number" ||
      !Number.isFinite(record.budgetIdr) ||
      !Number.isInteger(record.budgetIdr) ||
      record.budgetIdr < 0 ||
      record.budgetIdr > 1_000_000_000
    ) {
      return { ok: false, error: "Budget tidak valid." };
    }
    budgetIdr = record.budgetIdr;
  }

  if (!Array.isArray(record.items) || record.items.length === 0) {
    return { ok: false, error: "Keranjang butuh minimal satu item." };
  }
  if (record.items.length > CART_CONFIG.maxItemsPerAdd) {
    return { ok: false, error: `Maksimal ${CART_CONFIG.maxItemsPerAdd} item per penambahan.` };
  }

  const items: CartAddItemInput[] = [];
  for (const rawItem of record.items) {
    const item = asRecord(rawItem);
    if (!item) return { ok: false, error: "Item keranjang tidak valid." };
    if (typeof item.shadeId !== "string" || item.shadeId.trim().length === 0 || item.shadeId.length > 64) {
      return { ok: false, error: "shadeId tidak valid." };
    }
    if (!isOneOf(item.role, CART_ITEM_ROLES)) {
      return { ok: false, error: "Peran item tidak valid." };
    }
    if (typeof item.optional !== "boolean") {
      return { ok: false, error: "Flag optional item harus boolean." };
    }
    if (item.reason !== undefined && typeof item.reason !== "string") {
      return { ok: false, error: "Alasan item harus berupa teks." };
    }
    const reasonRaw = typeof item.reason === "string" ? item.reason.trim() : "";
    const reason = (reasonRaw || "Rekomendasi Smart Budget Bundle.").slice(0, CART_CONFIG.maxReasonLength);
    items.push({ shadeId: item.shadeId.trim(), role: item.role, optional: item.optional, reason });
  }

  return { ok: true, data: { style: record.style, budgetIdr, mode: record.mode, promoBundleId, items } };
}

export function validateQuantity(value: unknown): { ok: true; quantity: number } | { ok: false; error: string } {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };
  const quantity = record.quantity;
  if (typeof quantity !== "number" || !Number.isInteger(quantity)) {
    return { ok: false, error: "Jumlah harus berupa angka bulat." };
  }
  if (quantity < CART_CONFIG.minQuantity || quantity > CART_CONFIG.maxQuantity) {
    return {
      ok: false,
      error: `Jumlah harus antara ${CART_CONFIG.minQuantity} dan ${CART_CONFIG.maxQuantity}.`,
    };
  }
  return { ok: true, quantity };
}
