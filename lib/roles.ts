// Helper peran/RBAC — dipakai server untuk validasi akses (bukan hanya UI).

import { ADMIN_ROLES, USER_ROLES, type UserRole } from "./constants";

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

/** Beauty Advisor & Merchandiser adalah peran admin. */
export function isAdminRole(role: string | null | undefined): boolean {
  return typeof role === "string" && (ADMIN_ROLES as readonly string[]).includes(role);
}

/** Akses ke halaman/API admin: hanya BEAUTY_ADVISOR & MERCHANDISER. Customer/guest ditolak. */
export function canAccessAdmin(role: string | null | undefined): boolean {
  return isAdminRole(role);
}

/** Add to cart & keranjang hanya untuk member CUSTOMER (guest & admin tidak). */
export function canUseCart(role: string | null | undefined): boolean {
  return role === "CUSTOMER";
}
