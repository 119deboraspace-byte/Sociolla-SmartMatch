import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { computeDashboardMetrics } from "@/lib/admin-metrics";
import { getBundleRules } from "@/lib/bundle-rules";
import { CATEGORY_LABELS, type Category } from "@/lib/constants";
import { formatIdr, formatPercent } from "@/lib/format";
import { computeShadePriceIdr } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

export const instant = false;

export const metadata: Metadata = {
  title: "Dashboard Admin — Smart-Match",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default async function AdminDashboardPage() {
  await connection();
  const user = await requireAdminPage("/admin/dashboard");
  const rules = await getBundleRules();

  const [scanCount, correctedScans, bundles, bundleItems, lowStockShades, topGroups] = await Promise.all([
    prisma.scanSession.count(),
    prisma.correction.findMany({
      where: { type: "CUSTOMER_CORRECTION" },
      distinct: ["scanId"],
      select: { scanId: true },
    }),
    prisma.bundle.findMany({ select: { totalIdr: true, budgetIdr: true, createdAt: true } }),
    prisma.bundleItem.findMany({ select: { shadeId: true, shade: { select: { stockQty: true } } } }),
    prisma.shade.findMany({
      where: { stockQty: { lte: rules.lowStockThreshold } },
      include: { product: { select: { brand: true, name: true, category: true, priceIdr: true } } },
      orderBy: [{ stockQty: "asc" }, { shadeName: "asc" }],
      take: 25,
    }),
    prisma.bundleItem.groupBy({
      by: ["shadeId"],
      _count: { shadeId: true },
      orderBy: { _count: { shadeId: "desc" } },
      take: 8,
    }),
  ]);

  const budgetBundles = bundles.filter((bundle) => bundle.budgetIdr !== null);
  const budgetFitCount = budgetBundles.filter(
    (bundle) => bundle.budgetIdr !== null && bundle.totalIdr <= bundle.budgetIdr,
  ).length;
  const lowStockBundleItems = bundleItems.filter(
    (item) => item.shade.stockQty <= rules.lowStockThreshold,
  ).length;

  const metrics = computeDashboardMetrics({
    scanCount,
    correctedScanCount: correctedScans.length,
    budgetBundleCount: budgetBundles.length,
    budgetFitCount,
    addToCartCount: bundles.length,
    bundleItemCount: bundleItems.length,
    lowStockBundleItemCount: lowStockBundleItems,
  });

  const topShadeIds = topGroups.map((group) => group.shadeId);
  const topShadeRecords = topShadeIds.length
    ? await prisma.shade.findMany({
        where: { id: { in: topShadeIds } },
        include: { product: { select: { brand: true, name: true, category: true } } },
      })
    : [];
  const shadeById = new Map(topShadeRecords.map((shade) => [shade.id, shade]));
  const topRecommended = topGroups
    .map((group) => ({ count: group._count.shadeId, shade: shadeById.get(group.shadeId) }))
    .filter((row): row is { count: number; shade: (typeof topShadeRecords)[number] } => row.shade !== undefined);

  const metricCards = [
    {
      label: "Override rate",
      value: formatPercent(metrics.overrideRate, 1),
      detail: `${correctedScans.length} sesi dikoreksi customer dari ${scanCount} sesi scan`,
      note: "Definisi: sesi scan dengan koreksi customer ÷ total sesi scan.",
    },
    {
      label: "Budget fit rate",
      value: formatPercent(metrics.budgetFitRate, 1),
      detail: `${budgetFitCount} bundle dalam budget dari ${budgetBundles.length} bundle ber-budget`,
      note: "Definisi: bundle ber-budget dengan total ≤ budget ÷ total bundle ber-budget.",
    },
    {
      label: "Add-to-cart rate",
      value: formatPercent(metrics.addToCartRate, 1),
      detail: `${bundles.length} penambahan bundle ÷ ${scanCount} sesi scan`,
      note: "Definisi: jumlah penambahan bundle ke keranjang ÷ total sesi scan.",
    },
    {
      label: "Low-stock reco rate",
      value: formatPercent(metrics.lowStockRecoRate, 1),
      detail: `${lowStockBundleItems} item bundle pada stok ≤ ${rules.lowStockThreshold} dari ${bundleItems.length} item bundle`,
      note: `Definisi: item bundle dengan stok shade ≤ ${rules.lowStockThreshold} ÷ total item bundle.`,
    },
  ];

  return (
    <div>
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Dashboard admin</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Ringkasan operasional</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Halo {user.name}. Semua angka dihitung dari data dummy di database lokal; tidak ada foto wajah yang
          tersimpan.
        </p>
      </header>

      <section aria-label="Metrik utama" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((card) => (
          <article key={card.label} className="rounded-2xl border border-border bg-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{card.label}</p>
            <p className="mt-2 text-3xl font-semibold">{card.value}</p>
            <p className="mt-1 text-sm">{card.detail}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">{card.note}</p>
          </article>
        ))}
      </section>

      {scanCount === 0 && bundles.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
          Belum ada sesi scan atau bundle di database. Lakukan scan/preset sample dan Add to Cart untuk melihat
          metrik terisi.
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="top-reco-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="top-reco-heading" className="text-lg font-semibold">
                Shade paling sering direkomendasikan vs stok
              </h2>
              <p className="mt-1 text-xs text-muted">
                Berdasarkan kemunculan shade pada item bundle yang ditambahkan ke keranjang (BundleItem).
              </p>
            </div>
            <Link href="/admin/catalog" className="text-sm font-semibold text-accent underline underline-offset-2">
              Kelola stok
            </Link>
          </div>
          {topRecommended.length === 0 ? (
            <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-muted">
              Belum ada item bundle yang tercatat. Tambahkan bundle ke keranjang sebagai customer untuk mengisi data
              ini.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Shade</th>
                    <th className="py-2 pr-3 text-right">Rekomendasi</th>
                    <th className="py-2 text-right">Stok</th>
                  </tr>
                </thead>
                <tbody>
                  {topRecommended.map((row, index) => {
                    const lowStock = row.shade.stockQty <= rules.lowStockThreshold;
                    return (
                      <tr key={row.shade.id} className="border-t border-border">
                        <td className="py-2 pr-3 text-muted">{index + 1}</td>
                        <td className="py-2 pr-3">
                          <span className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="h-5 w-5 shrink-0 rounded-full border border-border"
                              style={{ backgroundColor: row.shade.hex }}
                            />
                            <span>
                              <span className="block font-medium">
                                {row.shade.product.brand} {row.shade.product.name}
                              </span>
                              <span className="block text-xs text-muted">
                                {row.shade.shadeName} ·{" "}
                                {CATEGORY_LABELS[row.shade.product.category as Category] ?? row.shade.product.category}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold">{row.count}×</td>
                        <td className={`py-2 text-right font-medium ${lowStock ? "text-accent" : ""}`}>
                          {row.shade.stockQty}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="low-stock-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="low-stock-heading" className="text-lg font-semibold">
                Stok menipis (≤ {rules.lowStockThreshold})
              </h2>
              <p className="mt-1 text-xs text-muted">
                {lowStockShades.length} shade dengan stok menipis atau habis (maks. 25 ditampilkan).
              </p>
            </div>
            <Link href="/admin/catalog" className="text-sm font-semibold text-accent underline underline-offset-2">
              Perbarui stok
            </Link>
          </div>
          {lowStockShades.length === 0 ? (
            <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-muted">
              Tidak ada shade dengan stok ≤ {rules.lowStockThreshold}.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-3">Shade</th>
                    <th className="py-2 pr-3 text-right">Harga</th>
                    <th className="py-2 text-right">Stok</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockShades.map((shade) => (
                    <tr key={shade.id} className="border-t border-border">
                      <td className="py-2 pr-3">
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-5 w-5 shrink-0 rounded-full border border-border"
                            style={{ backgroundColor: shade.hex }}
                          />
                          <span>
                            <span className="block font-medium">
                              {shade.product.brand} {shade.product.name}
                            </span>
                            <span className="block text-xs text-muted">
                              {shade.shadeName} · {CATEGORY_LABELS[shade.product.category as Category] ?? shade.product.category}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {formatIdr(computeShadePriceIdr(shade.product.priceIdr, shade.discountPercent))}
                      </td>
                      <td className={`py-2 text-right font-semibold ${shade.stockQty === 0 ? "text-accent" : "text-warning"}`}>
                        {shade.stockQty === 0 ? "Habis" : shade.stockQty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {bundles.length > 0 ? (
        <p className="mt-4 text-xs text-muted">
          Bundle terakhir dibuat: {formatDate(bundles[bundles.length - 1].createdAt)}. Aturan bundle aktif: stok
          menipis ≤ {rules.lowStockThreshold}, penalti {rules.lowStockPenalty}, Naik Kelas maks.{" "}
          {formatPercent(rules.upgradeMaxOverBudgetRatio, 0)} di atas budget.
        </p>
      ) : null}
    </div>
  );
}
