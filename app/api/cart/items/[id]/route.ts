import { NextResponse } from "next/server";
import { getCurrentUser, type PublicUser } from "@/lib/auth";
import { validateQuantity } from "@/lib/cart-payload";
import { CartError, removeCartItem, updateCartItemQuantity } from "@/lib/cart-service";
import { canUseCart } from "@/lib/roles";

type RouteContext = { params: Promise<{ id: string }> };

async function requireCustomer(): Promise<{ user: PublicUser } | { response: NextResponse }> {
  const user = await getCurrentUser();
  if (!user) {
    return { response: NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 }) };
  }
  if (!canUseCart(user.role)) {
    return { response: NextResponse.json({ error: "Keranjang hanya untuk akun customer." }, { status: 403 }) };
  }
  return { user };
}

/** Ubah jumlah item keranjang (hanya pemilik item). */
export async function PATCH(request: Request, ctx: RouteContext) {
  const auth = await requireCustomer();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 1000) return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateQuantity(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const cart = await updateCartItemQuantity(auth.user.id, id, parsed.quantity);
    return NextResponse.json({ ok: true, cart });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

/** Hapus item keranjang (hanya pemilik item). */
export async function DELETE(_request: Request, ctx: RouteContext) {
  const auth = await requireCustomer();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  try {
    const cart = await removeCartItem(auth.user.id, id);
    return NextResponse.json({ ok: true, cart });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
