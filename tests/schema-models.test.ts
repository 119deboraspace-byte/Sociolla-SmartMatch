import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const schema = readFileSync(resolve(process.cwd(), "prisma/schema.prisma"), "utf8");

describe("prisma/schema.prisma", () => {
  it("memuat seluruh model data yang diwajibkan spesifikasi", () => {
    const required = [
      "User",
      "ScanSession",
      "Consent",
      "Product",
      "Shade",
      "Bundle",
      "BundleItem",
      "Cart",
      "CartItem",
      "SalesRecord",
      "PromoBundle",
      "Correction",
      "AuditLog",
    ];
    for (const model of required) {
      expect(schema, `model ${model}`).toMatch(new RegExp(`^model ${model} \\{`, "m"));
    }
  });

  it("menggunakan PostgreSQL (Neon) dengan URL dari env", () => {
    expect(schema).toMatch(/provider\s*=\s*"postgresql"/);
    expect(schema).toMatch(/url\s*=\s*env\("DATABASE_URL"\)/);
    expect(schema).toMatch(/directUrl\s*=\s*env\("DIRECT_URL"\)/);
  });

  it("ScanSession tidak memiliki kolom foto/gambar", () => {
    const block = (schema.match(/model ScanSession \{([\s\S]*?)\r?\n\}/)?.[1] ?? "").replace(
      /\/\/.*$/gm,
      "",
    );
    expect(block).not.toMatch(/\b(photo|image|foto|landmarks|picture)\b/i);
    expect(block).toMatch(/colorSamples/);
    expect(block).toMatch(/confidence/);
    expect(block).toMatch(/lightFlag/);
  });

  it("memasang unique constraint pada email user dan identitas produk/shade", () => {
    expect(schema).toMatch(/email\s+String\s+@unique/);
    expect(schema).toMatch(/@@unique\(\[brand, name\]\)/);
    expect(schema).toMatch(/@@unique\(\[productId, shadeName\]\)/);
  });
});
