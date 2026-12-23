import { deltaE76, roundTo, type Lab } from "./color";
import { FACE_CONFIG } from "./config";
import { UNDERTONES, type Undertone } from "./constants";

// ---------------------------------------------------------------------------
// Tipe data
// ---------------------------------------------------------------------------

export type UndertoneSample = {
  id: string;
  lab: Lab;
  undertone: Undertone;
  skintone: string | null;
  lightCondition: string | null;
  isDummy: boolean;
};

export type KnnNeighbor = {
  id: string;
  undertone: Undertone;
  /** Jarak Euclidean berbobot di ruang CIELAB. */
  distance: number;
  /** Bobot vote = 1 / (distance + epsilon). */
  weight: number;
};

export type UndertonePrediction = {
  undertone: Undertone;
  /** Proporsi vote tetangga untuk kelas terpilih (0..1). */
  confidence: number;
  /** Proporsi vote per kelas (jumlah = 1). */
  probabilities: Record<Undertone, number>;
  neighbors: KnnNeighbor[];
  k: number;
};

export type ClassMetric = {
  label: Undertone;
  precision: number;
  recall: number;
  f1: number;
  support: number;
};

export type ConfusionResult = {
  labels: Undertone[];
  /** matrix[baris = aktual][kolom = prediksi] */
  matrix: number[][];
  total: number;
  accuracy: number;
  perClass: ClassMetric[];
};

// ---------------------------------------------------------------------------
// Parser CSV data latih/uji berlabel (dummy)
// ---------------------------------------------------------------------------

const REQUIRED_COLUMNS = ["sample_id", "L", "a", "b", "undertone"] as const;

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

function isUndertone(value: string): value is Undertone {
  return (UNDERTONES as readonly string[]).includes(value);
}

function parseBoolean(value: string | undefined): boolean {
  if (!value) return false;
  return ["true", "1", "yes", "ya"].includes(value.toLowerCase());
}

/**
 * Parse CSV berlabel dengan kolom wajib: sample_id, L, a, b, undertone.
 * Kolom opsional: skintone, light_condition, is_dummy.
 */
export function parseUndertoneCsv(csv: string): UndertoneSample[] {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
  if (lines.length === 0) throw new Error("CSV kosong.");

  const header = parseCsvLine(lines[0]).map((cell) => cell.toLowerCase());
  const index = new Map(header.map((name, i) => [name, i]));
  for (const column of REQUIRED_COLUMNS) {
    if (!index.has(column.toLowerCase())) {
      throw new Error(`Kolom wajib "${column}" tidak ditemukan di header CSV.`);
    }
  }
  const col = (name: string): number => index.get(name) ?? -1;

  const samples: UndertoneSample[] = [];
  for (let lineNumber = 2; lineNumber <= lines.length; lineNumber += 1) {
    const cells = parseCsvLine(lines[lineNumber - 1]);
    const get = (name: string): string => {
      const i = col(name);
      return i >= 0 ? (cells[i] ?? "") : "";
    };
    const id = get("sample_id");
    const L = Number(get("l"));
    const a = Number(get("a"));
    const b = Number(get("b"));
    const undertone = get("undertone").toLowerCase();
    if (!id) throw new Error(`Baris ${lineNumber}: sample_id kosong.`);
    if (![L, a, b].every(Number.isFinite)) {
      throw new Error(`Baris ${lineNumber}: nilai L, a, b harus berupa angka.`);
    }
    if (!isUndertone(undertone)) {
      throw new Error(`Baris ${lineNumber}: undertone "${undertone}" tidak dikenal.`);
    }
    samples.push({
      id,
      lab: { L, a, b },
      undertone,
      skintone: get("skintone") ? get("skintone").toLowerCase() : null,
      lightCondition: get("light_condition") ? get("light_condition").toLowerCase() : null,
      isDummy: parseBoolean(get("is_dummy")),
    });
  }
  if (samples.length === 0) throw new Error("CSV tidak berisi baris data.");
  return samples;
}

