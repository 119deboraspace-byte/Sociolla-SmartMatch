import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { validateStockPayload } from "@/lib/admin-validation";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

/** Update stok cepat — diizinkan untuk BEAUTY_ADVISOR dan MERCHANDISER. */
export async function PATCH(request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 2000) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateStockPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const old = await prisma.shade.findUnique({
    where: { id },
    select: { id: true, stockQty: true, shadeName: true, product: { select: { name: true, brand: true } } },
  });
  if (!old) return NextResponse.json({ error: "Shade tidak ditemukan." }, { status: 404 });

  if (old.stockQty === parsed.data.stockQty) {
    return NextResponse.json({ ok: true, shade: { id: old.id, stockQty: old.stockQty }, unchanged: true });
  }

  await prisma.$transaction(async (tx) => {
    await tx.shade.update({ where: { id }, data: { stockQty: parsed.data.stockQty } });
    await writeAuditLog(tx, {
      actor: auth.user,
      action: "UPDATE_STOCK",
      objectType: "Shade",
      objectId: id,
      oldValue: { stockQty: old.stockQty },
      newValue: { stockQty: parsed.data.stockQty },
      reason: parsed.data.reason,
    });
  });

  return NextResponse.json({ ok: true, shade: { id, stockQty: parsed.data.stockQty } });
}
