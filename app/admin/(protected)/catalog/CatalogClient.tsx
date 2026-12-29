"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ProductThumb } from "@/app/ProductThumb";
import type { BundleRules } from "@/lib/bundle-rules";
import { ProductImageUploader } from "./ProductImageUploader";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  SKINTONES,
  SKINTONE_LABELS,
  STYLES,
  STYLE_LABELS,
  UNDERTONES,
  UNDERTONE_LABELS,
  type Category,
} from "@/lib/constants";
import { formatIdr, formatPercent } from "@/lib/format";
import { computeShadePriceIdr } from "@/lib/pricing";

export type ShadeDto = {
  id: string;
  shadeName: string;
  hex: string;
  undertones: string[];
  skintones: string[];
  styleTags: string[];
  discountPercent: number;
  stockQty: number;
};

export type ProductDto = {
  id: string;
  brand: string;
  name: string;
  category: string;
  priceIdr: number;
  rating: number;
  isHero: boolean;
  isBundleable: boolean;
  dupeGroup: string | null;
  imageFile: string | null;
  imageVersion: number;
  shades: ShadeDto[];
};

type Props = {
  role: string;
  products: ProductDto[];
  rules: BundleRules;
};

const CATEGORY_OPTIONS = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));
const UNDERTONE_OPTIONS = UNDERTONES.map((value) => ({ value, label: UNDERTONE_LABELS[value] }));
const SKINTONE_OPTIONS = SKINTONES.map((value) => ({ value, label: SKINTONE_LABELS[value] }));
const STYLE_OPTIONS = STYLES.map((value) => ({ value, label: STYLE_LABELS[value] }));

const INPUT = "h-9 w-full rounded-xl border border-border bg-background px-2.5 text-sm";

