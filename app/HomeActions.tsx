"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FACE_CONFIG } from "@/lib/config";
import { postConsent } from "@/lib/scan-api";
import { grantLocalScanConsent } from "@/lib/scan-storage";

const OPTIONS = [
  {
    mode: "camera",
    title: "Buka kamera",
    body: "Ambil foto langsung dari kamera perangkat. Foto diproses di browser dan tidak dikirim ke server.",
    primary: true,
  },
  {
    mode: "upload",
    title: "Unggah foto",
    body: "Pilih foto wajah dari perangkat. Gambar hanya dibaca di browser untuk analisis.",
    primary: false,
  },
  {
    mode: "preset",
    title: "Preset sample",
    body: "Demo tanpa kamera memakai data sintetis (dummy). Pipeline analisis tetap berjalan penuh.",
    primary: false,
  },
  {
    mode: "manual",
    title: "Input manual",
    body: "Isi bentuk wajah, undertone, dan skintone sendiri tanpa analisis gambar.",
    primary: false,
  },
] as const;

export function HomeActions() {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [busyMode, setBusyMode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(mode: (typeof OPTIONS)[number]["mode"]) {
    if (!agreed || busyMode) return;
    setBusyMode(mode);
    setError(null);
    grantLocalScanConsent();
    try {
      await postConsent("PRIVACY_SCAN", true);
      router.push(`/scan?mode=${mode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat persetujuan. Coba lagi.");
      setBusyMode(null);
    }
  }

  return (
    <section id="persetujuan" aria-labelledby="consent-heading" className="rounded-2xl border border-border p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Langkah 1</p>
      <h2 id="consent-heading" className="mt-1 text-xl font-semibold">
        Persetujuan privasi sebelum scan
      </h2>
      <ul className="mt-3 space-y-1.5 text-sm text-muted">
        <li>• Foto wajah dan landmark diproses sepenuhnya di browser Anda.</li>
        <li>• Foto tidak pernah dikirim ke server, tidak disimpan, dan tidak ditulis ke log.</li>
        <li>
          • Yang dikirim ke server hanya hasil deteksi: bentuk wajah, estimasi undertone (k-NN), skintone,
          confidence, flag cahaya, dan sampel warna CIELAB — tanpa foto.
        </li>
        <li>• Anda dapat mengoreksi hasil; alasan koreksi wajib diisi.</li>
      </ul>

      <label className="mt-4 flex items-start gap-3 rounded-xl border border-border bg-surface p-3 text-sm">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(event) => setAgreed(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
        />
        <span>Saya setuju foto wajah saya diproses di browser untuk analisis bentuk wajah, undertone, dan skintone.</span>
      </label>

      <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-label="Pilih metode scan">
        {OPTIONS.map((option) => (
          <button
            key={option.mode}
            type="button"
            disabled={!agreed || busyMode !== null}
            onClick={() => void choose(option.mode)}
            className={`rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
              option.primary
                ? "border-accent bg-accent-soft/70 shadow-[0_10px_24px_-18px_rgba(233,30,120,0.7)] hover:bg-accent-soft"
                : "border-border bg-background hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[0_10px_24px_-18px_rgba(233,30,120,0.45)]"
            }`}
          >
            <span className="block font-semibold">{option.title}</span>
            <span className="mt-1 block text-sm text-muted">{option.body}</span>
            {busyMode === option.mode ? (
              <span className="mt-2 block text-xs font-medium text-accent">Mencatat persetujuan…</span>
            ) : null}
          </button>
        ))}
      </div>

      {!agreed ? (
        <p className="mt-3 text-xs text-muted">Centang persetujuan di atas untuk mengaktifkan pilihan scan.</p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 rounded-xl border border-warning/40 bg-surface p-3 text-sm text-warning">
          {error}
        </p>
      ) : null}
      <p className="mt-4 text-xs text-muted">
        Ambang confidence rendah &lt; {FACE_CONFIG.confidence.threshold.toFixed(2)} atau cahaya buruk akan diminta
        konfirmasi dan masuk antrean tinjauan admin (tanpa foto).
      </p>
    </section>
  );
}
