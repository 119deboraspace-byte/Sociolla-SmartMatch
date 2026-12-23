type Size = "xs" | "sm" | "md" | "lg";

const SIZE_CLASS: Record<Size, string> = {
  xs: "h-8 w-8",
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
};

/**
 * Thumbnail produk. `imageFile` berisi path relatif seperti "gambar/brand-produk.jpg".
 * Route /gambar/[filename] menyajikan file dari folder gambar/; bila file belum ada,
 * route mengembalikan gambar placeholder otomatis. Produk tanpa imageFile memakai swatch hex.
 */
export function ProductThumb({
  productName,
  imageFile,
  imageVersion,
  shadeHex,
  size = "md",
  className = "",
  fill = false,
}: {
  productName: string;
  imageFile?: string | null;
  /** Versi/cache-buster (mis. updatedAt) agar gambar hasil upload langsung berubah */
  imageVersion?: string | number;
  shadeHex?: string;
  size?: Size;
  className?: string;
  /** true = isi penuh kontainer (h-full w-full), mis. untuk kartu showcase */
  fill?: boolean;
}) {
  const dimension = fill ? "h-full w-full" : SIZE_CLASS[size];
  const shape = fill ? "rounded-xl border-0" : "rounded-2xl border border-border";
  const baseSrc = imageFile ? `/${imageFile.replace(/^\/+/, "")}` : null;
  const src =
    baseSrc && imageVersion !== undefined
      ? `${baseSrc}?v=${encodeURIComponent(String(imageVersion))}`
      : baseSrc;

  if (src) {
    return (
      <span
        className={`relative inline-block shrink-0 overflow-hidden bg-surface ${shape} ${dimension} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`Foto produk ${productName}`}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        {shadeHex ? (
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 h-3 w-3 rounded-full border border-white shadow-sm"
            style={{ backgroundColor: shadeHex }}
          />
        ) : null}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-full border border-border ${fill ? SIZE_CLASS.lg : dimension} ${className}`}
      style={{ backgroundColor: shadeHex ?? "#f3d9e6" }}
    />
  );
}
