"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import { ProductThumb } from "@/app/ProductThumb";
import {
  ALLOWED_PRODUCT_IMAGE_TYPES,
  MAX_PRODUCT_IMAGE_BYTES,
} from "@/lib/product-image-upload";

export function ProductImageUploader({
  productId,
  productName,
  imageFile,
  imageVersion,
}: {
  productId: string;
  productName: string;
  imageFile: string | null;
  imageVersion: number;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setSuccess(null);
    if (!(ALLOWED_PRODUCT_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      setError("Format gambar harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      setError(`Ukuran gambar maksimal ${MAX_PRODUCT_IMAGE_BYTES / (1024 * 1024)} MB.`);
      return;
    }
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/image`, {
        method: "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => null)) as { error?: string; imageFile?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Gagal mengunggah gambar produk.");
        return;
      }
      setSuccess(`Gambar produk berhasil diunggah sebagai ${data?.imageFile ?? "gambar produk"}.`);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="text-sm font-semibold">Gambar produk</p>
      <p className="mt-1 text-xs text-muted">
        Upload JPG, PNG, atau WebP (maks. {MAX_PRODUCT_IMAGE_BYTES / (1024 * 1024)} MB). Nama file mengikuti
        format <code>gambar/&lt;merek&gt;-&lt;nama-produk&gt;.jpg</code> dan gambar disimpan di database agar
        langsung tampil di katalog, beranda, bundle, dan keranjang.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <ProductThumb
          productName={productName}
          imageFile={imageFile}
          imageVersion={imageVersion}
          size="lg"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => void handleFile(event)}
          disabled={busy}
          className="sr-only"
          aria-label={`Pilih file gambar untuk ${productName}`}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="inline-flex h-9 items-center rounded-full border border-foreground px-4 text-sm font-semibold hover:bg-foreground hover:text-background disabled:opacity-60"
        >
          {busy ? "Mengunggah…" : imageFile ? "Ganti Gambar Produk" : "Upload Gambar Produk"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-accent">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="mt-2 text-sm text-success">
          {success}
        </p>
      ) : null}
    </div>
  );
}
