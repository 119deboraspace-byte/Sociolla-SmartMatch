"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { sanitizeNextPath } from "@/lib/auth-validation";
import { useLocationSearch } from "@/lib/use-location-search";

export function LoginForm() {
  const search = useLocationSearch();
  const nextPath = sanitizeNextPath(new URLSearchParams(search).get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const registerHref = nextPath !== "/" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        redirectTo?: string | null;
      } | null;
      if (!response.ok) {
        setError(data?.error ?? "Gagal masuk. Coba lagi.");
        setSubmitting(false);
        return;
      }
      const redirectTo =
        typeof data?.redirectTo === "string" && data.redirectTo.startsWith("/") ? data.redirectTo : nextPath;
      window.location.assign(redirectTo);
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="max-w-md rounded-2xl border border-border p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Masuk ke akun Anda</h2>
      <p className="mt-1 text-sm text-muted">
        Gunakan email dan password akun customer Anda. Khusus admin, gunakan email berakhiran{" "}
        <code>@smartmatch.local</code> — sistem otomatis mengenali akun admin dan mengarahkan ke dashboard admin.
      </p>

      <div className="mt-4 space-y-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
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
        {submitting ? "Memproses…" : "Masuk"}
      </button>

      <p className="mt-4 text-sm text-muted">
        Belum punya akun?{" "}
        <Link href={registerHref} className="font-semibold text-accent underline underline-offset-2">
          Daftar sebagai customer
        </Link>
      </p>
      <p className="mt-2 text-xs text-muted">
        Akun admin selalu menggunakan format <code>(name)@smartmatch.local</code> (contoh:{" "}
        <code>merchandiser@smartmatch.local</code>) dan langsung diarahkan ke dashboard admin setelah berhasil masuk.
      </p>
    </form>
  );
}
