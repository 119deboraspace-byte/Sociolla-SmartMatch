import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { validateCartAddPayload } from "@/lib/cart-payload";
import { addBundleToCart, CartError } from "@/lib/cart-service";
import { canUseCart } from "@/lib/roles";

const MAX_BODY_BYTES = 8000;

/** Add to Cart: hanya member CUSTOMER. Guest mendapat 401 lalu diarahkan ke /login. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk atau daftar terlebih dahulu untuk menambahkan ke keranjang." },
      { status: 401 },
    );
  }
  if (!canUseCart(user.role)) {
    return NextResponse.json({ error: "Hanya akun customer yang dapat menambah ke keranjang." }, { status: 403 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateCartAddPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const { bundleId, cart } = await addBundleToCart(user.id, parsed.data);
    return NextResponse.json({ ok: true, bundleId, cart }, { status: 201 });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
