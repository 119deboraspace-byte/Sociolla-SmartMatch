import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { prisma } from "@/lib/prisma";

const IMAGE_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const FILENAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:jpg|jpeg|png|webp)$/;

function placeholderSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Gambar produk belum tersedia">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff0f7"/>
      <stop offset="1" stop-color="#ffd6e6"/>
    </linearGradient>
    <linearGradient id="bottle" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#f7b6d0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="430" cy="86" r="104" fill="#ffffff" opacity="0.45"/>
  <circle cx="78" cy="430" r="82" fill="#e91e78" opacity="0.12"/>
  <g transform="translate(256 236)" fill="none" stroke="#e91e78" stroke-opacity="0.55" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
    <rect x="-54" y="-86" width="108" height="172" rx="28" fill="url(#bottle)" stroke="#e91e78" stroke-opacity="0.6"/>
    <rect x="-26" y="-118" width="52" height="36" rx="10" fill="#ffffff" stroke="#e91e78" stroke-opacity="0.6"/>
    <line x1="-28" y1="-12" x2="28" y2="-12" stroke-opacity="0.45"/>
    <line x1="-20" y1="16" x2="20" y2="16" stroke-opacity="0.35"/>
  </g>
  <text x="256" y="402" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="28" font-weight="600" fill="#7a2148">Gambar belum tersedia</text>
  <text x="256" y="436" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="18" fill="#a26a82">Tambahkan file ke folder gambar/</text>
</svg>`;
}

/**
 * Menyajikan gambar produk dari folder root `gambar/`.
 * Jika file belum ada (atau nama file tidak valid), mengembalikan placeholder SVG
 * agar UI tetap menampilkan placeholder tanpa gambar rusak.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ filename: string }> }) {
  const { filename } = await ctx.params;
  let decoded: string;
  try {
    decoded = decodeURIComponent(filename);
  } catch {
    return new Response("Nama file tidak valid.", { status: 400 });
  }
  if (!FILENAME_RE.test(decoded)) {
    return new Response("Nama file tidak valid.", { status: 404 });
  }
  const ext = decoded.slice(decoded.lastIndexOf(".")).toLowerCase();
  const contentType = IMAGE_TYPES[ext] ?? "application/octet-stream";

  // 1) Gambar hasil upload admin (disimpan di database; persisten di serverless).
  try {
    const product = await prisma.product.findFirst({
      where: { imageFile: `gambar/${decoded}`, imageData: { not: null } },
      select: { imageData: true, imageMimeType: true },
    });
    if (product?.imageData) {
      return new Response(new Uint8Array(product.imageData), {
        status: 200,
        headers: {
          "Content-Type": product.imageMimeType ?? "image/jpeg",
          "Cache-Control": "no-store",
        },
      });
    }
  } catch {
    // abaikan error DB, coba file lokal di folder gambar/
  }

  // 2) File gambar yang diletakkan pengguna di folder root gambar/.
  try {
    const buffer = await readFile(join(process.cwd(), "gambar", decoded));
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  } catch {
    // 3) Placeholder bila file belum ada.
    return new Response(placeholderSvg(), {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}
