// Penyimpanan hasil scan di perangkat (sessionStorage) — TANPA foto.
// Foto wajah & landmark tidak pernah ikut disimpan/dikirim.

import type { Lab } from "./color";
import {
  FACE_SHAPES,
  SKINTONES,
  UNDERTONES,
  type FaceShape,
  type Skintone,
  type Undertone,
} from "./constants";

export const SCAN_STORAGE_KEY = "smartmatch:scan";
export const CONSENT_STORAGE_KEY = "smartmatch:consent";
export const STORAGE_EVENT = "smartmatch:storage";

export const SCAN_SOURCES = ["camera", "upload", "preset", "manual"] as const;
export type ScanSource = (typeof SCAN_SOURCES)[number];

export type ScanRegionLabs = {
  leftCheek: Lab;
  rightCheek: Lab;
  forehead: Lab;
};

export type StoredQuality = {
  brightness: number;
  colorCast: number;
  blurVariance: number;
  faceAreaRatio: number;
};

export type ReviewStatus = "NONE" | "PENDING" | "LABELED";

export type StoredScan = {
  scanId: string | null;
  source: ScanSource;
  manual: boolean;
  faceShape: FaceShape;
  undertone: Undertone;
  skintone: Skintone;
  /** null untuk input manual */
  confidence: number | null;
  faceShapeConfidence: number | null;
  undertoneConfidence: number | null;
  skintoneConfidence: number | null;
  lightFlag: boolean;
  lightNote: string | null;
  needsReview: boolean;
  reviewStatus: ReviewStatus;
  skinLab: Lab | null;
  regionLabs: ScanRegionLabs | null;
  quality: StoredQuality | null;
  /** Waktu inference + analisis (ms); null untuk input manual. */
  elapsedMs: number | null;
  correctedFields: string[];
  /** true setelah user mengonfirmasi peringatan confidence rendah / cahaya buruk */
  confirmed: boolean;
  createdAt: string;
};

function isFaceShape(value: unknown): value is FaceShape {
  return typeof value === "string" && (FACE_SHAPES as readonly string[]).includes(value);
}
function isUndertone(value: unknown): value is Undertone {
  return typeof value === "string" && (UNDERTONES as readonly string[]).includes(value);
}
function isSkintone(value: unknown): value is Skintone {
  return typeof value === "string" && (SKINTONES as readonly string[]).includes(value);
}

function isLab(value: unknown): value is Lab {
  if (value === null || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return [record.L, record.a, record.b].every((n) => typeof n === "number" && Number.isFinite(n));
}

function emitStorageChange(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // abaikan
  }
}

/** Parse & validasi JSON hasil scan yang tersimpan di perangkat. */
export function parseStoredScan(raw: string): StoredScan | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (!isFaceShape(record.faceShape) || !isUndertone(record.undertone) || !isSkintone(record.skintone)) {
      return null;
    }
    if (!(SCAN_SOURCES as readonly string[]).includes(String(record.source))) return null;
    return {
      scanId: typeof record.scanId === "string" ? record.scanId : null,
      source: record.source as ScanSource,
      manual: record.manual === true,
      faceShape: record.faceShape,
      undertone: record.undertone,
      skintone: record.skintone,
      confidence: typeof record.confidence === "number" ? record.confidence : null,
      faceShapeConfidence: typeof record.faceShapeConfidence === "number" ? record.faceShapeConfidence : null,
      undertoneConfidence: typeof record.undertoneConfidence === "number" ? record.undertoneConfidence : null,
      skintoneConfidence: typeof record.skintoneConfidence === "number" ? record.skintoneConfidence : null,
      lightFlag: record.lightFlag === true,
      lightNote: typeof record.lightNote === "string" ? record.lightNote : null,
      needsReview: record.needsReview === true,
      reviewStatus:
        record.reviewStatus === "PENDING" || record.reviewStatus === "LABELED" ? record.reviewStatus : "NONE",
      skinLab: isLab(record.skinLab) ? record.skinLab : null,
      regionLabs:
        record.regionLabs !== null &&
        typeof record.regionLabs === "object" &&
        isLab((record.regionLabs as Record<string, unknown>).leftCheek) &&
        isLab((record.regionLabs as Record<string, unknown>).rightCheek) &&
        isLab((record.regionLabs as Record<string, unknown>).forehead)
          ? (record.regionLabs as ScanRegionLabs)
          : null,
      quality:
        record.quality !== null && typeof record.quality === "object"
          ? (record.quality as StoredQuality)
          : null,
      elapsedMs: typeof record.elapsedMs === "number" ? record.elapsedMs : null,
      correctedFields: Array.isArray(record.correctedFields)
        ? record.correctedFields.filter((f): f is string => typeof f === "string")
        : [],
      confirmed: record.confirmed === true,
      createdAt: typeof record.createdAt === "string" ? record.createdAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/** Snapshot mentah sessionStorage untuk useSyncExternalStore (stabil, primitif). */
export function getScanRawSnapshot(): string | null {
  try {
    return window.sessionStorage.getItem(SCAN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getConsentSnapshot(): "granted" | "denied" {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) === "granted" ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

export function subscribeStorage(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

export function saveStoredScan(scan: StoredScan): void {
  try {
    window.sessionStorage.setItem(SCAN_STORAGE_KEY, JSON.stringify(scan));
    emitStorageChange();
  } catch {
    // sessionStorage tidak tersedia (mode privat) — hasil tetap bisa dipakai di memori halaman.
  }
}

export function loadStoredScan(): StoredScan | null {
  const raw = getScanRawSnapshot();
  return raw ? parseStoredScan(raw) : null;
}

export function updateStoredScan(patch: Partial<StoredScan>): StoredScan | null {
  const current = loadStoredScan();
  if (!current) return null;
  const next = { ...current, ...patch };
  saveStoredScan(next);
  return next;
}

export function clearStoredScan(): void {
  try {
    window.sessionStorage.removeItem(SCAN_STORAGE_KEY);
    emitStorageChange();
  } catch {
    // abaikan
  }
}

export function hasLocalScanConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) === "granted";
  } catch {
    return false;
  }
}

export function grantLocalScanConsent(): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, "granted");
    emitStorageChange();
  } catch {
    // abaikan
  }
}

export const SOURCE_LABELS: Record<ScanSource, string> = {
  camera: "Kamera",
  upload: "Unggah foto",
  preset: "Preset sample (data dummy)",
  manual: "Input manual",
};
