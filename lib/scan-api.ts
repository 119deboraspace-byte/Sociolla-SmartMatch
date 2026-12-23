// Helper fetch sisi klien untuk API scan & koreksi.
// Hanya mengirim hasil analisis (angka, enum, sampel CIELAB) — tanpa foto/landmark.

import type { Lab } from "./color";
import type { ReviewStatus, StoredScan } from "./scan-storage";

export type PersistedScan = {
  scanId: string | null;
  needsReview: boolean;
  reviewStatus: ReviewStatus;
};

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body !== null && typeof body === "object" && typeof (body as { error?: unknown }).error === "string") {
      return (body as { error: string }).error;
    }
  } catch {
    // abaikan
  }
  return fallback;
}

export function buildScanApiPayload(scan: StoredScan) {
  const skin: Lab | null = scan.skinLab;
  const regions = scan.regionLabs;
  return {
    faceShape: scan.faceShape,
    undertone: scan.undertone,
    skintone: scan.skintone,
    confidence: scan.confidence ?? 0,
    lightFlag: scan.lightFlag,
    lightNote: scan.lightNote,
    colorSamples:
      skin && regions
        ? {
            skin,
            leftCheek: regions.leftCheek,
            rightCheek: regions.rightCheek,
            forehead: regions.forehead,
          }
        : null,
    quality: scan.quality,
  };
}

/** Simpan hasil scan ke server (kecuali input manual yang tidak perlu masuk antrean). */
export async function persistScan(scan: StoredScan): Promise<PersistedScan> {
  if (scan.manual) {
    return { scanId: null, needsReview: false, reviewStatus: "NONE" };
  }
  const response = await fetch("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildScanApiPayload(scan)),
  });
  if (!response.ok) {
    throw new Error(await readError(response, "Gagal menyimpan hasil scan."));
  }
  const data = (await response.json()) as PersistedScan;
  return {
    scanId: data.scanId ?? null,
    needsReview: data.needsReview === true,
    reviewStatus: data.reviewStatus ?? "NONE",
  };
}

export async function postConsent(type: "PRIVACY_SCAN" | "ANALYTICS", granted: boolean): Promise<void> {
  const response = await fetch("/api/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, granted }),
  });
  if (!response.ok) throw new Error(await readError(response, "Gagal mencatat persetujuan."));
}

export type CorrectionPayload = {
  field: "face_shape" | "undertone" | "skintone";
  newValue: string;
  reason: string;
};

export type CorrectionResponse = {
  ok: true;
  scanId: string;
  field: CorrectionPayload["field"];
  oldValue: string;
  newValue: string;
  needsReview: boolean;
  reviewStatus: ReviewStatus;
};

export async function submitCorrection(scanId: string, payload: CorrectionPayload): Promise<CorrectionResponse> {
  const response = await fetch(`/api/scan/${encodeURIComponent(scanId)}/corrections`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await readError(response, "Gagal menyimpan koreksi."));
  return (await response.json()) as CorrectionResponse;
}
