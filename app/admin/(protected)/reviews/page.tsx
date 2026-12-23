import type { Metadata } from "next";
import { connection } from "next/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { labToHex } from "@/lib/color";
import { FACE_CONFIG } from "@/lib/config";
import {
  FACE_SHAPE_LABELS,
  SKINTONE_LABELS,
  UNDERTONE_LABELS,
  type FaceShape,
  type Skintone,
  type Undertone,
} from "@/lib/constants";
import { formatPercent } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { ReviewLabelForm } from "./ReviewLabelForm";

export const instant = false;

export const metadata: Metadata = {
  title: "Tinjauan Hasil — Admin Smart-Match",
};

const FIELD_LABELS: Record<string, string> = {
  face_shape: "Bentuk wajah",
  undertone: "Undertone",
  skintone: "Skintone",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function valueLabel(field: string, value: string | null): string {
  if (!value) return "—";
  if (field === "face_shape") return FACE_SHAPE_LABELS[value as FaceShape] ?? value;
  if (field === "undertone") return UNDERTONE_LABELS[value as Undertone] ?? value;
  if (field === "skintone") return SKINTONE_LABELS[value as Skintone] ?? value;
  return value;
}

function parseSkinHex(colorSamples: string | null): string | null {
  if (!colorSamples) return null;
  try {
    const parsed: unknown = JSON.parse(colorSamples);
    if (parsed === null || typeof parsed !== "object") return null;
    const skin = (parsed as { skin?: unknown }).skin;
    if (skin === null || typeof skin !== "object") return null;
    const record = skin as Record<string, unknown>;
    if ([record.L, record.a, record.b].every((n) => typeof n === "number" && Number.isFinite(n))) {
      return labToHex({ L: record.L as number, a: record.a as number, b: record.b as number });
    }
    return null;
  } catch {
    return null;
  }
}

export default async function AdminReviewsPage() {
  await connection();
  const user = await requireAdminPage("/admin/reviews");
  const canLabel = user.role === "BEAUTY_ADVISOR";

  const scans = await prisma.scanSession.findMany({
    where: {
      OR: [
        { needsReview: true },
        { confidence: { lt: FACE_CONFIG.confidence.threshold } },
        { reviewStatus: { in: ["PENDING", "LABELED"] } },
        { corrections: { some: {} } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { corrections: { orderBy: { createdAt: "desc" } } },
  });

  const pendingCount = scans.filter((scan) => scan.reviewStatus !== "LABELED").length;
  const labeledCount = scans.filter((scan) => scan.reviewStatus === "LABELED").length;

  return (
    <div>
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Antrean tinjauan</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Tinjauan hasil scan</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Kasus confidence &lt; {FACE_CONFIG.confidence.threshold.toFixed(2)}, cahaya buruk, atau yang dikoreksi
          customer. Hanya hasil deteksi, confidence, flag cahaya, sampel warna, dan riwayat koreksi yang ditampilkan —
          tidak ada foto.
        </p>
        <p className="mt-2 text-xs text-muted">
          {pendingCount} menunggu tinjauan · {labeledCount} sudah dilabeli · menampilkan maks. 60 kasus terbaru.
        </p>
      </header>

      {!canLabel ? (
        <p className="mt-4 rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
          Anda masuk sebagai {user.role === "MERCHANDISER" ? "Merchandiser" : user.role}. Pemberian label benar
          khusus peran Beauty Advisor; Anda hanya dapat melihat antrean dan riwayatnya.
        </p>
      ) : null}

      {scans.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-border bg-surface p-5 text-sm text-muted">
          Belum ada kasus tinjauan. Kasus muncul otomatis dari scan ber-confidence rendah, cahaya buruk, atau hasil
          koreksi customer.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {scans.map((scan) => {
            const skinHex = parseSkinHex(scan.colorSamples);
            const lowConfidence = scan.confidence !== null && scan.confidence < FACE_CONFIG.confidence.threshold;
            const labeled = scan.reviewStatus === "LABELED";
            return (
              <article key={scan.id} className="rounded-2xl border border-border bg-background p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-muted">Scan {scan.id}</p>
                    <p className="mt-0.5 text-sm text-muted">{formatDate(scan.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span
                      className={`rounded-full px-2.5 py-1 font-semibold ${
                        labeled ? "bg-foreground text-background" : "bg-accent-soft text-accent"
                      }`}
                    >
                      {labeled ? "Sudah dilabeli" : "Menunggu tinjauan"}
                    </span>
                    {scan.lightFlag ? (
                      <span className="rounded-full border border-warning/40 px-2.5 py-1 font-medium text-warning">
                        Cahaya buruk
                      </span>
                    ) : null}
                    {lowConfidence ? (
                      <span className="rounded-full border border-accent/40 px-2.5 py-1 font-medium text-accent">
                        Confidence rendah
                      </span>
                    ) : null}
                  </div>
                </div>

                <dl className="mt-4 grid gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-border bg-surface p-3">
                    <dt className="text-xs uppercase tracking-wide text-muted">Bentuk wajah</dt>
                    <dd className="mt-1 font-semibold">
                      {scan.faceShape ? (FACE_SHAPE_LABELS[scan.faceShape as FaceShape] ?? scan.faceShape) : "—"}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-border bg-surface p-3">
                    <dt className="text-xs uppercase tracking-wide text-muted">Undertone (k-NN)</dt>
                    <dd className="mt-1 font-semibold">
                      {scan.undertone ? (UNDERTONE_LABELS[scan.undertone as Undertone] ?? scan.undertone) : "—"}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-border bg-surface p-3">
                    <dt className="text-xs uppercase tracking-wide text-muted">Skintone</dt>
                    <dd className="mt-1 font-semibold">
                      {scan.skintone ? (SKINTONE_LABELS[scan.skintone as Skintone] ?? scan.skintone) : "—"}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-border bg-surface p-3">
                    <dt className="text-xs uppercase tracking-wide text-muted">Confidence</dt>
                    <dd className={`mt-1 font-semibold ${lowConfidence ? "text-accent" : ""}`}>
                      {scan.confidence !== null ? formatPercent(scan.confidence, 1) : "—"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
                  {skinHex ? (
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 rounded-full border border-border"
                        style={{ backgroundColor: skinHex }}
                      />
                      Sampel warna kulit: {skinHex}
                    </span>
                  ) : null}
                  {scan.lightNote ? <span>Catatan cahaya: {scan.lightNote}</span> : null}
                </div>

                {scan.corrections.length > 0 ? (
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold">Riwayat koreksi &amp; label</h3>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {scan.corrections.map((correction) => (
                        <li key={correction.id} className="rounded-lg border border-border bg-surface px-3 py-2">
                          <span className="font-medium">
                            {FIELD_LABELS[correction.field] ?? correction.field}:{" "}
                            {valueLabel(correction.field, correction.oldValue)} →{" "}
                            {valueLabel(correction.field, correction.newValue)}
                          </span>
                          <span className="block text-xs text-muted">
                            {correction.type === "ADMIN_LABEL" ? "Label admin" : "Koreksi customer"} ·{" "}
                            {correction.actorRole} · {formatDate(correction.createdAt)}
                          </span>
                          <span className="mt-0.5 block text-xs">Alasan: {correction.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {canLabel ? (
                  <ReviewLabelForm
                    key={scan.id}
                    scanId={scan.id}
                    faceShape={scan.faceShape as FaceShape | null}
                    undertone={scan.undertone as Undertone | null}
                    skintone={scan.skintone as Skintone | null}
                    alreadyLabeled={labeled}
                  />
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
