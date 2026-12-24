// Mesin rekomendasi produk makeup utama (bukan bundle) + bundle sekunder
// "Ambil Bundle Lebih Hemat" dari produk kurang laku / stok lama yang ditandai
// bundle-able oleh admin. Fungsi murni (tanpa I/O) agar mudah diuji.

import type { BundleItem, BundleShade } from "./bundle-engine";
import { scoreShade } from "./bundle-engine";
import type { BundleRules } from "./bundle-rules";
import { deltaE76, hexToLab, roundTo, type Lab } from "./color";
import { BUNDLE_CONFIG, CLEARANCE_CONFIG, RECOMMENDATION_CONFIG } from "./config";
import {
  CATEGORY_LABELS,
  SKINTONE_LABELS,
  STYLE_LABELS,
  UNDERTONE_LABELS,
  type Category,
  type Skintone,
  type Style,
  type Undertone,
} from "./constants";
import { formatIdr } from "./format";

// ---------------------------------------------------------------------------
// Tone kulit referensi (jika scan tidak menyertakan skinLab, mis. input manual)
// ---------------------------------------------------------------------------

const SKIN_L_BY_SKINTONE: Record<Skintone, number> = {
  fair: 71,
  light: 62,
  medium: 53,
  tan: 43,
  deep: 32,
};

const UNDERTONE_AB: Record<Undertone, { a: number; b: number }> = {
  cool: { a: 12.6, b: 9.2 },
  neutral: { a: 10.6, b: 15.5 },
  warm: { a: 8.4, b: 21.6 },
};

/** Perkiraan CIELAB tone kulit dari skintone + undertone (fallback tanpa hasil scan). */
export function referenceSkinLab(skintone: Skintone, undertone: Undertone): Lab {
  const ab = UNDERTONE_AB[undertone];
  return { L: SKIN_L_BY_SKINTONE[skintone], a: ab.a, b: ab.b };
}

// ---------------------------------------------------------------------------
// Tipe data
// ---------------------------------------------------------------------------

export type RecommendationInput = {
  style: Style;
  undertone: Undertone;
  skintone: Skintone;
  /** null = budget unlimited. */
  budgetIdr: number | null;
  /** CIELAB median kulit hasil scan (opsional; fallback ke referenceSkinLab). */
  skinLab?: Lab | null;
  /** Kategori yang disarankan untuk look ini (dinamis); default seluruh kategori rekomendasi. */
  categories?: readonly Category[];
};

export type RecommendationCandidate = {
  shade: BundleShade;
  /** Skor total rekomendasi (base score + kedekatan warna + bonus hero). */
  score: number;
  baseScore: number;
  colorDeltaE: number | null;
  colorFitScore: number;
  heroBonus: number;
  breakdown: {
    shadeMatch: number;
    styleMatch: number;
    ratingScore: number;
    lowStockPenalty: number;
    colorFit: number;
    heroBonus: number;
  };
};

export type CategoryRecommendationStatus = "RECOMMENDED" | "NO_PRODUCTS" | "OVER_BUDGET";

export type CategoryRecommendation = {
  category: Category;
  label: string;
  status: CategoryRecommendationStatus;
  item: BundleItem | null;
  cheapestPriceIdr: number | null;
  message: string | null;
};

export type ProductRecommendationResult = {
  input: {
    style: Style;
    undertone: Undertone;
    skintone: Skintone;
    budgetIdr: number | null;
    skinLab: Lab;
  };
  status: "OK" | "EMPTY";
  items: BundleItem[];
  categories: CategoryRecommendation[];
  totalIdr: number;
  /** Sisa budget; null bila budget unlimited. */
  leftoverIdr: number | null;
  message: string | null;
};

export type ClearanceBundleResult = {
  status: "OK" | "EMPTY";
  items: BundleItem[];
  totalIdr: number;
  /** Total harga rekomendasi utama untuk kategori yang sama (pembanding hemat). */
  comparisonTotalIdr: number | null;
  savingsIdr: number | null;
  eligibleCount: number;
  message: string | null;
};

// ---------------------------------------------------------------------------
// Skor kandidat
// ---------------------------------------------------------------------------

function resolveSkinLab(input: RecommendationInput): Lab {
  return input.skinLab ?? referenceSkinLab(input.skintone, input.undertone);
}

