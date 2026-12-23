// Validasi akses admin di server (halaman & API). Guest diarahkan ke /admin/login;
// user non-admin (customer) ditolak; peran tertentu bisa dibatasi per aksi.

import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getCurrentUser, type PublicUser } from "./auth";
import { canAccessAdmin } from "./roles";

/** Guard halaman admin: dipanggil di Server Component setelah connection(). */
export async function requireAdminPage(
  nextPath: string,
  allowedRoles?: readonly string[],
): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/admin/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (!canAccessAdmin(user.role)) {
    redirect("/admin/ditolak");
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect("/admin/ditolak?alasan=peran");
  }
  return user;
}

/** Guard API admin: 401 untuk guest, 403 untuk customer/peran yang tidak diizinkan. */
export async function requireAdminApi(
  allowedRoles?: readonly string[],
): Promise<{ user: PublicUser } | { response: NextResponse }> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      response: NextResponse.json({ error: "Silakan masuk sebagai admin terlebih dahulu." }, { status: 401 }),
    };
  }
  if (!canAccessAdmin(user.role)) {
    return { response: NextResponse.json({ error: "Akses ditolak: halaman ini khusus admin." }, { status: 403 }) };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      response: NextResponse.json(
        { error: "Peran Anda tidak diizinkan untuk melakukan aksi ini." },
        { status: 403 },
      ),
    };
  }
  return { user };
}
