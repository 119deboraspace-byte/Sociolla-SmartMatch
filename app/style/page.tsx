import type { Metadata } from "next";
import { StyleClient } from "./StyleClient";

export const metadata: Metadata = {
  title: "Pilih Gaya & Budget — Smart-Match",
};

export default function StylePage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Gaya &amp; budget</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Pilih gaya, lalu tentukan budget
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Preset Douyin, Soft Glam, Natural, Bold, atau AI Style Match (2 gaya teratas + alasan). Setelah ini Anda
          diarahkan ke Smart Budget Bundle sesuai profil hasil scan.
        </p>
      </header>
      <div className="mt-6">
        <StyleClient />
      </div>
    </div>
  );
}
