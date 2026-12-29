import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { validateShadePayload } from "@/lib/admin-validation";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

/** Tambah shade pada produk (khusus Merchandiser). */
export async function POST(request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;
  const { id: productId } = await ctx.params;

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

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });

  const data = {
    productId,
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
      const created = await tx.shade.create({
        data,
        select: {
          id: true,
          productId: true,
          shadeName: true,
          hex: true,
          undertones: true,
          skintones: true,
          styleTags: true,
          discountPercent: true,
          stockQty: true,
        },
      });
      await writeAuditLog(tx, {
        actor: auth.user,
        action: "CREATE",
        objectType: "Shade",
        objectId: created.id,
        newValue: created,
      });
      return created;
    });
    return NextResponse.json({ ok: true, shade }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Shade dengan nama yang sama sudah ada di produk ini." }, { status: 409 });
    }
    throw error;
  }
}
