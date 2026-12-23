import { NextResponse } from "next/server";
import { getOrCreateGuestKey } from "@/lib/guest";
import { prisma } from "@/lib/prisma";

const CONSENT_TYPES = ["PRIVACY_SCAN", "ANALYTICS"] as const;

/** Catat persetujuan guest (tanpa data pribadi; hanya guestKey anonim httpOnly). */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const record = body !== null && typeof body === "object" ? (body as Record<string, unknown>) : null;
  const type = record?.type;
  if (typeof type !== "string" || !(CONSENT_TYPES as readonly string[]).includes(type)) {
    return NextResponse.json({ error: "Jenis persetujuan tidak dikenal." }, { status: 400 });
  }
  const granted = record?.granted === true;

  const guestKey = await getOrCreateGuestKey();
  const consent = await prisma.consent.create({
    data: { guestKey, type, granted },
    select: { id: true, type: true, granted: true, createdAt: true },
  });
  return NextResponse.json(consent, { status: 201 });
}
