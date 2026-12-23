// Preset sample untuk demo tanpa kamera.
// Data di bawah ini SINTETIS/dummy (bukan foto wajah siapa pun): titik landmark
// dan sampel warna CIELAB dibuat dari prototipe rasio + pusat warna dummy.
// Pipeline analisis (quality gate, bentuk wajah, skintone, k-NN) tetap dijalankan
// penuh di browser, hanya saja masukannya berasal dari preset ini.

import { labToHex, medianLab, type Lab } from "./color";
import {
  analyzeFaceProfile,
  evaluateQuality,
  type FaceAnalysisCore,
  type FaceShapePoints,
  type QualityMetrics,
} from "./face-analysis";
import type { UndertoneSample } from "./undertone-knn";
import { classifyUndertone } from "./undertone-knn";

export type PresetSample = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  points: FaceShapePoints;
  regionLabs: { leftCheek: Lab; rightCheek: Lab; forehead: Lab };
  metrics: QualityMetrics;
};

/** Buat titik landmark sintetis dari rasio (tinggi/lebar, rahang/pipi, dahi/pipi). */
export function syntheticFacePoints(
  heightWidth: number,
  jawCheek: number,
  foreheadCheek: number,
): FaceShapePoints {
  const cx = 500;
  const halfCheek = 180;
  const topY = 210;
  const cheekY = 520;
  const chinY = topY + halfCheek * 2 * heightWidth;
  const jawHalf = halfCheek * jawCheek;
  const jawY = cheekY + (chinY - cheekY) * 0.45;
  const foreheadHalf = halfCheek * foreheadCheek;
  const foreheadY = topY + (cheekY - topY) * 0.45;
  return {
    foreheadTop: { x: cx, y: topY },
    chin: { x: cx, y: chinY },
    cheekLeft: { x: cx - halfCheek, y: cheekY },
    cheekRight: { x: cx + halfCheek, y: cheekY },
    jawLeft: { x: cx - jawHalf, y: jawY },
    jawRight: { x: cx + jawHalf, y: jawY },
    foreheadLeft: { x: cx - foreheadHalf, y: foreheadY },
    foreheadRight: { x: cx + foreheadHalf, y: foreheadY },
  };
}

function around(lab: Lab, dL: number, da: number, db: number): Lab {
  return { L: lab.L + dL, a: lab.a + da, b: lab.b + db };
}

function preset(
  base: {
    id: string;
    title: string;
    subtitle: string;
    description: string;
    ratios: [number, number, number];
    skin: Lab;
    metrics: QualityMetrics;
  },
): PresetSample {
  return {
    id: base.id,
    title: base.title,
    subtitle: base.subtitle,
    description: base.description,
    points: syntheticFacePoints(...base.ratios),
    regionLabs: {
      leftCheek: around(base.skin, -0.6, 0.3, -0.2),
      rightCheek: around(base.skin, 0.5, -0.2, 0.3),
      forehead: around(base.skin, 1.0, -0.3, 0.1),
    },
    metrics: base.metrics,
  };
}

/** Preset sample dummy — semua nilai sintetis, bukan foto asli. */
export const PRESET_SAMPLES: readonly PresetSample[] = [
  preset({
    id: "preset-oval-warm-medium",
    title: "Preset A · Oval · Warm · Medium",
    subtitle: "Cahaya baik",
    description: "Data sintetis: bentuk oval, undertone hangat, skintone medium.",
    ratios: [1.38, 0.8, 0.9],
    skin: { L: 52, a: 8.8, b: 21.2 },
    metrics: { faceCount: 1, brightness: 0.62, colorCast: 0.035, blurVariance: 180, faceAreaRatio: 0.28 },
  }),
  preset({
    id: "preset-round-cool-fair",
    title: "Preset B · Bulat · Cool · Fair",
    subtitle: "Cahaya baik",
    description: "Data sintetis: bentuk bulat, undertone sejuk, skintone fair.",
    ratios: [1.15, 0.92, 0.92],
    skin: { L: 70, a: 12.6, b: 9.6 },
    metrics: { faceCount: 1, brightness: 0.7, colorCast: 0.03, blurVariance: 160, faceAreaRatio: 0.26 },
  }),
  preset({
    id: "preset-heart-neutral-tan-dim",
    title: "Preset C · Hati · Neutral · Tan",
    subtitle: "Cahaya redup (peringatan)",
    description:
      "Data sintetis: bentuk hati, undertone netral, skintone tan, pencahayaan redup untuk menguji peringatan.",
    ratios: [1.35, 0.72, 1.02],
    skin: { L: 43, a: 10.6, b: 15.4 },
    metrics: { faceCount: 1, brightness: 0.18, colorCast: 0.05, blurVariance: 130, faceAreaRatio: 0.24 },
  }),
  preset({
    id: "preset-oblong-warm-deep",
    title: "Preset D · Memanjang · Warm · Deep",
    subtitle: "Cahaya baik",
    description: "Data sintetis: bentuk memanjang, undertone hangat, skintone deep.",
    ratios: [1.62, 0.82, 0.88],
    skin: { L: 32, a: 8.6, b: 21.0 },
    metrics: { faceCount: 1, brightness: 0.56, colorCast: 0.04, blurVariance: 150, faceAreaRatio: 0.27 },
  }),
];

export function getPresetSample(id: string): PresetSample | null {
  return PRESET_SAMPLES.find((sample) => sample.id === id) ?? null;
}

/** Warna swatch avatar (hex) dari median CIELAB area kulit preset. */
export function presetSwatchHex(sample: PresetSample): string {
  const skin = medianLab([sample.regionLabs.leftCheek, sample.regionLabs.rightCheek, sample.regionLabs.forehead]);
  return labToHex(skin);
}

export type PresetAnalysis = FaceAnalysisCore & {
  skinLab: Lab;
  regionLabs: PresetSample["regionLabs"];
};

/** Jalankan pipeline analisis lengkap atas preset sample (tanpa gambar/MediaPipe). */
export function analyzePresetSample(sample: PresetSample, training: readonly UndertoneSample[]): PresetAnalysis {
  const skinLab = medianLab([
    sample.regionLabs.leftCheek,
    sample.regionLabs.rightCheek,
    sample.regionLabs.forehead,
  ]);
  const prediction = classifyUndertone(skinLab, training);
  const quality = evaluateQuality(sample.metrics);
  const core = analyzeFaceProfile({
    points: sample.points,
    skinLab,
    undertonePrediction: prediction,
    quality,
  });
  return { ...core, regionLabs: sample.regionLabs };
}
