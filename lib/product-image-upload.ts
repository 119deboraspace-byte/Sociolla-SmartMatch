// Helper penamaan & validasi upload gambar produk admin.
// Nama file mengikuti aturan: gambar/<merek>-<nama-produk>.jpg (huruf kecil, tanda hubung).

export const MAX_PRODUCT_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
export const ALLOWED_PRODUCT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function slugifyProductFileName(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Nama file gambar produk: gambar/<slug(merek + nama produk)>.jpg */
export function productImageFileName(brand: string, productName: string): string {
  return `gambar/${slugifyProductFileName(`${brand} ${productName}`)}.jpg`;
}

export function validateProductImageFileMeta(input: { type: string; size: number }): { ok: true } | { ok: false; error: string } {
  if (!(ALLOWED_PRODUCT_IMAGE_TYPES as readonly string[]).includes(input.type)) {
    return { ok: false, error: "Format gambar harus JPG, PNG, atau WebP." };
  }
  if (input.size <= 0) return { ok: false, error: "File gambar kosong." };
  if (input.size > MAX_PRODUCT_IMAGE_BYTES) {
    return { ok: false, error: `Ukuran gambar maksimal ${MAX_PRODUCT_IMAGE_BYTES / (1024 * 1024)} MB.` };
  }
  return { ok: true };
}
