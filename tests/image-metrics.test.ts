import { describe, expect, it } from "vitest";
import { rgbToLab } from "@/lib/color";
import { computeImageMetrics, sampleLabPatch, type ImageDataLike } from "@/lib/image-metrics";

function solidImage(width: number, height: number, rgb: [number, number, number]): ImageDataLike {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = rgb[0];
    data[i * 4 + 1] = rgb[1];
    data[i * 4 + 2] = rgb[2];
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

function checkerboardImage(size: number): ImageDataLike {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const value = (x + y) % 2 === 0 ? 255 : 0;
      const offset = (y * size + x) * 4;
      data[offset] = value;
      data[offset + 1] = value;
      data[offset + 2] = value;
      data[offset + 3] = 255;
    }
  }
  return { data, width: size, height: size };
}

describe("computeImageMetrics", () => {
  it("gambar abu-abu seragam: kecerahan sesuai, color cast nol, blur rendah", () => {
    const metrics = computeImageMetrics(solidImage(32, 32, [128, 128, 128]));
    expect(metrics.brightness).toBeCloseTo(128 / 255, 2);
    expect(metrics.colorCast).toBeCloseTo(0, 5);
    expect(metrics.blurVariance).toBeLessThan(1);
  });

  it("mendeteksi color cast pada gambar merah", () => {
    const metrics = computeImageMetrics(solidImage(16, 16, [255, 0, 0]));
    expect(metrics.colorCast).toBeCloseTo(1, 2);
    expect(metrics.brightness).toBeCloseTo(0.2126, 2);
  });

  it("gambar papan catur dianggap tajam (varians Laplacian tinggi)", () => {
    const metrics = computeImageMetrics(checkerboardImage(24));
    expect(metrics.blurVariance).toBeGreaterThan(1000);
    expect(metrics.colorCast).toBeLessThan(0.01);
  });

  it("gambar kosong tidak error", () => {
    expect(computeImageMetrics({ data: [], width: 0, height: 0 })).toEqual({
      brightness: 0,
      colorCast: 0,
      blurVariance: 0,
    });
  });
});

describe("sampleLabPatch", () => {
  it("mengembalikan median CIELAB dari piksel di patch", () => {
    const image = solidImage(40, 40, [220, 170, 140]);
    const lab = sampleLabPatch(image, { x: 20, y: 20 }, 5);
    const expected = rgbToLab({ r: 220, g: 170, b: 140 });
    expect(lab.L).toBeCloseTo(expected.L, 1);
    expect(lab.a).toBeCloseTo(expected.a, 1);
    expect(lab.b).toBeCloseTo(expected.b, 1);
  });

  it("mengambil area yang berbeda sesuai posisi", () => {
    const width = 60;
    const height = 20;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4;
        // kiri merah, kanan biru
        data[offset] = x < width / 2 ? 200 : 40;
        data[offset + 1] = x < width / 2 ? 60 : 80;
        data[offset + 2] = x < width / 2 ? 60 : 200;
        data[offset + 3] = 255;
      }
    }
    const image = { data, width, height };
    const left = sampleLabPatch(image, { x: 15, y: 10 }, 4);
    const right = sampleLabPatch(image, { x: 45, y: 10 }, 4);
    expect(left.a).toBeGreaterThan(right.a);
    expect(left.b).toBeGreaterThan(right.b);
  });

  it("aman untuk pusat di luar batas gambar", () => {
    const image = solidImage(10, 10, [100, 100, 100]);
    const lab = sampleLabPatch(image, { x: -20, y: 50 }, 3);
    expect(Number.isFinite(lab.L)).toBe(true);
  });
});
