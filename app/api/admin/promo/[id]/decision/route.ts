import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { decidePromoProposal, PromoError } from "@/lib/promo-service";

type RouteContext = { params: Promise<{ id: string }> };

/** Setujui atau tolak usulan promo (khusus Merchandiser). */
export async function POST(request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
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

  try {
    const result = await decidePromoProposal(auth.user, id, body);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof PromoError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
