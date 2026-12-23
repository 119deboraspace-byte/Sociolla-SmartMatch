// Validasi payload API scan & koreksi. Hanya menerima hasil analisis (angka,
// enum, sampel warna CIELAB) — TIDAK ada foto/landmark/base64 yang disimpan.

import type { Lab } from "./color";
import { FACE_CONFIG } from "./config";
import {
  FACE_SHAPES,
  SKINTONES,
  UNDERTONES,
  type FaceShape,
  type Skintone,
  type Undertone,
} from "./constants";

export type ColorSamplesPayload = {
  skin: Lab;
  leftCheek: Lab;
  rightCheek: Lab;
  forehead: Lab;
};

export type QualityPayload = {
  brightness: number;
  colorCast: number;
  blurVariance: number;
  faceAreaRatio: number;
};

export type SanitizedScanPayload = {
  faceShape: FaceShape;
  undertone: Undertone;
  skintone: Skintone;
  confidence: number;
  lightFlag: boolean;
  lightNote: string | null;
  colorSamples: ColorSamplesPayload | null;
  quality: QualityPayload | null;
};

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && (options as readonly string[]).includes(value);
}

function isNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function parseLab(value: unknown): { value: Lab } | { error: string } {
  const record = asRecord(value);
  if (!record) return { error: "Sampel warna tidak valid." };
  if (!isNumberInRange(record.L, 0, 100) || !isNumberInRange(record.a, -128, 127) || !isNumberInRange(record.b, -128, 127)) {
    return { error: "Nilai CIELAB sampel warna di luar rentang." };
  }
  return { value: { L: round4(record.L), a: round4(record.a), b: round4(record.b) } };
}

function parseColorSamples(value: unknown): { value: ColorSamplesPayload | null } | { error: string } {
  if (value === null || value === undefined) return { value: null };
  const record = asRecord(value);
  if (!record) return { error: "colorSamples harus berupa objek." };
  const keys = ["skin", "leftCheek", "rightCheek", "forehead"] as const;
  const parsed: Partial<ColorSamplesPayload> = {};
  for (const key of keys) {
    const item = parseLab(record[key]);
    if ("error" in item) return { error: item.error };
    parsed[key] = item.value;
  }
  return { value: parsed as ColorSamplesPayload };
}

function parseQuality(value: unknown): { value: QualityPayload | null } | { error: string } {
  if (value === null || value === undefined) return { value: null };
  const record = asRecord(value);
  if (!record) return { error: "quality harus berupa objek." };
  if (
    !isNumberInRange(record.brightness, 0, 1) ||
    !isNumberInRange(record.colorCast, 0, 1) ||
    !isNumberInRange(record.blurVariance, 0, 1_000_000) ||
    !isNumberInRange(record.faceAreaRatio, 0, 1)
  ) {
    return { error: "Metrik kualitas gambar tidak valid." };
  }
  return {
    value: {
      brightness: round4(record.brightness),
      colorCast: round4(record.colorCast),
      blurVariance: round4(record.blurVariance),
      faceAreaRatio: round4(record.faceAreaRatio),
    },
  };
}

/** Validasi payload POST /api/scan lalu bersihkan hanya field yang diizinkan. */
export function validateScanPayload(value: unknown): ValidationResult<SanitizedScanPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };

  if (!isOneOf(record.faceShape, FACE_SHAPES)) return { ok: false, error: "faceShape tidak valid." };
  if (!isOneOf(record.undertone, UNDERTONES)) return { ok: false, error: "undertone tidak valid." };
  if (!isOneOf(record.skintone, SKINTONES)) return { ok: false, error: "skintone tidak valid." };
  if (!isNumberInRange(record.confidence, 0, 1)) return { ok: false, error: "confidence harus 0..1." };
  if (record.lightFlag !== undefined && typeof record.lightFlag !== "boolean") {
    return { ok: false, error: "lightFlag harus boolean." };
  }
  if (record.lightNote !== undefined && record.lightNote !== null && typeof record.lightNote !== "string") {
    return { ok: false, error: "lightNote harus string atau null." };
  }
  const lightNoteRaw = typeof record.lightNote === "string" ? record.lightNote.trim().slice(0, 240) : "";
  const samples = parseColorSamples(record.colorSamples);
  if ("error" in samples) return { ok: false, error: samples.error };
  const quality = parseQuality(record.quality);
  if ("error" in quality) return { ok: false, error: quality.error };

  return {
    ok: true,
    data: {
      faceShape: record.faceShape,
      undertone: record.undertone,
      skintone: record.skintone,
      confidence: round4(record.confidence),
      lightFlag: record.lightFlag === true,
      lightNote: lightNoteRaw.length > 0 ? lightNoteRaw : null,
      colorSamples: samples.value,
      quality: quality.value,
    },
  };
}

export type CorrectionField = "face_shape" | "undertone" | "skintone";

export type SanitizedCorrectionPayload = {
  field: CorrectionField;
  newValue: string;
  reason: string;
};

export const CORRECTION_FIELDS: readonly CorrectionField[] = ["face_shape", "undertone", "skintone"];

export function allowedValuesForCorrectionField(field: CorrectionField): readonly string[] {
  if (field === "face_shape") return FACE_SHAPES;
  if (field === "undertone") return UNDERTONES;
  return SKINTONES;
}

/** Validasi payload koreksi manual (alasan wajib). */
export function validateCorrectionPayload(value: unknown): ValidationResult<SanitizedCorrectionPayload> {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };
  if (!isOneOf(record.field, CORRECTION_FIELDS)) return { ok: false, error: "field koreksi tidak dikenal." };
  const values = allowedValuesForCorrectionField(record.field);
  if (!isOneOf(record.newValue, values)) return { ok: false, error: "Nilai koreksi tidak valid untuk field ini." };
  if (typeof record.reason !== "string") return { ok: false, error: "Alasan koreksi wajib diisi." };
  const reason = record.reason.trim();
  if (reason.length < FACE_CONFIG.correction.minReasonLength) {
    return {
      ok: false,
      error: `Alasan koreksi minimal ${FACE_CONFIG.correction.minReasonLength} karakter.`,
    };
  }
  if (reason.length > FACE_CONFIG.correction.maxReasonLength) {
    return {
      ok: false,
      error: `Alasan koreksi maksimal ${FACE_CONFIG.correction.maxReasonLength} karakter.`,
    };
  }
  return { ok: true, data: { field: record.field, newValue: record.newValue, reason } };
}