/** Selisih warna (ΔE76) shade dengan tone kulit; hanya untuk kategori base. */
export function baseShadeDeltaE(shade: BundleShade, skinLab: Lab): number | null {
  if (shade.category !== "base") return null;
  const shadeLab = hexToLab(shade.hex);
  if (!shadeLab) return null;
  return roundTo(deltaE76(shadeLab, skinLab), 2);
}

/**
 * Skor kandidat rekomendasi:
 * - skor dasar bundle (undertone, skintone, gaya, rating, penalti stok menipis)
 * - bonus kedekatan warna base terhadap tone kulit hasil analisis (ΔE)
 * - bonus kecil untuk hero product (produk unggulan)
 */
export function scoreRecommendationCandidate(
  shade: BundleShade,
  input: RecommendationInput,
  rules: BundleRules = BUNDLE_CONFIG,
): RecommendationCandidate {
  const base = scoreShade(shade, input, rules);
  const skinLab = resolveSkinLab(input);
  const deltaE = baseShadeDeltaE(shade, skinLab);
  let colorFitScore = 0;
  if (deltaE !== null) {
    const closeness = Math.max(0, 1 - deltaE / RECOMMENDATION_CONFIG.colorFitDeltaEMax);
    colorFitScore = roundTo(closeness * rules.weights.skintoneMatch * RECOMMENDATION_CONFIG.colorFitWeightRatio, 2);
  }
  const heroBonus = shade.isHero ? RECOMMENDATION_CONFIG.heroBonus : 0;
  const score = roundTo(base.score + colorFitScore + heroBonus, 2);
  return {
    shade,
    score,
    baseScore: base.score,
    colorDeltaE: deltaE,
    colorFitScore,
    heroBonus,
    breakdown: { ...base.breakdown, colorFit: colorFitScore, heroBonus },
  };
}

function hasProfileSignal(shade: BundleShade, input: RecommendationInput, skinLab: Lab): boolean {
  const undertoneMatch = shade.undertones.includes(input.undertone);
  const skintoneMatch = shade.skintones.includes(input.skintone);
  const styleMatch = shade.styleTags.includes(input.style);
  if (shade.category === "base") {
    const deltaE = baseShadeDeltaE(shade, skinLab);
    const closeColor = deltaE !== null && deltaE <= RECOMMENDATION_CONFIG.colorFitDeltaEMax;
    return undertoneMatch || skintoneMatch || styleMatch || closeColor;
  }
  return undertoneMatch || skintoneMatch || styleMatch;
}

function compareCandidates(a: RecommendationCandidate, b: RecommendationCandidate): number {
  if (b.score !== a.score) return b.score - a.score;
  if (a.shade.priceIdr !== b.shade.priceIdr) return a.shade.priceIdr - b.shade.priceIdr;
  return `${a.shade.brand}|${a.shade.productName}|${a.shade.shadeName}`.localeCompare(
    `${b.shade.brand}|${b.shade.productName}|${b.shade.shadeName}`,
  );
}

/** Kandidat per kategori: filter lunak (tidak pernah kosong bila ada stok). */
export function buildRecommendationCandidates(
  category: Category,
  catalog: readonly BundleShade[],
  input: RecommendationInput,
  rules: BundleRules = BUNDLE_CONFIG,
): RecommendationCandidate[] {
  const skinLab = resolveSkinLab(input);
  const inCategory = catalog.filter((shade) => shade.category === category && shade.stockQty > 0);
  const softFiltered = inCategory.filter((shade) => hasProfileSignal(shade, input, skinLab));
  const pool = softFiltered.length > 0 ? softFiltered : inCategory;
  return pool
    .map((shade) => scoreRecommendationCandidate(shade, input, rules))
    .sort(compareCandidates);
}

function matchReason(candidate: RecommendationCandidate, input: RecommendationInput): string {
  const shade = candidate.shade;
  const parts: string[] = [];
  if (shade.category === "base" && candidate.colorDeltaE !== null) {
    parts.push(`warna shade paling dekat dengan tone kulit hasil analisis (ΔE ${candidate.colorDeltaE.toFixed(1)})`);
  }
  parts.push(
    `undertone ${UNDERTONE_LABELS[input.undertone]} cocok`,
    `skintone ${SKINTONE_LABELS[input.skintone]} cocok`,
    `gaya ${STYLE_LABELS[input.style]}`,
    `rating ${shade.rating.toFixed(1)}`,
  );
  return parts.join(", ");
}

