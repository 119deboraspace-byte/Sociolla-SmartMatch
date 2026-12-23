"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { clearPendingCart, loadPendingCart } from "@/lib/cart-storage";

/**
 * Setelah guest login/register dan kembali ke bundle yang sama, item yang tadi
 * ditekan "Add to Cart" otomatis dimasukkan ke keranjang (sekali).
 */
export function PendingCartAutoAdd() {
  const [status, setStatus] = useState<"idle" | "added" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const pending = loadPendingCart();
    if (!pending) return;

    fetch("/api/cart/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pending.payload),
    })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) {
          // Belum login / bukan customer: biarkan pilihan tersimpan.
          return;
        }
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { error?: string } | null;
          clearPendingCart();
          setMessage(data?.error ?? "Gagal menambahkan pilihan sebelumnya ke keranjang.");
          setStatus("error");
          return;
        }
        clearPendingCart();
        setStatus("added");
      })
      .catch(() => {
        setMessage("Tidak dapat terhubung ke server untuk menambahkan pilihan sebelumnya.");
        setStatus("error");
      });
  }, []);

  if (status === "idle") return null;
  if (status === "added") {
    return (
      <div role="status" className="mb-5 rounded-2xl border border-success/30 bg-surface p-4 text-sm">
        Pilihan sebelumnya sudah otomatis ditambahkan ke keranjang.{" "}
        <Link href="/cart" className="font-semibold text-accent underline underline-offset-2">
          Lihat keranjang
        </Link>
      </div>
    );
  }
  return (
    <div role="alert" className="mb-5 rounded-2xl border border-warning/40 bg-surface p-4 text-sm text-warning">
      {message}
    </div>
  );
}
