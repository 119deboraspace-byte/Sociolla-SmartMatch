import { NextResponse } from "next/server";
import { FACE_CONFIG } from "@/lib/config";
import { getOrCreateGuestKey } from "@/lib/guest";
import { prisma } from "@/lib/prisma";
import { validateScanPayload } from "@/lib/scan-payload";

const MAX_BODY_BYTES = 4000;

/**
 * Simpan hasil analisis scan (HANYA hasil deteksi, confidence, flag cahaya,
 * dan sampel warna CIELAB). Foto & landmark tidak pernah diterima/di-log.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload terlalu besar. Hanya hasil analisis yang boleh dikirim." }, { status: 413 });
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateScanPayload(json);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const data = parsed.data;

  const lowConfidence = data.confidence < FACE_CONFIG.confidence.threshold;
  const needsReview = lowConfidence || data.lightFlag;
  const guestKey = await getOrCreateGuestKey();

  const scan = await prisma.scanSession.create({
    data: {
      guestKey,
      faceShape: data.faceShape,
      undertone: data.undertone,
      skintone: data.skintone,
      confidence: data.confidence,
      lightFlag: data.lightFlag,
      lightNote: data.lightNote,
      colorSamples: data.colorSamples !== null ? JSON.stringify(data.colorSamples) : null,
      needsReview,
      reviewStatus: needsReview ? "PENDING" : "NONE",
    },
    select: { id: true, needsReview: true, reviewStatus: true, createdAt: true },
  });

  return NextResponse.json(
    {
      scanId: scan.id,
      needsReview: scan.needsReview,
      reviewStatus: scan.reviewStatus,
      createdAt: scan.createdAt,
    },
    { status: 201 },
  );
}
