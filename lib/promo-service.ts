// Layanan promo server: analitik agregat slow-moving, segmen berpersetujuan,
// pembuatan usulan bundle promo, dan keputusan approve/reject Merchandiser.

import { writeAuditLog, type AuditActor } from "./audit";
import type { BundleShade } from "./bundle-engine";
import { getBundleRules } from "./bundle-rules";
import { PROMO_CONFIG } from "./config";
import {
  SKINTONES,
  UNDERTONES,
  type Category,
  type Skintone,
  type Style,
  type Undertone,
} from "./constants";
import { prisma } from "./prisma";
import { computeShadePriceIdr } from "./pricing";
import {
  buildPromoConfig,
  computeSellThrough,
  isSlowMoving,
  parsePromoConfig,
  validatePromoDecisionPayload,
  validatePromoProposalPayload,
  type PromoConfig,
} from "./promo-builder";

export class PromoError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "PromoError";
    this.status = status;
  }
}

export type SlowMovingShade = {
  shadeId: string;
  productId: string;
  brand: string;
  productName: string;
  category: Category;
  shadeName: string;
  hex: string;
  priceIdr: number;
  stockQty: number;
  undertones: Undertone[];
  skintones: Skintone[];
  styleTags: Style[];
  unitsSold: number;
  sellThrough: number;
};

export type AnalyticsSegment = {
  key: string;
  undertone: Undertone;
  skintone: Skintone;
  count: number;
};

