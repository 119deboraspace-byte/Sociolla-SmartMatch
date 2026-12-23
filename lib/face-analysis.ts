// Analisis wajah murni (tanpa DOM / MediaPipe): quality gate, bentuk wajah
// dari rasio landmark, skintone dari CIELAB, dan penggabungan confidence.
// Semua ambang batas ada di FACE_CONFIG (lib/config.ts).

import { roundTo, type Lab } from "./color";
import { FACE_CONFIG } from "./config";
import {
  FACE_SHAPES,
  SKINTONES,
  type FaceShape,
  type Skintone,
  type Undertone,
} from "./constants";
import type { ImageQualityMetrics } from "./image-metrics";
import type { UndertonePrediction } from "./undertone-knn";

// ---------------------------------------------------------------------------
// Landmark bentuk wajah
// ---------------------------------------------------------------------------

export type LandmarkPoint = { x: number; y: number };

/** Indeks landmark MediaPipe Face Landmarker yang dipakai untuk rasio bentuk wajah. */
export const FACE_SHAPE_INDICES = {
  foreheadTop: 10,
  chin: 152,
  cheekLeft: 234,
  cheekRight: 454,
  jawLeft: 172,
  jawRight: 397,
  foreheadLeft: 21,
  foreheadRight: 251,
} as const;

/** Pusat area sampling warna kulit (indeks landmark MediaPipe). */
export const SKIN_REGION_INDICES = {
  leftCheek: 50,
  rightCheek: 280,
  foreheadCenterA: 10,
  foreheadCenterB: 151,
} as const;

export type FaceShapePoints = {
  foreheadTop: LandmarkPoint;
  chin: LandmarkPoint;
  cheekLeft: LandmarkPoint;
  cheekRight: LandmarkPoint;
  jawLeft: LandmarkPoint;
  jawRight: LandmarkPoint;
  foreheadLeft: LandmarkPoint;
  foreheadRight: LandmarkPoint;
};

/** Konversi landmark ternormalisasi MediaPipe (0..1) ke koordinat piksel. */
export function pointsFromLandmarks(
  landmarks: readonly { x: number; y: number }[],
  width: number,
  height: number,
): FaceShapePoints {
  const point = (index: number): LandmarkPoint => {
    const lm = landmarks[index];
    if (!lm) throw new Error(`Landmark indeks ${index} tidak tersedia.`);
    return { x: lm.x * width, y: lm.y * height };
  };
  return {
    foreheadTop: point(FACE_SHAPE_INDICES.foreheadTop),
    chin: point(FACE_SHAPE_INDICES.chin),
    cheekLeft: point(FACE_SHAPE_INDICES.cheekLeft),
    cheekRight: point(FACE_SHAPE_INDICES.cheekRight),
    jawLeft: point(FACE_SHAPE_INDICES.jawLeft),
    jawRight: point(FACE_SHAPE_INDICES.jawRight),
    foreheadLeft: point(FACE_SHAPE_INDICES.foreheadLeft),
    foreheadRight: point(FACE_SHAPE_INDICES.foreheadRight),
  };
}

