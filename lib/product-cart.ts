// Helper untuk tombol keranjang cepat di tampilan produk (katalog, beranda, bundle).
// Fungsi murni (tanpa DB/cookie) agar mudah diuji.

import { CART_ITEM_ROLES, type CartAddPayload, type CartItemRole } from "./cart-payload";
import { CART_CONFIG } from "./config";
import type { Style } from "./constants";

export type ProductCartShade = {
  id: string;
  shadeName: string;
  priceIdr: number;
  stockQty: number;
};

/**
 * Pilih shade default untuk tombol keranjang cepat:
 * stok tersedia, harga terendah, lalu nama shade (deterministik).
 */
export function pickDefaultCartShade<T extends ProductCartShade>(shades: readonly T[]): T | null {
  const inStock = shades.filter((shade) => shade.stockQty > 0);
  if (inStock.length === 0) return null;
  return [...inStock].sort(
    (a, b) => a.priceIdr - b.priceIdr || a.shadeName.localeCompare(b.shadeName),
  )[0];
}

/** Payload Add to Cart untuk satu item produk langsung dari tampilan produk. */
export function buildSingleItemCartPayload(input: {
  category: string;
  shadeId: string;
  reason?: string;
  style?: Style;
}): CartAddPayload | null {
  if (!(CART_ITEM_ROLES as readonly string[]).includes(input.category)) return null;
  const shadeId = input.shadeId.trim();
  if (shadeId.length === 0) return null;
  const reason = (input.reason?.trim() || "Ditambahkan langsung dari tampilan produk.").slice(
    0,
    CART_CONFIG.maxReasonLength,
  );
  return {
    style: input.style ?? "soft_glam",
    budgetIdr: null,
    mode: "MAIN",
    promoBundleId: null,
    items: [
      {
        shadeId,
        role: input.category as CartItemRole,
        optional: false,
        reason,
      },
    ],
  };
}
