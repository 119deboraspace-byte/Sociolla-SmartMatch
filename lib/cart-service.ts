// Operasi keranjang di server (Prisma). Harga & stok selalu diambil ulang dari DB.
// Tidak ada checkout/pembayaran pada prototipe ini.

import type { CartAddPayload } from "./cart-payload";
import { CART_CONFIG } from "./config";
import { prisma } from "./prisma";
import { computeShadePriceIdr } from "./pricing";
import { parsePromoConfig } from "./promo-builder";

export class CartError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "CartError";
    this.status = status;
  }
}

export type CartItemView = {
  id: string;
  productId: string;
  shadeId: string;
  brand: string;
  productName: string;
  shadeName: string;
  hex: string;
  category: string;
  quantity: number;
  unitPriceIdr: number;
  subtotalIdr: number;
  stockQty: number;
  imageFile: string | null;
};

export type CartView = {
  items: CartItemView[];
  totalIdr: number;
  /** Total jumlah unit (quantity dijumlahkan). */
  totalQuantity: number;
  /** Jumlah baris item unik. */
  distinctCount: number;
};

const EMPTY_CART: CartView = { items: [], totalIdr: 0, totalQuantity: 0, distinctCount: 0 };

export async function getCartView(userId: string): Promise<CartView> {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: { product: true, shade: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!cart || cart.items.length === 0) return EMPTY_CART;
  const items: CartItemView[] = cart.items.map((item) => ({
    id: item.id,
    productId: item.productId,
    shadeId: item.shadeId,
    brand: item.product.brand,
    productName: item.product.name,
    shadeName: item.shade.shadeName,
    hex: item.shade.hex,
    category: item.product.category,
    quantity: item.quantity,
    unitPriceIdr: item.unitPriceIdr,
    subtotalIdr: item.unitPriceIdr * item.quantity,
    stockQty: item.shade.stockQty,
    imageFile: item.product.imageFile ?? null,
  }));
  return {
    items,
    totalIdr: items.reduce((sum, item) => sum + item.subtotalIdr, 0),
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    distinctCount: items.length,
  };
}

/**
 * Tambah bundle (atau satu item) ke keranjang user.
 * - Shade & harga diverifikasi ulang dari database (payload klien tidak dipercaya).
 * - Shade yang sama di keranjang digabung quantity-nya (dibatasi stok).
 * - Mencatat Bundle + BundleItem untuk analitik rekomendasi.
 */
