import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  getSessionTtlSeconds,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth-token";
import {
  isAdminEmail,
  normalizeEmail,
  sanitizeNextPath,
  validateLoginPayload,
  validateRegisterPayload,
} from "@/lib/auth-validation";
import { AUTH_CONFIG } from "@/lib/config";
import { hashPassword, verifyPassword } from "@/lib/password";
import { canAccessAdmin, canUseCart, isAdminRole } from "@/lib/roles";

const SECRET = "test-secret-yang-panjangnya-lebih-dari-32-karakter-123456";

describe("token sesi HMAC", () => {
  it("sign & verify roundtrip", () => {
    const token = createSessionToken("user-1", "CUSTOMER", 3600, {
      nowSeconds: 1_000_000,
      secret: SECRET,
    });
    const payload = verifySessionToken(token, { secret: SECRET, nowSeconds: 1_000_100 });
    expect(payload).toEqual({ sub: "user-1", role: "CUSTOMER", iat: 1_000_000, exp: 1_003_600 });
  });

  it("menolak token kedaluwarsa", () => {
    const token = createSessionToken("user-1", "CUSTOMER", 60, { nowSeconds: 1000, secret: SECRET });
    expect(verifySessionToken(token, { secret: SECRET, nowSeconds: 1061 })).toBeNull();
  });

  it("menolak tanda tangan salah, payload diubah, atau rahasia berbeda", () => {
    const token = createSessionToken("user-1", "CUSTOMER", 3600, { nowSeconds: 1000, secret: SECRET });
    const [body, signature] = token.split(".");
    const tamperedBody = Buffer.from(
      JSON.stringify({ sub: "admin", role: "MERCHANDISER", iat: 1000, exp: 9_999_999 }),
      "utf8",
    ).toString("base64url");
    expect(verifySessionToken(`${tamperedBody}.${signature}`, { secret: SECRET, nowSeconds: 1001 })).toBeNull();
    expect(verifySessionToken(`${body}.${signature.slice(0, -2)}AA`, { secret: SECRET, nowSeconds: 1001 })).toBeNull();
    expect(
      verifySessionToken(token, { secret: "rahasia-lain-yang-juga-panjangnya-lebih-dari-32-karakter", nowSeconds: 1001 }),
    ).toBeNull();
    expect(verifySessionToken("bukan-token", { secret: SECRET, nowSeconds: 1001 })).toBeNull();
    expect(verifySessionToken("", { secret: SECRET, nowSeconds: 1001 })).toBeNull();
  });

  it("signSessionToken menolak payload yang tidak lengkap saat verify", () => {
    const token = signSessionToken({ sub: "", role: "CUSTOMER", iat: 1, exp: 9_999_999 }, SECRET);
    expect(verifySessionToken(token, { secret: SECRET, nowSeconds: 2 })).toBeNull();
  });

  it("TTL sesi dari env dengan fallback default", () => {
    expect(getSessionTtlSeconds("2")).toBe(7200);
    expect(getSessionTtlSeconds(undefined)).toBe(AUTH_CONFIG.defaultSessionTtlHours * 3600);
    expect(getSessionTtlSeconds("bukan-angka")).toBe(AUTH_CONFIG.defaultSessionTtlHours * 3600);
    expect(getSessionTtlSeconds("-5")).toBe(AUTH_CONFIG.defaultSessionTtlHours * 3600);
  });
});

