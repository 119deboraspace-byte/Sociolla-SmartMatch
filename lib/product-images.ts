// Peta gambar produk dummy (gambar generated/orisinal, bukan foto dari situs lain).
// Disimpan di public/products/<slug>.<ext>. Produk baru tanpa gambar memakai fallback swatch hex.

const PRODUCT_IMAGE_SLUGS: Record<string, string> = {
  "silk veil foundation": "auralis-silk-veil-foundation",
  "second skin tint": "nusa-glow-second-skin-tint",
  "cloud cushion": "mirae-beauty-cloud-cushion",
  "daily bb cream": "bening-beauty-daily-bb-cream",
  "petal blush": "sekar-studio-petal-blush",
  "blur cheek tint": "pijar-lab-blur-cheek-tint",
  "velvet cheek cream": "velvet-and-co-velvet-cheek-cream",
  "satin kiss lipstick": "monika-atelier-satin-kiss-lipstick",
  "juicy lip stain": "tinta-beauty-juicy-lip-stain",
  "matte muse lip matte": "ruang-rona-matte-muse-lip-matte",
  "soft focus powder": "auralis-soft-focus-powder",
  "rice veil powder": "nusa-glow-rice-veil-powder",
  "moon glow highlighter": "sekar-studio-moon-glow-highlighter",
  "dew drop highlighter": "pijar-lab-dew-drop-highlighter",
  "glass skin highlighter": "mirae-beauty-glass-skin-highlighter",
};

/** Ekstensi file ilustrasi produk (lihat public/products/). */
const PRODUCT_IMAGE_EXT = "svg";

export function getProductImageUrl(productName: string): string | null {
  const slug = PRODUCT_IMAGE_SLUGS[productName.trim().toLowerCase()];
  return slug ? `/products/${slug}.${PRODUCT_IMAGE_EXT}` : null;
}
