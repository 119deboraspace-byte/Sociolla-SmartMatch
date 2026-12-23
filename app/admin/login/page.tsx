import { redirect } from "next/navigation";

// Login admin & customer kini satu halaman: /login (email @smartmatch.local otomatis admin).
export default function AdminLoginPage() {
  redirect("/login");
}
