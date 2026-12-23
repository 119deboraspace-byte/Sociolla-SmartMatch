import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Masuk — Smart-Match",
};

export default function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Member</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Masuk ke akun Anda</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Satu halaman untuk customer dan admin. Guest yang menekan Add to Cart atau ikon keranjang pink di tampilan
          produk diarahkan ke sini lalu dikembalikan ke halaman semula dan item otomatis masuk keranjang. Jika email
          memakai domain <code>@smartmatch.local</code>, sistem otomatis mengenali akun admin dan mengarahkan ke
          dashboard admin.
        </p>
      </header>
      <div className="mt-6">
        <LoginForm />
      </div>
    </div>
  );
}
