// Pipeline scan sisi klien (browser): MediaPipe Face Landmarker + metrik gambar
// + classifier k-NN undertone. Foto & landmark TIDAK pernah meninggalkan browser.
// Modul ini hanya dipanggil dari komponen client.

import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { medianLab, type Lab } from "./color";
import { FACE_CONFIG } from "./config";
import {
  analyzeFaceProfile,
  evaluateQuality,
  pointsFromLandmarks,
  SKIN_REGION_INDICES,
  type FaceAnalysisCore,
  type QualityGateResult,
  type QualityMetrics,
} from "./face-analysis";
import { computeImageMetrics, sampleLabPatch, type ImageDataLike } from "./image-metrics";
import type { ScanRegionLabs } from "./scan-storage";
import { classifyUndertone, parseUndertoneCsv, type UndertoneSample } from "./undertone-knn";

const WASM_PATH = "/mediapipe/wasm";
const MODEL_PATH = "/mediapipe/face_landmarker.task";
const TRAINING_CSV_PATH = "/data/undertone_train.csv";

let landmarkerPromise: Promise<FaceLandmarker> | null = null;

async function createLandmarker(delegate: "GPU" | "CPU"): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode: "IMAGE",
    numFaces: 2,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

/** Muat Face Landmarker sekali (GPU dulu, fallback CPU). Model & WASM dari public/. */
export function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      try {
        return await createLandmarker("GPU");
      } catch {
        return await createLandmarker("CPU");
      }
    })().catch((error) => {
      landmarkerPromise = null;
      throw error;
    });
  }
  return landmarkerPromise;
}

let trainingPromise: Promise<UndertoneSample[]> | null = null;

/** Muat data latih k-NN (CSV dummy di public/data) sekali per sesi browser. */
export function loadUndertoneTraining(): Promise<UndertoneSample[]> {
  if (!trainingPromise) {
    trainingPromise = fetch(TRAINING_CSV_PATH)
      .then(async (response) => {
        if (!response.ok) throw new Error("Gagal memuat data latih classifier undertone.");
        return parseUndertoneCsv(await response.text());
      })
      .catch((error) => {
        trainingPromise = null;
        throw error;
      });
  }
  return trainingPromise;
}

/** Skala gambar ke sisi terpanjang <= analysisMaxDimension lalu gambar ke canvas. */
export function drawSourceToCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
): HTMLCanvasElement {
  if (sourceWidth <= 0 || sourceHeight <= 0) throw new Error("Ukuran gambar tidak valid.");
  const maxDim = FACE_CONFIG.analysisMaxDimension;
  const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas 2D tidak tersedia di browser ini.");
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

/** Baca file gambar lokal menjadi canvas (tidak diunggah ke server). */
export async function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File yang dipilih bukan gambar.");
  }
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    try {
      return drawSourceToCanvas(bitmap, bitmap.width, bitmap.height);
    } finally {
      bitmap.close();
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await loadHtmlImage(url);
    return drawSourceToCanvas(image, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
    image.src = url;
  });
}

export function videoFrameToCanvas(video: HTMLVideoElement): HTMLCanvasElement {
  return drawSourceToCanvas(video, video.videoWidth, video.videoHeight);
}

export type ImageScanOutcome = {
  quality: QualityGateResult;
  metrics: QualityMetrics;
  regionLabs: ScanRegionLabs | null;
  /** Terisi bila tidak ada error pemblokir dan tepat satu wajah terdeteksi. */
  analysis: FaceAnalysisCore | null;
  /** Waktu inference + analisis (ms). */
  elapsedMs: number;
};

function faceAreaRatio(landmarks: readonly { x: number; y: number }[]): number {
  if (landmarks.length === 0) return 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const lm of landmarks) {
    if (lm.x < minX) minX = lm.x;
    if (lm.x > maxX) maxX = lm.x;
    if (lm.y < minY) minY = lm.y;
    if (lm.y > maxY) maxY = lm.y;
  }
  const area = Math.max(0, maxX - minX) * Math.max(0, maxY - minY);
  return Math.min(1, Math.max(0, area));
}

function pointOf(landmarks: readonly { x: number; y: number }[], index: number, width: number, height: number) {
  const lm = landmarks[index];
  return { x: lm.x * width, y: lm.y * height };
}

/**
 * Jalankan inferensi MediaPipe + quality gate + sampling warna + analisis penuh
 * atas canvas gambar. Semua terjadi di memori browser.
 */
export async function analyzeCanvas(
  canvas: HTMLCanvasElement,
  training: readonly UndertoneSample[],
): Promise<ImageScanOutcome> {
  const startedAt = performance.now();
  const width = canvas.width;
  const height = canvas.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas 2D tidak tersedia di browser ini.");
  const imageData = context.getImageData(0, 0, width, height) as ImageDataLike;
  const imageMetrics = computeImageMetrics(imageData);

  const landmarker = await getFaceLandmarker();
  const result = landmarker.detect(canvas);
  const faces = result.faceLandmarks ?? [];
  const faceCount = faces.length;

  let regionLabs: ScanRegionLabs | null = null;
  let areaRatio = 0;
  if (faceCount > 0) {
    const primary = faces[0];
    areaRatio = faceAreaRatio(primary);
    if (faceCount === 1) {
      const cheekLeft = pointOf(primary, 234, width, height);
      const cheekRight = pointOf(primary, 454, width, height);
      const cheekWidthPx = Math.hypot(cheekRight.x - cheekLeft.x, cheekRight.y - cheekLeft.y);
      const rCheek = Math.max(2, cheekWidthPx * FACE_CONFIG.sampling.cheekPatchRadiusRatio);
      const rForehead = Math.max(2, cheekWidthPx * FACE_CONFIG.sampling.foreheadPatchRadiusRatio);
      const leftCenter = pointOf(primary, SKIN_REGION_INDICES.leftCheek, width, height);
      const rightCenter = pointOf(primary, SKIN_REGION_INDICES.rightCheek, width, height);
      const fA = pointOf(primary, SKIN_REGION_INDICES.foreheadCenterA, width, height);
      const fB = pointOf(primary, SKIN_REGION_INDICES.foreheadCenterB, width, height);
      // Titik dahi: 35% dari hairline (10) menuju pertengahan dahi (151).
      const foreheadCenter = { x: fA.x + (fB.x - fA.x) * 0.35, y: fA.y + (fB.y - fA.y) * 0.35 };

      regionLabs = {
        leftCheek: sampleLabPatch(imageData, leftCenter, rCheek),
        rightCheek: sampleLabPatch(imageData, rightCenter, rCheek),
        forehead: sampleLabPatch(imageData, foreheadCenter, rForehead),
      };
    }
  }

  const metrics: QualityMetrics = {
    ...imageMetrics,
    faceCount,
    faceAreaRatio: areaRatio,
  };
  const quality = evaluateQuality(metrics);

  let analysis: FaceAnalysisCore | null = null;
  if (quality.pass && faceCount === 1 && regionLabs && faces[0]) {
    const skinLab: Lab = medianLab([regionLabs.leftCheek, regionLabs.rightCheek, regionLabs.forehead]);
    const prediction = classifyUndertone(skinLab, training);
    const points = pointsFromLandmarks(faces[0], width, height);
    analysis = analyzeFaceProfile({ points, skinLab, undertonePrediction: prediction, quality });
  }

  return {
    quality,
    metrics,
    regionLabs,
    analysis,
    elapsedMs: Math.round(performance.now() - startedAt),
  };
}
