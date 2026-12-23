// Token sesi bertanda tangan HMAC-SHA256 (tanpa tabel Session di skema).
// Fungsi murni kriptografi — tidak membaca cookie/DB, aman diuji di Node.

import { createHmac, timingSafeEqual } from "node:crypto";
import { AUTH_CONFIG } from "./config";

export type SessionTokenPayload = {
  /** User id */
  sub: string;
  role: string;
  /** Waktu terbit (detik epoch) */
  iat: number;
  /** Waktu kedaluwarsa (detik epoch) */
  exp: number;
};

const MAX_TOKEN_LENGTH = 2048;

export function resolveAuthSecret(secret?: string): string {
  const value = (secret ?? process.env.AUTH_SECRET ?? "").trim();
  if (value.length < AUTH_CONFIG.minSecretLength) {
    throw new Error(
      `AUTH_SECRET wajib diisi di .env dan minimal ${AUTH_CONFIG.minSecretLength} karakter (lihat .env.example).`,
    );
  }
  return value;
}

/** Lama sesi (detik) dari env SESSION_TTL_HOURS; fallback ke default. */
export function getSessionTtlSeconds(raw: string | undefined = process.env.SESSION_TTL_HOURS): number {
  const hours = Number(raw);
  const validHours = Number.isFinite(hours) && hours > 0 ? Math.min(hours, 24 * 365) : AUTH_CONFIG.defaultSessionTtlHours;
  return Math.max(60, Math.floor(validHours * 3600));
}

function signBody(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

/** Tanda tangani payload sesi: `base64url(payload).hmac`. */
export function signSessionToken(payload: SessionTokenPayload, secret?: string): string {
  const key = resolveAuthSecret(secret);
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${signBody(body, key)}`;
}

/** Buat token sesi baru untuk user dengan masa berlaku ttlSeconds. */
export function createSessionToken(
  userId: string,
  role: string,
  ttlSeconds: number,
  options?: { nowSeconds?: number; secret?: string },
): string {
  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    sub: userId,
    role,
    iat: now,
    exp: now + Math.max(60, Math.floor(ttlSeconds)),
  };
  return signSessionToken(payload, options?.secret);
}

/** Verifikasi tanda tangan & masa berlaku token. Mengembalikan null bila tidak valid. */
export function verifySessionToken(
  token: string,
  options?: { secret?: string; nowSeconds?: number },
): SessionTokenPayload | null {
  try {
    if (!token || token.length > MAX_TOKEN_LENGTH) return null;
    const key = resolveAuthSecret(options?.secret);
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, signature] = parts;
    if (!body || !signature) return null;

    const expected = Buffer.from(signBody(body, key), "base64url");
    const actual = Buffer.from(signature, "base64url");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

    const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.sub !== "string" || record.sub.length === 0) return null;
    if (typeof record.role !== "string" || record.role.length === 0) return null;
    if (typeof record.iat !== "number" || !Number.isFinite(record.iat)) return null;
    if (typeof record.exp !== "number" || !Number.isFinite(record.exp)) return null;

    const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (record.exp <= now) return null;

    return { sub: record.sub, role: record.role, iat: record.iat, exp: record.exp };
  } catch {
    return null;
  }
}
