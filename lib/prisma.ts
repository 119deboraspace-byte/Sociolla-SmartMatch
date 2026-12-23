import { PrismaClient } from "@prisma/client";

function createPrismaClient() {
  return new PrismaClient({
    // Bytes gambar produk hanya diambil secara eksplisit oleh route /gambar & upload admin.
    omit: { product: { imageData: true } },
  });
}

type AppPrismaClient = ReturnType<typeof createPrismaClient>;
const globalForPrisma = globalThis as unknown as { prisma?: AppPrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
