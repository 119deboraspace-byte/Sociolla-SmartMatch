/** Format rupiah tanpa desimal, locale Indonesia: Rp500.000 */
export function formatIdr(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

/** Format angka dengan pemisah ribuan Indonesia: 500.000 */
export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("id-ID");
}

export function formatPercent(ratio: number, digits = 0): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}
