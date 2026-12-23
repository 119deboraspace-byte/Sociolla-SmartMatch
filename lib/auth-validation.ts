// Validasi payload auth & helper redirect aman. Fungsi murni (tanpa DB/cookie).

import { AUTH_CONFIG } from "./config";

export type AuthValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Domain email khusus akun admin (name@smartmatch.local). */
export const ADMIN_EMAIL_DOMAIN = "@smartmatch.local";

export function isAdminEmail(email: string): boolean {
  return normalizeEmail(email).endsWith(ADMIN_EMAIL_DOMAIN);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export type RegisterPayload = { name: string; email: string; password: string };

/** Validasi pendaftaran customer baru. Peran selalu CUSTOMER (diatur server, bukan dari payload). */
export function validateRegisterPayload(value: unknown): AuthValidationResult<RegisterPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };

  if (typeof record.name !== "string") return { ok: false, error: "Nama wajib diisi." };
  const name = record.name.trim().replace(/\s+/g, " ");
  if (name.length < AUTH_CONFIG.nameMinLength) {
    return { ok: false, error: `Nama minimal ${AUTH_CONFIG.nameMinLength} karakter.` };
  }
  if (name.length > AUTH_CONFIG.nameMaxLength) {
    return { ok: false, error: `Nama maksimal ${AUTH_CONFIG.nameMaxLength} karakter.` };
  }

  if (typeof record.email !== "string") return { ok: false, error: "Email wajib diisi." };
  const email = normalizeEmail(record.email);
  if (email.length > AUTH_CONFIG.emailMaxLength || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }
  if (isAdminEmail(email)) {
    return { ok: false, error: "Domain @smartmatch.local khusus akun admin dan tidak dapat didaftarkan." };
  }

  if (typeof record.password !== "string") return { ok: false, error: "Password wajib diisi." };
  if (record.password.length < AUTH_CONFIG.passwordMinLength) {
    return { ok: false, error: `Password minimal ${AUTH_CONFIG.passwordMinLength} karakter.` };
  }
  if (record.password.length > AUTH_CONFIG.passwordMaxLength) {
    return { ok: false, error: `Password maksimal ${AUTH_CONFIG.passwordMaxLength} karakter.` };
  }

  return { ok: true, data: { name, email, password: record.password } };
}

export type LoginPayload = { email: string; password: string };

/** Validasi payload login. Pesan error sengaja generik agar tidak membocorkan data akun. */
export function validateLoginPayload(value: unknown): AuthValidationResult<LoginPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };
  if (typeof record.email !== "string" || typeof record.password !== "string") {
    return { ok: false, error: "Email dan password wajib diisi." };
  }
  const email = normalizeEmail(record.email);
  if (email.length === 0 || email.length > AUTH_CONFIG.emailMaxLength || record.password.length === 0) {
    return { ok: false, error: "Email dan password wajib diisi." };
  }
  if (record.password.length > AUTH_CONFIG.passwordMaxLength) {
    return { ok: false, error: "Email atau password salah." };
  }
  return { ok: true, data: { email, password: record.password } };
}

/**
 * Hanya izinkan redirect internal (path relatif diawali "/").
 * Mencegah open redirect: "//evil.com", "/\evil.com", "https://evil.com", karakter kontrol.
 */
export function sanitizeNextPath(value: string | null | undefined): string {
  if (typeof value !== "string") return "/";
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 512) return "/";
  if (!trimmed.startsWith("/")) return "/";
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return "/";
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return "/";
  return trimmed;
}

/** Redirect aman khusus admin: hanya path di bawah /admin (default /admin/dashboard). */
export function sanitizeAdminNextPath(value: string | null | undefined): string {
  const next = sanitizeNextPath(value);
  if (!next.startsWith("/admin/") || next.startsWith("/admin/login")) return "/admin/dashboard";
  return next;
}
