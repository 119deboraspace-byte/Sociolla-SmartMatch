import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { validateReviewLabelPayload } from "@/lib/admin-validation";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };
type FieldKey = "face_shape" | "undertone" | "skintone";

/** Beri label benar + alasan untuk kasus tinjauan (khusus BEAUTY_ADVISOR). */
export async function POST(request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["BEAUTY_ADVISOR"]);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateReviewLabelPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const scan = await prisma.scanSession.findUnique({
    where: { id },
    select: { id: true, faceShape: true, undertone: true, skintone: true, confidence: true },
  });
  if (!scan) return NextResponse.json({ error: "Sesi scan tidak ditemukan." }, { status: 404 });

  const oldLabels = { faceShape: scan.faceShape, undertone: scan.undertone, skintone: scan.skintone };
  const newLabels = {
    faceShape: parsed.data.faceShape,
    undertone: parsed.data.undertone,
    skintone: parsed.data.skintone,
  };
  const changed: Array<{ field: FieldKey; oldValue: string; newValue: string }> = [];
  if ((scan.faceShape ?? "") !== newLabels.faceShape) {
    changed.push({ field: "face_shape", oldValue: scan.faceShape ?? "", newValue: newLabels.faceShape });
  }
  if ((scan.undertone ?? "") !== newLabels.undertone) {
    changed.push({ field: "undertone", oldValue: scan.undertone ?? "", newValue: newLabels.undertone });
  }
  if ((scan.skintone ?? "") !== newLabels.skintone) {
    changed.push({ field: "skintone", oldValue: scan.skintone ?? "", newValue: newLabels.skintone });
  }

  await prisma.$transaction(async (tx) => {
    await tx.scanSession.update({
      where: { id },
      data: {
        faceShape: newLabels.faceShape,
        undertone: newLabels.undertone,
        skintone: newLabels.skintone,
        needsReview: false,
        reviewStatus: "LABELED",
      },
    });
    for (const item of changed) {
      await tx.correction.create({
        data: {
          scanId: id,
          actorId: auth.user.id,
          actorRole: auth.user.role,
          type: "ADMIN_LABEL",
          field: item.field,
          oldValue: item.oldValue,
          newValue: item.newValue,
          reason: parsed.data.reason,
        },
      });
    }
    await writeAuditLog(tx, {
      actor: auth.user,
      action: "LABEL",
      objectType: "ScanSession",
      objectId: id,
      oldValue: oldLabels,
      newValue: newLabels,
      reason: parsed.data.reason,
    });
  });

  return NextResponse.json({
    ok: true,
    scanId: id,
    reviewStatus: "LABELED",
    labels: newLabels,
    changedFields: changed.map((c) => c.field),
  });
}
