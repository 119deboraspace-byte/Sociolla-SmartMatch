import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { labToRgb, rgbToLab } from "@/lib/color";
import { FACE_CONFIG } from "@/lib/config";
import {
  analyzeFaceProfile,
  classifyFaceShape,
  classifySkintone,
  computeOverallConfidence,
  evaluateQuality,
  faceShapeRatios,
  pointsFromLandmarks,
  type FaceShapePoints,
  type QualityMetrics,
} from "@/lib/face-analysis";
import { FACE_SHAPES, FACE_SHAPE_LABELS, type FaceShape } from "@/lib/constants";
import { PRESET_SAMPLES, analyzePresetSample, presetSwatchHex, syntheticFacePoints } from "@/lib/preset-samples";
import { parseUndertoneCsv, type UndertonePrediction } from "@/lib/undertone-knn";

const GOOD_METRICS: QualityMetrics = {
  faceCount: 1,
  brightness: 0.6,
  colorCast: 0.03,
  blurVariance: 150,
  faceAreaRatio: 0.25,
};

describe("konversi warna CIELAB", () => {
  it("putih mendekati L*=100, hitam L*=0", () => {
    expect(rgbToLab({ r: 255, g: 255, b: 255 }).L).toBeCloseTo(100, 0);
    expect(rgbToLab({ r: 0, g: 0, b: 0 }).L).toBeCloseTo(0, 0);
  });

  it("roundtrip sRGB → CIELAB → sRGB dalam toleransi ±1", () => {
    for (const rgb of [
      { r: 220, g: 170, b: 140 },
      { r: 53, g: 24, b: 12 },
      { r: 200, g: 80, b: 90 },
      { r: 10, g: 120, b: 180 },
    ]) {
      const back = labToRgb(rgbToLab(rgb));
      expect(Math.abs(back.r - rgb.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.g - rgb.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.b - rgb.b)).toBeLessThanOrEqual(1);
    }
  });
});

describe("quality gate /scan", () => {
  it("lolos untuk gambar baik dengan tepat satu wajah", () => {
    const gate = evaluateQuality(GOOD_METRICS);
    expect(gate.pass).toBe(true);
    expect(gate.lightFlag).toBe(false);
    expect(gate.errors).toHaveLength(0);
    expect(gate.warnings).toHaveLength(0);
  });

  it("menolak tanpa wajah dan lebih dari satu wajah", () => {
    const none = evaluateQuality({ ...GOOD_METRICS, faceCount: 0 });
    expect(none.pass).toBe(false);
    expect(none.errors.map((e) => e.code)).toContain("NO_FACE");
    expect(none.errors.map((e) => e.code)).not.toContain("FACE_TOO_SMALL");

    const many = evaluateQuality({ ...GOOD_METRICS, faceCount: 2 });
    expect(many.pass).toBe(false);
    expect(many.errors.map((e) => e.code)).toEqual(["MULTIPLE_FACES"]);
  });

  it("menolak wajah terlalu kecil dan gambar buram", () => {
    const small = evaluateQuality({ ...GOOD_METRICS, faceAreaRatio: 0.01 });
    expect(small.pass).toBe(false);
    expect(small.errors.map((e) => e.code)).toContain("FACE_TOO_SMALL");

    const blurry = evaluateQuality({ ...GOOD_METRICS, blurVariance: 3 });
    expect(blurry.pass).toBe(false);
    expect(blurry.errors.map((e) => e.code)).toContain("BLURRY");
  });

  it("cahaya redup/terang/color cast menjadi peringatan yang bisa dikonfirmasi", () => {
    const dark = evaluateQuality({ ...GOOD_METRICS, brightness: 0.1 });
    expect(dark.pass).toBe(true);
    expect(dark.lightFlag).toBe(true);
    expect(dark.warnings.map((w) => w.code)).toEqual(["TOO_DARK"]);

    const bright = evaluateQuality({ ...GOOD_METRICS, brightness: 0.99 });
    expect(bright.warnings.map((w) => w.code)).toEqual(["TOO_BRIGHT"]);

    const cast = evaluateQuality({ ...GOOD_METRICS, colorCast: 0.4 });
    expect(cast.pass).toBe(true);
    expect(cast.lightFlag).toBe(true);
    expect(cast.warnings.map((w) => w.code)).toEqual(["COLOR_CAST"]);
  });
});

