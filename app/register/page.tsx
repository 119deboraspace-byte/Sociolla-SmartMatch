import type { Metadata } from "next";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = {
  title: "Daftar — Smart-Match",
};

export default function RegisterPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Member</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Buat akun customer</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Akun customer menyimpan fitur guest ditambah Add to Cart dan halaman keranjang. Tidak ada pendaftaran
          mandiri untuk peran admin.
        </p>
      </header>
      <div className="mt-6">
        <RegisterForm />
      </div>
    </div>
  );
}
