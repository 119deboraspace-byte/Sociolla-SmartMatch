"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function PromoDecisionForm({ promoId }: { promoId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"APPROVE" | "REJECT" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function decide(decision: "APPROVE" | "REJECT") {
    if (busy) return;
    setBusy(decision);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/admin/promo/${encodeURIComponent(promoId)}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Gagal menyimpan keputusan.");
        setBusy(null);
        return;
      }
      setSuccess(decision === "APPROVE" ? "Usulan promo disetujui." : "Usulan promo ditolak.");
      setNote("");
      setBusy(null);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
      setBusy(null);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-border bg-surface p-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Catatan keputusan (opsional)</span>
        <input
          type="text"
          maxLength={300}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="mis. setujui untuk minggu ini"
          className="h-9 rounded-xl border border-border bg-background px-3 text-sm"
        />
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-accent">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="mt-2 text-sm text-muted">
          {success}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void decide("APPROVE")}
          className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
        >
          {busy === "APPROVE" ? "Memproses…" : "Setujui (Approve)"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void decide("REJECT")}
          className="inline-flex h-9 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {busy === "REJECT" ? "Memproses…" : "Tolak (Reject)"}
        </button>
      </div>
    </div>
  );
}
