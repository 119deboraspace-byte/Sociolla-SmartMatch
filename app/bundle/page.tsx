import { connection } from "next/server";
import type { ReactNode } from "react";
import { AddToCartButton } from "@/app/AddToCartButton";
import { ProductCartButton } from "@/app/ProductCartButton";
import { ProductThumb } from "@/app/ProductThumb";
import {
  buildBundle,
  type BundleAlternative,
  type BundleItem,
  type BundleResult,
  type BundleShade,
} from "@/lib/bundle-engine";
import { getBundleRules } from "@/lib/bundle-rules";
import type { CartAddPayload } from "@/lib/cart-payload";
import { selectActivePromosForProfile, type ActivePromoOffer } from "@/lib/promo-builder";
import { PendingCartAutoAdd } from "./PendingCartAutoAdd";
import { SaveLookButton } from "./SaveLookButton";
import {
  CATEGORY_LABELS,
  SKINTONES,
  SKINTONE_LABELS,
  STYLES,
  STYLE_LABELS,
  UNDERTONES,
  UNDERTONE_LABELS,
  type Category,
  type Skintone,
  type Style,
  type Undertone,
} from "@/lib/constants";
import { formatIdr, formatPercent } from "@/lib/format";
import { prisma } from "@/lib/prisma";

// Halaman ini membaca database & query string per request (bukan statis).
export const instant = false;

