import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { validateShadePayload } from "@/lib/admin-validation";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const SHADE_SELECT = {
  id: true,
  productId: true,
  shadeName: true,
  hex: true,
  undertones: true,
  skintones: true,
  styleTags: true,
  discountPercent: true,
  stockQty: true,
} as const;

/** Ubah shade: nama, hex, kategori, harga, stok (khusus Merchandiser). */
export async function PATCH(request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 8000) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateShadePayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const old = await prisma.shade.findUnique({ where: { id }, select: SHADE_SELECT });
  if (!old) return NextResponse.json({ error: "Shade tidak ditemukan." }, { status: 404 });

  const data = {
    shadeName: parsed.data.shadeName,
    hex: parsed.data.hex,
    undertones: parsed.data.undertones.join("|"),
    skintones: parsed.data.skintones.join("|"),
    styleTags: parsed.data.styleTags.join("|"),
    discountPercent: parsed.data.discountPercent,
    stockQty: parsed.data.stockQty,
  };

  try {
    const shade = await prisma.$transaction(async (tx) => {
      const updated = await tx.shade.update({ where: { id }, data, select: SHADE_SELECT });
      await writeAuditLog(tx, {
        actor: auth.user,
        action: "UPDATE",
        objectType: "Shade",
        objectId: id,
        oldValue: old,
        newValue: updated,
      });
      return updated;
    });
    return NextResponse.json({ ok: true, shade });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Shade dengan nama yang sama sudah ada di produk ini." }, { status: 409 });
    }
    throw error;
  }
}

/** Hapus shade (khusus Merchandiser). Ditolak bila masih dipakai bundle/keranjang. */
export async function DELETE(_request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const old = await prisma.shade.findUnique({ where: { id }, select: SHADE_SELECT });
  if (!old) return NextResponse.json({ error: "Shade tidak ditemukan." }, { status: 404 });

  const [bundleRefs, cartRefs] = await Promise.all([
    prisma.bundleItem.count({ where: { shadeId: id } }),
    prisma.cartItem.count({ where: { shadeId: id } }),
  ]);
  if (bundleRefs > 0 || cartRefs > 0) {
    return NextResponse.json(
      { error: "Shade masih dipakai di bundle atau keranjang dan tidak dapat dihapus." },
      { status: 409 },
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.shade.delete({ where: { id } });
      await writeAuditLog(tx, {
        actor: auth.user,
        action: "DELETE",
        objectType: "Shade",
        objectId: id,
        oldValue: old,
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json(
        { error: "Shade masih dipakai di bundle atau keranjang dan tidak dapat dihapus." },
        { status: 409 },
      );
    }
    throw error;
  }
}
