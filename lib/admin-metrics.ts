// Perhitungan metrik dashboard admin (fungsi murni, mudah diuji).
// Definisi:
// - overrideRate        = sesi scan dengan koreksi customer ÷ total sesi scan
// - budgetFitRate       = bundle ber-budget dengan total <= budget ÷ total bundle ber-budget
// - addToCartRate       = jumlah penambahan bundle ke keranjang ÷ total sesi scan
// - lowStockRecoRate    = item bundle pada shade stok menipis (<= ambang) ÷ total item bundle

export type DashboardMetricInput = {
  scanCount: number;
  correctedScanCount: number;
  /** Jumlah Bundle ber-budget (budget_idr tidak null). */
  budgetBundleCount: number;
  /** Bundle ber-budget dengan totalIdr <= budgetIdr. */
  budgetFitCount: number;
  /** Jumlah Bundle yang dibuat lewat Add to Cart. */
  addToCartCount: number;
  bundleItemCount: number;
  lowStockBundleItemCount: number;
};

export type DashboardMetrics = {
  overrideRate: number;
  budgetFitRate: number;
  addToCartRate: number;
  lowStockRecoRate: number;
};

function safeRatio(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return 0;
  return Math.max(0, numerator) / denominator;
}

export function computeDashboardMetrics(input: DashboardMetricInput): DashboardMetrics {
  return {
    overrideRate: safeRatio(input.correctedScanCount, input.scanCount),
    budgetFitRate: safeRatio(input.budgetFitCount, input.budgetBundleCount),
    addToCartRate: safeRatio(input.addToCartCount, input.scanCount),
    lowStockRecoRate: safeRatio(input.lowStockBundleItemCount, input.bundleItemCount),
  };
}
