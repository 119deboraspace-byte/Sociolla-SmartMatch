import type { Metadata } from "next";
import Link from "next/link";
import { HeaderUser } from "./HeaderUser";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sociolla Smart-Match — Proyek Akademik",
  description:
    "Prototipe akademik rekomendasi makeup berbasis analisis wajah di browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full">
      <body className="flex min-h-full flex-col bg-background text-foreground antialiased">
        <div className="bg-gradient-to-r from-accent via-[#ff4f9a] to-accent px-4 py-2 text-center text-[11px] font-semibold tracking-wide text-white sm:text-xs">
          Sociolla Smart-Match · Scan wajah di perangkat · Rekomendasi makeup sesuai gaya &amp; budget
        </div>
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 shadow-[0_6px_24px_-16px_rgba(233,30,120,0.45)] backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground">
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-accent to-[#ff7ab5] text-xs font-bold text-white shadow-[0_4px_12px_-4px_rgba(233,30,120,0.6)]"
              >
                S
              </span>
              <span>
                <span className="text-accent">Sociolla</span> Smart-Match
              </span>
            </Link>
            <nav aria-label="Navigasi utama" className="flex flex-wrap items-center justify-end gap-3 text-sm sm:gap-5">
              <Link href="/#persetujuan" className="font-medium text-foreground/80 hover:text-accent">
                Scan
              </Link>
              <Link href="/katalog" className="font-medium text-foreground/80 hover:text-accent">
                Katalog
              </Link>
              <Link href="/bundle" className="font-medium text-foreground/80 hover:text-accent">
                Bundle
              </Link>
              <Link href="/cart" className="font-medium text-foreground/80 hover:text-accent">
                Keranjang
              </Link>
              <HeaderUser />
            </nav>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-border bg-surface">
          <div className="mx-auto w-full max-w-5xl px-4 py-5 text-xs text-muted sm:px-6">
            Data produk, harga, stok, dan penjualan pada prototipe ini adalah data
            dummy. Foto wajah diproses di perangkat dan tidak pernah dikirim ke server.
          </div>
        </footer>
      </body>
    </html>
  );
}
