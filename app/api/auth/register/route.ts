import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { validateRegisterPayload } from "@/lib/auth-validation";
import { AUTH_CONFIG } from "@/lib/config";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

/** Pendaftaran mandiri khusus CUSTOMER. Peran admin hanya dibuat lewat seed. */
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
  const parsed = validateRegisterPayload(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return NextResponse.json({ error: "Email sudah terdaftar. Silakan masuk." }, { status: 409 });
  }

  try {
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: "CUSTOMER" },
      select: { id: true, name: true, email: true, role: true },
    });
    await setSessionCookie({ id: user.id, role: user.role });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Email sudah terdaftar. Silakan masuk." }, { status: 409 });
    }
    throw error;
  }
}
