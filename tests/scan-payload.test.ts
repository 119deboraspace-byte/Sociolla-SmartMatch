import { describe, expect, it } from "vitest";
import { FACE_CONFIG } from "@/lib/config";
import { validateCorrectionPayload, validateScanPayload } from "@/lib/scan-payload";

const validScan = {
  faceShape: "oval",
  undertone: "warm",
  skintone: "medium",
  confidence: 0.91,
  lightFlag: false,
  lightNote: null,
  colorSamples: {
    skin: { L: 52, a: 9, b: 21 },
    leftCheek: { L: 51.4, a: 9.3, b: 20.8 },
    rightCheek: { L: 52.5, a: 8.8, b: 21.3 },
    forehead: { L: 53, a: 8.7, b: 21.1 },
  },
  quality: { brightness: 0.62, colorCast: 0.035, blurVariance: 180, faceAreaRatio: 0.28 },
};

describe("validasi payload scan", () => {
  it("menerima payload valid dan membersihkan field asing (mis. foto/landmark)", () => {
    const result = validateScanPayload({
      ...validScan,
      photo: "data:image/jpeg;base64,AAAA",
      landmarks: [[1, 2, 3]],
      needsReview: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.faceShape).toBe("oval");
      expect(result.data.undertone).toBe("warm");
      expect(result.data.skintone).toBe("medium");
      expect(result.data.confidence).toBe(0.91);
      expect(result.data.lightFlag).toBe(false);
      expect("photo" in result.data).toBe(false);
      expect("landmarks" in result.data).toBe(false);
      expect("needsReview" in result.data).toBe(false);
    }
  });

  it("menolak enum, confidence, dan angka sampel warna yang tidak valid", () => {
    expect(validateScanPayload({ ...validScan, faceShape: "segitiga" }).ok).toBe(false);
    expect(validateScanPayload({ ...validScan, undertone: "hijau" }).ok).toBe(false);
    expect(validateScanPayload({ ...validScan, skintone: "very fair" }).ok).toBe(false);
    expect(validateScanPayload({ ...validScan, confidence: 1.2 }).ok).toBe(false);
    expect(validateScanPayload({ ...validScan, confidence: "0.9" }).ok).toBe(false);
    expect(validateScanPayload({ ...validScan, lightFlag: "ya" }).ok).toBe(false);
    expect(
      validateScanPayload({ ...validScan, colorSamples: { ...validScan.colorSamples, skin: { L: 200, a: 1, b: 1 } } }).ok,
    ).toBe(false);
    expect(validateScanPayload(null).ok).toBe(false);
    expect(validateScanPayload([]).ok).toBe(false);
  });

  it("menerima colorSamples/quality null dan memotong lightNote panjang", () => {
    const result = validateScanPayload({
      ...validScan,
      colorSamples: null,
      quality: null,
      lightFlag: true,
      lightNote: "x".repeat(500),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.colorSamples).toBeNull();
      expect(result.data.quality).toBeNull();
      expect(result.data.lightFlag).toBe(true);
      expect(result.data.lightNote?.length).toBe(240);
    }
  });
});

describe("validasi payload koreksi", () => {
  it("menerima koreksi valid dengan alasan yang di-trim", () => {
    const result = validateCorrectionPayload({ field: "undertone", newValue: "cool", reason: "  terlihat lebih sejuk  " });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({ field: "undertone", newValue: "cool", reason: "terlihat lebih sejuk" });
    }
  });

  it("menolak field tak dikenal, nilai salah, dan alasan terlalu pendek/kosong", () => {
    expect(validateCorrectionPayload({ field: "warna", newValue: "cool", reason: "alasan cukup" }).ok).toBe(false);
    expect(validateCorrectionPayload({ field: "undertone", newValue: "ungu", reason: "alasan cukup" }).ok).toBe(false);
    expect(validateCorrectionPayload({ field: "skintone", newValue: "cool", reason: "alasan cukup" }).ok).toBe(false);
    const short = validateCorrectionPayload({
      field: "skintone",
      newValue: "tan",
      reason: "a".repeat(FACE_CONFIG.correction.minReasonLength - 1),
    });
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.error).toMatch(/minimal/i);
    expect(validateCorrectionPayload({ field: "face_shape", newValue: "oval", reason: "   " }).ok).toBe(false);
    expect(
      validateCorrectionPayload({
        field: "face_shape",
        newValue: "oval",
        reason: "a".repeat(FACE_CONFIG.correction.maxReasonLength + 1),
      }).ok,
    ).toBe(false);
  });

  it("menerima ketiga field dengan nilai enum yang sesuai", () => {
    expect(validateCorrectionPayload({ field: "face_shape", newValue: "heart", reason: "bentuk wajah hati" }).ok).toBe(true);
    expect(validateCorrectionPayload({ field: "undertone", newValue: "neutral", reason: "lebih netral" }).ok).toBe(true);
    expect(validateCorrectionPayload({ field: "skintone", newValue: "deep", reason: "lebih gelap" }).ok).toBe(true);
  });
});