describe("bentuk wajah dari rasio landmark", () => {
  it("mengenali kelima prototipe bentuk wajah", () => {
    for (const shape of FACE_SHAPES) {
      const prototype = FACE_CONFIG.faceShape.prototypes[shape];
      const points = syntheticFacePoints(prototype.heightWidth, prototype.jawCheek, prototype.foreheadCheek);
      const ratios = faceShapeRatios(points);
      expect(ratios.heightWidth).toBeCloseTo(prototype.heightWidth, 5);
      expect(ratios.jawCheek).toBeCloseTo(prototype.jawCheek, 5);
      expect(ratios.foreheadCheek).toBeCloseTo(prototype.foreheadCheek, 5);
      const result = classifyFaceShape(points);
      expect(result.faceShape).toBe(shape);
      expect(result.confidence).toBeGreaterThan(0.95);
      const sum = FACE_SHAPES.reduce((acc, s) => acc + result.probabilities[s], 0);
      expect(sum).toBeCloseTo(1, 2);
    }
  });

  it("memberi confidence lebih rendah untuk bentuk di antara dua prototipe", () => {
    const round = FACE_CONFIG.faceShape.prototypes.round;
    const oval = FACE_CONFIG.faceShape.prototypes.oval;
    const mid = syntheticFacePoints(
      (round.heightWidth + oval.heightWidth) / 2,
      (round.jawCheek + oval.jawCheek) / 2,
      (round.foreheadCheek + oval.foreheadCheek) / 2,
    );
    const result = classifyFaceShape(mid);
    expect(result.confidence).toBeLessThan(0.9);
    expect(result.confidence).toBeGreaterThan(0.3);
  });

  it("mengonversi landmark ternormalisasi ke koordinat piksel", () => {
    const landmarks = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
    landmarks[10] = { x: 0.5, y: 0.2 };
    landmarks[152] = { x: 0.5, y: 0.8 };
    landmarks[234] = { x: 0.3, y: 0.5 };
    landmarks[454] = { x: 0.7, y: 0.5 };
    landmarks[172] = { x: 0.35, y: 0.65 };
    landmarks[397] = { x: 0.65, y: 0.65 };
    landmarks[21] = { x: 0.33, y: 0.35 };
    landmarks[251] = { x: 0.67, y: 0.35 };
    const points: FaceShapePoints = pointsFromLandmarks(landmarks, 1000, 500);
    expect(points.chin).toEqual({ x: 500, y: 400 });
    const ratios = faceShapeRatios(points);
    expect(ratios.heightWidth).toBeCloseTo(300 / 400, 5);
    expect(ratios.jawCheek).toBeCloseTo(300 / 400, 5);
    expect(ratios.foreheadCheek).toBeCloseTo(340 / 400, 5);
    expect(() => pointsFromLandmarks([], 100, 100)).toThrow(/tidak tersedia/);
  });

  it("semua bentuk punya label bahasa Indonesia", () => {
    for (const shape of FACE_SHAPES) {
      expect(FACE_SHAPE_LABELS[shape as FaceShape].length).toBeGreaterThan(2);
    }
  });
});

describe("skintone dari CIELAB", () => {
  it("mengklasifikasi lima kelas berdasarkan L*", () => {
    expect(classifySkintone({ L: 72, a: 10, b: 15 }).skintone).toBe("fair");
    expect(classifySkintone({ L: 60, a: 10, b: 15 }).skintone).toBe("light");
    expect(classifySkintone({ L: 50, a: 10, b: 15 }).skintone).toBe("medium");
    expect(classifySkintone({ L: 40, a: 10, b: 15 }).skintone).toBe("tan");
    expect(classifySkintone({ L: 28, a: 10, b: 15 }).skintone).toBe("deep");
  });

  it("confidence turun di dekat ambang", () => {
    const atBoundary = classifySkintone({ L: FACE_CONFIG.skintone.fairMinL, a: 10, b: 15 });
    expect(atBoundary.skintone).toBe("fair");
    expect(atBoundary.confidence).toBeCloseTo(0.5, 2);
    const far = classifySkintone({ L: 75, a: 10, b: 15 });
    expect(far.confidence).toBe(1);
  });
});

