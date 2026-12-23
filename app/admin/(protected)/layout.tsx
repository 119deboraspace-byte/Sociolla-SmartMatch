import Link from "next/link";
import type { ReactNode } from "react";
import { AdminHeader } from "../AdminHeader";

export default function AdminProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <div>
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/admin/dashboard" className="flex items-center gap-2 font-semibold tracking-tight">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-accent" />
              Admin Smart-Match
            </Link>
            <nav aria-label="Navigasi admin" className="flex flex-wrap items-center gap-3 text-sm sm:gap-4">
              <Link href="/admin/dashboard" className="font-medium hover:text-accent">
                Dashboard
              </Link>
              <Link href="/admin/reviews" className="font-medium hover:text-accent">
                Tinjauan
              </Link>
              <Link href="/admin/catalog" className="font-medium hover:text-accent">
                Katalog
              </Link>
              <Link href="/admin/promo" className="font-medium hover:text-accent">
                Promo
              </Link>
              <Link href="/admin/eval" className="font-medium hover:text-accent">
                Evaluasi AI
              </Link>
              <Link href="/admin/audit" className="font-medium hover:text-accent">
                Audit
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <AdminHeader />
            <Link href="/" className="font-medium hover:text-accent">
              Situs
            </Link>
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
    </div>
  );
}
