import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { validateLoginPayload } from "@/lib/auth-validation";
import { AUTH_CONFIG } from "@/lib/config";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

/** Login customer (email + password). Akun admin memakai halaman login admin terpisah. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > AUTH_CONFIG.maxBodyBytes) {
    return NextResponse.json({ error: "Payload terlalu besar." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid." }, { status: 400 });
  }
  const parsed = validateLoginPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true, passwordHash: true },
  });
  const valid = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !valid) {
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }
  if (user.role !== "CUSTOMER") {
    return NextResponse.json(
      { error: "Akun admin harus masuk melalui halaman login admin." },
      { status: 403 },
    );
  }

  await setSessionCookie({ id: user.id, role: user.role });
  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}
