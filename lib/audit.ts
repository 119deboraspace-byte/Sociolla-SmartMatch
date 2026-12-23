// Audit log append-only: hanya operasi CREATE (tidak ada update/delete).
// Dipakai route admin untuk mencatat aktor, waktu, objek, nilai lama, nilai baru, alasan.

import type { Prisma } from "@prisma/client";
import type { prisma as appPrisma } from "./prisma";

type AuditDb = Prisma.TransactionClient | typeof appPrisma;

export type AuditActor = { id: string; email: string; role: string };

export type AuditInput = {
  actor: AuditActor;
  action: string;
  objectType: string;
  objectId?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
  reason?: string | null;
};

const MAX_VALUE_LENGTH = 4000;

/** Serialisasi nilai lama/baru ke string aman (JSON untuk objek, dipotong maks. 4000 karakter). */
export function serializeAuditValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  let text: string;
  if (typeof value === "string") {
    text = value;
  } else {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  }
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

export async function writeAuditLog(db: AuditDb, input: AuditInput): Promise<void> {
  const reasonRaw = typeof input.reason === "string" ? input.reason.trim() : "";
  await db.auditLog.create({
    data: {
      actorId: input.actor.id,
      actorEmail: input.actor.email,
      actorRole: input.actor.role,
      action: input.action,
      objectType: input.objectType,
      objectId: input.objectId ?? null,
      oldValue: serializeAuditValue(input.oldValue),
      newValue: serializeAuditValue(input.newValue),
      reason: reasonRaw.length > 0 ? reasonRaw.slice(0, 300) : null,
    },
  });
}
