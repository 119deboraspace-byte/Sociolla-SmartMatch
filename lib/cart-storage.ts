// Aksi Add to Cart guest yang tertunda sampai login/register selesai.
// Disimpan di localStorage (tanpa foto, tanpa kredensial).

import { sanitizeNextPath } from "./auth-validation";
import type { CartAddPayload } from "./cart-payload";
import { CART_CONFIG } from "./config";

export type PendingCart = {
  payload: CartAddPayload;
  returnTo: string;
  savedAt: number;
};

export function savePendingCart(payload: CartAddPayload, returnTo: string): void {
  try {
    const pending: PendingCart = {
      payload,
      returnTo: sanitizeNextPath(returnTo),
      savedAt: Date.now(),
    };
    window.localStorage.setItem(CART_CONFIG.pendingStorageKey, JSON.stringify(pending));
  } catch {
    // localStorage tidak tersedia — abaikan.
  }
}

export function loadPendingCart(now = Date.now()): PendingCart | null {
  try {
    const raw = window.localStorage.getItem(CART_CONFIG.pendingStorageKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    const payload = record.payload as Partial<CartAddPayload> | null;
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.items) || payload.items.length === 0) {
      return null;
    }
    const savedAt = typeof record.savedAt === "number" ? record.savedAt : 0;
    if (now - savedAt > CART_CONFIG.pendingMaxAgeMs) {
      clearPendingCart();
      return null;
    }
    return {
      payload: payload as CartAddPayload,
      returnTo: sanitizeNextPath(typeof record.returnTo === "string" ? record.returnTo : "/"),
      savedAt,
    };
  } catch {
    return null;
  }
}

export function clearPendingCart(): void {
  try {
    window.localStorage.removeItem(CART_CONFIG.pendingStorageKey);
  } catch {
    // abaikan
  }
}
