import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

/** Info user yang sedang login (null bila guest). Tidak mengembalikan hash password. */
export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json(
    { user },
    { headers: { "Cache-Control": "no-store" } },
  );
}
