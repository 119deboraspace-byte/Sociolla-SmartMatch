import Link from "next/link";
import { connection } from "next/server";
import { AddToCartButton } from "@/app/AddToCartButton";
import { ProductCartButton } from "@/app/ProductCartButton";
import { ProductThumb } from "@/app/ProductThumb";
import type { BundleItem, BundleShade } from "@/lib/bundle-engine";
import { getBundleRules } from "@/lib/bundle-rules";
import type { CartAddPayload } from "@/lib/cart-payload";
import { CLEARANCE_CONFIG, RECOMMENDATION_CONFIG } from "@/lib/config";
import {
  CATEGORY_LABELS,
  FACE_SHAPES,
  FACE_SHAPE_LABELS,
  SKINTONES,
  SKINTONE_LABELS,
  STYLES,
  STYLE_LABELS,
  UNDERTONES,
  UNDERTONE_LABELS,
  type Category,
  type FaceShape,
  type Skintone,
  type Style,
  type Undertone,
} from "@/lib/constants";
import { formatIdr } from "@/lib/format";
import { getMakeupTrend, MAKEUP_TRENDS, recommendOpenStyle } from "@/lib/makeup-styles";
import { prisma } from "@/lib/prisma";
import { computeShadePriceIdr } from "@/lib/pricing";
import { selectActivePromosForProfile, type ActivePromoOffer } from "@/lib/promo-builder";
import {
  buildClearanceBundle,
  buildProductRecommendations,
  type CategoryRecommendation,
  type ClearanceBundleResult,
  type ProductRecommendationResult,
} from "@/lib/recommendation";
import { PendingCartAutoAdd } from "./PendingCartAutoAdd";
import { SaveLookButton } from "./SaveLookButton";

// Halaman ini membaca database & query string per request (bukan statis).
export const instant = false;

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

function salesWindowStart(): Date {
  return new Date(Date.now() - CLEARANCE_CONFIG.windowDays * 24 * 60 * 60 * 1000);
}