describe("confidence gabungan", () => {
  it("menggabungkan komponen dengan bobot dan menandai < 0.70 untuk review", () => {
    const allHigh = computeOverallConfidence({ undertone: 1, skintone: 1, faceShape: 1 });
    expect(allHigh.overall).toBe(1);
    expect(allHigh.needsReview).toBe(false);

    const low = computeOverallConfidence({ undertone: 0.4, skintone: 0.6, faceShape: 0.6 });
    expect(low.overall).toBeLessThan(FACE_CONFIG.confidence.threshold);
    expect(low.needsReview).toBe(true);
  });

  it("analyzeFaceProfile menandai needsReview saat confidence rendah", () => {
    const weakPrediction: UndertonePrediction = {
      undertone: "neutral",
      confidence: 0.3,
      probabilities: { cool: 0.35, neutral: 0.4, warm: 0.25 },
      neighbors: [],
      k: 7,
    };
    const quality = evaluateQuality(GOOD_METRICS);
    const core = analyzeFaceProfile({
      points: syntheticFacePoints(1.38, 0.8, 0.9),
      skinLab: { L: 50, a: 10, b: 15 },
      undertonePrediction: weakPrediction,
      quality,
    });
    expect(core.confidence).toBeLessThan(0.7);
    expect(core.needsReview).toBe(true);
    expect(core.lightFlag).toBe(false);
  });
});

describe("preset sample dummy (demo tanpa kamera)", () => {
  const training = parseUndertoneCsv(readFileSync(resolve(process.cwd(), "public/data/undertone_train.csv"), "utf8"));

  const expectations: Record<string, { faceShape: string; undertone: string; skintone: string; lightFlag: boolean }> = {
    "preset-oval-warm-medium": { faceShape: "oval", undertone: "warm", skintone: "medium", lightFlag: false },
    "preset-round-cool-fair": { faceShape: "round", undertone: "cool", skintone: "fair", lightFlag: false },
    "preset-heart-neutral-tan-dim": { faceShape: "heart", undertone: "neutral", skintone: "tan", lightFlag: true },
    "preset-oblong-warm-deep": { faceShape: "oblong", undertone: "warm", skintone: "deep", lightFlag: false },
  };

  it("semua preset menghasilkan klasifikasi yang diharapkan", () => {
    expect(PRESET_SAMPLES).toHaveLength(4);
    for (const sample of PRESET_SAMPLES) {
      const result = analyzePresetSample(sample, training);
      const expected = expectations[sample.id];
      expect(expected).toBeDefined();
      expect(result.faceShape).toBe(expected.faceShape);
      expect(result.undertone).toBe(expected.undertone);
      expect(result.skintone).toBe(expected.skintone);
      expect(result.lightFlag).toBe(expected.lightFlag);
      expect(result.needsReview).toBe(expected.lightFlag);
      expect(result.confidence).toBeGreaterThanOrEqual(FACE_CONFIG.confidence.threshold);
      expect(presetSwatchHex(sample)).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("preset cahaya redup menandai antrean review", () => {
    const dim = PRESET_SAMPLES.find((s) => s.id === "preset-heart-neutral-tan-dim")!;
    const result = analyzePresetSample(dim, training);
    expect(result.quality.warnings.map((w) => w.code)).toContain("TOO_DARK");
    expect(result.lightNote).toMatch(/redup/i);
  });

  it("analisis preset selesai jauh di bawah 3 detik", () => {
    const start = performance.now();
    for (let i = 0; i < 10; i += 1) {
      analyzePresetSample(PRESET_SAMPLES[0], training);
    }
    const perRun = (performance.now() - start) / 10;
    expect(perRun).toBeLessThan(3000);
  });
});