const DEFAULT_STYLE: Style = "soft_glam";
const DEFAULT_UNDERTONE: Undertone = "warm";
const DEFAULT_SKINTONE: Skintone = "medium";
const DEFAULT_BUDGET = 700000;

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pickOption<T extends string>(
  value: string | undefined,
  options: readonly T[],
  fallback: T,
): T {
  return value && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

function badgeClass(badge: string): string {
  switch (badge) {
    case "Hero":
      return "bg-foreground text-background";
    case "Dupe":
    case "Lebih Hemat":
      return "bg-accent-soft text-accent";
    case "Opsional":
      return "border border-border bg-surface text-muted";
    default:
      return "border border-border text-muted";
  }
}

function cartPayload(
  result: BundleResult,
  mode: "MAIN" | "SAVER" | "UPGRADE",
  items: BundleItem[],
): CartAddPayload {
  return {
    style: result.input.style,
    budgetIdr: result.input.budgetIdr,
    mode,
    promoBundleId: null,
    items: items.map((item) => ({
      shadeId: item.shadeId,
      role: item.role,
      optional: item.optional,
      reason: item.reason,
    })),
  };
}

type ShadeOption = {
  shadeId: string;
  shadeName: string;
  priceIdr: number;
  stockQty: number;
};

function ItemCard({
  item,
  action,
  lowStockThreshold,
  shadeOptions,
  singleCartPayload,
}: {
  item: BundleItem;
  action?: ReactNode;
  lowStockThreshold: number;
  shadeOptions?: ShadeOption[];
  singleCartPayload?: CartAddPayload | null;
}) {
  const lowStock = item.stockQty <= lowStockThreshold;
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-background p-4">
      <div className="flex items-start gap-3">
        <ProductThumb
          productName={item.productName}
          imageFile={item.imageFile}
          shadeHex={item.hex}
          size="md"
          className="mt-0.5"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs uppercase tracking-wide text-muted">{item.brand}</p>
            {item.badge ? (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass(item.badge)}`}>
                {item.badge}
              </span>
            ) : null}
          </div>
          <h3 className="font-semibold leading-snug">{item.productName}</h3>
          <p className="text-sm text-muted">
            <span className="font-medium text-foreground">Shade rekomendasi: {item.shadeName}</span> ·{" "}
            {CATEGORY_LABELS[item.category]}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold">{formatIdr(item.priceIdr)}</span>
        <span className="text-muted">
          ★ {item.rating.toFixed(1)} · Stok {item.stockQty}
        </span>
      </div>
      {lowStock ? (
        <p className="mt-1 text-xs font-medium text-warning">Stok menipis</p>
      ) : null}
      {shadeOptions && shadeOptions.length > 1 ? (
        <div className="mt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            Pilihan shade ({shadeOptions.length})
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {shadeOptions.map((option) => {
              const selected = option.shadeId === item.shadeId;
              const out = option.stockQty <= 0;
              return (
                <span
                  key={option.shadeId}
                  title={
                    selected
                      ? `Rekomendasi · ${formatIdr(option.priceIdr)}`
                      : `${formatIdr(option.priceIdr)}${out ? " · stok habis" : ""}`
                  }
                  className={`rounded-full px-2 py-0.5 text-[11px] ${
                    selected
                      ? "bg-accent font-semibold text-accent-foreground"
                      : out
                        ? "border border-border text-muted line-through"
                        : "border border-border bg-background text-muted"
                  }`}
                >
                  {option.shadeName}
                  {selected ? " ✓" : ""}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}
      <p className="mt-2 text-xs leading-relaxed text-muted">{item.reason}</p>
      {action ? <div className="mt-3">{action}</div> : null}
      <div className="mt-auto flex justify-end pt-3">
        <ProductCartButton
          payload={singleCartPayload ?? null}
          itemLabel={`${item.brand} ${item.productName}`}
          shadeName={item.shadeName}
        />
      </div>
    </article>
  );
}

function AlternativeCard({
  alternative,
  action,
}: {
  alternative: BundleAlternative;
  action?: ReactNode;
}) {
  const isUpgrade = alternative.mode === "UPGRADE";
  return (
    <article
      className={`rounded-2xl border p-5 ${
        isUpgrade ? "border-accent bg-accent-soft/40" : "border-border bg-surface"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{alternative.label}</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isUpgrade ? "bg-accent text-accent-foreground" : "bg-foreground text-background"
          }`}
        >
          {isUpgrade
            ? `+${formatIdr(alternative.differenceIdr)} (${formatPercent(
                alternative.overBudgetRatio ?? 0,
              )})`
            : `Hemat ${formatIdr(alternative.differenceIdr)}`}
        </span>
      </div>
      <p className="mt-2 text-sm text-muted">{alternative.note}</p>
      <p className="mt-3 text-lg font-semibold">{formatIdr(alternative.totalIdr)}</p>
      <ul className="mt-3 space-y-2">
        {alternative.items.map((item) => (
          <li key={item.shadeId} className="flex items-start gap-2 text-sm">
            <ProductThumb
              productName={item.productName}
              imageFile={item.imageFile}
              shadeHex={item.hex}
              size="xs"
              className="mt-0.5"
            />
            <span className="min-w-0 flex-1">
              <span className="font-medium">
                {item.brand} {item.productName}
              </span>{" "}
              <span className="text-muted">— {item.shadeName}</span>
              <span className="block text-xs text-muted">{item.reason}</span>
            </span>
            <span className="shrink-0 font-medium">{formatIdr(item.priceIdr)}</span>
          </li>
        ))}
      </ul>
      {action ? <div className="mt-4">{action}</div> : null}
    </article>
  );
}

function ResultView({
  result,
  lowStockThreshold,
  shadeOptionsByProduct,
}: {
  result: BundleResult;
  lowStockThreshold: number;
  shadeOptionsByProduct: ReadonlyMap<string, ShadeOption[]>;
}) {
  if (result.status === "NO_CANDIDATES") {
    return (
      <div
        role="status"
        className="rounded-2xl border border-warning/30 bg-surface p-5"
      >
        <h2 className="font-semibold">Belum ada shade yang cocok</h2>
        <p className="mt-1 text-sm text-muted">{result.message}</p>
        <p className="mt-2 text-xs text-muted">
          Kategori tanpa kandidat:{" "}
          {result.missingCategories.map((c) => CATEGORY_LABELS[c]).join(", ")}.
        </p>
      </div>
    );
  }

  if (result.status === "BUDGET_TOO_LOW") {
    return (
      <div role="status" className="rounded-2xl border border-warning/30 bg-surface p-5">
        <h2 className="font-semibold">Budget belum cukup</h2>
        <p className="mt-1 text-sm text-muted">{result.message}</p>
        <p className="mt-4 text-sm text-muted">Budget minimum yang dibutuhkan</p>
        <p className="text-2xl font-semibold">{formatIdr(result.minimumBudgetIdr ?? 0)}</p>
        <ul className="mt-4 space-y-2">
          {result.minimumBudgetItems.map((item) => (
            <li
              key={item.category}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2 text-sm"
            >
              <span>
                <span className="font-medium">{CATEGORY_LABELS[item.category]}</span>
                <span className="block text-xs text-muted">
                  {item.brand} {item.productName} — {item.shadeName}
                </span>
              </span>
              <span className="shrink-0 font-medium">{formatIdr(item.priceIdr)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="main-bundle-heading" className="rounded-2xl border border-border p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              {result.input.budgetIdr === null ? "Tanpa Budget" : "Dalam Budget"}
            </p>
            <h2 id="main-bundle-heading" className="mt-1 text-xl font-semibold">
              Bundle Utama
            </h2>
            <p className="mt-1 text-sm text-muted">
              {STYLE_LABELS[result.input.style]} · {UNDERTONE_LABELS[result.input.undertone]} ·{" "}
              {SKINTONE_LABELS[result.input.skintone]}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs uppercase tracking-wide text-muted">Total</p>
            <p className="text-2xl font-semibold">{formatIdr(result.totalIdr)}</p>
            {result.input.budgetIdr !== null && result.leftoverIdr !== null ? (
              <p className="text-xs text-muted">
                Budget {formatIdr(result.input.budgetIdr)} · sisa {formatIdr(result.leftoverIdr)}
              </p>
            ) : (
              <p className="text-xs text-muted">Hero pilihan tanpa batas budget</p>
            )}
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {result.items.map((item) => (
            <ItemCard
              key={item.shadeId}
              item={item}
              lowStockThreshold={lowStockThreshold}
              shadeOptions={shadeOptionsByProduct.get(item.productId)}
              singleCartPayload={cartPayload(result, "MAIN", [item])}
            />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-3 border-t border-border pt-4">
          <p className="max-w-md text-xs text-muted">
            Tambahkan bundle utama ke keranjang. Guest akan diarahkan ke halaman masuk/daftar lalu otomatis
            kembali ke bundle ini dan item langsung masuk keranjang.
          </p>
          <AddToCartButton
            payload={cartPayload(result, "MAIN", result.items)}
            label="Add to Cart — Bundle Utama"
          />
        </div>
      </section>

      <SaveLookButton
        look={{
          styleLabel: STYLE_LABELS[result.input.style],
          profileLabel: `${UNDERTONE_LABELS[result.input.undertone]} · ${SKINTONE_LABELS[result.input.skintone]}`,
          budgetLabel:
            result.input.budgetIdr === null ? "Tanpa budget" : `Budget ${formatIdr(result.input.budgetIdr)}`,
          totalIdr: result.totalIdr,
          items: result.items.map((item) => ({
            brand: item.brand,
            productName: item.productName,
            shadeName: item.shadeName,
            hex: item.hex,
            priceIdr: item.priceIdr,
          })),
        }}
      />

      {result.optionals.length > 0 ? (
        <section aria-labelledby="optional-heading">
          <div className="mb-3">
            <h2 id="optional-heading" className="text-lg font-semibold">
              Opsional — sisa budget cukup
            </h2>
            <p className="text-sm text-muted">
              Tidak termasuk total bundle utama. Tawaran berlaku selama harga item tidak melebihi sisa
              budget {result.leftoverIdr !== null ? formatIdr(result.leftoverIdr) : ""}.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {result.optionals.map((item) => (
              <ItemCard
                key={item.shadeId}
                item={item}
                lowStockThreshold={lowStockThreshold}
                shadeOptions={shadeOptionsByProduct.get(item.productId)}
                singleCartPayload={cartPayload(result, "MAIN", [item])}
                action={
                  <AddToCartButton
                    payload={cartPayload(result, "MAIN", [item])}
                    label="Tambah Opsional ke Keranjang"
                    variant="outline"
                  />
                }
              />
            ))}
          </div>
        </section>
      ) : null}

      {result.saver || result.upgrade ? (
        <section aria-labelledby="swap-heading">
          <h2 id="swap-heading" className="mb-3 text-lg font-semibold">
            Opsi Swap
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {result.saver ? (
              <AlternativeCard
                alternative={result.saver}
                action={
                  <AddToCartButton
                    payload={cartPayload(result, "SAVER", result.saver.items)}
                    label="Add to Cart — Lebih Hemat"
                    variant="outline"
                  />
                }
              />
            ) : null}
            {result.upgrade ? (
              <AlternativeCard
                alternative={result.upgrade}
                action={
                  <AddToCartButton
                    payload={cartPayload(result, "UPGRADE", result.upgrade.items)}
                    label="Add to Cart — Naik Kelas"
                    variant="outline"
                  />
                }
              />
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function PromoSection({ promos, profile }: { promos: ActivePromoOffer[]; profile: BundleResult["input"] }) {
  return (
    <section aria-labelledby="promo-heading" className="mt-8 space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Promo disetujui</p>
        <h2 id="promo-heading" className="mt-1 text-xl font-semibold">
          Bundle Promo untuk profil Anda
        </h2>
        <p className="mt-1 text-sm text-muted">
          Bundle promo telah disetujui Merchandiser, berlabel Promo, cocok dengan segmen &amp; gaya Anda, dan totalnya
          sesuai budget.
        </p>
      </div>
      {promos.map((promo) => {
        const config = promo.config;
        const effectiveBudget = profile.budgetIdr ?? config.budgetIdr;
        return (
          <article key={promo.id} className="rounded-2xl border border-accent bg-accent-soft/30 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                  Promo −{config.discountPercent}%
                </span>
                <h3 className="mt-2 text-lg font-semibold">{promo.title}</h3>
                <p className="mt-1 text-sm text-muted">
                  Segmen {UNDERTONE_LABELS[config.segment.undertone]} · {SKINTONE_LABELS[config.segment.skintone]} ·
                  gaya {STYLE_LABELS[config.style]}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs uppercase tracking-wide text-muted">Total promo</p>
                <p className="text-2xl font-semibold">{formatIdr(config.totalIdr)}</p>
                <p className="text-xs text-muted">
                  Budget {formatIdr(effectiveBudget)}
                  {profile.budgetIdr === null ? " (tanpa budget)" : ""}
                </p>
              </div>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {config.items.map((item) => (
                <li
                  key={`${item.shadeId}-${item.role}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background p-3 text-sm"
                >
                  <span className="flex items-start gap-2">
                    <ProductThumb
                      productName={item.productName}
                      imageFile={item.imageFile}
                      shadeHex={item.hex}
                      size="xs"
                      className="mt-0.5"
                    />
                    <span>
                      <span className="block text-xs uppercase tracking-wide text-muted">{item.brand}</span>
                      <span className="block font-medium">{item.productName}</span>
                      <span className="block text-xs text-muted">
                        {item.shadeName} · {CATEGORY_LABELS[item.category]}
                        {item.optional ? " · opsional" : ""}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-semibold">
                    {item.originalPriceIdr > item.priceIdr ? (
                      <span className="block text-xs font-normal text-muted line-through">
                        {formatIdr(item.originalPriceIdr)}
                      </span>
                    ) : null}
                    {formatIdr(item.priceIdr)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-border pt-4">
              <p className="max-w-md text-xs text-muted">
                Bundle promo tetap mengikuti kecocokan shade &amp; budget. Harga promo diterapkan saat item masuk
                keranjang.
              </p>
              <AddToCartButton
                payload={{
                  style: profile.style,
                  budgetIdr: profile.budgetIdr,
                  mode: "PROMO",
                  promoBundleId: promo.id,
                  items: config.items.map((item) => ({
                    shadeId: item.shadeId,
                    role: item.role,
                    optional: item.optional,
                    reason: item.reason,
                  })),
                }}
                label="Add to Cart — Bundle Promo"
              />
            </div>
          </article>
        );
      })}
    </section>
  );
}

