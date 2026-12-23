import type { Metadata } from "next";
import { ResultClient } from "./ResultClient";

export const metadata: Metadata = {
  title: "Hasil Scan — Smart-Match",
};

export default function ResultPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Hasil scan</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Bentuk wajah, undertone, dan skintone
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Hasil di bawah hanya berisi angka &amp; label deteksi di perangkat — foto dan landmark tidak disimpan atau
          dikirim ke server. Koreksi manual memerlukan alasan.
        </p>
      </header>
      <div className="mt-6">
        <ResultClient />
      </div>
    </div>
  );
}
