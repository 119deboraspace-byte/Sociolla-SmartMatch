import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  classifyUndertone,
  evaluateUndertoneClassifier,
  evaluateUndertonePredictions,
  parseUndertoneCsv,
  weightedLabDistance,
} from "@/lib/undertone-knn";

const readCsv = (name: string) => readFileSync(resolve(process.cwd(), "public/data", name), "utf8");
const training = parseUndertoneCsv(readCsv("undertone_train.csv"));
const testSamples = parseUndertoneCsv(readCsv("undertone_test.csv"));

describe("dataset undertone dummy", () => {
  it("berisi data latih & uji terpisah yang ditandai dummy", () => {
    expect(training.length).toBe(540);
    expect(testSamples.length).toBe(240);
    expect(training.every((s) => s.isDummy)).toBe(true);
    expect(testSamples.every((s) => s.isDummy)).toBe(true);
    expect(training.every((s) => s.lightCondition !== null)).toBe(true);
    const trainIds = new Set(training.map((s) => s.id));
    expect(testSamples.some((s) => trainIds.has(s.id))).toBe(false);
  });

  it("mencakup ketiga kelas undertone dan kondisi cahaya", () => {
    const labels = new Set(training.map((s) => s.undertone));
    expect([...labels].sort()).toEqual(["cool", "neutral", "warm"]);
    const conditions = new Set(testSamples.map((s) => s.lightCondition));
    expect([...conditions].sort()).toEqual(["cool_light", "dim", "normal", "warm_light"]);
  });
});

describe("classifier k-NN undertone", () => {
  it("mengklasifikasi sampel jelas dengan confidence tinggi", () => {
    const prediction = classifyUndertone({ L: 53, a: 8.5, b: 21.5 }, training);
    expect(prediction.undertone).toBe("warm");
    expect(prediction.confidence).toBeGreaterThan(0.8);
    expect(prediction.k).toBe(7);
    expect(prediction.neighbors).toHaveLength(7);
    const sum = prediction.probabilities.cool + prediction.probabilities.neutral + prediction.probabilities.warm;
    expect(sum).toBeCloseTo(1, 3);
    const ordered = prediction.neighbors.map((n) => n.distance);
    expect([...ordered].sort((a, b) => a - b)).toEqual(ordered);
  });

  it("membedakan cool, neutral, dan warm", () => {
    expect(classifyUndertone({ L: 70, a: 12.5, b: 9.5 }, training).undertone).toBe("cool");
    expect(classifyUndertone({ L: 53, a: 10.5, b: 15.5 }, training).undertone).toBe("neutral");
    expect(classifyUndertone({ L: 32, a: 8.5, b: 21 }, training).undertone).toBe("warm");
  });

  it("deterministik untuk masukan yang sama", () => {
    const a = classifyUndertone({ L: 45, a: 11, b: 16 }, training);
    const b = classifyUndertone({ L: 45, a: 11, b: 16 }, training);
    expect(a).toEqual(b);
  });

  it("jarak berbobot fitur CIELAB", () => {
    expect(weightedLabDistance({ L: 50, a: 10, b: 15 }, { L: 50, a: 10, b: 15 })).toBe(0);
    expect(weightedLabDistance({ L: 50, a: 10, b: 15 }, { L: 51, a: 10, b: 15 })).toBeCloseTo(0.3, 5);
  });

  it("menolak data latih kosong dan nilai tidak valid", () => {
    expect(() => classifyUndertone({ L: 50, a: 10, b: 15 }, [])).toThrow(/kosong/i);
    expect(() => classifyUndertone({ L: Number.NaN, a: 10, b: 15 }, training)).toThrow(/tidak valid/i);
  });

  it("memakai k lebih kecil bila diminta", () => {
    const prediction = classifyUndertone({ L: 53, a: 8.5, b: 21.5 }, training, { k: 3 });
    expect(prediction.k).toBe(3);
    expect(prediction.neighbors).toHaveLength(3);
  });
});

describe("evaluasi classifier undertone", () => {
  it("akurasi data uji dummy tinggi dan confusion matrix konsisten", () => {
    const result = evaluateUndertoneClassifier(testSamples, training);
    expect(result.labels).toEqual(["cool", "neutral", "warm"]);
    expect(result.total).toBe(testSamples.length);
    expect(result.matrix).toHaveLength(3);
    for (let i = 0; i < 3; i += 1) {
      expect(result.matrix[i].reduce((a, b) => a + b, 0)).toBe(result.perClass[i].support);
    }
    expect(result.accuracy).toBeGreaterThanOrEqual(0.95);
    for (const metric of result.perClass) {
      expect(metric.f1).toBeGreaterThanOrEqual(0.9);
      expect(metric.support).toBeGreaterThan(0);
    }
  });

  it("menghitung precision, recall, F1 per kelas dengan benar", () => {
    const result = evaluateUndertonePredictions([
      { actual: "cool", predicted: "cool" },
      { actual: "cool", predicted: "neutral" },
      { actual: "neutral", predicted: "neutral" },
      { actual: "warm", predicted: "warm" },
    ]);
    expect(result.accuracy).toBe(0.75);
    const cool = result.perClass.find((c) => c.label === "cool")!;
    expect(cool.precision).toBe(1);
    expect(cool.recall).toBe(0.5);
    const neutral = result.perClass.find((c) => c.label === "neutral")!;
    expect(neutral.precision).toBe(0.5);
    expect(neutral.recall).toBe(1);
  });
});

describe("parser CSV undertone", () => {
  it("menerima CSV minimal dan menandai dummy", () => {
    const csv = "sample_id,L,a,b,undertone,is_dummy\nx1,50,10,15,warm,true\n";
    const rows = parseUndertoneCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "x1", undertone: "warm", isDummy: true, lab: { L: 50, a: 10, b: 15 } });
  });

  it("menolak kolom wajib yang hilang, label salah, dan angka tidak valid", () => {
    expect(() => parseUndertoneCsv("sample_id,L,a,b\nu1,1,2,3\n")).toThrow(/undertone/i);
    expect(() => parseUndertoneCsv("sample_id,L,a,b,undertone\nu1,1,2,3,hijau\n")).toThrow(/tidak dikenal/i);
    expect(() => parseUndertoneCsv("sample_id,L,a,b,undertone\nu1,1,abc,3,warm\n")).toThrow(/angka/i);
    expect(() => parseUndertoneCsv("")).toThrow(/kosong/i);
  });
});