// ---------------------------------------------------------------------------
// Classifier k-NN
// ---------------------------------------------------------------------------

/** Jarak Euclidean berbobot fitur CIELAB (bobot di FACE_CONFIG.undertone). */
export function weightedLabDistance(x: Lab, y: Lab): number {
  const w = FACE_CONFIG.undertone.featureWeights;
  return Math.hypot((x.L - y.L) * w.L, (x.a - y.a) * w.a, (x.b - y.b) * w.b);
}

/**
 * Klasifikasi undertone dengan k-NN pada nilai CIELAB.
 * Vote tetangga diberi bobot 1 / (jarak + epsilon); confidence = proporsi vote
 * kelas terpilih.
 */
export function classifyUndertone(
  lab: Lab,
  training: readonly UndertoneSample[],
  options?: { k?: number },
): UndertonePrediction {
  if (training.length === 0) throw new Error("Data latih k-NN kosong.");
  if (![lab.L, lab.a, lab.b].every(Number.isFinite)) {
    throw new Error("Nilai CIELAB tidak valid.");
  }
  const k = Math.max(1, Math.min(options?.k ?? FACE_CONFIG.undertone.k, training.length));
  const eps = FACE_CONFIG.undertone.distanceEpsilon;

  const neighbors: KnnNeighbor[] = training
    .map((sample) => {
      const distance = weightedLabDistance(lab, sample.lab);
      return {
        id: sample.id,
        undertone: sample.undertone,
        distance,
        weight: 1 / (distance + eps),
      };
    })
    .sort((x, y) => (x.distance !== y.distance ? x.distance - y.distance : x.id.localeCompare(y.id)))
    .slice(0, k);

  const totals: Record<Undertone, number> = { cool: 0, neutral: 0, warm: 0 };
  for (const neighbor of neighbors) totals[neighbor.undertone] += neighbor.weight;
  const sum = neighbors.reduce((acc, n) => acc + n.weight, 0) || 1;

  let predicted: Undertone = UNDERTONES[0];
  for (const label of UNDERTONES) {
    if (totals[label] > totals[predicted]) predicted = label;
  }

  const probabilities: Record<Undertone, number> = {
    cool: roundTo(totals.cool / sum, 4),
    neutral: roundTo(totals.neutral / sum, 4),
    warm: roundTo(totals.warm / sum, 4),
  };

  return {
    undertone: predicted,
    confidence: roundTo(totals[predicted] / sum, 4),
    probabilities,
    neighbors,
    k,
  };
}

/** Evaluasi prediksi berlabel: accuracy, precision/recall/F1 per kelas, confusion matrix. */
export function evaluateUndertonePredictions(
  pairs: readonly { actual: Undertone; predicted: Undertone }[],
): ConfusionResult {
  const labels: Undertone[] = [...UNDERTONES];
  const matrix = labels.map(() => labels.map(() => 0));
  for (const pair of pairs) {
    const row = labels.indexOf(pair.actual);
    const column = labels.indexOf(pair.predicted);
    if (row >= 0 && column >= 0) matrix[row][column] += 1;
  }
  let total = 0;
  let correct = 0;
  for (let i = 0; i < labels.length; i += 1) {
    for (let j = 0; j < labels.length; j += 1) {
      total += matrix[i][j];
      if (i === j) correct += matrix[i][j];
    }
  }
  const perClass: ClassMetric[] = labels.map((label, i) => {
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
  return {
    labels,
    matrix,
    total,
    accuracy: total > 0 ? roundTo(correct / total, 4) : 0,
    perClass,
  };
}

/** Evaluasi classifier terhadap data uji berlabel. */
export function evaluateUndertoneClassifier(
  testSamples: readonly UndertoneSample[],
  training: readonly UndertoneSample[],
): ConfusionResult {
  const pairs = testSamples.map((sample) => ({
    actual: sample.undertone,
    predicted: classifyUndertone(sample.lab, training).undertone,
  }));
  return evaluateUndertonePredictions(pairs);
}

export { deltaE76 };
