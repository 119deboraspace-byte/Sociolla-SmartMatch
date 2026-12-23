import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { writeAuditLog } from "@/lib/audit";
import { getBundleRules, saveBundleRules, validateBundleRules } from "@/lib/bundle-rules";
import { prisma } from "@/lib/prisma";

/** Aturan bundle aktif (bisa dibaca semua admin). */
export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const rules = await getBundleRules();
  return NextResponse.json({ rules }, { headers: { "Cache-Control": "no-store" } });
}

/** Ubah aturan bundle & dupe (khusus Merchandiser). */
export async function PUT(request: Request) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 8000) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const record = body !== null && typeof body === "object" ? (body as Record<string, unknown>) : null;
  if (!record) return NextResponse.json({ error: "Payload harus berupa objek JSON." }, { status: 400 });

  const parsed = validateBundleRules(record.rules);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  let reason: string | null = null;
  if (record.reason !== undefined && record.reason !== null) {
    if (typeof record.reason !== "string") {
      return NextResponse.json({ error: "Alasan harus berupa teks." }, { status: 400 });
    }
    const trimmed = record.reason.trim();
    if (trimmed.length > 300) return NextResponse.json({ error: "Alasan maksimal 300 karakter." }, { status: 400 });
    reason = trimmed.length > 0 ? trimmed : null;
  }

  const oldRules = await getBundleRules();
  await saveBundleRules(parsed.data);
  await writeAuditLog(prisma, {
    actor: auth.user,
    action: "UPDATE",
    objectType: "BundleRules",
    objectId: "bundle-rules",
    oldValue: oldRules,
    newValue: parsed.data,
    reason,
  });
  return NextResponse.json({ ok: true, rules: parsed.data });
}