function toBundleItem(
  candidate: RecommendationCandidate,
  input: RecommendationInput,
  options: { badge: string | null; reason: string; optional?: boolean },
): BundleItem {
  const shade = candidate.shade;
  return {
    shadeId: shade.shadeId,
    productId: shade.productId,
    brand: shade.brand,
    productName: shade.productName,
    category: shade.category,
    shadeName: shade.shadeName,
    hex: shade.hex,
    priceIdr: shade.priceIdr,
    stockQty: shade.stockQty,
    rating: shade.rating,
    isHero: shade.isHero,
    dupeGroup: shade.dupeGroup,
    imageFile: shade.imageFile ?? null,
    role: shade.category,
    optional: options.optional ?? false,
    badge: options.badge,
    score: candidate.score,
    reason: options.reason,
  };
}

function stockNote(shade: BundleShade, rules: BundleRules): string {
  return shade.stockQty <= rules.lowStockThreshold ? ` Stok menipis (sisa ${shade.stockQty}).` : "";
}

// ---------------------------------------------------------------------------
// Pemilihan kombinasi dengan opsi lewati kategori (skip)
// ---------------------------------------------------------------------------

type ComboState = {
  cost: number;
  score: number;
  picks: RecommendationCandidate[];
};

function comboKey(state: ComboState): string {
  return state.picks.map((pick) => `${pick.shade.productId}:${pick.shade.shadeId}`).join("|");
}

function pruneStates(states: ComboState[]): ComboState[] {
  const sorted = [...states].sort((a, b) => {
    if (a.cost !== b.cost) return a.cost - b.cost;
    if (b.score !== a.score) return b.score - a.score;
    if (b.picks.length !== a.picks.length) return b.picks.length - a.picks.length;
    return comboKey(a).localeCompare(comboKey(b));
  });
  const kept: ComboState[] = [];
  let bestScore = -Infinity;
  for (const state of sorted) {
    if (state.score > bestScore) {
      kept.push(state);
      bestScore = state.score;
    }
  }
  return kept;
}

function findBestSet(
  candidatesByCategory: ReadonlyMap<Category, RecommendationCandidate[]>,
  categories: readonly Category[],
  budgetIdr: number,
): ComboState | null {
  let states: ComboState[] = [{ cost: 0, score: 0, picks: [] }];
  for (const category of categories) {
    const candidates = candidatesByCategory.get(category) ?? [];
    if (candidates.length === 0) continue;
    const next: ComboState[] = [...states];
    for (const state of states) {
      for (const candidate of candidates) {
        const cost = state.cost + candidate.shade.priceIdr;
        if (cost > budgetIdr) continue;
        next.push({
          cost,
          score: roundTo(state.score + candidate.score, 2),
          picks: [...state.picks, candidate],
        });
      }
    }
    states = pruneStates(next);
  }
  const withPicks = states.filter((state) => state.picks.length > 0);
  if (withPicks.length === 0) return null;
  withPicks.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.picks.length !== a.picks.length) return b.picks.length - a.picks.length;
    if (a.cost !== b.cost) return a.cost - b.cost;
    return comboKey(a).localeCompare(comboKey(b));
  });
  return withPicks[0];
}

// ---------------------------------------------------------------------------
// Rekomendasi produk utama
// ---------------------------------------------------------------------------

