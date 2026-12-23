"use client";

import { useState, type FormEvent } from "react";
import { sanitizeAdminNextPath } from "@/lib/auth-validation";
import { useLocationSearch } from "@/lib/use-location-search";

export function AdminLoginForm() {
  const search = useLocationSearch();
  const nextPath = sanitizeAdminNextPath(new URLSearchParams(search).get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Gagal masuk sebagai admin.");
        setSubmitting(false);
        return;
      }
      window.location.assign(nextPath);
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="max-w-md rounded-2xl border border-border p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Masuk akun admin</h2>
      <p className="mt-1 text-sm text-muted">
        Khusus Beauty Advisor dan Merchandiser. Akun admin dibuat lewat seed dari variabel <code>.env</code>; tidak
        ada pendaftaran mandiri.
      </p>
      <div className="mt-4 space-y-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Email admin</span>
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 rounded-xl border border-border bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Password</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 rounded-xl border border-border bg-background px-3"
          />
        </label>
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-warning/40 bg-surface p-3 text-sm text-warning">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
      >
        {submitting ? "Memproses…" : "Masuk Admin"}
      </button>

      <p className="mt-4 text-xs text-muted">
        Bukan admin?{" "}
        <a href="/login" className="font-semibold text-accent underline underline-offset-2">
          Masuk sebagai customer
        </a>
      </p>
    </form>
  );
}
