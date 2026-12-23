import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Akses Ditolak — Smart-Match",
};

export default function AdminDeniedPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <div role="alert" className="max-w-xl rounded-2xl border border-warning/40 bg-surface p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Area admin</p>
        <h1 className="mt-2 text-2xl font-semibold">Akses ditolak</h1>
        <p className="mt-2 text-sm text-muted">
          Akun Anda tidak memiliki peran admin yang sesuai untuk membuka halaman ini. Halaman admin hanya untuk
          Beauty Advisor dan Merchandiser dengan validasi di server.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Kembali ke beranda
          </Link>
          <Link
            href="/admin/login"
            className="inline-flex h-10 items-center rounded-full border border-border bg-background px-5 text-sm font-semibold hover:border-foreground/40"
          >
            Login admin
          </Link>
        </div>
      </div>
    </div>
  );
}
