import { cookies } from "next/headers";

/** Cookie anonim untuk mengelompokkan sesi guest (bukan identitas pribadi). */
export const GUEST_COOKIE = "sm_guest";
const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 180;
const GUEST_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getGuestKey(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(GUEST_COOKIE)?.value;
  return value && GUEST_KEY_PATTERN.test(value) ? value : null;
}

/** Ambil guest key dari cookie httpOnly; buat baru bila belum ada. Hanya untuk Route Handler / Server Action. */
export async function getOrCreateGuestKey(): Promise<string> {
  const store = await cookies();
  const existing = store.get(GUEST_COOKIE)?.value;
  if (existing && GUEST_KEY_PATTERN.test(existing)) return existing;
  const key = crypto.randomUUID();
  store.set(GUEST_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: GUEST_COOKIE_MAX_AGE,
  });
  return key;
}
