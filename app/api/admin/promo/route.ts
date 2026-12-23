import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { createPromoProposal, PromoError } from "@/lib/promo-service";

/** Buat usulan bundle promo untuk produk kurang laku (khusus Merchandiser). */
export async function POST(request: Request) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }

  try {
    const proposal = await createPromoProposal(auth.user, body);
    return NextResponse.json({ ok: true, proposal }, { status: 201 });
  } catch (error) {
    if (error instanceof PromoError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
