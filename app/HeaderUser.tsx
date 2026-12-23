"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Me = { id: string; name: string; email: string; role: string };

export function HeaderUser() {
  const router = useRouter();
  const [user, setUser] = useState<Me | null | undefined>(undefined);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => (response.ok ? ((await response.json()) as { user?: Me | null }) : { user: null }))
      .then((data) => {
        if (active) setUser(data.user ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setLoggingOut(false);
      router.push("/");
      router.refresh();
    }
  }

  if (user === undefined) return null;

  if (user) {
    const isAdmin = user.role === "BEAUTY_ADVISOR" || user.role === "MERCHANDISER";
    return (
      <span className="flex items-center gap-2">
        <span className="hidden max-w-32 truncate text-muted md:inline" title={user.email}>
          Hai, {user.name}
        </span>
        {isAdmin ? (
          <Link
            href="/admin/dashboard"
            className="rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent hover:bg-accent hover:text-accent-foreground"
          >
            Dashboard Admin
          </Link>
        ) : null}
        <button
          type="button"
          onClick={() => void logout()}
          disabled={loggingOut}
          className="rounded-full border border-border px-3 py-1 text-sm font-medium hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {loggingOut ? "Keluar…" : "Keluar"}
        </button>
      </span>
    );
  }

  return (
    <span className="flex items-center gap-2">
      <Link href="/login" className="font-medium text-foreground/80 hover:text-accent">
        Masuk
      </Link>
      <Link
        href="/register"
        className="rounded-full bg-accent px-3.5 py-1.5 text-sm font-semibold text-accent-foreground shadow-[0_6px_16px_-8px_rgba(233,30,120,0.8)] hover:bg-accent-hover"
      >
        Daftar
      </Link>
    </span>
  );
}
