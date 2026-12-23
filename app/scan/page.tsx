import type { Metadata } from "next";
import { ScanClient } from "./ScanClient";

export const metadata: Metadata = {
  title: "Scan Wajah — Smart-Match",
};

export default function ScanPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Scan wajah</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Quality gate &amp; analisis di perangkat
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Pilih kamera, unggah foto, preset sample, atau input manual. Pemeriksaan kualitas (tepat satu wajah,
          kecerahan, color cast, blur) dan analisis bentuk wajah, undertone, serta skintone berjalan di browser.
        </p>
      </header>
      <div className="mt-6">
        <ScanClient />
      </div>
    </div>
  );
}
