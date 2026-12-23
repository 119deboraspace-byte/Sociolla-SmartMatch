"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CartAddPayload } from "@/lib/cart-payload";
import { savePendingCart } from "@/lib/cart-storage";

type Props = {
  payload: CartAddPayload;
  label: string;
  variant?: "primary" | "outline";
};

export function AddToCartButton({ payload, label, variant = "primary" }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function handleClick() {
    if (status === "loading") return;
    setStatus("loading");
    setMessage(null);
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) {
        // Guest: simpan pilihan, arahkan ke login, lalu item otomatis masuk cart setelah kembali.
        const returnTo = window.location.pathname + window.location.search;
        savePendingCart(payload, returnTo);
        setStatus("idle");
        router.push(`/login?next=${encodeURIComponent(returnTo)}`);
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setStatus("error");
        setMessage(data?.error ?? "Gagal menambahkan ke keranjang.");
        return;
      }
      setStatus("success");
      setMessage(null);
    } catch {
      setStatus("error");
      setMessage("Tidak dapat terhubung ke server.");
    }
  }

  const base =
    variant === "primary"
      ? "bg-accent text-accent-foreground hover:bg-accent-hover"
      : "border border-foreground text-foreground hover:bg-foreground hover:text-background";

  return (
    <div>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={status === "loading"}
        className={`inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold transition disabled:opacity-60 ${base}`}
      >
        {status === "loading" ? "Menambahkan…" : label}
      </button>
      {status === "success" ? (
        <p role="status" className="mt-2 text-xs text-success">
          Ditambahkan ke keranjang.{" "}
          <Link href="/cart" className="font-semibold underline underline-offset-2">
            Lihat keranjang
          </Link>
        </p>
      ) : null}
      {status === "error" && message ? (
        <p role="alert" className="mt-2 text-xs text-accent">
          {message}
        </p>
      ) : null}
    </div>
  );
}
