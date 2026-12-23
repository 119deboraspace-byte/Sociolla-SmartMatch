import type { Metadata } from "next";
import Link from "next/link";
import { HeaderUser } from "./HeaderUser";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart-Match — Proyek Akademik",
  description:
    "Prototipe akademik rekomendasi makeup berbasis analisis wajah di browser. Tidak berafiliasi dengan Sephora.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full">
      <body className="flex min-h-full flex-col bg-background text-foreground antialiased">
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-accent" />
              Smart-Match
            </Link>
            <nav aria-label="Navigasi utama" className="flex flex-wrap items-center justify-end gap-3 text-sm sm:gap-4">
              <Link href="/#persetujuan" className="font-medium hover:text-accent">
                Scan
              </Link>
              <Link href="/bundle" className="font-medium hover:text-accent">
                Bundle
              </Link>
              <Link href="/cart" className="font-medium hover:text-accent">
                Keranjang
              </Link>
              <HeaderUser />
              <span className="hidden rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-muted lg:inline">
                Proyek akademik · bukan Sephora resmi
              </span>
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
