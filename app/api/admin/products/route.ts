import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { validateProductPayload } from "@/lib/admin-validation";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const MAX_BODY_BYTES = 8000;

/** Tambah produk katalog (khusus Merchandiser). */
export async function POST(request: Request) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateProductPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const existing = await prisma.product.findUnique({
    where: { brand_name: { brand: parsed.data.brand, name: parsed.data.name } },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: "Produk dengan brand & nama yang sama sudah ada." }, { status: 409 });
  }

  try {
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: { ...parsed.data, isDummy: true },
        select: {
          id: true,
          brand: true,
          name: true,
          category: true,
          priceIdr: true,
          rating: true,
          isHero: true,
          isBundleable: true,
          dupeGroup: true,
        },
      });
      await writeAuditLog(tx, {
        actor: auth.user,
        action: "CREATE",
        objectType: "Product",
        objectId: created.id,
        newValue: created,
      });
      return created;
    });
    return NextResponse.json({ ok: true, product }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Produk dengan brand & nama yang sama sudah ada." }, { status: 409 });
    }
    throw error;
  }
}
