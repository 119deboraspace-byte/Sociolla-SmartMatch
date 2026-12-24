import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import Link from "next/link";
import { HeaderUser } from "./HeaderUser";
import { LanguageProvider } from "./LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";
import { SideSparkles } from "./SideSparkles";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Sociolla Smart-Match — Proyek Akademik",
  description:
    "Prototipe akademik rekomendasi makeup berbasis analisis wajah di browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`h-full ${playfair.variable}`}>
      <body className="flex min-h-full flex-col bg-gradient-to-b from-background via-background to-accent-soft text-foreground antialiased">
        <LanguageProvider />
        <SideSparkles />
        <div className="relative z-20 bg-gradient-to-r from-accent via-[#e16aa4] to-accent px-4 py-2 text-center text-[11px] font-semibold tracking-wide text-white sm:text-xs">
          Sociolla Smart-Match · Scan wajah di perangkat · Rekomendasi makeup sesuai gaya &amp; budget
        </div>
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 shadow-[0_6px_24px_-16px_rgba(201,31,112,0.45)] backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link
              href="/"
              aria-label="Sociolla Smart-Match — Beranda"
              className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-foreground"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/sociolla-wordmark.png"
                alt="Sociolla"
                className="h-6 w-auto sm:h-7"
              />
              <span aria-hidden="true" className="h-5 w-px bg-border" />
              <span className="font-display text-xl font-bold italic tracking-tight text-accent sm:text-2xl">
                Smart-Match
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
                Rekomendasi
              </Link>
              <Link href="/cart" className="font-medium text-foreground/80 hover:text-accent">
                Keranjang
              </Link>
              <HeaderUser />
              <LanguageToggle />
            </nav>
          </div>
        </header>

        <main className="relative z-10 flex-1">{children}</main>

        <footer className="relative z-10 border-t border-border bg-surface">
          <div className="mx-auto w-full max-w-5xl px-4 py-5 text-xs text-muted sm:px-6">
            Data produk, harga, stok, dan penjualan pada prototipe ini adalah data
            dummy. Foto wajah diproses di perangkat dan tidak pernah dikirim ke server.
          </div>
        </footer>
      </body>
    </html>
  );
}
