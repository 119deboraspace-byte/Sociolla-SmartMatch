import { describe, expect, it } from "vitest";
import { buildSalesSeed, type SalesSeedShade } from "@/lib/sales-seed";

const now = new Date("2026-12-23T00:00:00.000Z");

const shades: SalesSeedShade[] = [
  { id: "s1", productId: "p1", priceIdr: 100000, stockQty: 20 },
  { id: "s2", productId: "p1", priceIdr: 50000, stockQty: 40 },
  { id: "s3", productId: "p2", priceIdr: 200000, stockQty: 0 },
];

describe("buildSalesSeed", () => {
  it("deterministik untuk input dan waktu yang sama", () => {
    expect(buildSalesSeed(shades, now)).toEqual(buildSalesSeed(shades, now));
  });

  it("tidak membuat catatan penjualan untuk stok 0", () => {
    const records = buildSalesSeed(shades, now);
    expect(records.some((r) => r.shadeId === "s3")).toBe(false);
  });

  it("semua catatan berada dalam 30 hari terakhir dan bernilai konsisten", () => {
    const records = buildSalesSeed(shades, now);
    const dayMs = 24 * 60 * 60 * 1000;
    expect(records.length).toBeGreaterThan(0);
    for (const r of records) {
      const ageDays = (now.getTime() - r.date.getTime()) / dayMs;
      expect(ageDays).toBeGreaterThanOrEqual(0);
      expect(ageDays).toBeLessThanOrEqual(30);
      expect(r.unitsSold).toBeGreaterThan(0);
      const price = shades.find((s) => s.id === r.shadeId)!.priceIdr;
      expect(r.revenueIdr).toBe(r.unitsSold * price);
    }
  });

  it("menghasilkan sebagian shade dengan sell-through rendah (slow-moving)", () => {
    const records = buildSalesSeed(shades, now);
    const soldByShade = new Map<string, number>();
    for (const r of records) {
      soldByShade.set(r.shadeId, (soldByShade.get(r.shadeId) ?? 0) + r.unitsSold);
    }
    const sold1 = soldByShade.get("s1") ?? 0; // rasio 0.05
    const sold2 = soldByShade.get("s2") ?? 0; // rasio 0.5
    const sellThrough = (sold: number, stock: number) => sold / (sold + stock);
    expect(sellThrough(sold1, 20)).toBeLessThan(0.2);
    expect(sellThrough(sold2, 40)).toBeGreaterThan(0.2);
  });

  it("mengembalikan array kosong bila tidak ada shade berstok", () => {
    expect(buildSalesSeed([], now)).toEqual([]);
  });
});
