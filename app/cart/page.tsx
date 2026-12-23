import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ProductThumb } from "@/app/ProductThumb";
import { getCurrentUser } from "@/lib/auth";
import { getBundleRules } from "@/lib/bundle-rules";
import { getCartView } from "@/lib/cart-service";
import { CATEGORY_LABELS, type Category } from "@/lib/constants";
import { formatIdr } from "@/lib/format";
import { canUseCart } from "@/lib/roles";
import { CartItemControls } from "./CartItemControls";

// Halaman ini membaca session cookie & database per request (bukan statis).
export const instant = false;

export const metadata: Metadata = {
  title: "Keranjang — Smart-Match",
};

export default async function CartPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/cart");

  if (!canUseCart(user.role)) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <div role="status" className="max-w-2xl rounded-2xl border border-border bg-surface p-5">
          <h1 className="text-xl font-semibold">Keranjang hanya untuk akun customer</h1>
          <p className="mt-1 text-sm text-muted">
            Anda masuk dengan peran {user.role}. Keranjang belanja hanya tersedia untuk member customer.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex h-10 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold hover:border-foreground/40"
          >
            Kembali ke beranda
          </Link>
        </div>
      </div>
    );
  }

  const [cart, rules] = await Promise.all([getCartView(user.id), getBundleRules()]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Keranjang</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Keranjang belanja Anda</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Hai {user.name}, ubah jumlah atau hapus item di bawah. Tidak ada checkout atau pembayaran pada prototipe
          ini; harga dan stok adalah data dummy.
        </p>
      </header>

      {cart.items.length === 0 ? (
        <section className="mt-6 max-w-2xl rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="font-semibold">Keranjang masih kosong</h2>
          <p className="mt-1 text-sm text-muted">
            Susun Smart Budget Bundle sesuai profil Anda, lalu tekan Add to Cart pada bundle utama, opsi swap, atau
            item opsional.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/bundle"
              className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
            >
              Ke Smart Budget Bundle
            </Link>
            <Link
              href="/style"
              className="inline-flex h-10 items-center rounded-full border border-border bg-background px-5 text-sm font-semibold hover:border-foreground/40"
            >
              Pilih Gaya &amp; Budget
            </Link>
          </div>
        </section>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section aria-label="Item keranjang" className="space-y-3">
            {cart.items.map((item) => {
              const lowStock = item.stockQty > 0 && item.stockQty <= rules.lowStockThreshold;
              const outOfStock = item.stockQty <= 0;
              const categoryLabel = CATEGORY_LABELS[item.category as Category] ?? item.category;
              const itemName = `${item.brand} ${item.productName} ${item.shadeName}`;
              return (
                <article key={item.id} className="rounded-2xl border border-border bg-background p-4">
                  <div className="flex items-start gap-3">
                    <ProductThumb
                      productName={item.productName}
                      imageFile={item.imageFile}
                      shadeHex={item.hex}
                      size="md"
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs uppercase tracking-wide text-muted">{item.brand}</p>
                      <h2 className="font-semibold leading-snug">{item.productName}</h2>
                      <p className="text-sm text-muted">
                        {item.shadeName} · {categoryLabel}
                      </p>
                      <p className="mt-1 text-sm">
                        {formatIdr(item.unitPriceIdr)} / unit
                        <span className="text-muted"> · Subtotal {formatIdr(item.subtotalIdr)}</span>
                      </p>
                      <p
                        className={`mt-1 text-xs font-medium ${
                          outOfStock ? "text-accent" : lowStock ? "text-warning" : "text-muted"
                        }`}
                      >
                        {outOfStock
                          ? "Stok habis — kurangi jumlah atau hapus item."
                          : lowStock
                            ? `Stok menipis: sisa ${item.stockQty}`
                            : `Stok: ${item.stockQty}`}
                      </p>
                    </div>
                    <CartItemControls
                      itemId={item.id}
                      itemName={itemName}
                      quantity={item.quantity}
                      stockQty={item.stockQty}
                    />
                  </div>
                </article>
              );
            })}
          </section>

          <aside aria-label="Ringkasan keranjang" className="h-fit rounded-2xl border border-border p-5 lg:sticky lg:top-20">
            <h2 className="font-semibold">Ringkasan</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Jenis item</dt>
                <dd className="font-medium">{cart.distinctCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Total unit</dt>
                <dd className="font-medium">{cart.totalQuantity}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                <dt className="font-semibold">Total</dt>
                <dd className="text-xl font-semibold">{formatIdr(cart.totalIdr)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">
              Tidak ada checkout atau pembayaran. Ini hanya simulasi keranjang untuk prototipe akademik.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/bundle"
                className="inline-flex h-10 items-center justify-center rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40"
              >
                Kembali ke Bundle
              </Link>
              <Link
                href="/style"
                className="inline-flex h-10 items-center justify-center rounded-full border border-border px-4 text-sm font-semibold hover:border-foreground/40"
              >
                Pilih Gaya Lain
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
