import type { PrismaClient } from "@prisma/client";
import type { ProductCsvGroup } from "./products-csv";

export type ImportSummary = {
  products: number;
  shades: number;
  dummyProducts: number;
};

/**
 * Impor idempoten: upsert produk berdasarkan (brand, name) dan shade
 * berdasarkan (productId, shadeName). Aman dijalankan berulang kali.
 */
export async function importProductGroups(
  prisma: PrismaClient,
  groups: ProductCsvGroup[],
): Promise<ImportSummary> {
  let products = 0;
  let shades = 0;
  let dummyProducts = 0;

  await prisma.$transaction(async (tx) => {
    for (const group of groups) {
      const product = await tx.product.upsert({
        where: { brand_name: { brand: group.brand, name: group.name } },
        create: {
          brand: group.brand,
          name: group.name,
          category: group.category,
          priceIdr: group.shades[0]?.priceIdr ?? 0,
          rating: group.rating,
          isHero: group.isHero,
          dupeGroup: group.dupeGroup,
          sourceUrl: group.sourceUrl,
          imageFile: group.fileGambar,
          isDummy: group.isDummy,
        },
        update: {
          category: group.category,
          priceIdr: group.shades[0]?.priceIdr ?? 0,
          rating: group.rating,
          isHero: group.isHero,
          dupeGroup: group.dupeGroup,
          sourceUrl: group.sourceUrl,
          imageFile: group.fileGambar,
          isDummy: group.isDummy,
        },
      });
      products += 1;
      if (group.isDummy) dummyProducts += 1;

      for (const shade of group.shades) {
        await tx.shade.upsert({
          where: {
            productId_shadeName: { productId: product.id, shadeName: shade.shadeName },
          },
          create: {
            productId: product.id,
            shadeName: shade.shadeName,
            hex: shade.hex,
            undertones: shade.undertones.join("|"),
            skintones: shade.skintones.join("|"),
            styleTags: shade.styleTags.join("|"),
            stockQty: shade.stockQty,
          },
          update: {
            hex: shade.hex,
            undertones: shade.undertones.join("|"),
            skintones: shade.skintones.join("|"),
            styleTags: shade.styleTags.join("|"),
            stockQty: shade.stockQty,
          },
        });
        shades += 1;
      }
    }
  }, { timeout: 60000, maxWait: 15000 });

  return { products, shades, dummyProducts };
}
