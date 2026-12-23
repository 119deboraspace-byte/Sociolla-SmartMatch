// Evaluasi prediksi generik (label benar vs prediksi) untuk /admin/eval.
// Fungsi murni — dipakai di server (dataset dummy undertone) & browser (CSV upload / uji lokal).

import { roundTo } from "./color";
import { EVAL_CONFIG } from "./config";
import { classifyUndertone, type UndertoneSample } from "./undertone-knn";

export type EvalPair = {
  actual: string;
  predicted: string;
  /** Kondisi cahaya opsional (mis. normal, dim, warm_light, cool_light). */
  lightCondition: string | null;
};

export type EvalClassMetric = {
  label: string;
  precision: number;
  recall: number;
  f1: number;
  support: number;
};

export type EvalResult = {
  labels: string[];
  /** matrix[baris = aktual][kolom = prediksi] */
  matrix: number[][];
  total: number;
  correct: number;
  accuracy: number;
  macroF1: number;
  perClass: EvalClassMetric[];
};

export type LightBreakdownRow = {
  condition: string;
  total: number;
  accuracy: number;
  macroF1: number;
  perClass: EvalClassMetric[];
};

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

const ACTUAL_ALIASES = ["actual", "label_benar", "true_label", "label_aktual", "label"];
const PREDICTED_ALIASES = ["predicted", "prediksi", "pred", "prediction", "label_prediksi"];
const LIGHT_ALIASES = ["light_condition", "kondisi_cahaya", "condition", "light", "cahaya"];

function findColumn(header: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const index = header.indexOf(alias);
    if (index >= 0) return index;
  }
  return -1;
}

/**
 * Parse CSV evaluasi. Kolom wajib: actual (atau label_benar) & predicted (atau prediksi).
 * Kolom opsional: light_condition (atau kondisi_cahaya).
 */
export function parseEvalCsv(csv: string): EvalPair[] {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
  if (lines.length === 0) throw new Error("CSV kosong.");

  const header = parseCsvLine(lines[0]).map((cell) => cell.toLowerCase());
  const actualCol = findColumn(header, ACTUAL_ALIASES);
  const predictedCol = findColumn(header, PREDICTED_ALIASES);
  const lightCol = findColumn(header, LIGHT_ALIASES);
  if (actualCol < 0) throw new Error("Kolom label benar (actual / label_benar) tidak ditemukan.");
  if (predictedCol < 0) throw new Error("Kolom prediksi (predicted / prediksi) tidak ditemukan.");

  const pairs: EvalPair[] = [];
  for (let lineNumber = 2; lineNumber <= lines.length; lineNumber += 1) {
    if (pairs.length >= EVAL_CONFIG.maxRows) {
      throw new Error(`Maksimal ${EVAL_CONFIG.maxRows} baris data per evaluasi.`);
    }
    const cells = parseCsvLine(lines[lineNumber - 1]);
    const actual = (cells[actualCol] ?? "").trim().toLowerCase();
    const predicted = (cells[predictedCol] ?? "").trim().toLowerCase();
    if (!actual) throw new Error(`Baris ${lineNumber}: label benar kosong.`);
    if (!predicted) throw new Error(`Baris ${lineNumber}: prediksi kosong.`);
    const lightRaw = lightCol >= 0 ? (cells[lightCol] ?? "").trim().toLowerCase() : "";
    pairs.push({ actual, predicted, lightCondition: lightRaw.length > 0 ? lightRaw : null });
  }
  if (pairs.length === 0) throw new Error("CSV tidak berisi baris data.");
  return pairs;
}

/** Hitung accuracy, precision/recall/F1 per kelas, macro F1, dan confusion matrix. */
export function evaluatePredictions(pairs: readonly EvalPair[]): EvalResult {
  const labelSet = new Set<string>();
  for (const pair of pairs) {
    labelSet.add(pair.actual);
    labelSet.add(pair.predicted);
  }
  const labels = [...labelSet].sort((a, b) => a.localeCompare(b));
  const matrix = labels.map(() => labels.map(() => 0));
  let correct = 0;
  for (const pair of pairs) {
    const row = labels.indexOf(pair.actual);
    const col = labels.indexOf(pair.predicted);
    if (row >= 0 && col >= 0) {
      matrix[row][col] += 1;
      if (row === col) correct += 1;
    }
  }
  const total = pairs.length;
  const perClass: EvalClassMetric[] = labels.map((label, i) => {
    const tp = matrix[i][i];
    const support = matrix[i].reduce((acc, value) => acc + value, 0);
    const predictedCount = matrix.reduce((acc, row) => acc + row[i], 0);
    const precision = predictedCount > 0 ? tp / predictedCount : 0;
    const recall = support > 0 ? tp / support : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return {
      label,
      precision: roundTo(precision, 4),
      recall: roundTo(recall, 4),
      f1: roundTo(f1, 4),
      support,
    };
  });
  const macroF1 = perClass.length > 0 ? perClass.reduce((acc, item) => acc + item.f1, 0) / perClass.length : 0;
  return {
    labels,
    matrix,
    total,
    correct,
    accuracy: total > 0 ? roundTo(correct / total, 4) : 0,
    macroF1: roundTo(macroF1, 4),
    perClass,
  };
}

/** Rincian evaluasi per kondisi cahaya (baris diurutkan alfabetis). */
export function evaluateByLight(pairs: readonly EvalPair[]): LightBreakdownRow[] {
  const groups = new Map<string, EvalPair[]>();
  for (const pair of pairs) {
    const condition = pair.lightCondition && pair.lightCondition.length > 0 ? pair.lightCondition : "tidak diketahui";
    const list = groups.get(condition);
    if (list) list.push(pair);
    else groups.set(condition, [pair]);
  }
  return [...groups.keys()].sort((a, b) => a.localeCompare(b)).map((condition) => {
    const result = evaluatePredictions(groups.get(condition) ?? []);
    return {
      condition,
      total: result.total,
      accuracy: result.accuracy,
      macroF1: result.macroF1,
      perClass: result.perClass,
    };
  });
}

/** Jalankan classifier k-NN undertone pada data uji berlabel lalu evaluasi. */
export function evaluateUndertoneSamples(
  testSamples: readonly UndertoneSample[],
  training: readonly UndertoneSample[],
): { evaluation: EvalResult; byLight: LightBreakdownRow[]; pairs: EvalPair[] } {
  const pairs: EvalPair[] = testSamples.map((sample) => ({
    actual: sample.undertone,
    predicted: classifyUndertone(sample.lab, training).undertone,
    lightCondition: sample.lightCondition ?? "tidak diketahui",
  }));
  return {
    evaluation: evaluatePredictions(pairs),
    byLight: evaluateByLight(pairs),
    pairs,
  };
}
