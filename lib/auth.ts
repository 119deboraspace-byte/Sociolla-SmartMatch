// Autentikasi server: hash password (bcryptjs), session cookie httpOnly,
// dan pembacaan user aktif dari database. Hanya dipakai server.

import { cookies } from "next/headers";
import { AUTH_CONFIG } from "./config";
import { createSessionToken, getSessionTtlSeconds, verifySessionToken } from "./auth-token";
import { prisma } from "./prisma";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

/** Set cookie sesi httpOnly berisi token HMAC bertanda tangan. */
export async function setSessionCookie(user: { id: string; role: string }): Promise<void> {
  const ttlSeconds = getSessionTtlSeconds();
  const token = createSessionToken(user.id, user.role, ttlSeconds);
  const store = await cookies();
  store.set(AUTH_CONFIG.sessionCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: ttlSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(AUTH_CONFIG.sessionCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Baca user yang sedang login dari cookie sesi, lalu verifikasi ke database.
 * Peran selalu diambil dari database (bukan hanya dari token).
 */
export async function getCurrentUser(): Promise<PublicUser | null> {
  try {
    const store = await cookies();
    const token = store.get(AUTH_CONFIG.sessionCookieName)?.value;
    if (!token) return null;
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, role: true },
    });
    return user ?? null;
  } catch {
    return null;
  }
}
