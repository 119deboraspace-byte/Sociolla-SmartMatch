// Aturan & fungsi murni promo produk kurang laku (slow-moving).
// Definisi slow-moving: sell-through < 20% dalam 30 hari DAN stok > 5.

import type { BundleShade, BundleItem } from "./bundle-engine";
import { buildBundle } from "./bundle-engine";
import type { BundleRules } from "./bundle-rules";
import { formatIdr } from "./format";
import { PROMO_CONFIG } from "./config";
import {
  SKINTONE_LABELS,
  STYLES,
  STYLE_LABELS,
  UNDERTONE_LABELS,
  type Category,
  type Skintone,
  type Style,
  type Undertone,
} from "./constants";

export function computeSellThrough(unitsSold: number, stockQty: number): number {
  const safeSold = Math.max(0, unitsSold);
  const safeStock = Math.max(0, stockQty);
  const total = safeSold + safeStock;
  return total > 0 ? safeSold / total : 0;
}

export function isSlowMoving(unitsSold: number, stockQty: number): boolean {
  return (
    computeSellThrough(unitsSold, stockQty) < PROMO_CONFIG.maxSellThrough && stockQty > PROMO_CONFIG.minStock
  );
}

// ---------------------------------------------------------------------------
// Konfigurasi bundle promo (disimpan sebagai JSON di PromoBundle.config)
// ---------------------------------------------------------------------------

export type PromoBundleItem = {
  shadeId: string;
  productId: string;
  brand: string;
  productName: string;
  shadeName: string;
  hex: string;
  category: Category;
  role: Category;
  optional: boolean;
  priceIdr: number;
  originalPriceIdr: number;
  reason: string;
  badge: string | null;
  imageFile: string | null;
};

export type PromoConfig = {
  version: 1;
  segment: { undertone: Undertone; skintone: Skintone };
  style: Style;
  budgetIdr: number;
  discountPercent: number;
  slowMovingShadeId: string;
  promoPriceIdr: number;
  originalPriceIdr: number;
  items: PromoBundleItem[];
  totalIdr: number;
};

export type PromoBuildResult = { ok: true; config: PromoConfig } | { ok: false; error: string };

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && (options as readonly string[]).includes(value);
}

/** Parse & validasi JSON config promo dari database. Mengembalikan null bila rusak. */
export function parsePromoConfig(value: unknown): PromoConfig | null {
  try {
    const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== 1) return null;
    const segment = record.segment as Record<string, unknown> | null;
    if (!segment || !isOneOf(segment.undertone, ["cool", "neutral", "warm"])) return null;
    if (!isOneOf(segment.skintone, ["fair", "light", "medium", "tan", "deep"])) return null;
    if (!isOneOf(record.style, STYLES)) return null;
    if (typeof record.budgetIdr !== "number" || !Number.isInteger(record.budgetIdr) || record.budgetIdr < 0) return null;
    if (typeof record.discountPercent !== "number" || !Number.isFinite(record.discountPercent)) return null;
    if (typeof record.slowMovingShadeId !== "string" || record.slowMovingShadeId.length === 0) return null;
    if (typeof record.promoPriceIdr !== "number" || !Number.isFinite(record.promoPriceIdr)) return null;
    if (typeof record.originalPriceIdr !== "number" || !Number.isFinite(record.originalPriceIdr)) return null;
    if (typeof record.totalIdr !== "number" || !Number.isFinite(record.totalIdr)) return null;
    if (!Array.isArray(record.items) || record.items.length === 0) return null;

    const items: PromoBundleItem[] = [];
    for (const raw of record.items) {
      if (raw === null || typeof raw !== "object") return null;
      const item = raw as Record<string, unknown>;
      if (typeof item.shadeId !== "string" || typeof item.productId !== "string") return null;
      if (typeof item.brand !== "string" || typeof item.productName !== "string") return null;
      if (typeof item.shadeName !== "string" || typeof item.hex !== "string") return null;
      if (
        !isOneOf(item.category, ["base", "blush", "lip", "setting_powder", "highlighter"]) ||
        !isOneOf(item.role, ["base", "blush", "lip", "setting_powder", "highlighter"])
      ) {
        return null;
      }
      if (
        typeof item.optional !== "boolean" ||
        typeof item.priceIdr !== "number" ||
        typeof item.originalPriceIdr !== "number" ||
        typeof item.reason !== "string"
      ) {
        return null;
      }
      items.push({
        shadeId: item.shadeId,
        productId: item.productId,
        brand: item.brand,
        productName: item.productName,
        shadeName: item.shadeName,
        hex: item.hex,
        category: item.category,
        role: item.role,
        optional: item.optional,
        priceIdr: item.priceIdr,
        originalPriceIdr: item.originalPriceIdr,
        reason: item.reason,
        badge: typeof item.badge === "string" ? item.badge : null,
        imageFile: typeof item.imageFile === "string" ? item.imageFile : null,
      });
    }

    return {
      version: 1,
      segment: { undertone: segment.undertone, skintone: segment.skintone },
      style: record.style,
      budgetIdr: record.budgetIdr,
      discountPercent: record.discountPercent,
      slowMovingShadeId: record.slowMovingShadeId,
      promoPriceIdr: record.promoPriceIdr,
      originalPriceIdr: record.originalPriceIdr,
      items,
      totalIdr: record.totalIdr,
    };
  } catch {
    return null;
  }
}

