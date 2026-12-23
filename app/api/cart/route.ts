import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCartView } from "@/lib/cart-service";
import { canUseCart } from "@/lib/roles";

/** Isi keranjang user customer yang sedang login. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }
  if (!canUseCart(user.role)) {
    return NextResponse.json({ error: "Keranjang hanya untuk akun customer." }, { status: 403 });
  }
  const cart = await getCartView(user.id);
  return NextResponse.json({ cart }, { headers: { "Cache-Control": "no-store" } });
}
