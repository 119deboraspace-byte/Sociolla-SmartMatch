// Generator data latih & uji classifier undertone (k-NN pada CIELAB).
// SEMUA DATA DI SINI SINTETIS / DUMMY (kolom is_dummy=true) dan dibuat
// deterministik dengan seed tetap. Data bukan hasil pengukuran orang asli.
//
// Jalankan: npx tsx scripts/generate-undertone-data.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { SKINTONES, UNDERTONES } from "../lib/constants";

type SkintoneCenter = { baseL: number };
type UndertoneCenter = { a: number; b: number };

const SKINTONE_CENTER: Record<string, SkintoneCenter> = {
  fair: { baseL: 71 },
  light: { baseL: 62 },
  medium: { baseL: 53 },
  tan: { baseL: 43 },
  deep: { baseL: 32 },
};

const UNDERTONE_CENTER: Record<string, UndertoneCenter> = {
  cool: { a: 12.6, b: 9.2 },
  neutral: { a: 10.6, b: 15.5 },
  warm: { a: 8.4, b: 21.6 },
};

type LightCondition = "normal" | "dim" | "warm_light" | "cool_light";
const LIGHT_CONDITIONS: LightCondition[] = ["normal", "dim", "warm_light", "cool_light"];

const LIGHT_EFFECT: Record<LightCondition, { dL: number; da: number; db: number; noise: number }> = {
  normal: { dL: 0, da: 0, db: 0, noise: 1 },
  dim: { dL: -1.2, da: 0.1, db: -0.1, noise: 1.25 },
  warm_light: { dL: -0.4, da: 0.4, db: 1.0, noise: 1.15 },
  cool_light: { dL: -0.3, da: 0.2, db: -0.9, noise: 1.15 },
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-9);
  const v = Math.max(rand(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

type Row = {
  sampleId: string;
  L: number;
  a: number;
  b: number;
  undertone: string;
  skintone: string;
  condition: LightCondition;
};

function generateRows(rand: () => number, split: "tr" | "te"): Row[] {
  const rows: Row[] = [];
  for (const skintone of SKINTONES) {
    for (const undertone of UNDERTONES) {
      const baseL = SKINTONE_CENTER[skintone].baseL;
      const center = UNDERTONE_CENTER[undertone];
      const perCondition = split === "tr" ? (["normal", 24, 4, 4, 4] as const) : (["normal", 4, 4, 4, 4] as const);
      const plans: Array<{ condition: LightCondition; count: number }> = [
        { condition: "normal", count: perCondition[1] },
        { condition: "dim", count: perCondition[2] },
        { condition: "warm_light", count: perCondition[3] },
        { condition: "cool_light", count: perCondition[4] },
      ];
      let counter = 0;
      for (const plan of plans) {
        for (let i = 0; i < plan.count; i += 1) {
          counter += 1;
          const effect = LIGHT_EFFECT[plan.condition];
          const noise = effect.noise;
          const L = baseL + effect.dL + gaussian(rand) * 1.5 * noise;
          const a = center.a + effect.da + gaussian(rand) * 0.95 * noise;
          const b = center.b + effect.db + gaussian(rand) * 1.1 * noise;
          rows.push({
            sampleId: `${split}-${skintone}-${undertone}-${String(counter).padStart(2, "0")}`,
            L: round2(L),
            a: round2(a),
            b: round2(b),
            undertone,
            skintone,
            condition: plan.condition,
          });
        }
      }
    }
  }
  return rows;
}

function toCsv(rows: Row[]): string {
  const header = "sample_id,L,a,b,undertone,skintone,light_condition,is_dummy";
  const lines = rows.map((row) =>
    [row.sampleId, row.L.toFixed(2), row.a.toFixed(2), row.b.toFixed(2), row.undertone, row.skintone, row.condition, "true"].join(
      ",",
    ),
  );
  return `${header}\n${lines.join("\n")}\n`;
}

const outDir = resolve(process.cwd(), "public/data");
mkdirSync(outDir, { recursive: true });

const trainRows = generateRows(mulberry32(20261223), "tr");
const testRows = generateRows(mulberry32(771234), "te");
writeFileSync(resolve(outDir, "undertone_train.csv"), toCsv(trainRows), "utf8");
writeFileSync(resolve(outDir, "undertone_test.csv"), toCsv(testRows), "utf8");

console.log(`Data dummy undertone ditulis ke public/data/`);
console.log(`  - train: ${trainRows.length} baris (is_dummy=true)`);
console.log(`  - test : ${testRows.length} baris (is_dummy=true)`);
console.log(`Kondisi cahaya uji: ${LIGHT_CONDITIONS.join(", ")}`);