export default async function BundlePage({ searchParams }: PageProps<"/bundle">) {
  await connection();
  const params = await searchParams;

  const style = pickOption(firstParam(params.style), STYLES, DEFAULT_STYLE);
  const undertone = pickOption(firstParam(params.undertone), UNDERTONES, DEFAULT_UNDERTONE);
  const skintone = pickOption(firstParam(params.skintone), SKINTONES, DEFAULT_SKINTONE);
  const noBudget = firstParam(params.noBudget) === "1";
  const budgetRaw = firstParam(params.budget)?.trim();
  let budgetIdr: number | null = null;
  if (!noBudget) {
    budgetIdr = budgetRaw && /^\d+$/.test(budgetRaw) ? Number(budgetRaw) : DEFAULT_BUDGET;
  }

  const rawShades = await prisma.shade.findMany({
    include: { product: true },
    orderBy: [{ product: { name: "asc" } }, { shadeName: "asc" }],
  });
  const shades: BundleShade[] = rawShades.map((shade) => ({
    shadeId: shade.id,
    productId: shade.productId,
    brand: shade.product.brand,
    productName: shade.product.name,
    category: shade.product.category as Category,
    shadeName: shade.shadeName,
    hex: shade.hex,
    undertones: shade.undertones.split("|") as Undertone[],
    skintones: shade.skintones.split("|") as Skintone[],
    styleTags: shade.styleTags.split("|") as Style[],
    priceIdr: shade.priceIdr,
    stockQty: shade.stockQty,
    rating: shade.product.rating,
    isHero: shade.product.isHero,
    dupeGroup: shade.product.dupeGroup,
    imageFile: shade.product.imageFile,
  }));

  const rules = await getBundleRules();
  const result = buildBundle({ style, undertone, skintone, budgetIdr }, shades, rules);

  const shadeOptionsByProduct = new Map<string, ShadeOption[]>();
  for (const shade of shades) {
    const options = shadeOptionsByProduct.get(shade.productId) ?? [];
    options.push({
      shadeId: shade.shadeId,
      shadeName: shade.shadeName,
      priceIdr: shade.priceIdr,
      stockQty: shade.stockQty,
    });
    shadeOptionsByProduct.set(shade.productId, options);
  }

  const approvedPromoRows = await prisma.promoBundle.findMany({
    where: { status: "APPROVED" },
    orderBy: [{ decidedAt: "desc" }, { createdAt: "desc" }],
    take: 20,
    select: { id: true, title: true, status: true, config: true },
  });
  const shadesById = new Map(shades.map((shade) => [shade.shadeId, shade]));
  const promoOffers = selectActivePromosForProfile(
    approvedPromoRows,
    { style, undertone, skintone, budgetIdr },
    shadesById,
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          Smart Budget Bundle
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Susun bundle sesuai profil dan budget
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Profil dapat berasal dari hasil scan (halaman Gaya &amp; Budget) atau diubah manual di sini. Mesin
          rekomendasi memilih satu produk per kategori wajib (base, blush, lip) dengan total tidak melebihi
          budget, plus opsi Lebih Hemat dan Naik Kelas.
        </p>
      </header>

      <div className="mt-6">
        <PendingCartAutoAdd />
      </div>

      <form
        action="/bundle"
        method="get"
        className="mt-6 rounded-2xl border border-border bg-surface p-4 sm:p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Gaya</span>
            <select
              name="style"
              defaultValue={style}
              className="h-10 rounded-xl border border-border bg-background px-3"
            >
              {STYLES.map((option) => (
                <option key={option} value={option}>
                  {STYLE_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Undertone</span>
            <select
              name="undertone"
              defaultValue={undertone}
              className="h-10 rounded-xl border border-border bg-background px-3"
            >
              {UNDERTONES.map((option) => (
                <option key={option} value={option}>
                  {UNDERTONE_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Skintone</span>
            <select
              name="skintone"
              defaultValue={skintone}
              className="h-10 rounded-xl border border-border bg-background px-3"
            >
              {SKINTONES.map((option) => (
                <option key={option} value={option}>
                  {SKINTONE_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Budget (Rp)</span>
            <input
              type="number"
              name="budget"
              min={0}
              step={1000}
              inputMode="numeric"
              defaultValue={budgetIdr ?? DEFAULT_BUDGET}
              className="h-10 rounded-xl border border-border bg-background px-3"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="noBudget"
              value="1"
              defaultChecked={noBudget}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Tanpa budget (pilih hero terbaik)</span>
          </label>
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Hitung Bundle
          </button>
        </div>
      </form>

      <div className="mt-8">
        <ResultView
          result={result}
          lowStockThreshold={rules.lowStockThreshold}
          shadeOptionsByProduct={shadeOptionsByProduct}
        />
      </div>

      {promoOffers.length > 0 ? <PromoSection promos={promoOffers} profile={result.input} /> : null}

      <p className="mt-8 text-xs text-muted">
        Catatan: seluruh harga, stok, rating, dan penjualan adalah data dummy. Rekomendasi memakai
        aturan yang dapat dijelaskan (skor kecocokan shade, gaya, rating, dan penalti stok menipis).
      </p>
    </div>
  );
}
