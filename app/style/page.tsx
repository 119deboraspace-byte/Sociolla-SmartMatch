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
          Tulis gaya makeup impianmu, tentukan budget
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Gaya makeup sekarang open type: tulis deskripsi bebas sesuai seleramu, AI Style Match tetap menyarankan tren
          yang cocok dengan profil wajah. Budget boleh dikosongkan untuk unlimited — sistem merekomendasikan produk
          terbaik yang paling sesuai dengan look dan hasil analisis wajahmu. Special Promo hadir sebagai pilihan
          tambahan.
        </p>
      </header>
      <div className="mt-6">
        <StyleClient />
      </div>
    </div>
  );
}