function parseOptionalNumber(value: string | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

type LookProfile = {
  style: Style;
  undertone: Undertone;
  skintone: Skintone;
  budgetIdr: number | null;
};

function makeCartPayload(profile: LookProfile, items: readonly BundleItem[], mode: CartAddPayload["mode"]): CartAddPayload {
  return {
    style: profile.style,
    budgetIdr: profile.budgetIdr,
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

function badgeClass(badge: string): string {
  switch (badge) {
    case "Hero":
      return "bg-foreground text-background";
    case "Hemat":
      return "bg-accent-soft text-accent";
    default:
      return "border border-border text-muted";
  }
}

function ItemReason({ text }: { text: string }) {
  return <p className="mt-2 text-xs leading-relaxed text-muted">{text}</p>;
}

function CategoryCard({
  category,
  profile,
}: {
  category: CategoryRecommendation;
  profile: LookProfile;
}) {
  if (category.status !== "RECOMMENDED" || !category.item) {
    return (
      <article className="flex h-full flex-col rounded-2xl border border-dashed border-border bg-background p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{category.label}</p>
        <p className="mt-3 text-sm font-medium">
          {category.status === "NO_PRODUCTS" ? "Belum tersedia" : "Belum masuk budget"}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{category.message}</p>
      </article>
    );
  }

  const item = category.item;
  const itemProfile: LookProfile = { ...profile, style: profile.style };
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-background p-4 transition hover:border-accent/40">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">{category.label}</p>
        {item.badge ? (
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass(item.badge)}`}>
            {item.badge}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex items-start gap-3">
        <ProductThumb
          productName={item.productName}
          imageFile={item.imageFile}
          shadeHex={item.hex}
          size="md"
          className="mt-0.5"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-muted">{item.brand}</p>
          <h3
            className="mt-0.5 line-clamp-2 min-h-[2.75rem] font-semibold leading-snug"
            title={item.productName}
          >
            {item.productName}
          </h3>
          <p className="mt-1 truncate text-sm text-muted" title={item.shadeName}>
            Shade: <span className="font-medium text-foreground">{item.shadeName}</span>
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl bg-surface px-3 py-2">
        <p className="whitespace-nowrap text-base font-bold text-accent">{formatIdr(item.priceIdr)}</p>
        <p className="whitespace-nowrap text-xs text-muted">
          ★ {item.rating.toFixed(1)} · Stok {item.stockQty}
        </p>
      </div>
      <ItemReason text={item.reason} />
      <div className="mt-auto flex justify-end pt-3">
        <ProductCartButton
          payload={makeCartPayload(itemProfile, [item], "MAIN")}
          itemLabel={`${item.brand} ${item.productName}`}
          shadeName={item.shadeName}
        />
      </div>
    </article>
  );
}

function RecommendationsSection({
  recommendations,
  profile,
}: {
  recommendations: ProductRecommendationResult;
  profile: LookProfile;
}) {
  const allPayload =
    recommendations.items.length > 0 ? makeCartPayload(profile, recommendations.items, "MAIN") : null;
  // Kategori yang tidak punya produk tidak ditampilkan; saran produk dinamis mengikuti look & analisis.
  const visibleCategories = recommendations.categories.filter((category) => category.status !== "NO_PRODUCTS");

  return (
    <section aria-labelledby="recommendation-heading" className="rounded-2xl border border-border p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Rekomendasi utama</p>
          <h2 id="recommendation-heading" className="mt-1 text-xl font-semibold sm:text-2xl">
            Rekomendasi Makeup untuk Kamu
          </h2>
          <p className="mt-1 text-sm text-muted">
            Produk disarankan otomatis mengikuti gaya makeup pilihanmu, hasil analisis wajah, dan budget. Tidak wajib
            diambil semua — tambahkan produk yang kamu mau lewat ikon keranjang pink.
          </p>
        </div>
        <div className="shrink-0 rounded-xl border border-border bg-surface px-4 py-3 text-left sm:min-w-44 sm:text-right">
          <p className="text-xs uppercase tracking-wide text-muted">Total rekomendasi</p>
          <p className="mt-0.5 whitespace-nowrap text-2xl font-semibold">{formatIdr(recommendations.totalIdr)}</p>
          {recommendations.leftoverIdr !== null ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Budget {formatIdr(profile.budgetIdr ?? 0)} · sisa {formatIdr(recommendations.leftoverIdr)}
            </p>
          ) : (
            <p className="mt-0.5 text-xs leading-relaxed text-muted">Budget unlimited</p>
          )}
        </div>
      </div>

      {recommendations.status === "EMPTY" && recommendations.message ? (
        <p role="status" className="mt-4 rounded-xl border border-warning/40 bg-surface p-4 text-sm text-warning">
          {recommendations.message}
        </p>
      ) : null}

      {visibleCategories.length > 0 ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCategories.map((category) => (
            <CategoryCard key={category.category} category={category} profile={profile} />
          ))}
        </div>
      ) : null}

      {allPayload ? (
        <div className="mt-5 flex flex-wrap items-start justify-between gap-3 border-t border-border pt-4">
          <p className="max-w-md text-xs text-muted">
            Ingin sekaligus? Masukkan semua produk rekomendasi utama ke keranjang. Guest akan diarahkan ke halaman
            masuk/daftar lalu otomatis kembali ke sini dan item langsung masuk keranjang.
          </p>
          <AddToCartButton payload={allPayload} label="Tambah Semua Rekomendasi ke Keranjang" />
        </div>
      ) : null}
    </section>
  );
}

function ClearanceBundleSection({
  clearance,
  profile,
}: {
  clearance: ClearanceBundleResult;
  profile: LookProfile;
}) {
  const payload = clearance.items.length > 0 ? makeCartPayload(profile, clearance.items, "SAVER") : null;
  return (
    <section
      aria-labelledby="clearance-heading"
      className="mt-8 rounded-2xl border border-accent/40 bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Special Promo</p>
          <h2 id="clearance-heading" className="mt-1 text-xl font-semibold sm:text-2xl">
            Ambil Bundle Lebih Hemat
          </h2>
          <p className="mt-1 text-sm text-muted">
            Promo spesial untuk melengkapi tampilanmu dengan harga lebih hemat. Produk dipilih otomatis sesuai gaya
            makeup pilihan, profil wajah, dan budget kamu.
          </p>
        </div>
        {clearance.status === "OK" ? (
          <div className="shrink-0 rounded-xl border border-accent/30 bg-background px-4 py-3 text-left sm:min-w-44 sm:text-right">
            <p className="text-xs uppercase tracking-wide text-muted">Total bundle hemat</p>
            <p className="mt-0.5 whitespace-nowrap text-2xl font-semibold">{formatIdr(clearance.totalIdr)}</p>
            {clearance.savingsIdr !== null && clearance.savingsIdr > 0 ? (
              <p className="mt-0.5 text-xs font-semibold text-accent">
                Hemat {formatIdr(clearance.savingsIdr)} dari rekomendasi utama
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-muted">{clearance.items.length} produk pilihan</p>
            )}
          </div>
        ) : null}
      </div>

      {clearance.status === "EMPTY" ? (
        <p role="status" className="mt-4 rounded-xl border border-border bg-background p-4 text-sm text-muted">
          {clearance.message}
        </p>
      ) : (
        <>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {clearance.items.map((item) => (
              <li
                key={item.shadeId}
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
                    <span className="block text-xs uppercase tracking-wide text-muted">
                      {item.brand} · {CATEGORY_LABELS[item.category] ?? item.category}
                    </span>
                    <span className="block font-medium">{item.productName}</span>
                    <span className="block text-xs text-muted">
                      {item.shadeName}
                      {item.badge && item.badge !== "Hemat" ? ` · ${item.badge}` : ""}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-right font-semibold">{formatIdr(item.priceIdr)}</span>
              </li>
            ))}
          </ul>
          {payload ? (
            <div className="mt-4 flex justify-end border-t border-border pt-4">
              <AddToCartButton payload={payload} label="Ambil Bundle Lebih Hemat" />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function PromoSection({ promos, profile }: { promos: ActivePromoOffer[]; profile: LookProfile }) {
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
                  {profile.budgetIdr === null
                    ? "Budget unlimited — mengikuti budget usulan promo"
                    : `Budget ${formatIdr(profile.budgetIdr)}`}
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

  const faceShape = pickOption<FaceShape>(firstParam(params.faceShape), FACE_SHAPES, "oval");
  const undertone = pickOption<Undertone>(firstParam(params.undertone), UNDERTONES, "warm");
  const skintone = pickOption<Skintone>(firstParam(params.skintone), SKINTONES, "medium");

  const noBudget = firstParam(params.noBudget) === "1";
  const budgetRaw = firstParam(params.budget)?.trim() ?? "";
  let budgetIdr: number | null = null;
  if (!noBudget && budgetRaw.length > 0 && /^\d+$/.test(budgetRaw)) {
    const parsedBudget = Number(budgetRaw);
    if (Number.isFinite(parsedBudget) && parsedBudget > 0 && parsedBudget <= 1_000_000_000) {
      budgetIdr = parsedBudget;
    }
  }

  const skinL = parseOptionalNumber(firstParam(params.skinL));
  const skinA = parseOptionalNumber(firstParam(params.skinA));
  const skinB = parseOptionalNumber(firstParam(params.skinB));
  const skinLab =
    skinL !== null &&
    skinA !== null &&
    skinB !== null &&
    skinL >= 0 &&
    skinL <= 100 &&
    skinA >= -128 &&
    skinA <= 127 &&
    skinB >= -128 &&
    skinB <= 127
      ? { L: skinL, a: skinA, b: skinB }
      : null;

  const description = (firstParam(params.desc)?.trim() ?? "").slice(0, RECOMMENDATION_CONFIG.descriptionMaxLength);

  const openProfile = { faceShape, undertone, skintone };
  const openResult = recommendOpenStyle(openProfile, description);
  const explicitStyle = firstParam(params.style);
  const hasExplicitStyle = Boolean(explicitStyle && (STYLES as readonly string[]).includes(explicitStyle));
  const effectiveStyle: Style =
    description.length === 0 && hasExplicitStyle
      ? (explicitStyle as Style)
      : openResult.recommendation.canonicalStyle;
  const trendFromQuery = getMakeupTrend(firstParam(params.trend));
  const styleLabel =
    description.length === 0 && trendFromQuery
      ? trendFromQuery.label
      : description.length === 0 && hasExplicitStyle
        ? STYLE_LABELS[effectiveStyle]
        : openResult.recommendation.label;
  const styleSummary = openResult.recommendation.summary;
  // Kategori saran bersifat dinamis mengikuti tren/look aktif + hasil analisis.
  const activeTrend =
    description.length === 0 && trendFromQuery
      ? trendFromQuery
      : description.length === 0 && hasExplicitStyle
        ? MAKEUP_TRENDS.find((trend) => trend.canonicalStyle === effectiveStyle) ?? openResult.recommendation.trend
        : openResult.recommendation.trend;

  const since = salesWindowStart();
  const [rawShades, rules, sales, approvedPromoRows] = await Promise.all([
    prisma.shade.findMany({
      include: { product: true },
      orderBy: [{ product: { name: "asc" } }, { shadeName: "asc" }],
    }),
    getBundleRules(),
    prisma.salesRecord.groupBy({
      by: ["shadeId"],
      where: { date: { gte: since } },
      _sum: { unitsSold: true },
    }),
    prisma.promoBundle.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ decidedAt: "desc" }, { createdAt: "desc" }],
      take: 20,
      select: { id: true, title: true, status: true, config: true },
    }),
  ]);

  const soldByShade = new Map(sales.map((row) => [row.shadeId, row._sum.unitsSold ?? 0]));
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
    priceIdr: computeShadePriceIdr(shade.product.priceIdr, shade.discountPercent),
    stockQty: shade.stockQty,
    rating: shade.product.rating,
    isHero: shade.product.isHero,
    dupeGroup: shade.product.dupeGroup,
    imageFile: shade.product.imageFile,
    isBundleable: shade.product.isBundleable,
    unitsSold: soldByShade.get(shade.id) ?? 0,
  }));

  const recommendationInput = {
    style: effectiveStyle,
    undertone,
    skintone,
    budgetIdr,
    skinLab,
    categories: activeTrend.categories,
  };
  const recommendations = buildProductRecommendations(recommendationInput, shades, rules);
  const clearance = buildClearanceBundle(recommendationInput, shades, rules, recommendations);

  const lookProfile: LookProfile = { style: effectiveStyle, undertone, skintone, budgetIdr };
  const shadesById = new Map(shades.map((shade) => [shade.shadeId, shade]));
  const promoOffers = selectActivePromosForProfile(approvedPromoRows, lookProfile, shadesById);

  const lookItems = recommendations.items.length > 0 ? recommendations.items : clearance.items;
  const lookTotal = recommendations.items.length > 0 ? recommendations.totalIdr : clearance.totalIdr;
  const look = {
    styleLabel: `${styleLabel} (${STYLE_LABELS[effectiveStyle]})`,
    profileLabel: `${FACE_SHAPE_LABELS[faceShape]} · ${UNDERTONE_LABELS[undertone]} · ${SKINTONE_LABELS[skintone]}`,
    budgetLabel: budgetIdr === null ? "Budget unlimited" : `Budget ${formatIdr(budgetIdr)}`,
    totalIdr: lookTotal,
    items: lookItems.map((item) => ({
      brand: item.brand,
      productName: item.productName,
      shadeName: item.shadeName,
      hex: item.hex,
      priceIdr: item.priceIdr,
    })),
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <PendingCartAutoAdd />

      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Rekomendasi &amp; bundle hemat</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Rekomendasi makeup sesuai profil &amp; budget
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Sistem merekomendasikan produk makeup yang paling cocok dengan gaya pilihanmu, hasil analisis wajah, dan
          budget. Special Promo hadir di bawah sebagai pilihan tambahan.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-border bg-surface px-3 py-1.5 font-medium">
            Profil: {FACE_SHAPE_LABELS[faceShape]} · {UNDERTONE_LABELS[undertone]} · {SKINTONE_LABELS[skintone]}
          </span>
          <span className="rounded-full border border-accent/40 bg-accent-soft px-3 py-1.5 font-semibold text-accent">
            Gaya AI: {styleLabel} → {STYLE_LABELS[effectiveStyle]}
          </span>
          <span className="rounded-full border border-border bg-surface px-3 py-1.5 font-medium">
            {budgetIdr === null ? "Budget unlimited" : `Budget ${formatIdr(budgetIdr)}`}
          </span>
        </div>
        <p className="mt-3 text-sm text-muted">
          {styleSummary}
          {description ? (
            <>
              {" "}
              <span className="text-foreground">
                Deskripsi kamu: &ldquo;{description}&rdquo;
              </span>
            </>
          ) : null}
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link
            href="/style"
            className="inline-flex h-9 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold hover:border-accent hover:text-accent"
          >
            Ubah Gaya &amp; Budget
          </Link>
          <Link
            href="/katalog"
            className="inline-flex h-9 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold hover:border-accent hover:text-accent"
          >
            Lihat Semua Produk
          </Link>
        </div>
      </header>

      <form
        action="/bundle"
        method="get"
        className="mt-6 rounded-2xl border border-border bg-surface p-4 sm:p-5"
      >
        <h2 className="font-semibold">Sesuaikan gaya &amp; budget</h2>
        <p className="mt-1 text-xs text-muted">
          Tulis ulang deskripsi gaya makeup (open type) dan isi budget. Kosongkan kolom budget untuk budget unlimited.
        </p>
        <input type="hidden" name="faceShape" value={faceShape} />
        <input type="hidden" name="undertone" value={undertone} />
        <input type="hidden" name="skintone" value={skintone} />
        {skinLab ? (
          <>
            <input type="hidden" name="skinL" value={String(skinLab.L)} />
            <input type="hidden" name="skinA" value={String(skinLab.a)} />
            <input type="hidden" name="skinB" value={String(skinLab.b)} />
          </>
        ) : null}
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Deskripsi gaya makeup (open type)</span>
            <input
              type="text"
              name="desc"
              maxLength={RECOMMENDATION_CONFIG.descriptionMaxLength}
              defaultValue={description}
              placeholder="Kosongkan agar AI Style Match memilih dari profil wajah"
              className="h-10 rounded-xl border border-border bg-background px-3"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Budget (Rp) — kosongkan = unlimited</span>
            <input
              type="text"
              name="budget"
              inputMode="numeric"
              pattern="[0-9]*"
              defaultValue={budgetIdr !== null ? String(budgetIdr) : ""}
              placeholder="Kosongkan = unlimited"
              className="h-10 rounded-xl border border-border bg-background px-3"
            />
          </label>
        </div>
        {/* Tombol submit tersembunyi agar Enter pada input tetap memperbarui rekomendasi. */}
        <button type="submit" tabIndex={-1} aria-hidden="true" className="sr-only">
          Terapkan
        </button>
      </form>

      <div className="mt-8">
        <RecommendationsSection recommendations={recommendations} profile={lookProfile} />
      </div>

      <ClearanceBundleSection clearance={clearance} profile={lookProfile} />

      {promoOffers.length > 0 ? <PromoSection promos={promoOffers} profile={lookProfile} /> : null}

      <div className="mt-8">
        <SaveLookButton look={look} />
      </div>

      <p className="mt-8 text-xs text-muted">
        Catatan: seluruh harga, stok, rating, dan penjualan adalah data dummy. Rekomendasi memakai aturan yang dapat
        dijelaskan (kecocokan warna kulit CIELAB untuk base, undertone, skintone, gaya/tren, rating, dan stok).
      </p>
    </div>
  );
}
