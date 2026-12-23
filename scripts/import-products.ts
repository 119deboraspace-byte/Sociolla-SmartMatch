import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { parseProductsCsv } from "../lib/products-csv";
import { importProductGroups } from "../lib/import-products";

async function main() {
  const file = process.argv[2] ?? resolve(process.cwd(), "data/products.csv");
  const content = readFileSync(file, "utf8");
  const groups = parseProductsCsv(content);

  const prisma = new PrismaClient();
  try {
    const summary = await importProductGroups(prisma, groups);
    console.log(
      `Impor selesai: ${summary.products} produk (${summary.dummyProducts} dummy), ${summary.shades} shade dari ${file}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
