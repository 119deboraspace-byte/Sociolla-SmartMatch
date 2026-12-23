import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

/** Hapus cookie sesi (logout). */
export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
