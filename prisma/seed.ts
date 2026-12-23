import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { parseProductsCsv } from "../lib/products-csv";
import { importProductGroups } from "../lib/import-products";
import { buildSalesSeed } from "../lib/sales-seed";

const prisma = new PrismaClient();

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Variabel lingkungan ${name} wajib diisi di .env (lihat .env.example) untuk menjalankan seed.`,
    );
  }
  return value;
}

async function seedAdmin(email: string, password: string, name: string, role: string) {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), name, passwordHash, role },
    update: { name, passwordHash, role },
  });
  return user;
}

async function main() {
  const merchandiserEmail = requireEnv("MERCHANDISER_EMAIL");
  const merchandiserPassword = requireEnv("MERCHANDISER_PASSWORD");
  const advisorEmail = requireEnv("BEAUTY_ADVISOR_EMAIL");
  const advisorPassword = requireEnv("BEAUTY_ADVISOR_PASSWORD");

  // 1. Produk dummy dari data/products.csv (impor idempoten)
  const csvPath = resolve(process.cwd(), "data/products.csv");
  const groups = parseProductsCsv(readFileSync(csvPath, "utf8"));
  const productSummary = await importProductGroups(prisma, groups);

  // 2. Akun admin dari .env (tidak ada pendaftaran mandiri admin)
  const merchandiser = await seedAdmin(
    merchandiserEmail,
    merchandiserPassword,
    "Admin Merchandiser",
    "MERCHANDISER",
  );
  const advisor = await seedAdmin(
    advisorEmail,
    advisorPassword,
    "Beauty Advisor",
    "BEAUTY_ADVISOR",
  );

  // 3. Data penjualan dummy 30 hari terakhir (deterministik)
  const shades = await prisma.shade.findMany({
    select: { id: true, productId: true, priceIdr: true, stockQty: true },
    orderBy: { id: "asc" },
  });
  const sales = buildSalesSeed(shades);
  await prisma.salesRecord.deleteMany();
  if (sales.length > 0) {
    await prisma.salesRecord.createMany({ data: sales });
  }

  console.log("Seed selesai:");
  console.log(
    `  - Produk: ${productSummary.products} (${productSummary.dummyProducts} dummy), shade: ${productSummary.shades}`,
  );
  console.log(`  - Merchandiser: ${merchandiser.email}`);
  console.log(`  - Beauty Advisor: ${advisor.email}`);
  console.log(`  - Catatan penjualan dummy: ${sales.length} baris (30 hari)`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
