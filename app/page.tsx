import Link from "next/link";
import { connection } from "next/server";
import { PendingCartAutoAdd } from "@/app/bundle/PendingCartAutoAdd";
import { formatIdr } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { buildSingleItemCartPayload, pickDefaultCartShade } from "@/lib/product-cart";
import { HeroCarousel } from "./HeroCarousel";
import { HomeActions } from "./HomeActions";
import { ProductCartButton } from "./ProductCartButton";
import { ProductThumb } from "./ProductThumb";

// Beranda membaca katalog (harga & shade) dari database per request.
export const instant = false;

const featuredProductNames = [
  "Neo Cushion The Glow",
  "Mask Fit Red Cushion 18g",
  "Superstay Vinyl Ink",
  "Forever Dew Lip Tint",
  "Be Velvet Cover Cushion",
];

const steps = [
  {
    title: "Scan di perangkat",
    body: "Kamera, unggah foto, preset contoh, atau input manual — diproses di browser, tanpa foto terkirim ke server.",
  },
  {
    title: "Quality gate & hasil",
    body: "Tepat satu wajah, kecerahan, color cast, dan blur diperiksa. Bentuk wajah, skintone, dan estimasi undertone (k-NN) tampil dengan confidence.",
  },
  {
    title: "Gaya terbuka & budget",
    body: "Koreksi hasil bila perlu, tulis gaya makeup impianmu (open type) — AI Style Match menyarankan tren yang cocok dengan profil wajah. Budget boleh kosong untuk unlimited.",
  },
  {
    title: "Rekomendasi & keranjang",
    body: "Rekomendasi produk per kategori (base, bedak/powder, lip, eyeshadow, blush) plus bundle hemat opsional dari produk stok lama. Add to Cart lalu masuk/daftar sebagai customer untuk keranjang.",
  },
];

export default async function HomePage() {
  await connection();
  const featuredRows = await prisma.product.findMany({
    where: { name: { in: featuredProductNames } },
    include: {
      shades: {
        orderBy: [{ priceIdr: "asc" }, { shadeName: "asc" }],
        select: { id: true, shadeName: true, priceIdr: true, stockQty: true },
      },
    },
  });
  const featuredProducts = featuredProductNames
    .map((name) => featuredRows.find((row) => row.name === name))
    .filter((row): row is (typeof featuredRows)[number] => row !== undefined)
    .map((product) => {
      const defaultShade = pickDefaultCartShade(product.shades);
      return {
        brand: product.brand,
        name: product.name,
        imageFile: product.imageFile,
        priceFrom: product.shades[0]?.priceIdr ?? 0,
        shadeNames: product.shades.map((shade) => shade.shadeName),
        defaultShadeName: defaultShade?.shadeName ?? null,
        cartPayload: defaultShade
          ? buildSingleItemCartPayload({ category: product.category, shadeId: defaultShade.id })
          : null,
      };
    });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <PendingCartAutoAdd />
      <HeroCarousel />

      <section className="mt-8 max-w-3xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
          Sociolla Smart-Match · Scan &amp; Rekomendasi
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="text-foreground">Make-Up yang cocok, </span>
          <span className="text-accent">sesuai diri kamu.</span>
        </h1>
        <p className="mt-3 text-base text-muted">
          Smart-Match menganalisis wajah di perangkat kamu untuk memperkirakan fitur wajah, undertone, dan
          skintone, lalu memberikan rekomendasi Make-Up look terbaik kamu dan produk yang cocok untuk gayamu.
          Rekomendasi penuh dalam satu unggahan.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full border border-border bg-surface px-3 py-1.5 text-foreground">Scan di browser</span>
          <span className="rounded-full border border-border bg-surface px-3 py-1.5 text-foreground">Privasi terjaga</span>
          <span className="rounded-full border border-border bg-surface px-3 py-1.5 text-foreground">Smart Budget Bundle</span>
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Alur aplikasi">
        {steps.map((step, index) => (
          <article
            key={step.title}
            className="rounded-2xl border border-border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_16px_35px_-24px_rgba(233,30,120,0.5)]"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">
              0{index + 1}
            </span>
            <h2 className="mt-3 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted">{step.body}</p>
          </article>
        ))}
      </section>

      <section className="mt-10" aria-labelledby="featured-products-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Katalog dummy</p>
            <h2 id="featured-products-heading" className="mt-1 text-xl font-bold">
              Sekilas produk pilihan
            </h2>
          </div>
          <div className="flex flex-wrap gap-4 text-sm font-semibold text-accent">
            <Link href="/katalog" className="underline underline-offset-4">
              Lihat semua produk &amp; shade
            </Link>
            <Link href="/bundle" className="underline underline-offset-4">
              Lihat rekomendasi makeup
            </Link>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {featuredProducts.map((product) => (
            <article
              key={product.name}
              className="flex h-full flex-col rounded-2xl border border-border bg-surface p-3 transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_16px_35px_-24px_rgba(233,30,120,0.5)]"
            >
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-white">
                <ProductThumb productName={product.name} imageFile={product.imageFile} size="lg" fill />
              </div>
              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-accent">{product.brand}</p>
              <p className="mt-0.5 text-sm font-semibold leading-snug">{product.name}</p>
              <p className="mt-1 text-sm font-bold text-accent">{formatIdr(product.priceFrom)}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted" title={product.shadeNames.join(", ")}>
                Shade: {product.shadeNames.slice(0, 3).join(", ")}
                {product.shadeNames.length > 3 ? ` +${product.shadeNames.length - 3} lainnya` : ""}
              </p>
              <div className="mt-auto flex justify-end pt-3">
                <ProductCartButton
                  payload={product.cartPayload}
                  itemLabel={`${product.brand} ${product.name}`}
                  shadeName={product.defaultShadeName}
                />
              </div>
            </article>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Gambar produk diambil dari folder <code>gambar/</code>. Jika file belum tersedia, placeholder otomatis
          ditampilkan.
        </p>
      </section>

      <div className="mt-10">
        <HomeActions />
      </div>

      <section className="mt-6 rounded-2xl border border-border p-5 sm:p-6">
        <h2 className="font-semibold">Sudah punya hasil scan?</h2>
        <p className="mt-1 text-sm text-muted">
          Lanjut langsung ke pemilihan gaya terbuka &amp; budget, lalu lihat rekomendasi makeup yang cocok dengan profil
          dan hasil analisis wajah.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/style"
            className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Pilih gaya &amp; budget
          </Link>
          <Link
            href="/bundle"
            id="status"
            className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-foreground/40"
          >
            Coba Rekomendasi Makeup
          </Link>
        </div>
      </section>
    </div>
  );
}
