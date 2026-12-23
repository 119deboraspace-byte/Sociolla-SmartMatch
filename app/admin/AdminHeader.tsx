"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Me = { id: string; name: string; email: string; role: string };

const ROLE_LABELS: Record<string, string> = {
  BEAUTY_ADVISOR: "Beauty Advisor",
  MERCHANDISER: "Merchandiser",
};

export function AdminHeader() {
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
      router.push("/admin/login");
      router.refresh();
    }
  }

  if (user === undefined) return null;
  if (!user) {
    return (
      <Link href="/admin/login" className="font-medium text-accent underline underline-offset-2">
        Masuk admin
      </Link>
    );
  }

  return (
    <span className="flex items-center gap-2">
      <span className="hidden max-w-48 truncate text-muted sm:inline" title={user.email}>
        {user.name} · {ROLE_LABELS[user.role] ?? user.role}
      </span>
      <button
        type="button"
        onClick={() => void logout()}
        disabled={loggingOut}
        className="rounded-full border border-border px-3 py-1 font-medium hover:border-foreground/40 disabled:opacity-60"
      >
        {loggingOut ? "Keluar…" : "Keluar"}
      </button>
    </span>
  );
}
