"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { RECOMMENDATION_CONFIG } from "@/lib/config";
import {
  FACE_SHAPE_LABELS,
  SKINTONE_LABELS,
  STYLE_LABELS,
  UNDERTONE_LABELS,
} from "@/lib/constants";
import { formatIdr, formatPercent } from "@/lib/format";
import { recommendOpenStyle, TREND_EXAMPLES } from "@/lib/makeup-styles";
import { useStoredScan } from "@/lib/use-scan-storage";
import { AnalyticsConsentToggle } from "./AnalyticsConsentToggle";

export function StyleClient() {
  const router = useRouter();
  const scan = useStoredScan();
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [error, setError] = useState<string | null>(null);

  const profile = scan
    ? { faceShape: scan.faceShape, undertone: scan.undertone, skintone: scan.skintone }
    : null;
  const openStyle = profile ? recommendOpenStyle(profile, description) : null;
  const recommendation = openStyle?.recommendation ?? null;

  if (scan === undefined) {
    return <p className="text-sm text-muted">Memuat profil…</p>;
  }

  if (scan === null || !profile || !recommendation) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Belum ada profil untuk direkomendasikan gaya</h2>
        <p className="mt-1 text-sm text-muted">
          Lakukan scan wajah terlebih dahulu, atau gunakan input manual untuk mengisi profil tanpa gambar.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/#persetujuan"
            className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Mulai Scan
          </Link>
          <Link
            href="/scan?mode=manual"
            className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-foreground/40"
          >
            Input Manual
          </Link>
        </div>
      </div>
    );
  }

  if (scan.needsReview && !scan.confirmed) {
    return (
      <div role="status" className="rounded-2xl border border-accent/40 bg-accent-soft/40 p-5">
        <h2 className="font-semibold text-accent">Konfirmasi hasil scan dulu</h2>
        <p className="mt-1 text-sm">
          Hasil scan ini memiliki confidence rendah atau peringatan cahaya. Buka halaman hasil dan berikan konfirmasi
          sebelum memilih gaya.
        </p>
        <Link
          href="/result"
          className="mt-4 inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
        >
          Ke Hasil Scan
        </Link>
      </div>
    );
  }

  const activeScan = scan;

  function setBudgetDigits(raw: string) {
    setBudget(raw.replace(/[^\d]/g, ""));
    setError(null);
  }

  function adjustBudget(delta: number) {
    const current = budget === "" ? 0 : Number(budget);
    const next = Math.max(0, current + delta);
    setBudget(next > 0 ? String(next) : "");
    setError(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const rec = recommendOpenStyle(profile!, description).recommendation;
    const params = new URLSearchParams({
      style: rec.canonicalStyle,
      trend: rec.trend.id,
      faceShape: activeScan.faceShape,
      undertone: activeScan.undertone,
      skintone: activeScan.skintone,
    });
    const trimmedDescription = description.trim();
    if (trimmedDescription.length > 0) params.set("desc", trimmedDescription.slice(0, RECOMMENDATION_CONFIG.descriptionMaxLength));
    if (activeScan.skinLab) {
      params.set("skinL", String(activeScan.skinLab.L));
      params.set("skinA", String(activeScan.skinLab.a));
      params.set("skinB", String(activeScan.skinLab.b));
    }
    if (budget.trim() === "") {
      params.set("noBudget", "1");
    } else {
      const raw = budget.trim();
      if (!/^\d+$/.test(raw)) {
        setError("Budget harus berupa angka bulat rupiah, atau kosongkan untuk budget unlimited.");
        return;
      }
      const value = Number(raw);
      if (!Number.isFinite(value) || value <= 0 || value > 1_000_000_000) {
        setError("Budget harus lebih dari 0 dan maksimal Rp1.000.000.000, atau kosongkan untuk budget unlimited.");
        return;
      }
      params.set("budget", String(value));
    }
    router.push(`/bundle?${params.toString()}`);
  }

  const budgetNumber = budget === "" ? null : Number(budget);

  return (
    <div>
      <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Profil dari hasil scan</p>
            <p className="mt-1 font-semibold">
              {FACE_SHAPE_LABELS[activeScan.faceShape]} · {UNDERTONE_LABELS[activeScan.undertone]} ·{" "}
              {SKINTONE_LABELS[activeScan.skintone]}
            </p>
            <p className="mt-1 text-xs text-muted">
              {activeScan.manual
                ? "Input manual (tanpa confidence)"
                : `Confidence keseluruhan ${activeScan.confidence !== null ? formatPercent(activeScan.confidence, 1) : "—"}`}
            </p>
          </div>
          <Link
            href="/result"
            className="inline-flex h-9 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold hover:border-foreground/40"
          >
            Lihat / Koreksi Hasil
          </Link>
        </div>
      </section>

      <div className="mt-4">
        <AnalyticsConsentToggle />
      </div>

      <form onSubmit={submit} className="mt-6 space-y-6">
        <fieldset>
          <legend className="text-lg font-semibold">Gaya makeup (open type)</legend>
          <p className="mt-1 text-sm text-muted">
            Tulis gaya makeup yang kamu inginkan dengan kata-katamu sendiri — tidak terbatas preset. Biarkan kosong
            agar AI Style Match memilih gaya yang paling cocok dari hasil analisis wajah.
          </p>

          <label className="mt-4 block">
            <span className="text-sm font-medium">Deskripsi gaya makeup impianmu</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value.slice(0, RECOMMENDATION_CONFIG.descriptionMaxLength))}
              rows={3}
              maxLength={RECOMMENDATION_CONFIG.descriptionMaxLength}
              placeholder="Contoh: aku ingin tampilan clean girl yang fresh untuk kuliah, blush peach lembut, bibir glossy natural…"
              className="mt-1 w-full rounded-2xl border border-border bg-background p-3 text-sm"
            />
            <span className="mt-1 block text-right text-xs text-muted">
              {description.length}/{RECOMMENDATION_CONFIG.descriptionMaxLength} karakter
            </span>
          </label>

          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Inspirasi tren 2025–2026 (klik untuk mengisi, tetap bisa diedit bebas)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {TREND_EXAMPLES.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  onClick={() => setDescription(example.example)}
                  className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:border-accent hover:text-accent"
                >
                  {example.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-accent/50 bg-accent-soft/30 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">AI Style Match</p>
                <h3 className="mt-1 text-lg font-semibold">{recommendation.label}</h3>
                <p className="mt-1 text-sm text-muted">{recommendation.summary}</p>
              </div>
              <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold text-accent">
                Kecocokan {formatPercent(recommendation.matchRatio, 0)}
              </span>
            </div>
            <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium">
              Gaya dasar untuk produk: <span className="font-semibold">{STYLE_LABELS[recommendation.canonicalStyle]}</span>
              <span className="text-muted">· aturan terbuka, bukan API berbayar</span>
            </p>
            <ul className="mt-3 space-y-1 text-xs text-muted">
              {recommendation.reasons.map((reason) => (
                <li key={reason}>• {reason}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">
              {recommendation.trendNote} <span className="opacity-70">(Sumber: {recommendation.source})</span>
            </p>
            {recommendation.alternatives.length > 0 ? (
              <p className="mt-2 text-xs text-muted">
                Alternatif yang juga cocok:{" "}
                {recommendation.alternatives.map((alt) => `${alt.label} (${formatPercent(alt.matchRatio, 0)})`).join(", ")}
              </p>
            ) : null}
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border border-border p-4 sm:p-5">
          <legend className="px-1 text-lg font-semibold">Budget (opsional)</legend>
          <p className="text-sm text-muted">
            Isi budget dalam Rupiah, atau <span className="font-medium">kosongkan agar budget unlimited</span> — sistem
            akan merekomendasikan produk terbaik yang tetap sesuai hasil analisis.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,260px)_1fr] sm:items-start">
            <div>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Budget (Rp)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustBudget(-RECOMMENDATION_CONFIG.budgetStepIdr)}
                    aria-label={`Kurangi budget ${formatIdr(RECOMMENDATION_CONFIG.budgetStepIdr)}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background text-lg font-semibold hover:border-accent hover:text-accent"
                  >
                    −
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={budget}
                    onChange={(event) => setBudgetDigits(event.target.value)}
                    placeholder="Kosongkan = unlimited"
                    aria-label="Budget nominal rupiah (kosongkan untuk unlimited)"
                    className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => adjustBudget(RECOMMENDATION_CONFIG.budgetStepIdr)}
                    aria-label={`Tambah budget ${formatIdr(RECOMMENDATION_CONFIG.budgetStepIdr)}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background text-lg font-semibold hover:border-accent hover:text-accent"
                  >
                    +
                  </button>
                </div>
              </label>
              {budgetNumber !== null && budget !== "" ? (
                <p className="mt-1 text-xs text-muted">Budget {formatIdr(budgetNumber)}</p>
              ) : (
                <p className="mt-1 text-xs font-medium text-accent">Budget unlimited</p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Pilihan cepat (kelipatan Rp{RECOMMENDATION_CONFIG.budgetStepIdr / 1000}.000)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {RECOMMENDATION_CONFIG.budgetSuggestionsIdr.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setBudgetDigits(String(value))}
                    aria-pressed={budgetNumber === value}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      budgetNumber === value
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border bg-background hover:border-accent hover:text-accent"
                    }`}
                  >
                    {formatIdr(value)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setBudgetDigits("")}
                  aria-pressed={budget === ""}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    budget === ""
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-background hover:border-accent hover:text-accent"
                  }`}
                >
                  Unlimited
                </button>
              </div>
              <p className="mt-2 text-xs text-muted">
                Tombol − / + mengubah budget per {formatIdr(RECOMMENDATION_CONFIG.budgetStepIdr)} agar praktis.
              </p>
            </div>
          </div>
        </fieldset>

        {error ? (
          <p role="alert" className="rounded-xl border border-warning/40 bg-surface p-3 text-sm text-warning">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Lihat Rekomendasi Makeup
          </button>
          <span className="text-xs text-muted">
            Gaya terpilih: {recommendation.label} → produk bergaya {STYLE_LABELS[recommendation.canonicalStyle]} ·{" "}
            {budget === "" ? "Budget unlimited" : `Budget ${formatIdr(Number(budget))}`}
          </span>
        </div>
      </form>
    </div>
  );
}
