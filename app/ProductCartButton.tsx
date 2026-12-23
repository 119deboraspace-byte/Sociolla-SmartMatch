"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CartAddPayload } from "@/lib/cart-payload";
import { savePendingCart } from "@/lib/cart-storage";

function CartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M3 4h2l2.4 10.2a1.5 1.5 0 0 0 1.46 1.15h7.9a1.5 1.5 0 0 0 1.45-1.12L20 7H6.2" />
      <circle cx="9.5" cy="19.5" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="17" cy="19.5" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5 animate-spin">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/**
 * Tombol keranjang pink di ujung bawah kartu produk.
 * Klik → otomatis menambahkan produk ke keranjang. Guest disimpan pilihannya
 * (localStorage) lalu diarahkan ke halaman masuk/daftar; setelah berhasil
 * masuk/daftar item otomatis masuk keranjang.
 */
export function ProductCartButton({
  payload,
  itemLabel,
  shadeName = null,
  className = "",
}: {
  payload: CartAddPayload | null;
  itemLabel: string;
  shadeName?: string | null;
  className?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const outOfStock = !payload;

  async function handleClick() {
    if (!payload || status === "loading") return;
    setStatus("loading");
    setMessage(null);
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) {
        // Guest: simpan pilihan, arahkan ke login/daftar, lalu item otomatis masuk keranjang.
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
    } catch {
      setStatus("error");
      setMessage("Tidak dapat terhubung ke server.");
    }
  }

  const ariaLabel = outOfStock
    ? `Stok habis: ${itemLabel}`
    : status === "success"
      ? `${itemLabel} sudah ditambahkan ke keranjang`
      : `Tambah ke keranjang: ${itemLabel}${shadeName ? ` — ${shadeName}` : ""}`;
  const title = outOfStock
    ? "Stok habis"
    : status === "success"
      ? "Sudah masuk keranjang"
      : `Tambah ke keranjang${shadeName ? ` — ${shadeName}` : ""}`;

  return (
    <div className={`flex flex-col items-end gap-1 ${className}`}>
      <div className="flex items-center gap-2">
        {status === "success" ? (
          <Link
            href="/cart"
            className="text-xs font-semibold text-accent underline underline-offset-2 whitespace-nowrap"
          >
            Lihat keranjang
          </Link>
        ) : null}
        <button
          type="button"
          onClick={() => void handleClick()}
          disabled={outOfStock || status === "loading"}
          aria-label={ariaLabel}
          title={title}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-accent text-white shadow-[0_10px_24px_-10px_rgba(201,31,112,0.85)] ring-2 ring-white/70 transition hover:scale-105 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
        >
          {status === "loading" ? <SpinnerIcon /> : status === "success" ? <CheckIcon /> : <CartIcon />}
        </button>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {status === "success" ? `${itemLabel} berhasil ditambahkan ke keranjang.` : ""}
      </span>
      {status === "error" && message ? (
        <p role="alert" className="max-w-44 text-right text-xs text-accent">
          {message}
        </p>
      ) : null}
    </div>
  );
}
