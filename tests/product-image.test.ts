import { describe, expect, it } from "vitest";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  productImageFileName,
  slugifyProductFileName,
  validateProductImageFileMeta,
} from "@/lib/product-image-upload";

describe("penamaan file gambar produk admin", () => {
  it("membentuk gambar/<merek>-<nama-produk>.jpg huruf kecil dengan tanda hubung", () => {
    expect(productImageFileName("Laneige", "Neo Cushion The Glow")).toBe(
      "gambar/laneige-neo-cushion-the-glow.jpg",
    );
    expect(productImageFileName("Rose All Day", "Eyeshadow Palette (The Powerpuff Girls Edition)")).toBe(
      "gambar/rose-all-day-eyeshadow-palette-the-powerpuff-girls-edition.jpg",
    );
    expect(productImageFileName("  TIRTIR ", "Mask Fit Red Cushion 18g")).toBe(
      "gambar/tirtir-mask-fit-red-cushion-18g.jpg",
    );
    expect(slugifyProductFileName("Café Crème")).toBe("cafe-creme");
  });
});

describe("validasi file upload gambar produk", () => {
  it("menerima JPG, PNG, dan WebP dalam batas ukuran", () => {
    expect(validateProductImageFileMeta({ type: "image/jpeg", size: 1024 })).toEqual({ ok: true });
    expect(validateProductImageFileMeta({ type: "image/png", size: MAX_PRODUCT_IMAGE_BYTES })).toEqual({ ok: true });
    expect(validateProductImageFileMeta({ type: "image/webp", size: 2048 })).toEqual({ ok: true });
  });

  it("menolak tipe selain gambar, file kosong, dan ukuran berlebih", () => {
    expect(validateProductImageFileMeta({ type: "application/pdf", size: 100 }).ok).toBe(false);
    expect(validateProductImageFileMeta({ type: "image/gif", size: 100 }).ok).toBe(false);
    expect(validateProductImageFileMeta({ type: "image/jpeg", size: 0 }).ok).toBe(false);
    expect(validateProductImageFileMeta({ type: "image/jpeg", size: MAX_PRODUCT_IMAGE_BYTES + 1 }).ok).toBe(false);
  });
});
