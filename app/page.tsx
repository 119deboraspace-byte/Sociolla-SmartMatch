import Link from "next/link";

const steps = [
  {
    title: "Scan di perangkat",
    body: "Kamera, unggah foto, preset contoh, atau input manual — diproses di browser.",
  },
  {
    title: "Hasil & koreksi",
    body: "Bentuk wajah, skintone, dan estimasi undertone dengan confidence yang transparan.",
  },
  {
    title: "Smart Budget Bundle",
    body: "Rekomendasi base, blush, lip sesuai gaya dan budget, lengkap dengan alasan.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          Smart Budget Bundle · Tahap 2
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
          Makeup yang cocok, dengan budget yang terkendali.
        </h1>
        <p className="mt-4 text-base text-muted sm:text-lg">
          Smart-Match membantu memilih shade dan menyusun bundle sesuai gaya, undertone,
          dan anggaran. Semua analisis wajah berjalan di perangkat Anda.
        </p>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3" aria-label="Alur aplikasi">
        {steps.map((step, index) => (
          <article
            key={step.title}
            className="rounded-2xl border border-border bg-surface p-5"
          >
            <span className="text-xs font-semibold text-accent">0{index + 1}</span>
            <h2 className="mt-2 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted">{step.body}</p>
          </article>
        ))}
      </section>

      <section className="mt-10 rounded-2xl border border-border p-5 sm:p-6">
        <h2 className="font-semibold">Status pengembangan</h2>
        <p className="mt-1 text-sm text-muted">
          Tahap 2 menghadirkan mesin rekomendasi Smart Budget Bundle: pilih satu produk
          per kategori wajib dengan total tidak melebihi budget, opsi dupe Lebih Hemat,
          swap Naik Kelas maksimal 15% di atas budget, dan tawaran produk opsional.
          Profil masih diisi manual; scan wajah hadir pada tahap berikutnya.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/bundle"
            id="status"
            className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Coba Smart Budget Bundle
          </Link>
        </div>
      </section>
    </div>
  );
}
