// Generator penjualan dummy yang deterministik untuk seed.
// Stok dan penjualan selalu data dummy (bukan transaksi nyata).

/** priceIdr = harga efektif shade (harga default produk setelah diskon persentase shade). */
export type SalesSeedShade = {
  id: string;
  productId: string;
  priceIdr: number;
  stockQty: number;
};

export type SalesSeedRecord = {
  productId: string;
  shadeId: string;
  date: Date;
  unitsSold: number;
  revenueIdr: number;
};

/**
 * Rasio unit terjual (30 hari) terhadap stok saat ini, dipakai bergiliran
 * agar sebagian shade tergolong slow-moving (sell-through < 20%) dan
 * sebagian laku cepat.
 * sell-through = rasio / (1 + rasio).
 */
const RATIO_CYCLE = [0.05, 0.5, 0.12, 0.9, 0.3, 1.2, 0.02, 0.7];

const BUCKET_WEIGHTS = [0.1, 0.2, 0.3, 0.4];
const BUCKET_DAYS_AGO = [28, 21, 14, 7];

export function buildSalesSeed(
  shades: SalesSeedShade[],
  now: Date = new Date(),
): SalesSeedRecord[] {
  const records: SalesSeedRecord[] = [];
  const dayMs = 24 * 60 * 60 * 1000;

  shades.forEach((shade, index) => {
    if (shade.stockQty <= 0) return;
    const ratio = RATIO_CYCLE[index % RATIO_CYCLE.length];
    const totalUnits = Math.round(shade.stockQty * ratio);
    if (totalUnits <= 0) return;

    let remaining = totalUnits;
    BUCKET_WEIGHTS.forEach((weight, bucketIndex) => {
      const isLast = bucketIndex === BUCKET_WEIGHTS.length - 1;
      const units = isLast ? remaining : Math.min(remaining, Math.round(totalUnits * weight));
      remaining -= units;
      if (units <= 0) return;
      records.push({
        productId: shade.productId,
        shadeId: shade.id,
        date: new Date(now.getTime() - BUCKET_DAYS_AGO[bucketIndex] * dayMs),
        unitsSold: units,
        revenueIdr: units * shade.priceIdr,
      });
    });
  });

  return records;
}