function distance(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export type FaceShapeRatios = {
  heightWidth: number;
  jawCheek: number;
  foreheadCheek: number;
};

/** Rasio geometris wajah: tinggi/lebar, rahang/pipi, dahi/pipi. */
export function faceShapeRatios(points: FaceShapePoints): FaceShapeRatios {
  const height = distance(points.foreheadTop, points.chin);
  const cheekWidth = distance(points.cheekLeft, points.cheekRight);
  const jawWidth = distance(points.jawLeft, points.jawRight);
  const foreheadWidth = distance(points.foreheadLeft, points.foreheadRight);
  const safe = cheekWidth > 0 ? cheekWidth : 1;
  return {
    heightWidth: height / safe,
    jawCheek: jawWidth / safe,
    foreheadCheek: foreheadWidth / safe,
  };
}

export type FaceShapeResult = {
  faceShape: FaceShape;
  confidence: number;
  probabilities: Record<FaceShape, number>;
  ratios: FaceShapeRatios;
};

/**
 * Bentuk wajah ditentukan dari kemiripan fitur rasio ke prototipe tiap bentuk
 * (aturan rasio geometris), lalu skor kemiripan dinormalisasi dengan softmax.
 */
export function classifyFaceShape(points: FaceShapePoints): FaceShapeResult {
  const ratios = faceShapeRatios(points);
  const { prototypes, featureWeights, temperature } = FACE_CONFIG.faceShape;
  const features: Array<keyof FaceShapeRatios> = ["heightWidth", "jawCheek", "foreheadCheek"];

  const rawScores = FACE_SHAPES.map((shape) => {
    const prototype = prototypes[shape];
    let squaredDistance = 0;
    for (const feature of features) {
      const diff = ratios[feature] - prototype[feature];
      squaredDistance += featureWeights[feature] * diff * diff;
    }
    return { shape, weight: Math.exp(-squaredDistance / temperature) };
  });
  const total = rawScores.reduce((acc, item) => acc + item.weight, 0) || 1;
  const probabilities = {} as Record<FaceShape, number>;
  let best: FaceShape = FACE_SHAPES[0];
  let bestWeight = -1;
  for (const item of rawScores) {
    probabilities[item.shape] = roundTo(item.weight / total, 4);
    if (item.weight > bestWeight) {
      bestWeight = item.weight;
      best = item.shape;
    }
  }
  return {
    faceShape: best,
    confidence: roundTo(bestWeight / total, 4),
    probabilities,
    ratios: {
      heightWidth: roundTo(ratios.heightWidth, 4),
      jawCheek: roundTo(ratios.jawCheek, 4),
      foreheadCheek: roundTo(ratios.foreheadCheek, 4),
    },
  };
}

// ---------------------------------------------------------------------------
// Skintone dari median CIELAB
// ---------------------------------------------------------------------------

export type SkintoneResult = {
  skintone: Skintone;
  confidence: number;
};

/** Klasifikasi skintone dari median L* (CIELAB D65) area pipi & dahi. */
export function classifySkintone(lab: Lab): SkintoneResult {
  const t = FACE_CONFIG.skintone;
  let skintone: Skintone;
  let margin: number;
  if (lab.L >= t.fairMinL) {
    skintone = "fair";
    margin = lab.L - t.fairMinL;
  } else if (lab.L >= t.lightMinL) {
    skintone = "light";
    margin = Math.min(lab.L - t.lightMinL, t.fairMinL - lab.L);
  } else if (lab.L >= t.mediumMinL) {
    skintone = "medium";
    margin = Math.min(lab.L - t.mediumMinL, t.lightMinL - lab.L);
  } else if (lab.L >= t.tanMinL) {
    skintone = "tan";
    margin = Math.min(lab.L - t.tanMinL, t.mediumMinL - lab.L);
  } else {
    skintone = "deep";
    margin = t.tanMinL - lab.L;
  }
  const confidence = 0.5 + 0.5 * Math.min(1, Math.max(0, margin / t.confidenceMarginL));
  return { skintone, confidence: roundTo(confidence, 4) };
}

// ---------------------------------------------------------------------------
// Quality gate
// ---------------------------------------------------------------------------

export type QualityIssueCode =
  | "NO_FACE"
  | "MULTIPLE_FACES"
  | "FACE_TOO_SMALL"
  | "BLURRY"
  | "TOO_DARK"
  | "TOO_BRIGHT"
  | "COLOR_CAST";

export type QualityIssue = {
  code: QualityIssueCode;
  message: string;
};

export type QualityGateResult = {
  /** true = tidak ada error yang memblokir (peringatan cahaya tetap boleh dilanjutkan dengan konfirmasi). */
  pass: boolean;
  /** true = cahaya buruk / color cast → wajib konfirmasi & masuk antrean admin. */
  lightFlag: boolean;
  errors: QualityIssue[];
  warnings: QualityIssue[];
};

export type QualityMetrics = ImageQualityMetrics & {
  faceCount: number;
  /** Luas kotak pembatas wajah / luas gambar (0..1). */
  faceAreaRatio: number;
};

/** Quality gate /scan: tepat satu wajah, kecerahan, color cast, blur, ukuran wajah. */
export function evaluateQuality(metrics: QualityMetrics): QualityGateResult {
  const q = FACE_CONFIG.quality;
  const errors: QualityIssue[] = [];
  const warnings: QualityIssue[] = [];

  if (metrics.faceCount === 0) {
    errors.push({
      code: "NO_FACE",
      message: "Wajah tidak terdeteksi. Pastikan wajah menghadap kamera dengan jelas.",
    });
  } else if (metrics.faceCount > q.expectedFaceCount) {
    errors.push({
      code: "MULTIPLE_FACES",
      message: "Terdeteksi lebih dari satu wajah. Gunakan gambar dengan tepat satu wajah.",
    });
  }
  if (metrics.faceCount > 0 && metrics.faceAreaRatio < q.minFaceAreaRatio) {
    errors.push({
      code: "FACE_TOO_SMALL",
      message: "Wajah terlalu kecil di frame. Dekatkan wajah atau gunakan foto yang lebih dekat.",
    });
  }
  if (metrics.blurVariance < q.minBlurVariance) {
    errors.push({
      code: "BLURRY",
      message: "Gambar terlalu buram. Tahan kamera lebih stabil atau gunakan foto yang lebih tajam.",
    });
  }
  if (metrics.brightness < q.minBrightness) {
    warnings.push({
      code: "TOO_DARK",
      message: "Cahaya terlalu redup. Hasil analisis mungkin kurang akurat.",
    });
  } else if (metrics.brightness > q.maxBrightness) {
    warnings.push({
      code: "TOO_BRIGHT",
      message: "Cahaya terlalu terang. Hindari lampu yang menyilaukan atau kurangi eksposur.",
    });
  }
  if (metrics.colorCast > q.maxColorCast) {
    warnings.push({
      code: "COLOR_CAST",
      message:
        "Warna cahaya tidak netral (color cast). Gunakan pencahayaan putih/netral agar estimasi warna kulit lebih akurat.",
    });
  }

  return {
    pass: errors.length === 0,
    lightFlag: warnings.length > 0,
    errors,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Confidence & hasil gabungan
// ---------------------------------------------------------------------------

export type OverallConfidence = {
  overall: number;
  needsReview: boolean;
};

/** Confidence keseluruhan = rata-rata berbobot komponen (bobot di FACE_CONFIG). */
export function computeOverallConfidence(parts: {
  undertone: number;
  skintone: number;
  faceShape: number;
}): OverallConfidence {
  const w = FACE_CONFIG.confidence.weights;
  const weightSum = w.undertone + w.skintone + w.faceShape;
  const overall =
    (parts.undertone * w.undertone + parts.skintone * w.skintone + parts.faceShape * w.faceShape) /
    weightSum;
  const rounded = roundTo(overall, 4);
  return {
    overall: rounded,
    needsReview: rounded < FACE_CONFIG.confidence.threshold,
  };
}

export type FaceAnalysisCore = {
  faceShape: FaceShape;
  faceShapeConfidence: number;
  faceShapeProbabilities: Record<FaceShape, number>;
  faceShapeRatios: FaceShapeRatios;
  skintone: Skintone;
  skintoneConfidence: number;
  undertone: Undertone;
  undertoneConfidence: number;
  undertoneProbabilities: Record<Undertone, number>;
  /** Confidence gabungan (0..1). */
  confidence: number;
  /** true bila confidence < ambang ATAU cahaya buruk. */
  needsReview: boolean;
  lightFlag: boolean;
  lightNote: string | null;
  quality: QualityGateResult;
  skinLab: Lab;
};

/** Gabungkan hasil bentuk wajah, skintone, dan classifier undertone menjadi satu hasil. */
export function analyzeFaceProfile(args: {
  points: FaceShapePoints;
  skinLab: Lab;
  undertonePrediction: UndertonePrediction;
  quality: QualityGateResult;
}): FaceAnalysisCore {
  const shape = classifyFaceShape(args.points);
  const skin = classifySkintone(args.skinLab);
  const confidence = computeOverallConfidence({
    undertone: args.undertonePrediction.confidence,
    skintone: skin.confidence,
    faceShape: shape.confidence,
  });
  const warningNotes = args.quality.warnings.map((issue) => issue.message);
  return {
    faceShape: shape.faceShape,
    faceShapeConfidence: shape.confidence,
    faceShapeProbabilities: shape.probabilities,
    faceShapeRatios: shape.ratios,
    skintone: skin.skintone,
    skintoneConfidence: skin.confidence,
    undertone: args.undertonePrediction.undertone,
    undertoneConfidence: args.undertonePrediction.confidence,
    undertoneProbabilities: args.undertonePrediction.probabilities,
    confidence: confidence.overall,
    needsReview: confidence.needsReview || args.quality.lightFlag,
    lightFlag: args.quality.lightFlag,
    lightNote: warningNotes.length > 0 ? warningNotes.join(" ") : null,
    quality: args.quality,
    skinLab: args.skinLab,
  };
}

export { FACE_SHAPES, SKINTONES };