/**
 * Bangun bundle promo: shade slow-moving dipaksa masuk (harga diskon) sebagai
 * kategori wajibnya (atau item opsional bila kategorinya bukan kategori wajib),
 * lalu kategori lain dipilih dengan mesin bundle yang sama (cocok undertone,
 * skintone, gaya, dan total tetap <= budget).
 */
export function buildPromoConfig(input: {
  slowShade: BundleShade;
  segment: { undertone: Undertone; skintone: Skintone };
  budgetIdr: number;
  discountPercent: number;
  catalog: readonly BundleShade[];
  rules: BundleRules;
}): PromoBuildResult {
  const { slowShade, segment, budgetIdr, discountPercent, catalog, rules } = input;
  if (!slowShade.undertones.includes(segment.undertone) || !slowShade.skintones.includes(segment.skintone)) {
    return { ok: false, error: "Shade tidak cocok dengan undertone/skintone segmen ini." };
  }
  const style = slowShade.styleTags.find((tag) => (STYLES as readonly string[]).includes(tag)) as Style | undefined;
  if (!style) return { ok: false, error: "Shade tidak memiliki tag gaya yang valid." };
  if (slowShade.stockQty <= PROMO_CONFIG.minStock) {
    return { ok: false, error: `Stok shade harus lebih dari ${PROMO_CONFIG.minStock} agar layak promo.` };
  }
  if (slowShade.priceIdr <= 0) return { ok: false, error: "Harga shade tidak valid untuk promo." };

  const promoPriceIdr = Math.max(0, Math.round(slowShade.priceIdr * (1 - discountPercent / 100)));
  const remainingBudget = budgetIdr - promoPriceIdr;
  if (remainingBudget < 0) {
    return { ok: false, error: `Budget tidak cukup bahkan untuk harga promo shade (${formatIdr(promoPriceIdr)}).` };
  }

  const adjustedCatalog = catalog.map((shade) =>
    shade.shadeId === slowShade.shadeId ? { ...shade, priceIdr: promoPriceIdr } : shade,
  );
  const required = [...rules.defaultRequiredCategories];
  const slowIsRequired = required.includes(slowShade.category);
  const engineCategories = slowIsRequired ? required.filter((category) => category !== slowShade.category) : required;

  const engineResult = buildBundle(
    {
      style,
      undertone: segment.undertone,
      skintone: segment.skintone,
      budgetIdr: remainingBudget,
      requiredCategories: engineCategories,
    },
    adjustedCatalog,
    rules,
  );
  if (engineResult.status === "NO_CANDIDATES") {
    return {
      ok: false,
      error: `Belum ada shade lengkap yang cocok untuk segmen ini (${engineResult.message ?? "kandidat kosong"}).`,
    };
  }
  if (engineResult.status === "BUDGET_TOO_LOW") {
    const minimum = (engineResult.minimumBudgetIdr ?? 0) + promoPriceIdr;
    return {
      ok: false,
      error: `Budget belum cukup untuk melengkapi bundle promo. Minimum yang dibutuhkan sekitar ${formatIdr(minimum)}.`,
    };
  }

  const segmentLabel = `${UNDERTONE_LABELS[segment.undertone]} · ${SKINTONE_LABELS[segment.skintone]}`;
  const slowItem: PromoBundleItem = {
    shadeId: slowShade.shadeId,
    productId: slowShade.productId,
    brand: slowShade.brand,
    productName: slowShade.productName,
    shadeName: slowShade.shadeName,
    hex: slowShade.hex,
    category: slowShade.category,
    role: slowShade.category,
    optional: !slowIsRequired,
    priceIdr: promoPriceIdr,
    originalPriceIdr: slowShade.priceIdr,
    reason: `Promo ${discountPercent}% produk kurang laku untuk segmen ${segmentLabel} (gaya ${STYLE_LABELS[style]}).`,
    badge: "Promo",
    imageFile: slowShade.imageFile ?? null,
  };

  const otherItems: PromoBundleItem[] = (engineResult.items as BundleItem[]).map((item) => ({
    shadeId: item.shadeId,
    productId: item.productId,
    brand: item.brand,
    productName: item.productName,
    shadeName: item.shadeName,
    hex: item.hex,
    category: item.category,
    role: item.role,
    optional: false,
    priceIdr: item.priceIdr,
    originalPriceIdr: item.priceIdr,
    reason: item.reason,
    badge: item.badge,
    imageFile: item.imageFile ?? null,
  }));

  const items = [slowItem, ...otherItems];
  const totalIdr = items.reduce((sum, item) => sum + item.priceIdr, 0);
  if (totalIdr > budgetIdr) {
    return { ok: false, error: "Total bundle promo melebihi budget." };
  }

  return {
    ok: true,
    config: {
      version: 1,
      segment,
      style,
      budgetIdr,
      discountPercent,
      slowMovingShadeId: slowShade.shadeId,
      promoPriceIdr,
      originalPriceIdr: slowShade.priceIdr,
      items,
      totalIdr,
    },
  };
}