export function buildProductRecommendations(
  input: RecommendationInput,
  catalog: readonly BundleShade[],
  rules: BundleRules = BUNDLE_CONFIG,
): ProductRecommendationResult {
  const skinLab = resolveSkinLab(input);
  const categories = [...new Set(input.categories ?? RECOMMENDATION_CONFIG.categories)];
  const candidatesByCategory = new Map<Category, RecommendationCandidate[]>();
  for (const category of categories) {
    candidatesByCategory.set(category, buildRecommendationCandidates(category, catalog, input, rules));
  }

  const normalizedInput = {
    style: input.style,
    undertone: input.undertone,
    skintone: input.skintone,
    budgetIdr: input.budgetIdr,
    skinLab,
  };

  const cheapestByCategory = new Map<Category, number>();
  for (const category of categories) {
    const list = candidatesByCategory.get(category) ?? [];
    if (list.length > 0) {
      cheapestByCategory.set(category, Math.min(...list.map((candidate) => candidate.shade.priceIdr)));
    }
  }

  let picks: RecommendationCandidate[] = [];
  if (input.budgetIdr === null) {
    for (const category of categories) {
      const list = candidatesByCategory.get(category) ?? [];
      if (list.length > 0) picks.push(list[0]);
    }
  } else if (Number.isFinite(input.budgetIdr) && input.budgetIdr >= 0) {
    const best = findBestSet(candidatesByCategory, categories, input.budgetIdr);
    picks = best?.picks ?? [];
  }

  const pickByCategory = new Map(picks.map((pick) => [pick.shade.category, pick]));
  const items: BundleItem[] = [];
  const categoryResults: CategoryRecommendation[] = [];

  for (const category of categories) {
    const list = candidatesByCategory.get(category) ?? [];
    const label = CATEGORY_LABELS[category];
    const pick = pickByCategory.get(category);
    if (pick) {
      const isHero = pick.shade.isHero;
      const item = toBundleItem(pick, input, {
        badge: isHero ? "Hero" : null,
        reason: `Rekomendasi ${label}: ${matchReason(pick, input)}, skor ${pick.score}.${stockNote(pick.shade, rules)}`,
      });
      items.push(item);
      categoryResults.push({
        category,
        label,
        status: "RECOMMENDED",
        item,
        cheapestPriceIdr: pick.shade.priceIdr,
        message: null,
      });
      continue;
    }

    const cheapest = cheapestByCategory.get(category);
    if (list.length === 0) {
      const hasAnyShade = catalog.some((shade) => shade.category === category);
      categoryResults.push({
        category,
        label,
        status: "NO_PRODUCTS",
        item: null,
        cheapestPriceIdr: null,
        message: hasAnyShade
          ? `Semua produk ${label} sedang habis stoknya.`
          : `Belum ada produk kategori ${label} di katalog.`,
      });
      continue;
    }

    let message: string;
    if (input.budgetIdr !== null && cheapest !== undefined && cheapest > input.budgetIdr) {
      message = `Harga termurah ${label} ${formatIdr(cheapest)} melebihi budget.`;
    } else if (input.budgetIdr !== null && cheapest !== undefined) {
      message = `Belum dipilih karena budget dialokasikan ke kategori dengan kecocokan lebih tinggi (termurah ${formatIdr(cheapest)}).`;
    } else {
      message = `Belum ada rekomendasi untuk ${label}.`;
    }
    categoryResults.push({
      category,
      label,
      status: "OVER_BUDGET",
      item: null,
      cheapestPriceIdr: cheapest ?? null,
      message,
    });
  }

  const totalIdr = items.reduce((sum, item) => sum + item.priceIdr, 0);
  const leftoverIdr = input.budgetIdr === null ? null : Math.max(0, input.budgetIdr - totalIdr);
  const status: ProductRecommendationResult["status"] = items.length > 0 ? "OK" : "EMPTY";
  let message: string | null = null;
  if (items.length === 0) {
    if (input.budgetIdr !== null && (input.budgetIdr < 0 || !Number.isFinite(input.budgetIdr))) {
      message = "Budget tidak valid.";
    } else if (input.budgetIdr !== null && cheapestByCategory.size > 0) {
      const cheapest = Math.min(...cheapestByCategory.values());
      message = `Budget ${formatIdr(input.budgetIdr)} belum cukup untuk satu produk pun. Produk termurah ${formatIdr(cheapest)}.`;
    } else {
      message = "Belum ada produk yang dapat direkomendasikan.";
    }
  }

  return {
    input: normalizedInput,
    status,
    items,
    categories: categoryResults,
    totalIdr,
    leftoverIdr,
    message,
  };
}

// ---------------------------------------------------------------------------
// Bundle sekunder "Ambil Bundle Lebih Hemat" (slow-moving / stok lama, bundle-able)
// ---------------------------------------------------------------------------

/** Layak masuk bundle hemat: dicentang bundle-able admin + stok tersedia + kurang laku / stok besar. */
export function isClearanceEligible(shade: BundleShade): boolean {
  if (!shade.isBundleable) return false;
  if (shade.stockQty <= 0) return false;
  const sold = Math.max(0, shade.unitsSold ?? 0);
  const total = sold + shade.stockQty;
  const sellThrough = total > 0 ? sold / total : 0;
  const slowMoving =
    sellThrough < CLEARANCE_CONFIG.maxSellThrough && shade.stockQty > CLEARANCE_CONFIG.minStock;
  const oldStock = shade.stockQty >= CLEARANCE_CONFIG.highStockThreshold;
  return slowMoving || oldStock;
}

