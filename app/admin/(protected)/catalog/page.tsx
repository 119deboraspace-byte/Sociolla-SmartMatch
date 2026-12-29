import type { Metadata } from "next";
import { connection } from "next/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { getBundleRules } from "@/lib/bundle-rules";
import { prisma } from "@/lib/prisma";
import { CatalogClient, type ProductDto } from "./CatalogClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Katalog — Admin Smart-Match",
};

function splitList(value: string): string[] {
  return value
    .split("|")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export default async function AdminCatalogPage() {
  await connection();
  const user = await requireAdminPage("/admin/catalog");
  const [products, rules] = await Promise.all([
    prisma.product.findMany({
      orderBy: [{ brand: "asc" }, { name: "asc" }],
      include: { shades: { orderBy: [{ shadeName: "asc" }] } },
    }),
    getBundleRules(),
  ]);

  const productDtos: ProductDto[] = products.map((product) => ({
    id: product.id,
    brand: product.brand,
    name: product.name,
    category: product.category,
    priceIdr: product.priceIdr,
    rating: product.rating,
    isHero: product.isHero,
    isBundleable: product.isBundleable,
    dupeGroup: product.dupeGroup,
    imageFile: product.imageFile,
    imageVersion: product.updatedAt.getTime(),
    shades: product.shades.map((shade) => ({
      id: shade.id,
      shadeName: shade.shadeName,
      hex: shade.hex,
      undertones: splitList(shade.undertones),
      skintones: splitList(shade.skintones),
      styleTags: splitList(shade.styleTags),
      discountPercent: shade.discountPercent,
      stockQty: shade.stockQty,
    })),
  }));

  return (
    <div>
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Katalog</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Kelola produk, shade &amp; aturan</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Semua produk, harga, dan stok pada prototipe ini adalah data dummy. Perubahan disimpan ke database lokal dan
          dicatat ke audit log.
        </p>
      </header>
      <div className="mt-6">
        <CatalogClient role={user.role} products={productDtos} rules={rules} />
      </div>
    </div>
  );
}
