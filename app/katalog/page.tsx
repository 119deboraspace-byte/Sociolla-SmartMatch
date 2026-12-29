import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ProductCartButton } from "@/app/ProductCartButton";
import { ProductThumb } from "@/app/ProductThumb";
import { PendingCartAutoAdd } from "@/app/bundle/PendingCartAutoAdd";
import { CATEGORY_LABELS, type Category } from "@/lib/constants";
import { formatIdr } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { buildSingleItemCartPayload, pickDefaultCartShade } from "@/lib/product-cart";

// Katalog membaca database per request (harga/stok bisa berubah dari admin).
export const instant = false;

export const metadata: Metadata = {
  title: "Katalog Produk — Sociolla Smart-Match",
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function KatalogPage({ searchParams }: PageProps<"/katalog">) {
  await connection();
  const params = await searchParams;
  const query = firstParam(params.q).trim().replace(/\s+/g, " ").slice(0, 100);
  const tokens = query.toLowerCase().split(" ").filter((token) => token.length > 0);

  const products = await prisma.product.findMany({
    orderBy: [{ brand: "asc" }, { name: "asc" }],
    include: {
      shades: { orderBy: [{ shadeName: "asc" }] },
    },
  });

  const filteredProducts =
    tokens.length === 0
      ? products
      : products.filter((product) => {
          const categoryLabel = CATEGORY_LABELS[product.category as Category] ?? product.category;
          const haystack = [
            product.brand,
            product.name,
            product.category,
            categoryLabel,
            ...product.shades.map((shade) => shade.shadeName),
          ]
            .join(" ")
            .toLowerCase();
          return tokens.every((token) => haystack.includes(token));
        });

  const totalShades = products.reduce((sum, product) => sum + product.shades.length, 0);
  const filteredShades = filteredProducts.reduce((sum, product) => sum + product.shades.length, 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <PendingCartAutoAdd />
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Katalog produk</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Ayo Temukan Produk Favorit Kamu!</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Temukan makeup favoritmu dari 9 brand — cari berdasarkan nama produk, brand, kategori, atau shade.
        </p>

        <form role="search" action="/katalog" method="get" className="mt-4">
          <label htmlFor="katalog-search" className="sr-only">
            Cari produk
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.2-3.2" />
              </svg>
              <input
                id="katalog-search"
                name="q"
                type="search"
                defaultValue={query}
                maxLength={100}
                placeholder="Cari produk, brand, kategori, atau shade…"
                className="h-11 w-full rounded-full border border-border bg-background pl-10 pr-4 text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
              >
                Cari
              </button>
              {query ? (
                <Link
                  href="/katalog"
                  className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-background px-4 text-sm font-semibold hover:border-foreground/40"
                >
                  Reset
                </Link>
              ) : null}
            </div>
          </div>
        </form>

        <p className="mt-2 text-sm text-accent sm:text-base">
          Klik ikon keranjang pink di kanan bawah produk untuk langsung memasukkannya ke keranjang. Belum punya akun?
          Anda akan diarahkan ke halaman masuk atau daftar.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/#persetujuan"
            className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground shadow-[0_10px_24px_-14px_rgba(233,30,120,0.8)] hover:bg-accent-hover"
          >
            Scan Wajah untuk Rekomendasi
          </Link>
          <Link
            href="/bundle"
            className="inline-flex h-10 items-center rounded-full border border-border bg-background px-5 text-sm font-semibold hover:border-accent hover:text-accent"
          >
            Lihat Rekomendasi Makeup
          </Link>
        </div>
      </header>

      <p className="mt-8 text-sm text-muted" role="status" aria-live="polite">
        {query ? (
          <>
            Menampilkan <span className="font-semibold text-foreground">{filteredProducts.length}</span> dari{" "}
            {products.length} produk untuk{" "}
            <span className="font-semibold text-foreground">&ldquo;{query}&rdquo;</span> · {filteredShades} pilihan shade
          </>
        ) : (
          <>
            <span className="font-semibold text-foreground">{products.length}</span> produk · {totalShades} pilihan shade
          </>
        )}
      </p>

      {filteredProducts.length === 0 ? (
        <div role="status" className="mt-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="font-semibold">Produk tidak ditemukan</h2>
          <p className="mt-1 text-sm text-muted">
            Belum ada produk yang cocok dengan &ldquo;{query}&rdquo;. Coba kata kunci lain, misalnya nama brand, jenis
            produk, atau nama shade.
          </p>
          <Link
            href="/katalog"
            className="mt-4 inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Lihat Semua Produk
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const prices = product.shades.map((shade) => shade.priceIdr);
            const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
            const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
            const categoryLabel = CATEGORY_LABELS[product.category as Category] ?? product.category;
            const defaultShade = pickDefaultCartShade(product.shades);
            const cartPayload = defaultShade
              ? buildSingleItemCartPayload({ category: product.category, shadeId: defaultShade.id })
              : null;
            return (
              <article
                key={product.id}
                className="flex flex-col rounded-2xl border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_16px_35px_-24px_rgba(233,30,120,0.5)]"
              >
                <div className="flex items-start gap-3">
                  <ProductThumb
                    productName={product.name}
                    imageFile={product.imageFile}
                    shadeHex={product.shades[0]?.hex}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
                      {product.brand} · {categoryLabel}
                    </p>
                    <h2 className="mt-0.5 font-semibold leading-snug">{product.name}</h2>
                    <p className="mt-1 text-base font-bold text-accent">
                      {minPrice === maxPrice ? formatIdr(minPrice) : `${formatIdr(minPrice)} – ${formatIdr(maxPrice)}`}
                    </p>
                    {product.isHero ? (
                      <span className="mt-1 inline-flex rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                        Hero product
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Pilihan shade ({product.shades.length})
                  </p>
                  {product.shades.length === 0 ? (
                    <p className="mt-1 text-xs text-muted">Belum ada shade.</p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {product.shades.map((shade) => (
                        <li
                          key={shade.id}
                          title={`${formatIdr(shade.priceIdr)} · stok ${shade.stockQty}`}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                            shade.stockQty <= 0
                              ? "border-border bg-background text-muted line-through"
                              : "border-border bg-background text-foreground"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-border"
                            style={{ backgroundColor: shade.hex }}
                          />
                          {shade.shadeName}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-auto flex justify-end pt-4">
                  <ProductCartButton
                    payload={cartPayload}
                    itemLabel={`${product.brand} ${product.name}`}
                    shadeName={defaultShade?.shadeName ?? null}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-xs text-muted">
        Harga merupakan estimasi/konversi dari data sumber (USD → IDR) dan dapat berubah. Stok, rating, dan atribut
        turunan lain adalah data demo.
      </p>
    </div>
  );
}