export async function addBundleToCart(
  userId: string,
  payload: CartAddPayload,
): Promise<{ bundleId: string; cart: CartView }> {
  const shadeIds = [...new Set(payload.items.map((item) => item.shadeId))];
  const shades = await prisma.shade.findMany({
    where: { id: { in: shadeIds } },
    include: { product: true },
  });
  const shadeById = new Map(shades.map((shade) => [shade.id, shade]));

  // Mode PROMO: harga & komposisi item diambil dari PromoBundle yang sudah disetujui.
  let promoPriceByKey: Map<string, number> | null = null;
  const itemKey = (item: { shadeId: string; role: string; optional: boolean }): string =>
    `${item.shadeId}|${item.role}|${item.optional ? 1 : 0}`;
  if (payload.mode === "PROMO") {
    if (!payload.promoBundleId) throw new CartError("promoBundleId wajib untuk mode PROMO.", 400);
    const promo = await prisma.promoBundle.findUnique({
      where: { id: payload.promoBundleId },
      select: { status: true, config: true },
    });
    if (!promo || promo.status !== "APPROVED") {
      throw new CartError("Bundle promo tidak ditemukan atau belum disetujui.", 409);
    }
    const config = parsePromoConfig(promo.config);
    if (!config) throw new CartError("Konfigurasi bundle promo tidak valid.", 409);
    const payloadKeys = payload.items.map(itemKey).sort();
    const configKeys = config.items.map(itemKey).sort();
    if (payloadKeys.length !== configKeys.length || payloadKeys.some((key, index) => key !== configKeys[index])) {
      throw new CartError("Item tidak sesuai dengan bundle promo yang disetujui.", 400);
    }
    promoPriceByKey = new Map(config.items.map((item) => [itemKey(item), item.priceIdr]));
  }

  const addCountByShade = new Map<string, number>();
  for (const item of payload.items) {
    addCountByShade.set(item.shadeId, (addCountByShade.get(item.shadeId) ?? 0) + 1);
  }

  let totalIdr = 0;
  const bundleItemsData: Array<{
    productId: string;
    shadeId: string;
    role: string;
    optional: boolean;
    priceIdr: number;
    reason: string;
  }> = [];

  for (const item of payload.items) {
    const shade = shadeById.get(item.shadeId);
    if (!shade) throw new CartError("Shade tidak ditemukan.", 404);
    if (shade.stockQty <= 0) {
      throw new CartError(`Stok ${shade.product.name} — ${shade.shadeName} habis.`, 409);
    }
    const regularPrice = computeShadePriceIdr(shade.product.priceIdr, shade.discountPercent);
    const effectivePrice = promoPriceByKey ? (promoPriceByKey.get(itemKey(item)) ?? regularPrice) : regularPrice;
    totalIdr += effectivePrice;
    bundleItemsData.push({
      productId: shade.productId,
      shadeId: shade.id,
      role: item.role,
      optional: item.optional,
      priceIdr: effectivePrice,
      reason: item.reason,
    });
  }

  const existingCart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { select: { shadeId: true, quantity: true } } },
  });
  const existingQtyByShade = new Map<string, number>();
  for (const item of existingCart?.items ?? []) {
    existingQtyByShade.set(item.shadeId, (existingQtyByShade.get(item.shadeId) ?? 0) + item.quantity);
  }
  for (const [shadeId, addCount] of addCountByShade) {
    const shade = shadeById.get(shadeId)!;
    const nextQty = (existingQtyByShade.get(shadeId) ?? 0) + addCount;
    if (nextQty > shade.stockQty) {
      throw new CartError(
        `Stok ${shade.product.name} — ${shade.shadeName} tidak mencukupi (tersisa ${shade.stockQty}).`,
        409,
      );
    }
  }

  const bundleId = await prisma.$transaction(async (tx) => {
    const bundle = await tx.bundle.create({
      data: {
        userId,
        style: payload.style,
        budgetIdr: payload.budgetIdr,
        mode: payload.mode,
        totalIdr,
        items: { create: bundleItemsData },
      },
      select: { id: true },
    });
    const cart = await tx.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });

    for (const item of payload.items) {
      const shade = shadeById.get(item.shadeId)!;
      const regularPrice = computeShadePriceIdr(shade.product.priceIdr, shade.discountPercent);
      const effectivePrice = promoPriceByKey ? (promoPriceByKey.get(itemKey(item)) ?? regularPrice) : regularPrice;
      const existing = await tx.cartItem.findFirst({
        where: { cartId: cart.id, shadeId: shade.id, unitPriceIdr: effectivePrice },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: { increment: 1 } },
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            productId: shade.productId,
            shadeId: shade.id,
            bundleId: bundle.id,
            quantity: 1,
            unitPriceIdr: effectivePrice,
          },
        });
      }
    }
    return bundle.id;
  });

  return { bundleId, cart: await getCartView(userId) };
}

/** Ubah jumlah item keranjang milik user (1..99 dan <= stok). */
export async function updateCartItemQuantity(
  userId: string,
  itemId: string,
  quantity: number,
): Promise<CartView> {
  if (!Number.isInteger(quantity) || quantity < CART_CONFIG.minQuantity || quantity > CART_CONFIG.maxQuantity) {
    throw new CartError(
      `Jumlah harus antara ${CART_CONFIG.minQuantity} dan ${CART_CONFIG.maxQuantity}.`,
      400,
    );
  }
  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: { cart: { select: { userId: true } }, shade: { include: { product: true } } },
  });
  if (!item || item.cart.userId !== userId) {
    throw new CartError("Item keranjang tidak ditemukan.", 404);
  }
  if (quantity > item.shade.stockQty) {
    throw new CartError(
      `Stok ${item.shade.product.name} — ${item.shade.shadeName} tidak mencukupi (tersisa ${item.shade.stockQty}).`,
      409,
    );
  }
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return getCartView(userId);
}

/** Hapus satu item keranjang milik user. */
export async function removeCartItem(userId: string, itemId: string): Promise<CartView> {
  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: { cart: { select: { userId: true } } },
  });
  if (!item || item.cart.userId !== userId) {
    throw new CartError("Item keranjang tidak ditemukan.", 404);
  }
  await prisma.cartItem.delete({ where: { id: item.id } });
  return getCartView(userId);
}
