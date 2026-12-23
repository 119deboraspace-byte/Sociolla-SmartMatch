import { describe, expect, it } from "vitest";
import { validateCartAddPayload, validateQuantity } from "@/lib/cart-payload";
import { CART_CONFIG } from "@/lib/config";

const validPayload = {
  style: "soft_glam",
  budgetIdr: 700000,
  mode: "MAIN",
  items: [
    { shadeId: "shade-1", role: "base", optional: false, reason: "Cocok untuk undertone warm." },
    { shadeId: "shade-2", role: "blush", optional: false, reason: "Cocok gaya soft glam." },
  ],
};

describe("validasi payload Add to Cart", () => {
  it("menerima payload valid dan membersihkan field asing", () => {
    const result = validateCartAddPayload({ ...validPayload, totalIdr: 1, priceIdr: 1, photo: "x" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.style).toBe("soft_glam");
      expect(result.data.mode).toBe("MAIN");
      expect(result.data.budgetIdr).toBe(700000);
      expect(result.data.items).toHaveLength(2);
      expect("totalIdr" in result.data).toBe(false);
      expect("photo" in result.data).toBe(false);
    }
  });

  it("menerima budget null (tanpa budget) dan item opsional", () => {
    const result = validateCartAddPayload({
      style: "natural",
      budgetIdr: null,
      mode: "UPGRADE",
      items: [{ shadeId: "s1", role: "setting_powder", optional: true }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.budgetIdr).toBeNull();
      expect(result.data.items[0]).toEqual({
        shadeId: "s1",
        role: "setting_powder",
        optional: true,
        reason: "Rekomendasi Smart Budget Bundle.",
      });
    }
  });

  it("memotong alasan terlalu panjang", () => {
    const result = validateCartAddPayload({
      ...validPayload,
      items: [{ shadeId: "s1", role: "lip", optional: false, reason: "x".repeat(500) }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.items[0].reason.length).toBe(CART_CONFIG.maxReasonLength);
  });

  it("menolak style/mode/budget tidak valid", () => {
    expect(validateCartAddPayload({ ...validPayload, style: "glam" }).ok).toBe(false);
    expect(validateCartAddPayload({ ...validPayload, mode: "CHECKOUT" }).ok).toBe(false);
    expect(validateCartAddPayload({ ...validPayload, budgetIdr: -1 }).ok).toBe(false);
    expect(validateCartAddPayload({ ...validPayload, budgetIdr: "700000" }).ok).toBe(false);
    expect(validateCartAddPayload({ ...validPayload, budgetIdr: 1.5 }).ok).toBe(false);
  });

  it("menolak items kosong, terlalu banyak, shadeId/role/optional/reason salah", () => {
    expect(validateCartAddPayload({ ...validPayload, items: [] }).ok).toBe(false);
    expect(validateCartAddPayload({ ...validPayload, items: "bukan-array" }).ok).toBe(false);
    const tooMany = Array.from({ length: CART_CONFIG.maxItemsPerAdd + 1 }, (_, i) => ({
      shadeId: `s${i}`,
      role: "base",
      optional: false,
      reason: "ok",
    }));
    expect(validateCartAddPayload({ ...validPayload, items: tooMany }).ok).toBe(false);
    expect(
      validateCartAddPayload({ ...validPayload, items: [{ shadeId: "", role: "base", optional: false, reason: "x" }] }).ok,
    ).toBe(false);
    expect(
      validateCartAddPayload({ ...validPayload, items: [{ shadeId: "s", role: "maskara", optional: false, reason: "x" }] })
        .ok,
    ).toBe(false);
    expect(
      validateCartAddPayload({ ...validPayload, items: [{ shadeId: "s", role: "base", optional: "ya", reason: "x" }] }).ok,
    ).toBe(false);
    expect(
      validateCartAddPayload({ ...validPayload, items: [{ shadeId: "s", role: "base", optional: false, reason: 123 }] }).ok,
    ).toBe(false);
    expect(validateCartAddPayload(null).ok).toBe(false);
    expect(validateCartAddPayload([]).ok).toBe(false);
  });
});

describe("validasi quantity keranjang", () => {
  it("menerima bilangan bulat 1..99", () => {
    expect(validateQuantity({ quantity: 1 })).toEqual({ ok: true, quantity: 1 });
    expect(validateQuantity({ quantity: 99 })).toEqual({ ok: true, quantity: 99 });
  });

  it("menolak nol, negatif, pecahan, string, dan di atas batas", () => {
    expect(validateQuantity({ quantity: 0 }).ok).toBe(false);
    expect(validateQuantity({ quantity: -2 }).ok).toBe(false);
    expect(validateQuantity({ quantity: 2.5 }).ok).toBe(false);
    expect(validateQuantity({ quantity: "2" }).ok).toBe(false);
    expect(validateQuantity({ quantity: 100 }).ok).toBe(false);
    expect(validateQuantity(null).ok).toBe(false);
  });
});
