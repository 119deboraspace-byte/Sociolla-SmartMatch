"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { sanitizeNextPath } from "@/lib/auth-validation";
import { AUTH_CONFIG } from "@/lib/config";
import { useLocationSearch } from "@/lib/use-location-search";

export function RegisterForm() {
  const search = useLocationSearch();
  const nextPath = sanitizeNextPath(new URLSearchParams(search).get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loginHref = nextPath !== "/" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (password.length < AUTH_CONFIG.passwordMinLength) {
      setError(`Password minimal ${AUTH_CONFIG.passwordMinLength} karakter.`);
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi password tidak sama.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Pendaftaran gagal. Coba lagi.");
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
      <h2 className="text-lg font-semibold">Daftar akun customer</h2>
      <p className="mt-1 text-sm text-muted">
        Member customer dapat menyimpan rekomendasi dan menambah bundle ke keranjang. Pendaftaran ini khusus
        customer; akun admin dibuat lewat seed.
      </p>

      <div className="mt-4 space-y-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Nama</span>
          <input
            type="text"
            name="name"
            autoComplete="name"
            required
            minLength={AUTH_CONFIG.nameMinLength}
            maxLength={AUTH_CONFIG.nameMaxLength}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-11 rounded-xl border border-border bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={AUTH_CONFIG.emailMaxLength}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 rounded-xl border border-border bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Password (minimal {AUTH_CONFIG.passwordMinLength} karakter)</span>
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={AUTH_CONFIG.passwordMinLength}
            maxLength={AUTH_CONFIG.passwordMaxLength}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 rounded-xl border border-border bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Ulangi password</span>
          <input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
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
        {submitting ? "Memproses…" : "Daftar"}
      </button>

      <p className="mt-4 text-sm text-muted">
        Sudah punya akun?{" "}
        <Link href={loginHref} className="font-semibold text-accent underline underline-offset-2">
          Masuk
        </Link>
      </p>
    </form>
  );
}
