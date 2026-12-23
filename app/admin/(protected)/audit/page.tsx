import type { Metadata } from "next";
import { connection } from "next/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export const instant = false;

export const metadata: Metadata = {
  title: "Audit Log — Admin Smart-Match",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function shorten(value: string | null, max = 220): string {
  if (!value) return "—";
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

const ACTION_LABELS: Record<string, string> = {
  CREATE: "Buat",
  UPDATE: "Ubah",
  DELETE: "Hapus",
  UPDATE_STOCK: "Ubah stok",
  LABEL: "Label tinjauan",
  LOGIN: "Login",
  APPROVE: "Setujui",
  REJECT: "Tolak",
};

export default async function AdminAuditPage() {
  await connection();
  await requireAdminPage("/admin/audit");

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const total = await prisma.auditLog.count();

  return (
    <div>
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Audit log</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Jejak perubahan append-only</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Mencatat aktor, waktu, objek, nilai lama, nilai baru, dan alasan. Log hanya dapat dibaca dan ditambah; tidak
          ada aksi ubah atau hapus log di aplikasi.
        </p>
        <p className="mt-2 text-xs text-muted">
          Menampilkan {logs.length} dari {total} entri terbaru (maks. 100).
        </p>
      </header>

      {logs.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-surface p-5 text-sm text-muted">
          Belum ada entri audit. Login admin, perubahan katalog, label tinjauan, dan perubahan aturan akan tercatat di
          sini.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-background">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-surface text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2.5">Waktu</th>
                <th className="px-3 py-2.5">Aktor</th>
                <th className="px-3 py-2.5">Aksi</th>
                <th className="px-3 py-2.5">Objek</th>
                <th className="px-3 py-2.5">Nilai lama</th>
                <th className="px-3 py-2.5">Nilai baru</th>
                <th className="px-3 py-2.5">Alasan</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-t border-border align-top">
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted">{formatDate(log.createdAt)}</td>
                  <td className="px-3 py-2.5">
                    <span className="block font-medium">{log.actorEmail ?? log.actorId ?? "sistem"}</span>
                    <span className="block text-xs text-muted">{log.actorRole ?? "—"}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold">
                      {ACTION_LABELS[log.action] ?? log.action}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="block font-medium">{log.objectType}</span>
                    {log.objectId ? (
                      <span className="block break-all font-mono text-[11px] text-muted">{log.objectId}</span>
                    ) : null}
                  </td>
                  <td className="max-w-64 px-3 py-2.5">
                    {log.oldValue ? (
                      <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-words rounded bg-surface p-1.5 text-[11px]">
                        {shorten(log.oldValue)}
                      </pre>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="max-w-64 px-3 py-2.5">
                    {log.newValue ? (
                      <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-words rounded bg-surface p-1.5 text-[11px]">
                        {shorten(log.newValue)}
                      </pre>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="max-w-48 px-3 py-2.5 text-xs">{log.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
