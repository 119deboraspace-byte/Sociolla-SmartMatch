import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getGuestKey, getOrCreateGuestKey } from "@/lib/guest";
import { prisma } from "@/lib/prisma";

async function latestAnalyticsConsent(guestKey: string | null, userId: string | null) {
  const or = [
    ...(guestKey ? [{ guestKey }] : []),
    ...(userId ? [{ userId }] : []),
  ];
  if (or.length === 0) return null;
  return prisma.consent.findFirst({
    where: { type: "ANALYTICS", OR: or },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { granted: true, createdAt: true, revokedAt: true },
  });
}

/** Status persetujuan analitik terbaru untuk perangkat/user ini (default: belum setuju). */
export async function GET() {
  const user = await getCurrentUser();
  const guestKey = await getGuestKey();
  const latest = await latestAnalyticsConsent(guestKey, user?.id ?? null);
  return NextResponse.json(
    { granted: latest?.granted === true },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Beri atau cabut persetujuan analitik (terpisah dari persetujuan scan).
 * Menolak/mencabut tidak mengurangi layanan apa pun.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 1000) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const record = body !== null && typeof body === "object" ? (body as Record<string, unknown>) : null;
  if (!record || typeof record.granted !== "boolean") {
    return NextResponse.json({ error: "Field granted harus boolean." }, { status: 400 });
  }
  const granted = record.granted;

  const user = await getCurrentUser();
  const guestKey = await getOrCreateGuestKey();
  const latest = await latestAnalyticsConsent(guestKey, user?.id ?? null);
  if (latest?.granted === granted) {
    return NextResponse.json({ granted });
  }

  const consent = await prisma.consent.create({
    data: {
      type: "ANALYTICS",
      granted,
      guestKey,
      userId: user?.id ?? null,
      revokedAt: granted ? null : new Date(),
    },
    select: { granted: true, createdAt: true },
  });
  return NextResponse.json({ granted: consent.granted }, { status: 201 });
}