function CheckGroup({
  name,
  legend,
  options,
  defaultSelected,
}: {
  name: string;
  legend: string;
  options: readonly { value: string; label: string }[];
  defaultSelected: readonly string[];
}) {
  return (
    <fieldset>
      <legend className="text-xs font-medium text-muted">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-1 text-xs">
            <input
              type="checkbox"
              name={name}
              value={option.value}
              defaultChecked={defaultSelected.includes(option.value)}
              className="h-3.5 w-3.5 accent-[var(--accent)]"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ProductFields({ product }: { product?: ProductDto }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Brand</span>
        <input name="brand" required maxLength={80} defaultValue={product?.brand ?? ""} className={INPUT} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Nama produk</span>
        <input name="name" required maxLength={120} defaultValue={product?.name ?? ""} className={INPUT} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Kategori</span>
        <select name="category" defaultValue={product?.category ?? "base"} className={INPUT}>
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Harga default produk (Rp)</span>
        <input
          type="number"
          name="priceIdr"
          min={1}
          step={1}
          required
          defaultValue={product?.priceIdr ?? 150000}
          className={INPUT}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Rating (0–5)</span>
        <input
          type="number"
          name="rating"
          min={0}
          max={5}
          step={0.1}
          required
          defaultValue={product?.rating ?? 4.5}
          className={INPUT}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Dupe group (opsional)</span>
        <input
          name="dupeGroup"
          maxLength={60}
          placeholder="mis. base-silk"
          defaultValue={product?.dupeGroup ?? ""}
          className={INPUT}
        />
      </label>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 self-end pb-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="isHero"
            defaultChecked={product?.isHero ?? false}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span className="font-medium">Hero product</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="isBundleable"
            defaultChecked={product?.isBundleable ?? false}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span className="font-medium">Bundle-able</span>
        </label>
      </div>
    </div>
  );
}

function ShadeFields({ shade }: { shade?: ShadeDto }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Nama shade</span>
          <input name="shadeName" required maxLength={80} defaultValue={shade?.shadeName ?? ""} className={INPUT} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Hex (#RRGGBB)</span>
          <input
            name="hex"
            required
            pattern="#[0-9A-Fa-f]{6}"
            title="Format #RRGGBB"
            placeholder="#D8A983"
            defaultValue={shade?.hex ?? "#D8A983"}
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Diskon shade (%)</span>
          <input
            type="number"
            name="discountPercent"
            min={0}
            max={100}
            step={1}
            required
            defaultValue={shade?.discountPercent ?? 0}
            className={INPUT}
          />
          <span className="text-xs text-muted">0 = tanpa diskon; 10 = potong 10% dari harga default produk.</span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Stok</span>
          <input
            type="number"
            name="stockQty"
            min={0}
            step={1}
            required
            defaultValue={shade?.stockQty ?? 10}
            className={INPUT}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <CheckGroup
          name="undertones"
          legend="Undertone"
          options={UNDERTONE_OPTIONS}
          defaultSelected={shade?.undertones ?? ["warm"]}
        />
        <CheckGroup
          name="skintones"
          legend="Skintone"
          options={SKINTONE_OPTIONS}
          defaultSelected={shade?.skintones ?? ["medium"]}
        />
        <CheckGroup
          name="styleTags"
          legend="Tag gaya"
          options={STYLE_OPTIONS}
          defaultSelected={shade?.styleTags ?? ["soft_glam"]}
        />
      </div>
    </div>
  );
}

function shadePayloadFromForm(form: FormData) {
  return {
    shadeName: String(form.get("shadeName") ?? ""),
    hex: String(form.get("hex") ?? ""),
    discountPercent: Number(form.get("discountPercent")),
    stockQty: Number(form.get("stockQty")),
    undertones: form.getAll("undertones").map(String),
    skintones: form.getAll("skintones").map(String),
    styleTags: form.getAll("styleTags").map(String),
  };
}

function labelList(values: readonly string[], labels: Record<string, string>): string {
  return values.map((value) => labels[value] ?? value).join(", ") || "—";
}

export function CatalogClient({ role, products, rules }: Props) {
  const router = useRouter();
  const isMerchant = role === "MERCHANDISER";
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [addingShadeFor, setAddingShadeFor] = useState<string | null>(null);
  const [editingShadeId, setEditingShadeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  async function send(url: string, method: string, body: unknown, successMessage: string): Promise<boolean> {
    if (busyKey) return false;
    setBusyKey(`${method} ${url}`);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch(url, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Permintaan gagal.");
        return false;
      }
      setMessage(successMessage);
      router.refresh();
      return true;
    } catch {
      setError("Tidak dapat terhubung ke server.");
      return false;
    } finally {
      setBusyKey(null);
    }
  }

  function submitCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const data = new FormData(formElement);
    const payload = {
      brand: String(data.get("brand") ?? ""),
      name: String(data.get("name") ?? ""),
      category: String(data.get("category") ?? "base"),
      priceIdr: Number(data.get("priceIdr")),
      rating: Number(data.get("rating")),
      isHero: data.get("isHero") === "on",
      isBundleable: data.get("isBundleable") === "on",
      dupeGroup: String(data.get("dupeGroup") ?? "") || null,
    };
    void (async () => {
      const ok = await send("/api/admin/products", "POST", payload, "Produk ditambahkan.");
      if (ok) formElement.reset();
    })();
  }

  function submitEditProduct(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      brand: String(data.get("brand") ?? ""),
      name: String(data.get("name") ?? ""),
      category: String(data.get("category") ?? "base"),
      priceIdr: Number(data.get("priceIdr")),
      rating: Number(data.get("rating")),
      isHero: data.get("isHero") === "on",
      isBundleable: data.get("isBundleable") === "on",
      dupeGroup: String(data.get("dupeGroup") ?? "") || null,
    };
    void (async () => {
      const ok = await send(`/api/admin/products/${encodeURIComponent(id)}`, "PATCH", payload, "Produk diperbarui.");
      if (ok) setEditingProductId(null);
    })();
  }

  function submitAddShade(event: FormEvent<HTMLFormElement>, productId: string) {
    event.preventDefault();
    const payload = shadePayloadFromForm(new FormData(event.currentTarget));
    void (async () => {
      const ok = await send(
        `/api/admin/products/${encodeURIComponent(productId)}/shades`,
        "POST",
        payload,
        "Shade ditambahkan.",
      );
      if (ok) setAddingShadeFor(null);
    })();
  }

  function submitEditShade(event: FormEvent<HTMLFormElement>, shadeId: string) {
    event.preventDefault();
    const payload = shadePayloadFromForm(new FormData(event.currentTarget));
    void (async () => {
      const ok = await send(`/api/admin/shades/${encodeURIComponent(shadeId)}`, "PATCH", payload, "Shade diperbarui.");
      if (ok) setEditingShadeId(null);
    })();
  }

  function submitStock(event: FormEvent<HTMLFormElement>, shadeId: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = { stockQty: Number(data.get("stockQty")), reason: String(data.get("reason") ?? "") };
    void send(`/api/admin/shades/${encodeURIComponent(shadeId)}/stock`, "PATCH", payload, "Stok diperbarui.");
  }

  function submitRules(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const rulesPayload = {
      defaultRequiredCategories: data.getAll("required").map(String),
      optionalCategories: data.getAll("optional").map(String),
      lowStockThreshold: Number(data.get("lowStockThreshold")),
      lowStockPenalty: Number(data.get("lowStockPenalty")),
      weights: {
        undertoneMatch: Number(data.get("wUndertone")),
        skintoneMatch: Number(data.get("wSkintone")),
        styleMatch: Number(data.get("wStyle")),
        ratingMultiplier: Number(data.get("wRating")),
      },
      upgradeMaxOverBudgetRatio: Number(data.get("upgradeRatio")),
    };
    void send(
      "/api/admin/rules",
      "PUT",
      { rules: rulesPayload, reason: String(data.get("rulesReason") ?? "") },
      "Aturan bundle disimpan dan dipakai untuk perhitungan berikutnya.",
    );
  }

  function deleteProduct(product: ProductDto) {
    if (!window.confirm(`Hapus produk ${product.brand} ${product.name}? Tindakan ini dicatat di audit log.`)) return;
    void send(`/api/admin/products/${encodeURIComponent(product.id)}`, "DELETE", undefined, "Produk dihapus.");
  }

  function deleteShade(shade: ShadeDto) {
    if (!window.confirm(`Hapus shade ${shade.shadeName}? Tindakan ini dicatat di audit log.`)) return;
    void send(`/api/admin/shades/${encodeURIComponent(shade.id)}`, "DELETE", undefined, "Shade dihapus.");
  }

  const busy = busyKey !== null;
  const searchTokens = searchQuery.trim().toLowerCase().split(/\s+/).filter((token) => token.length > 0);
  const filteredProducts =
    searchTokens.length === 0
      ? products
      : products.filter((product) => {
          const haystack = [
            product.brand,
            product.name,
            product.category,
            CATEGORY_LABELS[product.category as Category] ?? product.category,
            ...product.shades.flatMap((shade) => [shade.shadeName, shade.hex]),
          ]
            .join(" ")
            .toLowerCase();
          return searchTokens.every((token) => haystack.includes(token));
        });
  const filteredShadeCount = filteredProducts.reduce((sum, product) => sum + product.shades.length, 0);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-surface p-4 text-sm">
        <p>
          Peran Anda: <span className="font-semibold">{isMerchant ? "Merchandiser" : "Beauty Advisor"}</span>.{" "}
          {isMerchant
            ? "Anda dapat melakukan CRUD produk & shade, mengatur harga, stok, dupe group, dan aturan bundle."
            : "Anda dapat memperbarui stok shade. CRUD katalog & aturan bundle hanya untuk Merchandiser."}
        </p>
        <p className="mt-1 text-xs text-muted">
          Semua aksi tulis divalidasi di server dan dicatat ke audit log (aktor, objek, nilai lama, nilai baru).
        </p>
      </div>

      {message ? (
        <p role="status" className="rounded-xl border border-success/30 bg-surface p-3 text-sm">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-warning/40 bg-surface p-3 text-sm text-warning">
          {error}
        </p>
      ) : null}

      {isMerchant ? (
        <section aria-labelledby="create-product-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
          <h2 id="create-product-heading" className="text-lg font-semibold">
            Tambah produk
          </h2>
          <p className="mt-1 text-xs text-muted">
            Harga &amp; stok tersimpan pada shade; setelah produk dibuat, tambahkan shade di kartu produk. Centang{" "}
            <span className="font-medium">Bundle-able</span> agar produk kurang laku / stok lama boleh masuk bundle
            sekunder &ldquo;Ambil Bundle Lebih Hemat&rdquo; di halaman rekomendasi.
          </p>
          <form onSubmit={submitCreateProduct} className="mt-4 space-y-3">
            <ProductFields />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
            >
              Simpan Produk
            </button>
          </form>
        </section>
      ) : null}

      <section aria-labelledby="catalog-list-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="catalog-list-heading" className="text-lg font-semibold">
            Katalog produk &amp; shade
          </h2>
          <p className="text-xs text-muted">
            {searchQuery.trim() ? `${filteredProducts.length} dari ` : ""}
            {products.length} produk · {searchQuery.trim() ? filteredShadeCount : products.reduce((sum, p) => sum + p.shades.length, 0)} shade
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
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
            <label htmlFor="admin-catalog-search" className="sr-only">
              Cari produk di katalog admin
            </label>
            <input
              id="admin-catalog-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              maxLength={100}
              placeholder="Cari produk, brand, kategori, atau shade untuk langsung edit…"
              className="h-10 w-full rounded-full border border-border bg-background pl-10 pr-4 text-sm"
            />
          </div>
          {searchQuery.trim() ? (
            <>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="inline-flex h-10 items-center rounded-full border border-border bg-background px-4 text-xs font-semibold hover:border-foreground/40"
              >
                Reset
              </button>
              <span role="status" aria-live="polite" className="text-xs text-muted">
                {filteredProducts.length} produk cocok
              </span>
            </>
          ) : (
            <span className="text-xs text-muted">Ketik untuk mencari cepat tanpa scroll.</span>
          )}
        </div>

        <div className="mt-4 space-y-4">
          {filteredProducts.length === 0 ? (
            <div role="status" className="rounded-2xl border border-border bg-background p-5 text-sm">
              <p className="font-semibold">Produk tidak ditemukan</p>
              <p className="mt-1 text-muted">
                Tidak ada produk, brand, kategori, atau shade yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="mt-3 inline-flex h-9 items-center rounded-full border border-border px-4 text-xs font-semibold hover:border-foreground/40"
              >
                Reset Pencarian
              </button>
            </div>
          ) : null}
          {filteredProducts.map((product) => (
            <article key={product.id} className="rounded-2xl border border-border bg-background p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ProductThumb
                    productName={product.name}
                    imageFile={product.imageFile}
                    imageVersion={product.imageVersion}
                    shadeHex={product.shades[0]?.hex}
                    size="md"
                  />
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted">
                      {product.brand} · {CATEGORY_LABELS[product.category as Category] ?? product.category}
                    </p>
                    <h3 className="font-semibold">{product.name}</h3>
                    <p className="mt-1 text-xs text-muted">
                      Harga default {formatIdr(product.priceIdr)} · Rating {product.rating.toFixed(1)}
                      {product.isHero ? " · Hero" : ""}
                      {product.isBundleable ? " · Bundle-able" : ""}
                      {product.dupeGroup ? ` · Dupe group: ${product.dupeGroup}` : " · Tanpa dupe group"} ·{" "}
                      {product.shades.length} shade
                    </p>
                  </div>
                </div>
                {isMerchant ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProductId(editingProductId === product.id ? null : product.id)}
                      className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-foreground/40"
                    >
                      {editingProductId === product.id ? "Tutup Edit" : "Edit Produk"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingShadeFor(addingShadeFor === product.id ? null : product.id)}
                      className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-foreground/40"
                    >
                      {addingShadeFor === product.id ? "Tutup" : "Tambah Shade"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteProduct(product)}
                      className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-accent hover:text-accent disabled:opacity-50"
                    >
                      Hapus Produk
                    </button>
                  </div>
                ) : null}
              </div>

              {isMerchant && editingProductId === product.id ? (
                <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface p-3">
                  <form onSubmit={(event) => submitEditProduct(event, product.id)} className="space-y-3">
                    <ProductFields product={product} />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                      >
                        Simpan Perubahan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProductId(null)}
                        className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                  <ProductImageUploader
                    productId={product.id}
                    productName={product.name}
                    imageFile={product.imageFile}
                    imageVersion={product.imageVersion}
                  />
                </div>
              ) : null}

              {isMerchant && addingShadeFor === product.id ? (
                <form
                  onSubmit={(event) => submitAddShade(event, product.id)}
                  className="mt-4 space-y-3 rounded-xl border border-border bg-surface p-3"
                >
                  <h4 className="text-sm font-semibold">Shade baru untuk {product.name}</h4>
                  <ShadeFields />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                    >
                      Simpan Shade
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingShadeFor(null)}
                      className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="mt-4 space-y-2">
                {product.shades.length === 0 ? (
                  <p className="rounded-xl border border-border bg-surface p-3 text-sm text-muted">
                    Belum ada shade untuk produk ini.
                  </p>
                ) : (
                  product.shades.map((shade) => {
                    const lowStock = shade.stockQty <= rules.lowStockThreshold;
                    return (
                      <div key={shade.id} className="rounded-xl border border-border bg-surface p-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span
                              aria-hidden="true"
                              className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-border"
                              style={{ backgroundColor: shade.hex }}
                            />
                            <div>
                              <p className="font-medium">
                                {shade.shadeName}{" "}
                                <span className="font-mono text-xs text-muted">{shade.hex}</span>
                              </p>
                              <p className="text-sm">
                                {formatIdr(computeShadePriceIdr(product.priceIdr, shade.discountPercent))}
                                {shade.discountPercent > 0 ? (
                                  <span className="text-muted">
                                    {" "}
                                    (diskon {shade.discountPercent}% dari {formatIdr(product.priceIdr)})
                                  </span>
                                ) : null}{" "}
                                · Stok{" "}
                                <span
                                  className={`font-semibold ${
                                    shade.stockQty === 0 ? "text-accent" : lowStock ? "text-warning" : ""
                                  }`}
                                >
                                  {shade.stockQty}
                                  {shade.stockQty === 0
                                    ? " (habis)"
                                    : lowStock
                                      ? ` (menipis ≤ ${rules.lowStockThreshold})`
                                      : ""}
                                </span>
                              </p>
                              <p className="mt-1 text-xs text-muted">
                                Undertone: {labelList(shade.undertones, UNDERTONE_LABELS)} · Skintone:{" "}
                                {labelList(shade.skintones, SKINTONE_LABELS)} · Gaya:{" "}
                                {labelList(shade.styleTags, STYLE_LABELS)}
                              </p>
                            </div>
                          </div>
                          {isMerchant ? (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingShadeId(editingShadeId === shade.id ? null : shade.id)}
                                className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-foreground/40"
                              >
                                {editingShadeId === shade.id ? "Tutup Edit" : "Edit Shade"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => deleteShade(shade)}
                                className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-accent hover:text-accent disabled:opacity-50"
                              >
                                Hapus Shade
                              </button>
                            </div>
                          ) : null}
                        </div>

                        {!isMerchant ? (
                          <form
                            onSubmit={(event) => submitStock(event, shade.id)}
                            className="mt-3 flex flex-wrap items-end gap-2"
                          >
                            <label className="flex flex-col gap-1 text-xs">
                              <span className="font-medium text-muted">Stok baru</span>
                              <input
                                type="number"
                                name="stockQty"
                                min={0}
                                step={1}
                                required
                                defaultValue={shade.stockQty}
                                className="h-9 w-24 rounded-xl border border-border bg-background px-2.5 text-sm"
                              />
                            </label>
                            <label className="flex flex-col gap-1 text-xs">
                              <span className="font-medium text-muted">Alasan (opsional)</span>
                              <input
                                type="text"
                                name="reason"
                                maxLength={300}
                                placeholder="mis. restock mingguan"
                                className="h-9 w-48 rounded-xl border border-border bg-background px-2.5 text-sm"
                              />
                            </label>
                            <button
                              type="submit"
                              disabled={busy}
                              className="inline-flex h-9 items-center rounded-full border border-foreground px-4 text-xs font-semibold hover:bg-foreground hover:text-background disabled:opacity-60"
                            >
                              Simpan Stok
                            </button>
                          </form>
                        ) : null}

                        {isMerchant && editingShadeId === shade.id ? (
                          <form
                            onSubmit={(event) => submitEditShade(event, shade.id)}
                            className="mt-3 space-y-3 rounded-xl border border-border bg-background p-3"
                          >
                            <ShadeFields shade={shade} />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="submit"
                                disabled={busy}
                                className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
                              >
                                Simpan Shade
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingShadeId(null)}
                                className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40"
                              >
                                Batal
                              </button>
                            </div>
                          </form>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="rules-heading" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <h2 id="rules-heading" className="text-lg font-semibold">
          Aturan bundle &amp; dupe
        </h2>
        <p className="mt-1 text-xs text-muted">
          Aturan dupe memakai <span className="font-medium">Dupe group</span> pada tiap produk (ubah lewat Edit
          Produk). Ambang &amp; bobot di bawah dipakai mesin Smart Budget Bundle untuk perhitungan berikutnya.
        </p>

        {isMerchant ? (
          <form onSubmit={submitRules} className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <CheckGroup
                name="required"
                legend="Kategori wajib"
                options={CATEGORY_OPTIONS}
                defaultSelected={rules.defaultRequiredCategories}
              />
              <CheckGroup
                name="optional"
                legend="Kategori opsional"
                options={CATEGORY_OPTIONS}
                defaultSelected={rules.optionalCategories}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Ambang stok menipis</span>
                <input
                  type="number"
                  name="lowStockThreshold"
                  min={0}
                  step={1}
                  required
                  defaultValue={rules.lowStockThreshold}
                  className={INPUT}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Penalti stok menipis</span>
                <input
                  type="number"
                  name="lowStockPenalty"
                  min={0}
                  step={1}
                  required
                  defaultValue={rules.lowStockPenalty}
                  className={INPUT}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Batas Naik Kelas (rasio 0–1)</span>
                <input
                  type="number"
                  name="upgradeRatio"
                  min={0}
                  max={1}
                  step={0.01}
                  required
                  defaultValue={rules.upgradeMaxOverBudgetRatio}
                  className={INPUT}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Bobot undertone</span>
                <input
                  type="number"
                  name="wUndertone"
                  min={0}
                  step={1}
                  required
                  defaultValue={rules.weights.undertoneMatch}
                  className={INPUT}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Bobot skintone</span>
                <input
                  type="number"
                  name="wSkintone"
                  min={0}
                  step={1}
                  required
                  defaultValue={rules.weights.skintoneMatch}
                  className={INPUT}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Bobot gaya</span>
                <input
                  type="number"
                  name="wStyle"
                  min={0}
                  step={1}
                  required
                  defaultValue={rules.weights.styleMatch}
                  className={INPUT}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Pengali rating</span>
                <input
                  type="number"
                  name="wRating"
                  min={0}
                  step={0.5}
                  required
                  defaultValue={rules.weights.ratingMultiplier}
                  className={INPUT}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Alasan perubahan (opsional)</span>
                <input type="text" name="rulesReason" maxLength={300} className={INPUT} />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
            >
              Simpan Aturan Bundle
            </button>
          </form>
        ) : (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface p-3">
              <dt className="text-xs text-muted">Kategori wajib</dt>
              <dd className="mt-1 font-medium">
                {rules.defaultRequiredCategories.map((c) => CATEGORY_LABELS[c as Category]).join(", ")}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <dt className="text-xs text-muted">Kategori opsional</dt>
              <dd className="mt-1 font-medium">
                {rules.optionalCategories.length > 0
                  ? rules.optionalCategories.map((c) => CATEGORY_LABELS[c as Category]).join(", ")
                  : "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <dt className="text-xs text-muted">Stok menipis &amp; penalti</dt>
              <dd className="mt-1 font-medium">
                ≤ {rules.lowStockThreshold} · penalti {rules.lowStockPenalty}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <dt className="text-xs text-muted">Naik Kelas maks.</dt>
              <dd className="mt-1 font-medium">{formatPercent(rules.upgradeMaxOverBudgetRatio, 0)} di atas budget</dd>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3 sm:col-span-2 lg:col-span-4">
              <dt className="text-xs text-muted">Bobot skor</dt>
              <dd className="mt-1 font-medium">
                Undertone {rules.weights.undertoneMatch} · Skintone {rules.weights.skintoneMatch} · Gaya{" "}
                {rules.weights.styleMatch} · Rating × {rules.weights.ratingMultiplier}
              </dd>
            </div>
          </dl>
        )}
      </section>
    </div>
  );
}
