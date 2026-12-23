import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  productImageFileName,
  validateProductImageFileMeta,
} from "@/lib/product-image-upload";

type RouteContext = { params: Promise<{ id: string }> };

/** Upload/hapus gambar produk di katalog admin (khusus Merchandiser). */
export async function POST(request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const product = await prisma.product.findUnique({
    where: { id },
    select: { id: true, brand: true, name: true, imageFile: true },
  });
  if (!product) return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Form upload tidak valid." }, { status: 400 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File gambar wajib dipilih." }, { status: 400 });
  }
  const meta = validateProductImageFileMeta({ type: file.type, size: file.size });
  if (!meta.ok) return NextResponse.json({ error: meta.error }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength === 0) {
    return NextResponse.json({ error: "File gambar kosong." }, { status: 400 });
  }
  // Verifikasi signature file agar bukan file non-gambar yang diberi MIME palsu.
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  const isWebp =
    bytes.length > 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  if (!isJpeg && !isPng && !isWebp) {
    return NextResponse.json({ error: "Isi file bukan gambar JPG/PNG/WebP yang valid." }, { status: 400 });
  }

  const imageFile = productImageFileName(product.brand, product.name);

  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: { imageFile, imageData: Buffer.from(bytes), imageMimeType: file.type },
    });
    await writeAuditLog(tx, {
      actor: auth.user,
      action: "UPDATE",
      objectType: "Product",
      objectId: id,
      oldValue: { imageFile: product.imageFile },
      newValue: { imageFile, imageMimeType: file.type, size: file.size },
      reason: "Upload gambar produk",
    });
  });

  return NextResponse.json({ ok: true, imageFile, imageUrl: `/${imageFile}`, mimeType: file.type, size: file.size });
}

/** Hapus gambar upload produk dari database (kembali ke placeholder/file lokal). */
export async function DELETE(_request: Request, ctx: RouteContext) {
  const auth = await requireAdminApi(["MERCHANDISER"]);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const product = await prisma.product.findUnique({
    where: { id },
    select: { id: true, imageFile: true, imageData: true },
  });
  if (!product) return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
  if (!product.imageData) {
    return NextResponse.json({ error: "Produk belum memiliki gambar upload." }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: { imageData: null, imageMimeType: null },
    });
    await writeAuditLog(tx, {
      actor: auth.user,
      action: "DELETE",
      objectType: "ProductImage",
      objectId: id,
      oldValue: { imageFile: product.imageFile },
      newValue: null,
      reason: "Hapus gambar produk",
    });
  });

  return NextResponse.json({ ok: true });
}
