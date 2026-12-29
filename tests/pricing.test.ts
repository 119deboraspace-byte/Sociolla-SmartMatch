import { describe, expect, it } from "vitest";
import { computeShadePriceIdr, shadeSavingIdr } from "@/lib/pricing";

describe("harga tunggal produk + diskon persentase per shade", () => {
  it("menghitung harga efektif shade dari harga default produk", () => {
    expect(computeShadePriceIdr(100000, 0)).toBe(100000);
    expect(computeShadePriceIdr(100000, 10)).toBe(90000);
    expect(computeShadePriceIdr(460000, 10)).toBe(414000);
    expect(computeShadePriceIdr(158990, 15)).toBe(135142);
    expect(computeShadePriceIdr(100000, 100)).toBe(0);
  });

  it("mengabaikan/diskon di luar rentang dan input tidak valid secara aman", () => {
    expect(computeShadePriceIdr(100000, -10)).toBe(100000);
    expect(computeShadePriceIdr(100000, 150)).toBe(0);
    expect(computeShadePriceIdr(0, 10)).toBe(0);
    expect(computeShadePriceIdr(Number.NaN, 10)).toBe(0);
    expect(computeShadePriceIdr(100000, Number.NaN)).toBe(100000);
  });

  it("menghitung nominal penghematan shade", () => {
    expect(shadeSavingIdr(100000, 0)).toBe(0);
    expect(shadeSavingIdr(100000, 10)).toBe(10000);
    expect(shadeSavingIdr(158990, 15)).toBe(158990 - 135142);
  });
});
