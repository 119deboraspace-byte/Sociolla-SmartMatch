"use client";

import { useState } from "react";
import { formatIdr } from "@/lib/format";
import {
  buildSingleItemCartPayload,
  pickDefaultCartShade,
  type ProductCartShade,
} from "@/lib/product-cart";
import { ProductCartButton } from "./ProductCartButton";

export type ProductShadeOption = ProductCartShade & {
  hex: string;
  discountPercent?: number;
};

/**
 * Pilihan shade + tombol keranjang pink untuk tampilan produk biasa (katalog & beranda)
 * TANPA fitur rekomendasi: customer memilih sendiri shade yang ingin dimasukkan ke keranjang.
 * Produk dari halaman rekomendasi tetap memakai shade rekomendasi (tidak memakai komponen ini).
 */
export function ProductShadeCart({
  productLabel,
  category,
  shades,
  layout = "chips",
  className = "",
}: {
  productLabel: string;
  category: string;
  shades: readonly ProductShadeOption[];
  layout?: "chips" | "select";
  className?: string;
}) {
  const defaultShade = pickDefaultCartShade(shades);
  const [selectedId, setSelectedId] = useState<string | null>(defaultShade?.id ?? shades[0]?.id ?? null);
  const selected = shades.find((shade) => shade.id === selectedId) ?? defaultShade ?? shades[0] ?? null;
  const payload =
    selected && selected.stockQty > 0
      ? buildSingleItemCartPayload({
          category,
          shadeId: selected.id,
          reason: "Ditambahkan langsung dari tampilan produk (shade pilihan customer).",
        })
      : null;

  if (layout === "select") {
    return (
      <div className={`flex flex-col gap-2 ${className}`}>
        {shades.length === 0 ? (
          <p className="text-xs text-muted">Belum ada shade.</p>
        ) : (
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold uppercase tracking-wide text-muted">Pilih shade</span>
            <select
              value={selected?.id ?? ""}
              onChange={(event) => setSelectedId(event.target.value)}
              aria-label={`Pilih shade untuk ${productLabel}`}
              className="h-9 w-full rounded-xl border border-border bg-background px-2 text-xs"
            >
              {shades.map((shade) => (
                <option key={shade.id} value={shade.id} disabled={shade.stockQty <= 0}>
                  {shade.shadeName}
                  {shade.stockQty <= 0 ? " (habis)" : shade.discountPercent && shade.discountPercent > 0 ? ` (−${shade.discountPercent}%)` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="mt-auto flex items-end justify-between gap-2">
          <span className="pb-1 text-xs font-semibold text-accent">
            {selected && selected.stockQty > 0 ? formatIdr(selected.priceIdr) : "Stok habis"}
          </span>
          <ProductCartButton
            payload={payload}
            itemLabel={productLabel}
            shadeName={selected?.shadeName ?? null}
            className="shrink-0"
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Pilih shade ({shades.length})
        </p>
        {shades.length === 0 ? (
          <p className="mt-1 text-xs text-muted">Belum ada shade.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {shades.map((shade) => {
              const active = selected?.id === shade.id;
              const out = shade.stockQty <= 0;
              return (
                <li key={shade.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(shade.id)}
                    disabled={out}
                    aria-pressed={active}
                    title={`${formatIdr(shade.priceIdr)}${
                      shade.discountPercent && shade.discountPercent > 0 ? ` · diskon ${shade.discountPercent}%` : ""
                    } · stok ${shade.stockQty}${out ? " (habis)" : ""}`}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                      out
                        ? "cursor-not-allowed border-border bg-background text-muted line-through opacity-60"
                        : active
                          ? "border-accent bg-accent-soft font-semibold text-accent"
                          : "border-border bg-background text-foreground hover:border-accent/60"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-border"
                      style={{ backgroundColor: shade.hex }}
                    />
                    {shade.shadeName}
                    {shade.discountPercent && shade.discountPercent > 0 ? (
                      <span className="text-[10px] font-semibold text-accent">−{shade.discountPercent}%</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 pt-2">
        <p className="pb-1 text-xs text-muted">
          {selected ? (
            <>
              Terpilih:{" "}
              <span className="font-semibold text-foreground">{selected.shadeName}</span> ·{" "}
              <span className="font-semibold text-accent">{formatIdr(selected.priceIdr)}</span>
              {selected.discountPercent && selected.discountPercent > 0
                ? ` (diskon ${selected.discountPercent}%)`
                : ""}
            </>
          ) : (
            "Pilih shade yang tersedia."
          )}
        </p>
        <ProductCartButton
          payload={payload}
          itemLabel={productLabel}
          shadeName={selected?.shadeName ?? null}
          className="shrink-0"
        />
      </div>
    </div>
  );
}
