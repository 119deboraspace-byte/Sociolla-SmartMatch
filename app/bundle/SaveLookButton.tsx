"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { formatIdr } from "@/lib/format";

const LOOKS_KEY = "smartmatch:looks";
const LOOKS_EVENT = "smartmatch:looks-change";
const MAX_LOOKS = 5;

export type LookSnapshot = {
  styleLabel: string;
  profileLabel: string;
  budgetLabel: string;
  totalIdr: number;
  items: Array<{
    brand: string;
    productName: string;
    shadeName: string;
    hex: string;
    priceIdr: number;
  }>;
};

type SavedLook = LookSnapshot & { id: string; savedAt: string };

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(LOOKS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(LOOKS_EVENT, callback);
  };
}

function getRaw(): string | null {
  try {
    return window.localStorage.getItem(LOOKS_KEY);
  } catch {
    return null;
  }
}

/** Simpan look di perangkat (localStorage, tanpa foto) — bisa dipakai guest maupun customer. */
export function SaveLookButton({ look }: { look: LookSnapshot }) {
  const raw = useSyncExternalStore(subscribe, getRaw, () => null);
  const looks = useMemo<SavedLook[]>(() => {
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SavedLook[]) : [];
    } catch {
      return [];
    }
  }, [raw]);
  const [message, setMessage] = useState<string | null>(null);

  function save() {
    const entry: SavedLook = {
      ...look,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      savedAt: new Date().toISOString(),
    };
    const next = [entry, ...looks].slice(0, MAX_LOOKS);
    try {
      window.localStorage.setItem(LOOKS_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(LOOKS_EVENT));
      setMessage("Look tersimpan di perangkat ini (tanpa foto).");
    } catch {
      setMessage("Gagal menyimpan look: penyimpanan lokal tidak tersedia.");
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">Simpan look di perangkat</h3>
          <p className="mt-1 text-xs text-muted">
            Disimpan di localStorage browser (maks. {MAX_LOOKS} look terakhir), tanpa foto dan tanpa akun.
          </p>
        </div>
        <button
          type="button"
          onClick={save}
          className="inline-flex h-9 items-center rounded-full border border-foreground px-4 text-sm font-semibold hover:bg-foreground hover:text-background"
        >
          Simpan Look
        </button>
      </div>
      {message ? (
        <p role="status" className="mt-2 text-xs text-muted">
          {message}
        </p>
      ) : null}
      {looks.length > 0 ? (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium">
            Look tersimpan ({looks.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {looks.map((item) => (
              <li key={item.id} className="rounded-xl border border-border bg-background p-3 text-xs">
                <p className="font-semibold">
                  {item.styleLabel} · {item.profileLabel}
                </p>
                <p className="mt-0.5 text-muted">
                  {item.budgetLabel} · Total {formatIdr(item.totalIdr)}
                </p>
                <p className="mt-1 text-muted">
                  {item.items.map((product) => `${product.brand} ${product.productName} (${product.shadeName})`).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
