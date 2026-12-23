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
    return (
      <span className="flex items-center gap-2">
        <span className="hidden max-w-32 truncate text-background/70 md:inline" title={user.email}>
          Hai, {user.name}
        </span>
        <button
          type="button"
          onClick={() => void logout()}
          disabled={loggingOut}
          className="rounded-full border border-background/30 px-3 py-1 text-sm font-medium text-background hover:border-background hover:bg-background hover:text-foreground disabled:opacity-60"
        >
          {loggingOut ? "Keluar…" : "Keluar"}
        </button>
      </span>
    );
  }

  return (
    <span className="flex items-center gap-2">
      <Link href="/login" className="font-medium text-background/85 hover:text-blush">
        Masuk
      </Link>
      <Link
        href="/register"
        className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
      >
        Daftar
      </Link>
    </span>
  );
}
