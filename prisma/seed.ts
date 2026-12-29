import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { parseProductsCsv } from "../lib/products-csv";
import { importProductGroups } from "../lib/import-products";
import { buildSalesSeed } from "../lib/sales-seed";
import { computeShadePriceIdr } from "../lib/pricing";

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

/** Email admin wajib berformat (name)@smartmatch.local. */
function requireAdminEmail(name: string): string {
  const value = requireEnv(name).trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]*@smartmatch\.local$/.test(value)) {
    throw new Error(`Variabel ${name} harus berformat (name)@smartmatch.local, contoh: merchandiser@smartmatch.local.`);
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

// Sesi scan & persetujuan ANALYTICS dummy (deterministik) untuk demo halaman promo admin.
// guestKey berawalan "seed-analytics-" agar aman dihapus/dibuat ulang saat seed dijalankan lagi.
const ANALYTICS_SEED_SEGMENTS: Array<{ undertone: string; skintone: string; sessions: number; revoked?: number }> = [
  { undertone: "warm", skintone: "medium", sessions: 12 },
  { undertone: "cool", skintone: "fair", sessions: 11 },
  { undertone: "neutral", skintone: "light", sessions: 13 },
  { undertone: "warm", skintone: "fair", sessions: 12 },
  { undertone: "cool", skintone: "medium", sessions: 14 },
  // Segmen di bawah ambang / banyak yang mencabut persetujuan (tidak boleh tampil di admin):
  { undertone: "warm", skintone: "tan", sessions: 10, revoked: 3 },
  { undertone: "cool", skintone: "tan", sessions: 9 },
  { undertone: "neutral", skintone: "deep", sessions: 8 },
];

async function seedAnalyticsDummy() {
  await prisma.consent.deleteMany({ where: { guestKey: { startsWith: "seed-analytics-" } } });
  await prisma.scanSession.deleteMany({ where: { guestKey: { startsWith: "seed-analytics-" } } });
  const faceShapes = ["oval", "round", "square", "heart", "oblong"];
  const now = Date.now();
  let sessions = 0;
  let consents = 0;
  for (const segment of ANALYTICS_SEED_SEGMENTS) {
    for (let i = 0; i < segment.sessions; i += 1) {
      const guestKey = `seed-analytics-${segment.undertone}-${segment.skintone}-${String(i + 1).padStart(2, "0")}`;
      const createdAt = new Date(now - (i + 1) * 24 * 60 * 60 * 1000 - 60 * 60 * 1000);
      const consentAt = new Date(createdAt.getTime() - 60 * 60 * 1000);
      if (segment.revoked && i < segment.revoked) {
        await prisma.consent.create({
          data: { guestKey, type: "ANALYTICS", granted: true, createdAt: consentAt },
        });
        const revokedAt = new Date(consentAt.getTime() + 1000);
        await prisma.consent.create({
          data: { guestKey, type: "ANALYTICS", granted: false, createdAt: revokedAt, revokedAt },
        });
        consents += 2;
      } else {
        await prisma.consent.create({
          data: { guestKey, type: "ANALYTICS", granted: true, createdAt: consentAt },
        });
        consents += 1;
      }
      await prisma.scanSession.create({
        data: {
          guestKey,
          faceShape: faceShapes[(i + segment.sessions) % faceShapes.length],
          undertone: segment.undertone,
          skintone: segment.skintone,
          confidence: 0.86 + (i % 5) * 0.02,
          lightFlag: false,
          needsReview: false,
          reviewStatus: "NONE",
          createdAt,
        },
      });
      sessions += 1;
    }
  }
  return { sessions, consents };
}

// Tandai produk non-hero yang kurang laku / stok besar sebagai bundle-able (default demo).
// Hanya dijalankan bila belum ada produk yang dicentang bundle-able agar tidak menimpa pilihan admin.
async function seedBundleableDefaults() {
  const existing = await prisma.product.count({ where: { isBundleable: true } });
  if (existing > 0) return { marked: 0, skipped: true };
  const [products, sales] = await Promise.all([
    prisma.product.findMany({
      select: { id: true, isHero: true, shades: { select: { id: true, stockQty: true } } },
    }),
    prisma.salesRecord.groupBy({ by: ["shadeId"], _sum: { unitsSold: true } }),
  ]);
  const soldByShade = new Map(sales.map((row) => [row.shadeId, row._sum.unitsSold ?? 0]));
  const ids: string[] = [];
  for (const product of products) {
    if (product.isHero) continue;
    const stock = product.shades.reduce((sum, shade) => sum + shade.stockQty, 0);
    if (stock <= 0) continue;
    const sold = product.shades.reduce((sum, shade) => sum + (soldByShade.get(shade.id) ?? 0), 0);
    const sellThrough = sold + stock > 0 ? sold / (sold + stock) : 0;
    if (sellThrough < 0.2 || stock >= 30) ids.push(product.id);
  }
  if (ids.length > 0) {
    await prisma.product.updateMany({ where: { id: { in: ids } }, data: { isBundleable: true } });
  }
  return { marked: ids.length, skipped: false };
}

async function main() {
  const merchandiserEmail = requireAdminEmail("MERCHANDISER_EMAIL");
  const merchandiserPassword = requireEnv("MERCHANDISER_PASSWORD");
  const advisorEmail = requireAdminEmail("BEAUTY_ADVISOR_EMAIL");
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
  const shadeRows = await prisma.shade.findMany({
    select: {
      id: true,
      productId: true,
      discountPercent: true,
      stockQty: true,
      product: { select: { priceIdr: true } },
    },
    orderBy: { id: "asc" },
  });
  const shades = shadeRows.map((shade) => ({
    id: shade.id,
    productId: shade.productId,
    priceIdr: computeShadePriceIdr(shade.product.priceIdr, shade.discountPercent),
    stockQty: shade.stockQty,
  }));
  const sales = buildSalesSeed(shades);
  await prisma.salesRecord.deleteMany();
  if (sales.length > 0) {
    await prisma.salesRecord.createMany({ data: sales });
  }

  // 4. Sesi scan + persetujuan analitik dummy untuk demo promo (agregat, tanpa foto)
  const analytics = await seedAnalyticsDummy();

  // 5. Tandai produk kurang laku / stok lama sebagai bundle-able (default demo)
  const bundleable = await seedBundleableDefaults();

  console.log("Seed selesai:");
  console.log(
    `  - Produk: ${productSummary.products} (${productSummary.dummyProducts} dummy), shade: ${productSummary.shades}`,
  );
  console.log(`  - Merchandiser: ${merchandiser.email}`);
  console.log(`  - Beauty Advisor: ${advisor.email}`);
  console.log(`  - Catatan penjualan dummy: ${sales.length} baris (30 hari)`);
  console.log(
    `  - Sesi scan analitik dummy: ${analytics.sessions} sesi, ${analytics.consents} catatan persetujuan ANALYTICS`,
  );
  console.log(
    bundleable.skipped
      ? "  - Bundle-able: dilewati (sudah ada produk bundle-able dari admin)"
      : `  - Bundle-able default: ${bundleable.marked} produk kurang laku / stok lama`,
  );
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