export function buildClearanceBundle(
  input: RecommendationInput,
  catalog: readonly BundleShade[],
  rules: BundleRules = BUNDLE_CONFIG,
  primary?: ProductRecommendationResult | null,
): ClearanceBundleResult {
  const eligible = catalog.filter(isClearanceEligible);
  const eligibleCount = eligible.length;
  if (eligibleCount === 0) {
    return {
      status: "EMPTY",
      items: [],
      totalIdr: 0,
      comparisonTotalIdr: null,
      savingsIdr: null,
      eligibleCount: 0,
      message: "Belum ada special promo yang tersedia saat ini. Cek lagi nanti atau lihat rekomendasi makeup di atas.",
    };
  }

  const categories = [...new Set(input.categories ?? RECOMMENDATION_CONFIG.categories)];
  const allCandidatesByCategory = new Map<Category, RecommendationCandidate[]>();
  for (const category of categories) {
    allCandidatesByCategory.set(category, buildRecommendationCandidates(category, eligible, input, rules));
  }

  // Utamakan kandidat yang harganya <= harga rekomendasi utama di kategori yang sama
  // agar bundle benar-benar "lebih hemat". Bila tidak ada yang lebih murah, pakai semua kandidat.
  const primaryPriceByCategory = new Map<Category, number>(
    (primary?.items ?? []).map((item) => [item.category, item.priceIdr]),
  );
  const valueCandidatesByCategory = new Map<Category, RecommendationCandidate[]>();
  if (primaryPriceByCategory.size > 0) {
    for (const category of categories) {
      const list = allCandidatesByCategory.get(category) ?? [];
      const primaryPrice = primaryPriceByCategory.get(category);
      valueCandidatesByCategory.set(
        category,
        primaryPrice !== undefined ? list.filter((candidate) => candidate.shade.priceIdr <= primaryPrice) : list,
      );
    }
  }

  const pickWith = (pool: ReadonlyMap<Category, RecommendationCandidate[]>): RecommendationCandidate[] => {
    const available = categories.filter((category) => (pool.get(category)?.length ?? 0) > 0);
    if (available.length === 0) return [];
    if (input.budgetIdr === null) {
      return available.map((category) => pool.get(category)![0]);
    }
    if (Number.isFinite(input.budgetIdr) && input.budgetIdr >= 0) {
      return findBestSet(pool, available, input.budgetIdr)?.picks ?? [];
    }
    return [];
  };

  let picks = primaryPriceByCategory.size > 0 ? pickWith(valueCandidatesByCategory) : [];
  if (picks.length === 0) {
    picks = pickWith(allCandidatesByCategory);
  }

  if (picks.length === 0) {
    const cheapest = Math.min(...eligible.map((shade) => shade.priceIdr));
    return {
      status: "EMPTY",
      items: [],
      totalIdr: 0,
      comparisonTotalIdr: null,
      savingsIdr: null,
      eligibleCount,
      message: `Budget ${input.budgetIdr !== null ? formatIdr(input.budgetIdr) : ""} belum cukup untuk special promo. Produk termurah ${formatIdr(cheapest)}.`,
    };
  }

  const items: BundleItem[] = picks.map((pick) =>
    toBundleItem(pick, input, {
      badge: pick.shade.isHero ? "Hero" : "Hemat",
      reason: `Bundle lebih hemat — dipilih sesuai gaya makeup, profil, dan budget. ${matchReason(pick, input)}, skor ${pick.score}.${stockNote(pick.shade, rules)}`,
    }),
  );
  const totalIdr = items.reduce((sum, item) => sum + item.priceIdr, 0);

  let comparisonTotalIdr: number | null = null;
  let savingsIdr: number | null = null;
  if (primary && primary.items.length > 0) {
    const primaryPriceByCategory = new Map<Category, number>(
      primary.items.map((item) => [item.category, item.priceIdr]),
    );
    const comparable = items
      .map((item) => primaryPriceByCategory.get(item.category))
      .filter((price): price is number => typeof price === "number");
    if (comparable.length > 0) {
      comparisonTotalIdr = comparable.reduce((sum, price) => sum + price, 0);
      savingsIdr = Math.max(0, comparisonTotalIdr - totalIdr);
    }
  }

  return {
    status: "OK",
    items,
    totalIdr,
    comparisonTotalIdr,
    savingsIdr,
    eligibleCount,
    message: null,
  };
}
