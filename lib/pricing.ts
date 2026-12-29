// Aturan harga tunggal produk + diskon persentase per shade.
// Fungsi murni (dipakai server, client, dan unit test).

export const MIN_DISCOUNT_PERCENT = 0;
export const MAX_DISCOUNT_PERCENT = 100;

/** Harga efektif shade = harga default produk dipotong diskon persentase shade (dibulatkan rupiah). */
export function computeShadePriceIdr(basePriceIdr: number, discountPercent: number): number {
  const base = Number.isFinite(basePriceIdr) ? Math.max(0, Math.round(basePriceIdr)) : 0;
  const discount = Number.isFinite(discountPercent)
    ? Math.min(MAX_DISCOUNT_PERCENT, Math.max(MIN_DISCOUNT_PERCENT, discountPercent))
    : 0;
  return Math.max(0, Math.round((base * (100 - discount)) / 100));
}

/** Persentase penghematan shade terhadap harga default (0 bila tanpa diskon / harga tidak valid). */
export function shadeSavingIdr(basePriceIdr: number, discountPercent: number): number {
  const base = Number.isFinite(basePriceIdr) ? Math.max(0, Math.round(basePriceIdr)) : 0;
  return Math.max(0, base - computeShadePriceIdr(base, discountPercent));
}
