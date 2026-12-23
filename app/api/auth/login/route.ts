import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { setSessionCookie } from "@/lib/auth";
import { isAdminEmail, validateLoginPayload } from "@/lib/auth-validation";
import { AUTH_CONFIG } from "@/lib/config";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { isAdminRole } from "@/lib/roles";

/**
 * Login terpadu (satu halaman /login):
 * - Email berdomain @smartmatch.local → otomatis dianggap akun admin;
 *   jika password benar & role admin → cookie sesi + redirect ke /admin/dashboard.
 * - Email lain → login customer biasa.
 */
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
  const adminDomain = isAdminEmail(email);

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true, passwordHash: true },
  });
  const valid = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !valid) {
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }

  const publicUser = { id: user.id, name: user.name, email: user.email, role: user.role };

  if (adminDomain) {
    if (!isAdminRole(user.role)) {
      return NextResponse.json(
        { error: "Email @smartmatch.local hanya untuk akun admin." },
        { status: 403 },
      );
    }
    await setSessionCookie({ id: user.id, role: user.role });
    await writeAuditLog(prisma, {
      actor: publicUser,
      action: "LOGIN",
      objectType: "User",
      objectId: user.id,
      newValue: { role: user.role },
    });
    return NextResponse.json({ user: publicUser, redirectTo: "/admin/dashboard" });
  }

  if (user.role !== "CUSTOMER") {
    return NextResponse.json(
      { error: "Akun admin harus masuk menggunakan email @smartmatch.local." },
      { status: 403 },
    );
  }

  await setSessionCookie({ id: user.id, role: user.role });
  return NextResponse.json({ user: publicUser, redirectTo: null });
}
