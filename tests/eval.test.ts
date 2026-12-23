import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluateByLight,
  evaluatePredictions,
  evaluateUndertoneSamples,
  parseEvalCsv,
  type EvalPair,
} from "@/lib/eval";
import { parseUndertoneCsv } from "@/lib/undertone-knn";

describe("parseEvalCsv", () => {
  it("menerima header actual,predicted,light_condition dan alias Indonesia", () => {
    const csv = "actual,predicted,light_condition\ncool,cool,normal\nwarm,neutral,dim\n";
    expect(parseEvalCsv(csv)).toEqual([
      { actual: "cool", predicted: "cool", lightCondition: "normal" },
      { actual: "warm", predicted: "neutral", lightCondition: "dim" },
    ]);
    const alias = "label_benar,prediksi,kondisi_cahaya\nCOOL, Cool ,Normal\n";
    expect(parseEvalCsv(alias)).toEqual([{ actual: "cool", predicted: "cool", lightCondition: "normal" }]);
  });

  it("kolom kondisi cahaya opsional", () => {
    expect(parseEvalCsv("actual,predicted\na,b\n")).toEqual([{ actual: "a", predicted: "b", lightCondition: null }]);
    expect(parseEvalCsv("actual,predicted,light_condition\na,b,\n")[0].lightCondition).toBeNull();
  });

  it("menolak CSV kosong, kolom wajib hilang, dan sel kosong", () => {
    expect(() => parseEvalCsv("")).toThrow(/kosong/i);
    expect(() => parseEvalCsv("actual,light_condition\na,normal\n")).toThrow(/prediksi/i);
    expect(() => parseEvalCsv("predicted,light_condition\na,normal\n")).toThrow(/label benar/i);
    expect(() => parseEvalCsv("actual,predicted\na,\n")).toThrow(/Baris 2/);
    expect(() => parseEvalCsv("actual,predicted\n,\n")).toThrow(/Baris 2/);
    expect(() => parseEvalCsv("actual,predicted\n")).toThrow(/tidak berisi/i);
  });
});

describe("evaluatePredictions", () => {
  const pairs: EvalPair[] = [
    { actual: "cool", predicted: "cool", lightCondition: "normal" },
    { actual: "cool", predicted: "neutral", lightCondition: "normal" },
    { actual: "neutral", predicted: "neutral", lightCondition: "dim" },
    { actual: "warm", predicted: "warm", lightCondition: "dim" },
    { actual: "warm", predicted: "cool", lightCondition: "normal" },
  ];

  it("menghitung accuracy, confusion matrix, precision/recall/F1 per kelas", () => {
    const result = evaluatePredictions(pairs);
    expect(result.labels).toEqual(["cool", "neutral", "warm"]);
    expect(result.total).toBe(5);
    expect(result.correct).toBe(3);
    expect(result.accuracy).toBe(0.6);
    expect(result.matrix).toEqual([
      [1, 1, 0],
      [0, 1, 0],
      [1, 0, 1],
    ]);
    const cool = result.perClass.find((c) => c.label === "cool")!;
    expect(cool.precision).toBe(0.5);
    expect(cool.recall).toBe(0.5);
    expect(cool.f1).toBe(0.5);
    expect(cool.support).toBe(2);
    const neutral = result.perClass.find((c) => c.label === "neutral")!;
    expect(neutral.precision).toBe(0.5);
    expect(neutral.recall).toBe(1);
    expect(neutral.f1).toBeCloseTo(0.6667, 4);
    expect(result.macroF1).toBeCloseTo((0.5 + 0.6667 + 0.6667) / 3, 3);
  });

  it("menangani prediksi dengan label yang tidak pernah muncul di aktual", () => {
    const result = evaluatePredictions([{ actual: "a", predicted: "b", lightCondition: null }]);
    expect(result.labels).toEqual(["a", "b"]);
    expect(result.matrix).toEqual([
      [0, 1],
      [0, 0],
    ]);
    expect(result.perClass.find((c) => c.label === "a")!.recall).toBe(0);
    expect(result.perClass.find((c) => c.label === "b")!.precision).toBe(0);
  });

  it("daftar kosong menghasilkan nol tanpa error", () => {
    expect(evaluatePredictions([])).toEqual({
      labels: [],
      matrix: [],
      total: 0,
      correct: 0,
      accuracy: 0,
      macroF1: 0,
      perClass: [],
    });
  });
});

describe("evaluateByLight", () => {
  it("memisahkan evaluasi per kondisi cahaya dan mengisi 'tidak diketahui'", () => {
    const rows = evaluateByLight([
      { actual: "cool", predicted: "cool", lightCondition: "normal" },
      { actual: "cool", predicted: "warm", lightCondition: "normal" },
      { actual: "warm", predicted: "warm", lightCondition: "dim" },
      { actual: "warm", predicted: "cool", lightCondition: null },
    ]);
    expect(rows.map((row) => row.condition)).toEqual(["dim", "normal", "tidak diketahui"]);
    const normal = rows.find((row) => row.condition === "normal")!;
    expect(normal.total).toBe(2);
    expect(normal.accuracy).toBe(0.5);
    expect(rows.find((row) => row.condition === "dim")!.accuracy).toBe(1);
    expect(rows.find((row) => row.condition === "tidak diketahui")!.accuracy).toBe(0);
    expect(rows.reduce((sum, row) => sum + row.total, 0)).toBe(4);
  });
});

describe("evaluasi dataset undertone dummy (integrasi)", () => {
  const train = parseUndertoneCsv(readFileSync(resolve(process.cwd(), "public/data/undertone_train.csv"), "utf8"));
  const test = parseUndertoneCsv(readFileSync(resolve(process.cwd(), "public/data/undertone_test.csv"), "utf8"));
  const evaluated = evaluateUndertoneSamples(test, train);

  it("akurasi dataset uji dummy >= 95% dengan kelas cool/neutral/warm", () => {
    expect(evaluated.evaluation.total).toBe(240);
    expect(evaluated.evaluation.labels).toEqual(["cool", "neutral", "warm"]);
    expect(evaluated.evaluation.accuracy).toBeGreaterThanOrEqual(0.95);
    expect(evaluated.evaluation.macroF1).toBeGreaterThanOrEqual(0.95);
    for (const metric of evaluated.evaluation.perClass) {
      expect(metric.f1).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("rincian per kondisi cahaya mencakup 4 kondisi dan jumlahnya sama dengan total", () => {
    const conditions = evaluated.byLight.map((row) => row.condition);
    expect(conditions).toEqual(["cool_light", "dim", "normal", "warm_light"]);
    expect(evaluated.byLight.reduce((sum, row) => sum + row.total, 0)).toBe(240);
    for (const row of evaluated.byLight) {
      expect(row.accuracy).toBeGreaterThan(0.8);
      expect(row.perClass).toHaveLength(3);
    }
  });
});
