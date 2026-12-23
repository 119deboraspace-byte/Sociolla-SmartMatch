import Link from "next/link";
import { HomeActions } from "./HomeActions";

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
      <section className="relative overflow-hidden rounded-3xl bg-foreground px-6 py-10 text-background sm:px-10 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-blush/20 blur-3xl"
        />
        <div className="relative max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blush">
            Sociolla Smart-Match · Scan &amp; Rekomendasi
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
            Makeup yang cocok,{" "}
            <span className="text-blush">dengan budget yang terkendali.</span>
          </h1>
          <p className="mt-4 text-base text-background/75 sm:text-lg">
            Smart-Match menganalisis wajah di perangkat Anda untuk memperkirakan bentuk wajah, undertone, dan
            skintone, lalu menyusun bundle sesuai gaya dan anggaran. Semua analisis wajah berjalan di browser.
          </p>
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Alur aplikasi">
        {steps.map((step, index) => (
          <article key={step.title} className="rounded-2xl border border-border bg-surface p-5">
            <span className="text-xs font-semibold text-accent">0{index + 1}</span>
            <h2 className="mt-2 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted">{step.body}</p>
          </article>
        ))}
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