export type PromoProfile = {
  style: Style;
  undertone: Undertone;
  skintone: Skintone;
  /** null = tanpa budget */
  budgetIdr: number | null;
};

/**
 * Bundle promo cocok bila segmen (undertone+skintone) sama, gaya sama,
 * dan total promo <= budget customer (atau <= budget usulan bila tanpa budget).
 */
export function promoMatchesProfile(config: PromoConfig, profile: PromoProfile): boolean {
  if (config.segment.undertone !== profile.undertone || config.segment.skintone !== profile.skintone) return false;
  if (config.style !== profile.style) return false;
  if (profile.budgetIdr === null) return config.totalIdr <= config.budgetIdr;
  return config.totalIdr <= profile.budgetIdr;
}

export type ActivePromoOffer = { id: string; title: string; config: PromoConfig };

/** Pilih promo APPROVED yang cocok dengan profil & seluruh itemnya masih berstok. */
export function selectActivePromosForProfile<T extends { id: string; title: string; status: string; config: string }>(
  rows: readonly T[],
  profile: PromoProfile,
  shadesById: ReadonlyMap<string, BundleShade>,
): ActivePromoOffer[] {
  const offers: ActivePromoOffer[] = [];
  for (const row of rows) {
    if (row.status !== "APPROVED") continue;
    const config = parsePromoConfig(row.config);
    if (!config) continue;
    if (!promoMatchesProfile(config, profile)) continue;
    const allInStock = config.items.every((item) => (shadesById.get(item.shadeId)?.stockQty ?? 0) > 0);
    if (!allInStock) continue;
    offers.push({ id: row.id, title: row.title, config });
  }
  return offers;
}

