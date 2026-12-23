import { NextResponse } from "next/server";
import { getGuestKey } from "@/lib/guest";
import { prisma } from "@/lib/prisma";
import { validateCorrectionPayload, type CorrectionField } from "@/lib/scan-payload";

/** Koreksi manual hasil scan oleh guest/customer; alasan wajib dan masuk antrean review admin. */
export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateCorrectionPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { field, newValue, reason } = parsed.data;

  const scan = await prisma.scanSession.findUnique({ where: { id } });
  if (!scan) return NextResponse.json({ error: "Sesi scan tidak ditemukan." }, { status: 404 });

  const guestKey = await getGuestKey();
  if (scan.guestKey && scan.guestKey !== guestKey) {
    return NextResponse.json({ error: "Sesi scan ini bukan milik perangkat Anda." }, { status: 403 });
  }

  const column: Record<CorrectionField, string> = {
    face_shape: "faceShape",
    undertone: "undertone",
    skintone: "skintone",
  };
  const fieldValue: Record<CorrectionField, string | null> = {
    face_shape: scan.faceShape,
    undertone: scan.undertone,
    skintone: scan.skintone,
  };
  const oldValue = fieldValue[field] ?? "";
  if (oldValue === newValue) {
    return NextResponse.json({ error: "Nilai baru sama dengan nilai sebelumnya." }, { status: 400 });
  }

  const updateData: Record<string, string | boolean> = {
    [column[field]]: newValue,
    needsReview: true,
    reviewStatus: "PENDING",
  };

  await prisma.$transaction([
    prisma.correction.create({
      data: {
        scanId: id,
        actorRole: "GUEST",
        type: "CUSTOMER_CORRECTION",
        field,
        oldValue,
        newValue,
        reason,
      },
    }),
    prisma.scanSession.update({ where: { id }, data: updateData }),
  ]);

  return NextResponse.json({
    ok: true,
    scanId: id,
    field,
    oldValue,
    newValue,
    needsReview: true,
    reviewStatus: "PENDING",
  });
}
