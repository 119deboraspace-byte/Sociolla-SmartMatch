"use client";

import { useEffect, useState } from "react";

/**
 * Persetujuan analitik terpisah & opsional (default tidak dicentang).
 * Bisa dicabut kapan saja; menolak tidak mengurangi layanan apa pun.
 */
export function AnalyticsConsentToggle() {
  const [loaded, setLoaded] = useState(false);
  const [granted, setGranted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/consent/analytics", { cache: "no-store" })
      .then(async (response) => (response.ok ? ((await response.json()) as { granted?: boolean }) : { granted: false }))
      .then((data) => {
        if (!active) return;
        setGranted(data.granted === true);
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setGranted(false);
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggle(next: boolean) {
    if (busy || !loaded) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/consent/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ granted: next }),
      });
      const data = (await response.json().catch(() => null)) as { granted?: boolean; error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Gagal menyimpan persetujuan analitik.");
        return;
      }
      setGranted(data?.granted === true);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="analytics-consent-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
      <h2 id="analytics-consent-heading" className="text-sm font-semibold">
        Persetujuan analitik promo (terpisah &amp; opsional)
      </h2>
      <label className="mt-3 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={granted}
          disabled={!loaded || busy}
          onChange={(event) => void toggle(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
        />
        <span>
          Saya setuju hasil scan &amp; pilihan gaya saya (tanpa foto) dipakai sebagai <strong>data agregat</strong>{" "}
          untuk analitik promo produk kurang laku.
          <span className="mt-1 block text-xs text-muted">
            Tidak dicentang secara default. Admin hanya melihat segmen agregat dengan minimal 10 sesi. Menolak atau
            mencabut persetujuan tidak mengurangi layanan apa pun; centang ulang untuk memberi izin, hapus centang
            untuk mencabut.
          </span>
        </span>
      </label>
      <p className="mt-2 text-xs text-muted">
        {!loaded
          ? "Memuat status persetujuan…"
          : granted
            ? "Status: aktif — Anda dapat mencabutnya kapan saja dengan menghapus centang."
            : "Status: tidak aktif (tidak ada data Anda yang dihitung untuk analitik promo)."}
      </p>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-accent">
          {error}
        </p>
      ) : null}
    </section>
  );
}
