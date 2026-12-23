import type { Metadata } from "next";
import { AdminLoginForm } from "./AdminLoginForm";

export const metadata: Metadata = {
  title: "Masuk Admin — Smart-Match",
};

export default function AdminLoginPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Area admin</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Login admin terpisah</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Halaman ini terpisah dari login customer. Semua akses admin divalidasi di server berdasarkan peran akun.
        </p>
      </header>
      <div className="mt-6">
        <AdminLoginForm />
      </div>
    </div>
  );
}
