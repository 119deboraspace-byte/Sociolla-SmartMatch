"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  FACE_SHAPE_LABELS,
  FACE_SHAPES,
  SKINTONE_LABELS,
  SKINTONES,
  UNDERTONE_LABELS,
  UNDERTONES,
  type FaceShape,
  type Skintone,
  type Undertone,
} from "@/lib/constants";

type Props = {
  scanId: string;
  faceShape: FaceShape | null;
  undertone: Undertone | null;
  skintone: Skintone | null;
  alreadyLabeled: boolean;
};

export function ReviewLabelForm({ scanId, faceShape, undertone, skintone, alreadyLabeled }: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const reason = String(data.get("reason") ?? "");
    if (reason.trim().length < 5) {
      setError("Alasan label minimal 5 karakter.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(`/api/admin/reviews/${encodeURIComponent(scanId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faceShape: String(data.get("faceShape") ?? ""),
          undertone: String(data.get("undertone") ?? ""),
          skintone: String(data.get("skintone") ?? ""),
          reason,
        }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(result?.error ?? "Gagal menyimpan label.");
        setSubmitting(false);
        return;
      }
      setSuccess("Label benar tersimpan; kasus ditandai sudah dilabeli.");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 rounded-xl border border-border bg-surface p-4">
      <h3 className="text-sm font-semibold">
        {alreadyLabeled ? "Perbarui label benar" : "Beri label benar"}
      </h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Bentuk wajah</span>
          <select
            name="faceShape"
            defaultValue={faceShape ?? "oval"}
            className="h-10 rounded-xl border border-border bg-background px-3"
          >
            {FACE_SHAPES.map((value) => (
              <option key={value} value={value}>
                {FACE_SHAPE_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Undertone</span>
          <select
            name="undertone"
            defaultValue={undertone ?? "neutral"}
            className="h-10 rounded-xl border border-border bg-background px-3"
          >
            {UNDERTONES.map((value) => (
              <option key={value} value={value}>
                {UNDERTONE_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Skintone</span>
          <select
            name="skintone"
            defaultValue={skintone ?? "medium"}
            className="h-10 rounded-xl border border-border bg-background px-3"
          >
            {SKINTONES.map((value) => (
              <option key={value} value={value}>
                {SKINTONE_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 flex flex-col gap-1 text-sm">
        <span className="font-medium">Alasan label (wajib, minimal 5 karakter)</span>
        <textarea
          name="reason"
          required
          rows={2}
          maxLength={300}
          placeholder="Contoh: dicek ulang dengan foto cahaya netral, undertone lebih dingin."
          className="rounded-xl border border-border bg-background p-3"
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
      <button
        type="submit"
        disabled={submitting}
        className="mt-3 inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
      >
        {submitting ? "Menyimpan…" : "Simpan Label Benar"}
      </button>
    </form>
  );
}
