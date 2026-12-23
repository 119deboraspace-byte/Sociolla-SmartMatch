"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PROMO_CONFIG } from "@/lib/config";
import { formatIdr, formatPercent } from "@/lib/format";

export type PromoOffer = {
  shadeId: string;
  label: string;
  priceIdr: number;
  stockQty: number;
  unitsSold: number;
  sellThrough: number;
  compatibleSegments: Array<{ key: string; label: string; count: number }>;
};

export function PromoProposalForm({ offers }: { offers: PromoOffer[] }) {
  const router = useRouter();
  const first = offers[0];
  const [shadeId, setShadeId] = useState(first?.shadeId ?? "");
  const [segmentKey, setSegmentKey] = useState(first?.compatibleSegments[0]?.key ?? "");
  const [budget, setBudget] = useState("700000");
  const [discount, setDiscount] = useState(String(PROMO_CONFIG.defaultDiscountPercent));
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedOffer = offers.find((offer) => offer.shadeId === shadeId) ?? null;
  const segments = selectedOffer?.compatibleSegments ?? [];
  const effectiveSegmentKey = segments.some((segment) => segment.key === segmentKey)
    ? segmentKey
    : (segments[0]?.key ?? "");

  function handleShadeChange(nextShadeId: string) {
    setShadeId(nextShadeId);
    const nextOffer = offers.find((offer) => offer.shadeId === nextShadeId);
    setSegmentKey(nextOffer?.compatibleSegments[0]?.key ?? "");
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !selectedOffer) return;
    setError(null);
    setSuccess(null);
    const [undertone, skintone] = effectiveSegmentKey.split("|");
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shadeId: selectedOffer.shadeId,
          segment: { undertone, skintone },
          budgetIdr: Number(budget),
          discountPercent: Number(discount),
          note,
        }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Gagal membuat usulan promo.");
        setSubmitting(false);
        return;
      }
      setSuccess("Usulan bundle promo dibuat dan menunggu persetujuan Merchandiser.");
      setNote("");
      setSubmitting(false);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
      setSubmitting(false);
    }
  }

  if (!first) {
    return (
      <p className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
        Belum ada shade slow-moving yang memiliki segmen agregat memenuhi syarat (min.{" "}
        {PROMO_CONFIG.minSegmentSessions} sesi berpersetujuan analitik). Usulan promo belum dapat dibuat.
      </p>
    );
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Shade slow-moving</span>
          <select
            value={shadeId}
            onChange={(event) => handleShadeChange(event.target.value)}
            className="h-10 rounded-xl border border-border bg-background px-3"
          >
            {offers.map((offer) => (
              <option key={offer.shadeId} value={offer.shadeId}>
                {offer.label} · stok {offer.stockQty} · terjual {offer.unitsSold} ({formatPercent(offer.sellThrough, 1)})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Segmen agregat yang cocok (min. {PROMO_CONFIG.minSegmentSessions} sesi)</span>
          <select
            value={effectiveSegmentKey}
            onChange={(event) => setSegmentKey(event.target.value)}
            className="h-10 rounded-xl border border-border bg-background px-3"
          >
            {segments.map((segment) => (
              <option key={segment.key} value={segment.key}>
                {segment.label} · {segment.count} sesi
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Budget bundle promo (Rp)</span>
          <input
            type="number"
            min={0}
            step={1000}
            required
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
            className="h-10 rounded-xl border border-border bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">
            Diskon shade promo (%) · {PROMO_CONFIG.minDiscountPercent}–{PROMO_CONFIG.maxDiscountPercent}
          </span>
          <input
            type="number"
            min={PROMO_CONFIG.minDiscountPercent}
            max={PROMO_CONFIG.maxDiscountPercent}
            step={1}
            required
            value={discount}
            onChange={(event) => setDiscount(event.target.value)}
            className="h-10 rounded-xl border border-border bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">Catatan usulan (opsional)</span>
          <input
            type="text"
            maxLength={PROMO_CONFIG.maxNoteLength}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="mis. stok menumpuk, dorong minggu ini"
            className="h-10 rounded-xl border border-border bg-background px-3"
          />
        </label>
      </div>
      <p className="text-xs text-muted">
        Sistem menyusun bundle promo dari shade slow-moving (harga diskon) + kategori lain yang cocok dengan
        undertone, skintone, dan gaya shade; total dijamin tidak melebihi budget.
        {selectedOffer ? (
          <>
            {" "}
            Harga shade {formatIdr(selectedOffer.priceIdr)}
            {Number.isFinite(Number(discount)) && Number(discount) > 0
              ? ` → perkiraan harga promo ${formatIdr(
                  Math.round(selectedOffer.priceIdr * (1 - Number(discount) / 100)),
                )}`
              : ""}
            .
          </>
        ) : null}
      </p>
      {error ? (
        <p role="alert" className="rounded-xl border border-warning/40 bg-surface p-3 text-sm text-warning">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="rounded-xl border border-success/30 bg-surface p-3 text-sm">
          {success}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
      >
        {submitting ? "Menyusun…" : "Buat Usulan Bundle Promo"}
      </button>
    </form>
  );
}
