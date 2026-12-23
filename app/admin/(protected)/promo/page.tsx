import type { Metadata } from "next";
import { connection } from "next/server";
import { requireAdminPage } from "@/lib/admin-guard";
import {
  CATEGORY_LABELS,
  SKINTONE_LABELS,
  STYLE_LABELS,
  UNDERTONE_LABELS,
  type Skintone,
  type Undertone,
} from "@/lib/constants";
import { PROMO_CONFIG } from "@/lib/config";
import { formatIdr, formatPercent } from "@/lib/format";
import { getAnalyticsSegments, getPromoProposals, getSlowMovingShades } from "@/lib/promo-service";
import { PromoDecisionForm } from "./PromoDecisionForm";
import { PromoProposalForm, type PromoOffer } from "./PromoProposalForm";

export const instant = false;

export const metadata: Metadata = {
  title: "Promo Produk Kurang Laku — Admin Smart-Match",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function segmentLabelFromKey(key: string): string {
  const [undertone, skintone] = key.split("|");
  return `${UNDERTONE_LABELS[undertone as Undertone] ?? undertone} · ${SKINTONE_LABELS[skintone as Skintone] ?? skintone}`;
}

export default async function AdminPromoPage() {
  await connection();
  const user = await requireAdminPage("/admin/promo");
  const canDecide = user.role === "MERCHANDISER";

  const [slowMoving, segments, proposals] = await Promise.all([
    getSlowMovingShades(),
    getAnalyticsSegments(),
    getPromoProposals(),
  ]);

  const offers: PromoOffer[] = slowMoving
    .map((shade) => ({
      shadeId: shade.shadeId,
      label: `${shade.brand} ${shade.productName} — ${shade.shadeName}`,
      priceIdr: shade.priceIdr,
      stockQty: shade.stockQty,
      unitsSold: shade.unitsSold,
      sellThrough: shade.sellThrough,
      compatibleSegments: segments
        .filter((segment) => shade.undertones.includes(segment.undertone) && shade.skintones.includes(segment.skintone))
        .map((segment) => ({
          key: segment.key,
          label: `${UNDERTONE_LABELS[segment.undertone]} · ${SKINTONE_LABELS[segment.skintone]}`,
          count: segment.count,
        })),
    }))
    .filter((offer) => offer.compatibleSegments.length > 0);

  return (
    <div className="space-y-6">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Promo produk kurang laku</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Slow-moving &amp; usulan bundle promo</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Slow-moving: sell-through &lt; {formatPercent(PROMO_CONFIG.maxSellThrough, 0)} dalam{" "}
          {PROMO_CONFIG.windowDays} hari dan stok &gt; {PROMO_CONFIG.minStock}. Segmen hanya ditampilkan sebagai
          agregat dari sesi yang memberi persetujuan analitik (min. {PROMO_CONFIG.minSegmentSessions} sesi); tanpa
          data pribadi atau foto.
        </p>
      </header>

      <section aria-labelledby="slow-moving-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="slow-moving-heading" className="text-lg font-semibold">
          Daftar slow-moving
        </h2>
        <p className="mt-1 text-xs text-muted">
          Sell-through = unit terjual {PROMO_CONFIG.windowDays} hari terakhir ÷ (unit terjual + stok saat ini).
        </p>
        {slowMoving.length === 0 ? (
          <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-muted">
            Tidak ada produk slow-moving saat ini.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-3">Shade</th>
                  <th className="py-2 pr-3">Kategori</th>
                  <th className="py-2 pr-3 text-right">Harga</th>
                  <th className="py-2 pr-3 text-right">Stok</th>
                  <th className="py-2 pr-3 text-right">Terjual {PROMO_CONFIG.windowDays} hari</th>
                  <th className="py-2 text-right">Sell-through</th>
                </tr>
              </thead>
              <tbody>
                {slowMoving.map((shade) => (
                  <tr key={shade.shadeId} className="border-t border-border">
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0 rounded-full border border-border"
                          style={{ backgroundColor: shade.hex }}
                        />
                        <span>
                          <span className="block font-medium">
                            {shade.brand} {shade.productName}
                          </span>
                          <span className="block text-xs text-muted">{shade.shadeName}</span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2 pr-3">{CATEGORY_LABELS[shade.category] ?? shade.category}</td>
                    <td className="py-2 pr-3 text-right">{formatIdr(shade.priceIdr)}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{shade.stockQty}</td>
                    <td className="py-2 pr-3 text-right">{shade.unitsSold}</td>
                    <td className="py-2 text-right font-semibold text-accent">{formatPercent(shade.sellThrough, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="segments-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="segments-heading" className="text-lg font-semibold">
          Segmen agregat yang cocok
        </h2>
        <p className="mt-1 text-xs text-muted">
          Hanya sesi dengan persetujuan analitik aktif (yang dicabut tidak dihitung), dikelompokkan per undertone &
          skintone. Segmen dengan kurang dari {PROMO_CONFIG.minSegmentSessions} sesi tidak ditampilkan.
        </p>
        {segments.length === 0 ? (
          <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-muted">
            Belum ada segmen dengan minimal {PROMO_CONFIG.minSegmentSessions} sesi berpersetujuan analitik.
          </p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {segments.map((segment) => (
              <div key={segment.key} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 text-sm">
                <span className="font-medium">
                  {UNDERTONE_LABELS[segment.undertone]} · {SKINTONE_LABELS[segment.skintone]}
                </span>
                <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold">
                  {segment.count} sesi
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="proposal-form-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="proposal-form-heading" className="text-lg font-semibold">
          Usulan bundle promo
        </h2>
        <p className="mt-1 text-xs text-muted">
          Bundle promo memakai shade slow-moving (berlabel Promo) + kategori lain yang cocok dengan segmen dan gaya
          shade; total tidak boleh melebihi budget. Usulan berstatus Proposed sampai diputuskan Merchandiser.
        </p>
        {canDecide ? (
          <PromoProposalForm offers={offers} />
        ) : (
          <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-muted">
            Anda masuk sebagai Beauty Advisor. Pembuatan usulan dan approval promo khusus Merchandiser; halaman ini
            hanya dapat dilihat.
          </p>
        )}
      </section>

      <section aria-labelledby="proposals-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="proposals-heading" className="text-lg font-semibold">
          Daftar usulan &amp; keputusan
        </h2>
        {proposals.length === 0 ? (
          <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-muted">
            Belum ada usulan promo.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {proposals.map((proposal) => {
              const config = proposal.config;
              const statusLabel =
                proposal.status === "APPROVED"
                  ? "Disetujui"
                  : proposal.status === "REJECTED"
                    ? "Ditolak"
                    : "Menunggu persetujuan";
              const statusClass =
                proposal.status === "APPROVED"
                  ? "bg-foreground text-background"
                  : proposal.status === "REJECTED"
                    ? "border border-border text-muted"
                    : "bg-accent-soft text-accent";
              return (
                <article key={proposal.id} className="rounded-2xl border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{proposal.title}</h3>
                      <p className="mt-0.5 text-xs text-muted">
                        Segmen {segmentLabelFromKey(proposal.segment)} · dibuat {formatDate(proposal.createdAt)}
                        {proposal.decidedAt ? ` · diputuskan ${formatDate(proposal.decidedAt)}` : ""}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}>{statusLabel}</span>
                  </div>

                  {config ? (
                    <>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full border border-border bg-background px-2.5 py-0.5 font-semibold text-accent">
                          Promo −{config.discountPercent}%
                        </span>
                        <span className="rounded-full border border-border bg-background px-2.5 py-0.5">
                          Gaya {STYLE_LABELS[config.style]}
                        </span>
                        <span className="rounded-full border border-border bg-background px-2.5 py-0.5">
                          Total {formatIdr(config.totalIdr)} / budget {formatIdr(config.budgetIdr)}
                        </span>
                      </div>
                      <ul className="mt-3 space-y-1.5 text-sm">
                        {config.items.map((item) => (
                          <li key={`${item.shadeId}-${item.role}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                            <span className="flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="h-5 w-5 shrink-0 rounded-full border border-border"
                                style={{ backgroundColor: item.hex }}
                              />
                              <span>
                                <span className="font-medium">
                                  {item.brand} {item.productName}
                                </span>{" "}
                                <span className="text-muted">— {item.shadeName}</span>
                                {item.badge ? (
                                  <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                                    {item.badge}
                                  </span>
                                ) : null}
                                {item.optional ? <span className="ml-2 text-xs text-muted">(opsional)</span> : null}
                              </span>
                            </span>
                            <span className="text-sm font-semibold">
                              {item.originalPriceIdr > item.priceIdr ? (
                                <span className="mr-1 text-xs font-normal text-muted line-through">
                                  {formatIdr(item.originalPriceIdr)}
                                </span>
                              ) : null}
                              {formatIdr(item.priceIdr)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-xs text-muted">
                        Cocok segmen: {UNDERTONE_LABELS[config.segment.undertone]} ·{" "}
                        {SKINTONE_LABELS[config.segment.skintone]} · gaya {STYLE_LABELS[config.style]} · total{" "}
                        {formatIdr(config.totalIdr)} ≤ budget {formatIdr(config.budgetIdr)}.
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-warning">Konfigurasi promo tidak dapat dibaca.</p>
                  )}

                  {proposal.note ? <p className="mt-2 text-xs">Catatan: {proposal.note}</p> : null}

                  {canDecide && proposal.status === "PROPOSED" ? <PromoDecisionForm promoId={proposal.id} /> : null}
                  {!canDecide ? (
                    <p className="mt-3 text-xs text-muted">Approval/reject hanya dapat dilakukan Merchandiser.</p>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
