"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CART_CONFIG } from "@/lib/config";

type Props = {
  itemId: string;
  itemName: string;
  quantity: number;
  stockQty: number;
};

export function CartItemControls({ itemId, itemName, quantity, stockQty }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function mutate(nextQuantity: number | null) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response =
        nextQuantity === null
          ? await fetch(`/api/cart/items/${encodeURIComponent(itemId)}`, { method: "DELETE" })
          : await fetch(`/api/cart/items/${encodeURIComponent(itemId)}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ quantity: nextQuantity }),
            });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Gagal memperbarui keranjang.");
        setBusy(false);
        return;
      }
      router.refresh();
      setBusy(false);
    } catch {
      setError("Tidak dapat terhubung ke server.");
      setBusy(false);
    }
  }

  const canDecrease = quantity > CART_CONFIG.minQuantity;
  const canIncrease = quantity < Math.min(stockQty, CART_CONFIG.maxQuantity);

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex items-center gap-2" role="group" aria-label={`Jumlah ${itemName}`}>
        <button
          type="button"
          onClick={() => void mutate(quantity - 1)}
          disabled={busy || !canDecrease}
          aria-label={`Kurangi jumlah ${itemName}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-base font-semibold hover:border-foreground/40 disabled:opacity-40"
        >
          −
        </button>
        <span className="min-w-8 text-center text-sm font-semibold" aria-live="polite">
          {quantity}
        </span>
        <button
          type="button"
          onClick={() => void mutate(quantity + 1)}
          disabled={busy || !canIncrease}
          aria-label={`Tambah jumlah ${itemName}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-base font-semibold hover:border-foreground/40 disabled:opacity-40"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => void mutate(null)}
          disabled={busy}
          className="ml-1 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-accent hover:text-accent disabled:opacity-50"
        >
          {busy ? "Memproses…" : "Hapus"}
        </button>
      </div>
      {!canIncrease && quantity >= CART_CONFIG.maxQuantity ? (
        <p className="text-xs text-muted">Maksimal {CART_CONFIG.maxQuantity} unit.</p>
      ) : null}
      {error ? (
        <p role="alert" className="max-w-56 text-xs text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}