// ---------------------------------------------------------------------------
// Validasi payload admin promo
// ---------------------------------------------------------------------------

export type PromoProposalPayload = {
  shadeId: string;
  segment: { undertone: Undertone; skintone: Skintone };
  budgetIdr: number;
  discountPercent: number;
  note: string | null;
};

export type PromoValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function validatePromoProposalPayload(value: unknown): PromoValidationResult<PromoProposalPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };
  if (typeof record.shadeId !== "string" || record.shadeId.trim().length === 0 || record.shadeId.length > 64) {
    return { ok: false, error: "Shade slow-moving tidak valid." };
  }
  const segment = asRecord(record.segment);
  if (!segment || !isOneOf(segment.undertone, ["cool", "neutral", "warm"])) {
    return { ok: false, error: "Undertone segmen tidak valid." };
  }
  if (!isOneOf(segment.skintone, ["fair", "light", "medium", "tan", "deep"])) {
    return { ok: false, error: "Skintone segmen tidak valid." };
  }
  if (
    typeof record.budgetIdr !== "number" ||
    !Number.isInteger(record.budgetIdr) ||
    record.budgetIdr < 0 ||
    record.budgetIdr > PROMO_CONFIG.maxBudgetIdr
  ) {
    return { ok: false, error: "Budget harus bilangan bulat rupiah yang valid." };
  }
  if (
    typeof record.discountPercent !== "number" ||
    !Number.isFinite(record.discountPercent) ||
    record.discountPercent < PROMO_CONFIG.minDiscountPercent ||
    record.discountPercent > PROMO_CONFIG.maxDiscountPercent
  ) {
    return {
      ok: false,
      error: `Diskon harus antara ${PROMO_CONFIG.minDiscountPercent}–${PROMO_CONFIG.maxDiscountPercent}%.`,
    };
  }
  if (record.note !== undefined && record.note !== null && typeof record.note !== "string") {
    return { ok: false, error: "Catatan harus berupa teks." };
  }
  const noteRaw = typeof record.note === "string" ? record.note.trim() : "";
  if (noteRaw.length > PROMO_CONFIG.maxNoteLength) {
    return { ok: false, error: `Catatan maksimal ${PROMO_CONFIG.maxNoteLength} karakter.` };
  }
  return {
    ok: true,
    data: {
      shadeId: record.shadeId.trim(),
      segment: { undertone: segment.undertone, skintone: segment.skintone },
      budgetIdr: record.budgetIdr,
      discountPercent: record.discountPercent,
      note: noteRaw.length > 0 ? noteRaw : null,
    },
  };
}

export type PromoDecisionPayload = { decision: "APPROVE" | "REJECT"; note: string | null };

export function validatePromoDecisionPayload(value: unknown): PromoValidationResult<PromoDecisionPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };
  if (record.decision !== "APPROVE" && record.decision !== "REJECT") {
    return { ok: false, error: "Keputusan harus APPROVE atau REJECT." };
  }
  if (record.note !== undefined && record.note !== null && typeof record.note !== "string") {
    return { ok: false, error: "Catatan keputusan harus berupa teks." };
  }
  const noteRaw = typeof record.note === "string" ? record.note.trim() : "";
  if (noteRaw.length > PROMO_CONFIG.maxNoteLength) {
    return { ok: false, error: `Catatan maksimal ${PROMO_CONFIG.maxNoteLength} karakter.` };
  }
  return { ok: true, data: { decision: record.decision, note: noteRaw.length > 0 ? noteRaw : null } };
}
