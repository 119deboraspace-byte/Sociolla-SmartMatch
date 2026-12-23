import { describe, expect, it } from "vitest";
import { validateCartAddPayload } from "@/lib/cart-payload";
import { CATEGORIES } from "@/lib/constants";
import { buildSingleItemCartPayload, pickDefaultCartShade } from "@/lib/product-cart";

describe("pickDefaultCartShade", () => {
  const shades = [
    { id: "a", shadeName: "03 Beige", priceIdr: 150000, stockQty: 0 },
    { id: "b", shadeName: "02 Sand", priceIdr: 150000, stockQty: 4 },
    { id: "c", shadeName: "01 Ivory", priceIdr: 149000, stockQty: 2 },
  ];

  it("memilih shade tersedia dengan harga terendah lalu nama shade", () => {
    expect(pickDefaultCartShade(shades)?.id).toBe("c");
    expect(pickDefaultCartShade(shades.filter((shade) => shade.id !== "c"))?.id).toBe("b");
  });

  it("mengembalikan null bila semua shade habis atau daftar kosong", () => {
    expect(pickDefaultCartShade([{ ...shades[0] }])).toBeNull();
    expect(pickDefaultCartShade([])).toBeNull();
  });
});

describe("buildSingleItemCartPayload", () => {
  it("membentuk payload valid untuk semua kategori produk", () => {
    for (const category of CATEGORIES) {
      const payload = buildSingleItemCartPayload({ category, shadeId: "shade-1" });
      expect(payload).not.toBeNull();
      if (!payload) continue;
      expect(payload.mode).toBe("MAIN");
      expect(payload.promoBundleId).toBeNull();
      expect(payload.items).toHaveLength(1);
      expect(payload.items[0]).toMatchObject({
        shadeId: "shade-1",
        role: category,
        optional: false,
      });
      const parsed = validateCartAddPayload(payload);
      expect(parsed.ok).toBe(true);
    }
  });

  it("menolak kategori tidak valid, shadeId kosong, dan memotong alasan panjang", () => {
    expect(buildSingleItemCartPayload({ category: "tidak_ada", shadeId: "x" })).toBeNull();
    expect(buildSingleItemCartPayload({ category: "base", shadeId: "   " })).toBeNull();

    const payload = buildSingleItemCartPayload({
      category: "lip",
      shadeId: " shade-2 ",
      reason: "x".repeat(500),
    });
    expect(payload?.items[0].shadeId).toBe("shade-2");
    expect(payload?.items[0].reason.length).toBeLessThanOrEqual(300);
    expect(validateCartAddPayload(payload).ok).toBe(true);
  });
});
