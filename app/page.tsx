import Link from "next/link";
import { HomeActions } from "./HomeActions";
import { ProductThumb } from "./ProductThumb";

const featuredProducts = [
  { brand: "Auralis", name: "Silk Veil Foundation" },
  { brand: "Sekar Studio", name: "Petal Blush" },
  { brand: "Monika Atelier", name: "Satin Kiss Lipstick" },
  { brand: "Sekar Studio", name: "Moon Glow Highlighter" },
  { brand: "Mirae Beauty", name: "Cloud Cushion" },
];

const steps = [
  {
    title: "Scan di perangkat",
    body: "Kamera, unggah foto, preset contoh, atau input manual — diproses di browser, tanpa foto terkirim ke server.",
  },
  {
    title: "Quality gate & hasil",
    body: "Tepat satu wajah, kecerahan, color cast, dan blur diperiksa. Bentuk wajah, skintone, dan estimasi undertone (k-NN) tampil dengan confidence.",
  },
  {
    title: "Koreksi, gaya & promo",
    body: "Koreksi hasil dengan alasan wajib, pilih gaya (termasuk AI Style Match), dan lihat bundle promo yang sudah disetujui Merchandiser.",
  },
  {
    title: "Simpan & keranjang",
    body: "Simpan look di perangkat atau masuk/daftar sebagai customer untuk Add to Cart, ubah jumlah, dan hapus item di keranjang.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-accent-soft via-surface to-blush/70 px-6 py-10 sm:px-10 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-accent/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/80 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-8 top-8 hidden h-24 w-24 rotate-12 rounded-[2rem] border border-white/70 bg-white/40 shadow-[0_20px_50px_-24px_rgba(233,30,120,0.6)] backdrop-blur sm:block"
        />
        <div className="relative max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-accent shadow-sm">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
            Sociolla Smart-Match · Scan &amp; Rekomendasi
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            Makeup yang cocok,{" "}
            <span className="bg-gradient-to-r from-accent to-[#ff5ea8] bg-clip-text text-transparent">
              dengan budget yang terkendali.
            </span>
          </h1>
          <p className="mt-4 text-base text-muted sm:text-lg">
            Smart-Match menganalisis wajah di perangkat Anda untuk memperkirakan bentuk wajah, undertone, dan
            skintone, lalu menyusun bundle sesuai gaya dan anggaran. Semua analisis wajah berjalan di browser.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white/85 px-3 py-1.5 text-foreground shadow-sm">Scan di browser</span>
            <span className="rounded-full bg-white/85 px-3 py-1.5 text-foreground shadow-sm">Privasi terjaga</span>
            <span className="rounded-full bg-white/85 px-3 py-1.5 text-foreground shadow-sm">Smart Budget Bundle</span>
          </div>
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Alur aplikasi">
        {steps.map((step, index) => (
          <article
            key={step.title}
            className="rounded-2xl border border-border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_16px_35px_-24px_rgba(233,30,120,0.5)]"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">
              0{index + 1}
            </span>
            <h2 className="mt-3 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted">{step.body}</p>
          </article>
        ))}
      </section>

      <section className="mt-10" aria-labelledby="featured-products-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Katalog dummy</p>
            <h2 id="featured-products-heading" className="mt-1 text-xl font-bold">
              Sekilas produk pilihan
            </h2>
          </div>
          <Link href="/bundle" className="text-sm font-semibold text-accent underline underline-offset-4">
            Lihat rekomendasi bundle
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {featuredProducts.map((product) => (
            <article
              key={product.name}
              className="rounded-2xl border border-border bg-surface p-3 transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_16px_35px_-24px_rgba(233,30,120,0.5)]"
            >
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-white">
                <ProductThumb productName={product.name} size="lg" fill />
              </div>
              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-accent">{product.brand}</p>
              <p className="mt-0.5 text-sm font-semibold leading-snug">{product.name}</p>
            </article>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Ilustrasi produk orisinal (generated) untuk data dummy — bukan foto produk dari situs lain.
        </p>
      </section>

      <div className="mt-10">
        <HomeActions />
      </div>

      <section className="mt-6 rounded-2xl border border-border p-5 sm:p-6">
        <h2 className="font-semibold">Sudah punya hasil scan?</h2>
        <p className="mt-1 text-sm text-muted">
          Lanjut langsung ke pemilihan gaya atau uji mesin Smart Budget Bundle dengan profil manual.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/style"
            className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Pilih gaya &amp; budget
          </Link>
          <Link
            href="/bundle"
            id="status"
            className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-foreground/40"
          >
            Coba Smart Budget Bundle
          </Link>
        </div>
      </section>
    </div>
  );
}