function splitList(value: string): string[] {
  return value
    .split("|")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function isOneOf<T extends string>(value: string, options: readonly T[]): value is T {
  return (options as readonly string[]).includes(value);
}

export function analyticsWindowStart(now = new Date()): Date {
  return new Date(now.getTime() - PROMO_CONFIG.windowDays * 24 * 60 * 60 * 1000);
}

/** Katalog shade dalam bentuk yang dipakai mesin bundle. */
export async function loadBundleCatalog(): Promise<BundleShade[]> {
  const rawShades = await prisma.shade.findMany({
    include: { product: true },
    orderBy: [{ product: { name: "asc" } }, { shadeName: "asc" }],
  });
  return rawShades.map((shade) => ({
    shadeId: shade.id,
    productId: shade.productId,
    brand: shade.product.brand,
    productName: shade.product.name,
    category: shade.product.category as Category,
    shadeName: shade.shadeName,
    hex: shade.hex,
    undertones: splitList(shade.undertones) as Undertone[],
    skintones: splitList(shade.skintones) as Skintone[],
    styleTags: splitList(shade.styleTags) as Style[],
    priceIdr: computeShadePriceIdr(shade.product.priceIdr, shade.discountPercent),
    stockQty: shade.stockQty,
    rating: shade.product.rating,
    isHero: shade.product.isHero,
    dupeGroup: shade.product.dupeGroup,
    imageFile: shade.product.imageFile,
    isBundleable: shade.product.isBundleable,
  }));
}

/** Daftar shade slow-moving: sell-through < 20% dalam 30 hari dan stok > 5. */
export async function getSlowMovingShades(now = new Date()): Promise<SlowMovingShade[]> {
  const since = analyticsWindowStart(now);
  const [shades, sales] = await Promise.all([
    prisma.shade.findMany({
      include: { product: true },
      orderBy: [{ stockQty: "desc" }, { shadeName: "asc" }],
    }),
    prisma.salesRecord.groupBy({
      by: ["shadeId"],
      where: { date: { gte: since } },
      _sum: { unitsSold: true },
    }),
  ]);
  const soldByShade = new Map(sales.map((row) => [row.shadeId, row._sum.unitsSold ?? 0]));
  const result: SlowMovingShade[] = [];
  for (const shade of shades) {
    const unitsSold = soldByShade.get(shade.id) ?? 0;
    if (!isSlowMoving(unitsSold, shade.stockQty)) continue;
    result.push({
      shadeId: shade.id,
      productId: shade.productId,
      brand: shade.product.brand,
      productName: shade.product.name,
      category: shade.product.category as Category,
      shadeName: shade.shadeName,
      hex: shade.hex,
      priceIdr: computeShadePriceIdr(shade.product.priceIdr, shade.discountPercent),
      stockQty: shade.stockQty,
      undertones: splitList(shade.undertones) as Undertone[],
      skintones: splitList(shade.skintones) as Skintone[],
      styleTags: splitList(shade.styleTags) as Style[],
      unitsSold,
      sellThrough: computeSellThrough(unitsSold, shade.stockQty),
    });
  }
  result.sort((a, b) => (a.sellThrough !== b.sellThrough ? a.sellThrough - b.sellThrough : b.stockQty - a.stockQty));
  return result;
}

/**
 * Segmen agregat (undertone|skintone) dari sesi scan yang pemiliknya memberi
 * persetujuan ANALYTICS (status terbaru granted=true; yang dicabut tidak dihitung).
 * Hanya segmen dengan >= 10 sesi yang dikembalikan.
 */
export async function getAnalyticsSegments(): Promise<AnalyticsSegment[]> {
  const consents = await prisma.consent.findMany({
    where: { type: "ANALYTICS" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { guestKey: true, userId: true, granted: true },
  });
  const guestState = new Map<string, boolean>();
  const userState = new Map<string, boolean>();
  for (const consent of consents) {
    if (consent.guestKey) guestState.set(consent.guestKey, consent.granted);
    if (consent.userId) userState.set(consent.userId, consent.granted);
  }
  const allowedGuests = [...guestState.entries()].filter(([, granted]) => granted).map(([key]) => key);
  const allowedUsers = [...userState.entries()].filter(([, granted]) => granted).map(([key]) => key);
  const or = [
    ...allowedGuests.map((guestKey) => ({ guestKey })),
    ...allowedUsers.map((userId) => ({ userId })),
  ];
  if (or.length === 0) return [];

  const scans = await prisma.scanSession.findMany({
    where: {
      OR: or,
      undertone: { not: null },
      skintone: { not: null },
    },
    select: { undertone: true, skintone: true },
  });
  const counts = new Map<string, number>();
  for (const scan of scans) {
    if (!scan.undertone || !scan.skintone) continue;
    if (!isOneOf(scan.undertone, UNDERTONES) || !isOneOf(scan.skintone, SKINTONES)) continue;
    const key = `${scan.undertone}|${scan.skintone}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const segments: AnalyticsSegment[] = [];
  for (const [key, count] of counts) {
    if (count < PROMO_CONFIG.minSegmentSessions) continue;
    const [undertone, skintone] = key.split("|");
    segments.push({ key, undertone: undertone as Undertone, skintone: skintone as Skintone, count });
  }
  segments.sort((a, b) => (b.count !== a.count ? b.count - a.count : a.key.localeCompare(b.key)));
  return segments;
}

export type PromoProposalSummary = {
  id: string;
  title: string;
  segment: string;
  config: PromoConfig | null;
  status: string;
  note: string | null;
  productId: string | null;
  product: { brand: string; name: string } | null;
  createdBy: string | null;
  decidedBy: string | null;
  createdAt: Date;
  decidedAt: Date | null;
};

export async function getPromoProposals(): Promise<PromoProposalSummary[]> {
  const rows = await prisma.promoBundle.findMany({
    orderBy: { createdAt: "desc" },
    include: { product: { select: { brand: true, name: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    segment: row.segment,
    config: parsePromoConfig(row.config),
    status: row.status,
    note: row.note,
    productId: row.productId,
    product: row.product,
    createdBy: row.createdBy,
    decidedBy: row.decidedBy,
    createdAt: row.createdAt,
    decidedAt: row.decidedAt,
  }));
}

/** Buat usulan bundle promo (hanya Merchandiser; dipanggil setelah guard API). */
export async function createPromoProposal(
  actor: AuditActor & { id: string },
  rawPayload: unknown,
): Promise<{ id: string; title: string; status: string; config: PromoConfig }> {
  const parsed = validatePromoProposalPayload(rawPayload);
  if (!parsed.ok) throw new PromoError(parsed.error, 400);
  const { shadeId, segment, budgetIdr, discountPercent, note } = parsed.data;

  const [slowList, segments, rules, catalog] = await Promise.all([
    getSlowMovingShades(),
    getAnalyticsSegments(),
    getBundleRules(),
    loadBundleCatalog(),
  ]);

  const slow = slowList.find((item) => item.shadeId === shadeId);
  if (!slow) throw new PromoError("Shade bukan produk kurang laku (slow-moving) saat ini.", 400);
  if (!slow.undertones.includes(segment.undertone) || !slow.skintones.includes(segment.skintone)) {
    throw new PromoError("Segmen tidak cocok dengan undertone/skintone shade ini.", 400);
  }
  const segmentKey = `${segment.undertone}|${segment.skintone}`;
  if (!segments.some((item) => item.key === segmentKey)) {
    throw new PromoError(
      `Segmen belum memenuhi syarat minimal ${PROMO_CONFIG.minSegmentSessions} sesi berpersetujuan analitik.`,
      400,
    );
  }
  const slowShade = catalog.find((item) => item.shadeId === shadeId);
  if (!slowShade) throw new PromoError("Shade tidak ditemukan di katalog.", 404);

  const built = buildPromoConfig({ slowShade, segment, budgetIdr, discountPercent, catalog, rules });
  if (!built.ok) throw new PromoError(built.error, 400);
  const config = built.config;
  const title = `Promo ${slow.brand} ${slow.productName} — ${slow.shadeName}`;

  const created = await prisma.$transaction(async (tx) => {
    const promo = await tx.promoBundle.create({
      data: {
        title,
        segment: segmentKey,
        config: JSON.stringify(config),
        status: "PROPOSED",
        note,
        productId: slow.productId,
        createdBy: actor.id,
      },
      select: { id: true, title: true, status: true },
    });
    await writeAuditLog(tx, {
      actor,
      action: "CREATE",
      objectType: "PromoBundle",
      objectId: promo.id,
      newValue: {
        title,
        segment: segmentKey,
        totalIdr: config.totalIdr,
        budgetIdr: config.budgetIdr,
        discountPercent: config.discountPercent,
        slowMovingShadeId: config.slowMovingShadeId,
        items: config.items.map((item) => ({ shadeId: item.shadeId, priceIdr: item.priceIdr })),
      },
      reason: note,
    });
    return promo;
  });

  return { ...created, config };
}

/** Approve / reject usulan promo (hanya Merchandiser). */
export async function decidePromoProposal(
  actor: AuditActor & { id: string },
  promoId: string,
  rawPayload: unknown,
): Promise<{ id: string; status: string; note: string | null }> {
  const parsed = validatePromoDecisionPayload(rawPayload);
  if (!parsed.ok) throw new PromoError(parsed.error, 400);
  const promo = await prisma.promoBundle.findUnique({
    where: { id: promoId },
    select: { id: true, status: true, note: true, title: true },
  });
  if (!promo) throw new PromoError("Usulan promo tidak ditemukan.", 404);
  if (promo.status !== "PROPOSED") {
    throw new PromoError("Usulan promo ini sudah diputuskan sebelumnya.", 409);
  }
  const newStatus = parsed.data.decision === "APPROVE" ? "APPROVED" : "REJECTED";
  const note = parsed.data.note ? (promo.note ? `${promo.note} | Keputusan: ${parsed.data.note}` : parsed.data.note) : promo.note;

  await prisma.$transaction(async (tx) => {
    await tx.promoBundle.update({
      where: { id: promo.id },
      data: {
        status: newStatus,
        note,
        decidedBy: actor.id,
        decidedAt: new Date(),
      },
    });
    await writeAuditLog(tx, {
      actor,
      action: parsed.data.decision === "APPROVE" ? "APPROVE" : "REJECT",
      objectType: "PromoBundle",
      objectId: promo.id,
      oldValue: { status: promo.status, note: promo.note },
      newValue: { status: newStatus, note },
      reason: parsed.data.note,
    });
  });

  return { id: promo.id, status: newStatus, note };
}
