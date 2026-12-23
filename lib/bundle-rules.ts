// Aturan Smart Budget Bundle yang dapat diubah Merchandiser lewat /admin/catalog.
// Default = BUNDLE_CONFIG (lib/config.ts). Perubahan disimpan ke database
// (tabel AppSetting, key "bundle_rules") agar persisten di Vercel/serverless;
// fallback ke default bila belum ada/rusak.

import { BUNDLE_CONFIG } from "./config";
import { CATEGORIES, type Category } from "./constants";
import { prisma } from "./prisma";

const BUNDLE_RULES_KEY = "bundle_rules";

export type BundleWeights = {
  undertoneMatch: number;
  skintoneMatch: number;
  styleMatch: number;
  ratingMultiplier: number;
};

export type BundleRules = {
  defaultRequiredCategories: readonly Category[];
  optionalCategories: readonly Category[];
  lowStockThreshold: number;
  lowStockPenalty: number;
  weights: Readonly<BundleWeights>;
  upgradeMaxOverBudgetRatio: number;
};

export const DEFAULT_BUNDLE_RULES: BundleRules = {
  defaultRequiredCategories: [...BUNDLE_CONFIG.defaultRequiredCategories],
  optionalCategories: [...BUNDLE_CONFIG.optionalCategories],
  lowStockThreshold: BUNDLE_CONFIG.lowStockThreshold,
  lowStockPenalty: BUNDLE_CONFIG.lowStockPenalty,
  weights: { ...BUNDLE_CONFIG.weights },
  upgradeMaxOverBudgetRatio: BUNDLE_CONFIG.upgradeMaxOverBudgetRatio,
};

export type RulesValidationResult = { ok: true; data: BundleRules } | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseCategoryList(value: unknown, fieldLabel: string): { value: Category[] } | { error: string } {
  if (!Array.isArray(value)) return { error: `${fieldLabel} harus berupa daftar kategori.` };
  const seen = new Set<string>();
  const result: Category[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !(CATEGORIES as readonly string[]).includes(item)) {
      return { error: `${fieldLabel} berisi kategori tidak dikenal.` };
    }
    if (seen.has(item)) return { error: `${fieldLabel} berisi kategori duplikat.` };
    seen.add(item);
    result.push(item as Category);
  }
  return { value: result };
}

function parseNumberInRange(value: unknown, min: number, max: number, label: string): { value: number } | { error: string } {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    return { error: `${label} harus berupa angka ${min}–${max}.` };
  }
  return { value };
}

/** Validasi aturan bundle dari admin. */
export function validateBundleRules(value: unknown): RulesValidationResult {
  const record = asRecord(value);
  if (!record) return { ok: false, error: "Payload harus berupa objek JSON." };

  const required = parseCategoryList(record.defaultRequiredCategories, "Kategori wajib");
  if ("error" in required) return { ok: false, error: required.error };
  if (required.value.length === 0) return { ok: false, error: "Kategori wajib minimal berisi satu kategori." };

  const optional = parseCategoryList(record.optionalCategories, "Kategori opsional");
  if ("error" in optional) return { ok: false, error: optional.error };
  const overlap = required.value.filter((c) => optional.value.includes(c));
  if (overlap.length > 0) {
    return { ok: false, error: `Kategori tidak boleh sekaligus wajib dan opsional: ${overlap.join(", ")}.` };
  }

  const threshold = record.lowStockThreshold;
  if (typeof threshold !== "number" || !Number.isInteger(threshold) || threshold < 0 || threshold > 1000) {
    return { ok: false, error: "Ambang stok menipis harus bilangan bulat 0–1000." };
  }
  const penalty = parseNumberInRange(record.lowStockPenalty, 0, 1000, "Penalti stok menipis");
  if ("error" in penalty) return { ok: false, error: penalty.error };

  const weights = asRecord(record.weights);
  if (!weights) return { ok: false, error: "Bobot skor tidak valid." };
  const weightKeys = ["undertoneMatch", "skintoneMatch", "styleMatch", "ratingMultiplier"] as const;
  const parsedWeights: Record<string, number> = {};
  for (const key of weightKeys) {
    const parsed = parseNumberInRange(weights[key], 0, 1000, `Bobot ${key}`);
    if ("error" in parsed) return { ok: false, error: parsed.error };
    parsedWeights[key] = parsed.value;
  }

  const upgrade = parseNumberInRange(record.upgradeMaxOverBudgetRatio, 0, 1, "Batas Naik Kelas (rasio)");
  if ("error" in upgrade) return { ok: false, error: upgrade.error };

  return {
    ok: true,
    data: {
      defaultRequiredCategories: required.value,
      optionalCategories: optional.value,
      lowStockThreshold: threshold,
      lowStockPenalty: penalty.value,
      weights: {
        undertoneMatch: parsedWeights.undertoneMatch,
        skintoneMatch: parsedWeights.skintoneMatch,
        styleMatch: parsedWeights.styleMatch,
        ratingMultiplier: parsedWeights.ratingMultiplier,
      },
      upgradeMaxOverBudgetRatio: upgrade.value,
    },
  };
}

/** Baca aturan bundle aktif dari database; fallback ke default bila belum ada/tidak valid. */
export async function getBundleRules(): Promise<BundleRules> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: BUNDLE_RULES_KEY } });
    if (!row) return DEFAULT_BUNDLE_RULES;
    const parsed = validateBundleRules(JSON.parse(row.value));
    return parsed.ok ? parsed.data : DEFAULT_BUNDLE_RULES;
  } catch {
    return DEFAULT_BUNDLE_RULES;
  }
}

/** Simpan aturan bundle yang sudah tervalidasi ke database. */
export async function saveBundleRules(rules: BundleRules): Promise<void> {
  const validated = validateBundleRules(rules);
  if (!validated.ok) throw new Error(validated.error);
  await prisma.appSetting.upsert({
    where: { key: BUNDLE_RULES_KEY },
    create: { key: BUNDLE_RULES_KEY, value: JSON.stringify(validated.data) },
    update: { value: JSON.stringify(validated.data) },
  });
}
