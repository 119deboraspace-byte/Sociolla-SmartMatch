// Metrik kualitas gambar & sampling warna kulit.
// Fungsi murni atas data piksel (tidak bergantung DOM) sehingga bisa diuji di Node.
// Semua ambang batas ada di FACE_CONFIG (lib/config.ts).

import { medianLab, rgbToLab, type Lab, type Rgb } from "./color";

export type ImageDataLike = {
  data: Uint8ClampedArray | readonly number[];
  width: number;
  height: number;
};

export type ImageQualityMetrics = {
  /** Kecerahan rata-rata (luminance relatif 0..1). */
  brightness: number;
  /** Selisih rata-rata kanal warna maksimum (0..1). */
  colorCast: number;
  /** Varians respons Laplacian grayscale (satuan 0..255). */
  blurVariance: number;
};

/** Kecerahan, color cast, dan ketajaman (varians Laplacian) dari piksel gambar. */
export function computeImageMetrics(image: ImageDataLike): ImageQualityMetrics {
  const { data, width, height } = image;
  const count = width * height;
  if (count <= 0) return { brightness: 0, colorCast: 0, blurVariance: 0 };

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumLuma = 0;
  const gray = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    sumR += r;
    sumG += g;
    sumB += b;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    gray[i] = luma;
    sumLuma += luma;
  }
  const brightness = sumLuma / count / 255;
  const meanR = sumR / count;
  const meanG = sumG / count;
  const meanB = sumB / count;
  const colorCast =
    (Math.max(meanR, meanG, meanB) - Math.min(meanR, meanG, meanB)) / 255;

  // Varians Laplacian 4-tetangga pada piksel interior.
  let sumResponse = 0;
  let sumSquareResponse = 0;
  let interiorCount = 0;
  if (width >= 3 && height >= 3) {
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = y * width + x;
        const response =
          4 * gray[idx] - gray[idx - 1] - gray[idx + 1] - gray[idx - width] - gray[idx + width];
        sumResponse += response;
        sumSquareResponse += response * response;
        interiorCount += 1;
      }
    }
  }
  const meanResponse = interiorCount > 0 ? sumResponse / interiorCount : 0;
  const variance =
    interiorCount > 0 ? sumSquareResponse / interiorCount - meanResponse * meanResponse : 0;

  return {
    brightness,
    colorCast,
    blurVariance: Math.max(0, variance),
  };
}

/**
 * Ambil median CIELAB dari patch lingkaran di sekitar `center` (koordinat piksel).
 * Dipakai untuk area pipi dan dahi.
 */
export function sampleLabPatch(
  image: ImageDataLike,
  center: { x: number; y: number },
  radiusPx: number,
): Lab {
  const { data, width, height } = image;
  const radius = Math.max(1, Math.round(radiusPx));
  const cx = Math.round(center.x);
  const cy = Math.round(center.y);
  const step = radius > 18 ? 2 : 1;
  const samples: Lab[] = [];
  const r2 = radius * radius;

  for (let dy = -radius; dy <= radius; dy += step) {
    const y = cy + dy;
    if (y < 0 || y >= height) continue;
    for (let dx = -radius; dx <= radius; dx += step) {
      const x = cx + dx;
      if (x < 0 || x >= width) continue;
      if (dx * dx + dy * dy > r2) continue;
      const offset = (y * width + x) * 4;
      const rgb: Rgb = { r: data[offset], g: data[offset + 1], b: data[offset + 2] };
      samples.push(rgbToLab(rgb));
    }
  }
  if (samples.length === 0) {
    // Titik di luar gambar: pakai piksel terdekat yang valid.
    const x = Math.min(width - 1, Math.max(0, cx));
    const y = Math.min(height - 1, Math.max(0, cy));
    const offset = (y * width + x) * 4;
    return rgbToLab({ r: data[offset], g: data[offset + 1], b: data[offset + 2] });
  }
  return medianLab(samples);
}
