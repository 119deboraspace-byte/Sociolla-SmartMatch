import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { validateProductPayload } from "@/lib/admin-validation";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const MAX_BODY_BYTES = 8000;
type RouteContext = { params: Promise<{ id: string }> };

/** Ubah produk katalog (khusus Merchandiser). */
export async function PATCH(request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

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

  const old = await prisma.product.findUnique({
    where: { id },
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
  if (!old) return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });

  try {
    const product = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: parsed.data,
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
        action: "UPDATE",
        objectType: "Product",
        objectId: id,
        oldValue: old,
        newValue: updated,
      });
      return updated;
    });
    return NextResponse.json({ ok: true, product });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Produk dengan brand & nama yang sama sudah ada." }, { status: 409 });
    }
    throw error;
  }
}

/** Hapus produk (khusus Merchandiser). Ditolak bila masih dipakai bundle/keranjang. */
export async function DELETE(_request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const old = await prisma.product.findUnique({
    where: { id },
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
      shades: { select: { id: true, shadeName: true, stockQty: true, discountPercent: true } },
    },
  });
  if (!old) return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });

  const [bundleRefs, cartRefs] = await Promise.all([
    prisma.bundleItem.count({ where: { productId: id } }),
    prisma.cartItem.count({ where: { productId: id } }),
  ]);
  if (bundleRefs > 0 || cartRefs > 0) {
    return NextResponse.json(
      { error: "Produk masih dipakai di bundle atau keranjang dan tidak dapat dihapus." },
      { status: 409 },
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.delete({ where: { id } });
      await writeAuditLog(tx, {
        actor: auth.user,
        action: "DELETE",
        objectType: "Product",
        objectId: id,
        oldValue: old,
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json(
        { error: "Produk masih dipakai di bundle atau keranjang dan tidak dapat dihapus." },
        { status: 409 },
      );
    }
    throw error;
  }
}