describe("validasi register & login", () => {
  it("menerima payload register valid dan menormalkan nama/email", () => {
    const result = validateRegisterPayload({
      name: "  Siti   Aminah ",
      email: "  Siti@Example.COM ",
      password: "rahasia123",
      role: "MERCHANDISER",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({ name: "Siti Aminah", email: "siti@example.com", password: "rahasia123" });
      expect("role" in result.data).toBe(false);
    }
  });

  it("menolak register dengan email, nama, atau password tidak valid", () => {
    expect(validateRegisterPayload(null).ok).toBe(false);
    expect(validateRegisterPayload({ name: "A", email: "a@b.co", password: "rahasia123" }).ok).toBe(false);
    expect(validateRegisterPayload({ name: "Siti", email: "bukan-email", password: "rahasia123" }).ok).toBe(false);
    expect(validateRegisterPayload({ name: "Siti", email: "a@b.co", password: "pendek" }).ok).toBe(false);
    expect(
      validateRegisterPayload({ name: "Siti", email: "a@b.co", password: "x".repeat(AUTH_CONFIG.passwordMaxLength + 1) })
        .ok,
    ).toBe(false);
  });

  it("mengenali domain admin @smartmatch.local dan menolak pendaftaran domain tersebut", () => {
    expect(isAdminEmail("Merchandiser@SmartMatch.local")).toBe(true);
    expect(isAdminEmail("merchandiser@smartmatch.local ")).toBe(true);
    expect(isAdminEmail("customer@example.com")).toBe(false);
    expect(isAdminEmail("admin@smartmatch.local.evil.com")).toBe(false);
    const result = validateRegisterPayload({
      name: "Admin Palsu",
      email: "admin@smartmatch.local",
      password: "rahasia123",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/admin/i);
  });

  it("validasi login memberi pesan generik untuk input kosong", () => {
    expect(validateLoginPayload({ email: "", password: "x" }).ok).toBe(false);
    expect(validateLoginPayload({ email: "a@b.co", password: "" }).ok).toBe(false);
    expect(validateLoginPayload({ email: " A@B.CO ", password: "rahasia123" })).toEqual({
      ok: true,
      data: { email: "a@b.co", password: "rahasia123" },
    });
    expect(normalizeEmail(" A@B.CO ")).toBe("a@b.co");
  });
});

describe("sanitizeNextPath (cegah open redirect)", () => {
  it("mengizinkan path internal", () => {
    expect(sanitizeNextPath("/bundle?style=natural&budget=700000")).toBe("/bundle?style=natural&budget=700000");
    expect(sanitizeNextPath("/cart")).toBe("/cart");
  });

  it("menolak URL eksternal dan trik protocol-relative", () => {
    expect(sanitizeNextPath("https://evil.example")).toBe("/");
    expect(sanitizeNextPath("//evil.example/path")).toBe("/");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/");
    expect(sanitizeNextPath("/ca\nrt")).toBe("/");
    expect(sanitizeNextPath(" /cart ")).toBe("/cart");
    expect(sanitizeNextPath("")).toBe("/");
    expect(sanitizeNextPath(null)).toBe("/");
    expect(sanitizeNextPath(undefined)).toBe("/");
    expect(sanitizeNextPath("/" + "a".repeat(600))).toBe("/");
  });
});

describe("RBAC peran", () => {
  it("hanya Beauty Advisor & Merchandiser yang boleh mengakses admin", () => {
    expect(canAccessAdmin("CUSTOMER")).toBe(false);
    expect(canAccessAdmin(null)).toBe(false);
    expect(canAccessAdmin("GUEST")).toBe(false);
    expect(canAccessAdmin("BEAUTY_ADVISOR")).toBe(true);
    expect(canAccessAdmin("MERCHANDISER")).toBe(true);
    expect(isAdminRole("CUSTOMER")).toBe(false);
  });

  it("keranjang hanya untuk CUSTOMER", () => {
    expect(canUseCart("CUSTOMER")).toBe(true);
    expect(canUseCart("BEAUTY_ADVISOR")).toBe(false);
    expect(canUseCart("MERCHANDISER")).toBe(false);
    expect(canUseCart(null)).toBe(false);
  });
});

describe("hash password bcrypt", () => {
  it("hash tidak sama dengan password asli dan verifikasi berhasil", async () => {
    const hash = await hashPassword("rahasia123");
    expect(hash).not.toContain("rahasia123");
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyPassword("rahasia123", hash)).toBe(true);
    expect(await verifyPassword("salah-password", hash)).toBe(false);
    expect(await verifyPassword("rahasia123", "bukan-hash")).toBe(false);
  });
});
