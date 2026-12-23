"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { STYLE_MATCH_CONFIG } from "@/lib/config";
import {
  FACE_SHAPE_LABELS,
  SKINTONE_LABELS,
  STYLES,
  STYLE_LABELS,
  UNDERTONE_LABELS,
  type Style,
} from "@/lib/constants";
import { formatPercent } from "@/lib/format";
import { rankStyles, type StyleMatch } from "@/lib/style-match";
import { useStoredScan } from "@/lib/use-scan-storage";
import { AnalyticsConsentToggle } from "./AnalyticsConsentToggle";

type StyleChoice = Style | "ai";

export function StyleClient() {
  const router = useRouter();
  const scan = useStoredScan();
  const [choice, setChoice] = useState<StyleChoice>("ai");
  const [noBudget, setNoBudget] = useState(false);
  const [budget, setBudget] = useState("700000");
  const [error, setError] = useState<string | null>(null);

  const profile = scan
    ? { faceShape: scan.faceShape, undertone: scan.undertone, skintone: scan.skintone }
    : null;
  const ranked: StyleMatch[] = profile ? rankStyles(profile) : [];
  const topTwo = ranked.slice(0, 2);

  if (scan === undefined) {
    return <p className="text-sm text-muted">Memuat profil…</p>;
  }

  if (scan === null || !profile) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Belum ada profil untuk dipilihkan gaya</h2>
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

  const effectiveStyle: Style = choice === "ai" ? (topTwo[0]?.style ?? "soft_glam") : choice;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const params = new URLSearchParams({
      style: effectiveStyle,
      undertone: scan!.undertone,
      skintone: scan!.skintone,
    });
    if (noBudget) {
      params.set("noBudget", "1");
    } else {
      const raw = budget.trim();
      if (!/^\d+$/.test(raw)) {
        setError("Budget harus berupa angka bulat rupiah (tanpa titik/koma), atau pilih tanpa budget.");
        return;
      }
      params.set("budget", String(Number(raw)));
    }
    router.push(`/bundle?${params.toString()}`);
  }

  return (
    <div>
      <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Profil dari hasil scan</p>
            <p className="mt-1 font-semibold">
              {FACE_SHAPE_LABELS[scan.faceShape]} · {UNDERTONE_LABELS[scan.undertone]} ·{" "}
              {SKINTONE_LABELS[scan.skintone]}
            </p>
            <p className="mt-1 text-xs text-muted">
              {scan.manual
                ? "Input manual (tanpa confidence)"
                : `Confidence keseluruhan ${scan.confidence !== null ? formatPercent(scan.confidence, 1) : "—"}`}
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
          <legend className="text-lg font-semibold">Pilih gaya makeup</legend>
          <p className="mt-1 text-sm text-muted">
            Pilih salah satu preset gaya, atau gunakan rekomendasi AI Style Match (aturan yang dapat dijelaskan) di
            bawah.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {STYLES.map((style) => {
              const selected = choice === style;
              return (
                <label
                  key={style}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                    selected ? "border-accent bg-accent-soft/40" : "border-border bg-background hover:border-foreground/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="style"
                    value={style}
                    checked={selected}
                    onChange={() => setChoice(style)}
                    className="mt-1 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    <span className="block font-semibold">{STYLE_LABELS[style]}</span>
                    <span className="mt-1 block text-sm text-muted">{STYLE_MATCH_CONFIG.styles[style].summary}</span>
                  </span>
                </label>
              );
            })}
          </div>

          <div className="mt-4 rounded-2xl border border-border p-4 sm:p-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="radio"
                name="style"
                value="ai"
                checked={choice === "ai"}
                onChange={() => setChoice("ai")}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  AI Style Match
                  <span className="rounded-full bg-foreground px-2 py-0.5 text-[11px] font-semibold text-background">
                    Aturan, bukan API berbayar
                  </span>
                </span>
                <span className="mt-1 block text-sm text-muted">
                  Menampilkan 2 gaya teratas beserta alasan kecocokannya dengan profil wajah Anda.
                </span>
              </span>
            </label>

            {choice === "ai" ? (
              <ol className="mt-4 space-y-3">
                {topTwo.map((match, index) => (
                  <li key={match.style} className="rounded-xl border border-border bg-surface p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">
                        {index + 1}. {match.label}{" "}
                        <span className="text-xs font-medium text-muted">
                          skor {match.score}/{match.maxScore} ({formatPercent(match.matchRatio, 0)})
                        </span>
                      </p>
                      <span className="text-xs font-medium text-accent">Aturan skor gaya</span>
                    </div>
                    <p className="mt-1 text-sm text-muted">{match.summary}</p>
                    <ul className="mt-2 space-y-1 text-xs text-muted">
                      {match.reasons.map((reason) => (
                        <li key={reason}>• {reason}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border border-border p-4 sm:p-5">
          <legend className="px-1 text-lg font-semibold">Budget</legend>
          <p className="text-sm text-muted">Tentukan budget nominal (Rp) atau pilih tanpa budget.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${
                !noBudget ? "border-accent bg-accent-soft/30" : "border-border"
              }`}
            >
              <input
                type="radio"
                name="budgetMode"
                checked={!noBudget}
                onChange={() => setNoBudget(false)}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Dengan budget</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={budget}
                  disabled={noBudget}
                  onChange={(event) => setBudget(event.target.value.replace(/[^\d]/g, ""))}
                  aria-label="Budget nominal rupiah"
                  className="mt-2 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm disabled:opacity-50"
                />
                <span className="mt-1 block text-xs text-muted">Contoh: 700000</span>
              </span>
            </label>
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${
                noBudget ? "border-accent bg-accent-soft/30" : "border-border"
              }`}
            >
              <input
                type="radio"
                name="budgetMode"
                checked={noBudget}
                onChange={() => setNoBudget(true)}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                <span className="block font-medium">Tanpa budget</span>
                <span className="mt-1 block text-sm text-muted">
                  Mesin memilih hero product dengan skor dan rating tertinggi per kategori.
                </span>
              </span>
            </label>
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
            Susun Bundle
          </button>
          <span className="text-xs text-muted">
            Gaya terpilih: {choice === "ai" ? `AI Style Match → ${STYLE_LABELS[effectiveStyle]}` : STYLE_LABELS[choice]}
          </span>
        </div>
      </form>
    </div>
  );
}
