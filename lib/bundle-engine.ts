import type { BundleRules } from "./bundle-rules";
import { BUNDLE_CONFIG } from "./config";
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
// Tipe data
// ---------------------------------------------------------------------------

export type BundleShade = {
  shadeId: string;
  productId: string;
  brand: string;
  productName: string;
  category: Category;
  shadeName: string;
  hex: string;
  undertones: Undertone[];
  skintones: Skintone[];
  styleTags: Style[];
  priceIdr: number;
  stockQty: number;
  rating: number;
  isHero: boolean;
  dupeGroup: string | null;
  /** Path relatif gambar produk, mis. "gambar/brand-produk.jpg". */
  imageFile?: string | null;
  /** true bila produk dicentang bundle-able oleh admin (untuk bundle hemat sekunder). */
  isBundleable?: boolean;
  /** Unit terjual dalam jendela penjualan (mis. 30 hari) untuk deteksi stok lama/kurang laku. */
  unitsSold?: number;
};

export type BundleInput = {
  style: Style;
  undertone: Undertone;
  skintone: Skintone;
  /** null = tanpa budget */
  budgetIdr: number | null;
  /** default: base, blush, lip */
  requiredCategories?: readonly Category[];
};

export type ScoreBreakdown = {
  shadeMatch: number;
  styleMatch: number;
  ratingScore: number;
  lowStockPenalty: number;
};

export type ScoredCandidate = {
  shade: BundleShade;
  score: number;
  breakdown: ScoreBreakdown;
};

export type BundleItem = {
  shadeId: string;
  productId: string;
  brand: string;
  productName: string;
  category: Category;
  shadeName: string;
  hex: string;
  priceIdr: number;
  stockQty: number;
  rating: number;
  isHero: boolean;
  dupeGroup: string | null;
  imageFile?: string | null;
  role: Category;
  optional: boolean;
  badge: string | null;
  score: number;
  reason: string;
};

export type BundleAlternative = {
  mode: "SAVER" | "UPGRADE";
  label: string;
  items: BundleItem[];
  totalIdr: number;
  /**
   * SAVER: penghematan dibanding bundle utama (positif).
   * UPGRADE: kelebihan di atas budget (positif).
   */
  differenceIdr: number;
  /** Hanya untuk UPGRADE: proporsi kelebihan terhadap budget, mis. 0.12 = 12%. */
  overBudgetRatio: number | null;
  note: string;
};

export type MinimumBudgetItem = {
  category: Category;
  brand: string;
  productName: string;
  shadeName: string;
  priceIdr: number;
};

export type BundleStatus = "OK" | "BUDGET_TOO_LOW" | "NO_CANDIDATES";

export type BundleResult = {
  status: BundleStatus;
  input: {
    style: Style;
    undertone: Undertone;
    skintone: Skintone;
    budgetIdr: number | null;
    requiredCategories: Category[];
  };
  /** Item bundle utama (kategori wajib). */
  items: BundleItem[];
  totalIdr: number;
  /** Sisa budget; null bila tanpa budget atau bundle tidak tersedia. */
  leftoverIdr: number | null;
  /** Tawaran opsional (setting powder / highlighter) bila sisa budget cukup. */
  optionals: BundleItem[];
  /** Alternatif "Lebih Hemat" (dupe). */
  saver: BundleAlternative | null;
  /** Alternatif "Naik Kelas" (maks. 15% di atas budget, hanya jika dipilih). */
  upgrade: BundleAlternative | null;
  /** Budget minimum yang dibutuhkan bila budget kurang. */
  minimumBudgetIdr: number | null;
  minimumBudgetItems: MinimumBudgetItem[];
  missingCategories: Category[];
  message: string | null;
};

// ---------------------------------------------------------------------------
// Skor & penyaringan kandidat
// ---------------------------------------------------------------------------

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Skor = kecocokan shade + kecocokan gaya + rating - penalti stok menipis. */
export function scoreShade(
  shade: BundleShade,
  input: Pick<BundleInput, "style" | "undertone" | "skintone">,
  rules: BundleRules = BUNDLE_CONFIG,
): ScoredCandidate {
  const w = rules.weights;
  const shadeMatch =
    (shade.undertones.includes(input.undertone) ? w.undertoneMatch : 0) +
    (shade.skintones.includes(input.skintone) ? w.skintoneMatch : 0);
  const styleMatch = shade.styleTags.includes(input.style) ? w.styleMatch : 0;
  const ratingScore = round2(shade.rating * w.ratingMultiplier);
  const lowStockPenalty = shade.stockQty <= rules.lowStockThreshold ? rules.lowStockPenalty : 0;
  const score = round2(shadeMatch + styleMatch + ratingScore - lowStockPenalty);
  return {
    shade,
    score,
    breakdown: { shadeMatch, styleMatch, ratingScore, lowStockPenalty },
  };
}

/** Shade lolos filter: stok > 0, cocok undertone, skintone, dan gaya. */
export function matchesProfile(
  shade: BundleShade,
  input: Pick<BundleInput, "style" | "undertone" | "skintone">,
): boolean {
  // Filter profil tidak bergantung pada aturan bobot/ambang; parameter rules sengaja tidak dipakai.
  return (
    shade.stockQty > 0 &&
    shade.undertones.includes(input.undertone) &&
    shade.skintones.includes(input.skintone) &&
    shade.styleTags.includes(input.style)
  );
}

function compareCandidates(a: ScoredCandidate, b: ScoredCandidate): number {
  if (b.score !== a.score) return b.score - a.score;
  if (a.shade.priceIdr !== b.shade.priceIdr) return a.shade.priceIdr - b.shade.priceIdr;
  return `${a.shade.brand}|${a.shade.productName}|${a.shade.shadeName}`.localeCompare(
    `${b.shade.brand}|${b.shade.productName}|${b.shade.shadeName}`,
  );
}

// ---------------------------------------------------------------------------
// Pemilihan kombinasi (tepat 1 produk per kategori, total <= cap)
// ---------------------------------------------------------------------------

type ComboState = {
  cost: number;
  score: number;
  picks: ScoredCandidate[];
};

function comboKey(state: ComboState): string {
  return state.picks.map((p) => `${p.shade.productId}:${p.shade.shadeId}`).join("|");
}

function pruneStates(states: ComboState[]): ComboState[] {
  const sorted = [...states].sort((a, b) => {
    if (a.cost !== b.cost) return a.cost - b.cost;
    if (b.score !== a.score) return b.score - a.score;
    return comboKey(a).localeCompare(comboKey(b));
  });
  const kept: ComboState[] = [];
  let bestScore = -Infinity;
  for (const state of sorted) {
    // State dengan biaya lebih rendah dan skor >= mendominasi state ini.
    if (state.score > bestScore) {
      kept.push(state);
      bestScore = state.score;
    }
  }
  return kept;
}

function findBestCombination(
  candidatesByCategory: Map<Category, ScoredCandidate[]>,
  categories: Category[],
  cap: number,
  acceptCost?: (cost: number) => boolean,
): ComboState | null {
  let states: ComboState[] = [{ cost: 0, score: 0, picks: [] }];
  for (const category of categories) {
    const candidates = candidatesByCategory.get(category) ?? [];
    const next: ComboState[] = [];
    for (const state of states) {
      for (const candidate of candidates) {
        const cost = state.cost + candidate.shade.priceIdr;
        if (cost > cap) continue;
        next.push({
          cost,
          score: round2(state.score + candidate.score),
          picks: [...state.picks, candidate],
        });
      }
    }
    if (next.length === 0) return null;
    states = pruneStates(next);
  }
  const eligible = acceptCost ? states.filter((s) => acceptCost(s.cost)) : states;
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.cost !== b.cost) return a.cost - b.cost;
    return comboKey(a).localeCompare(comboKey(b));
  });
  return eligible[0];
}

// ---------------------------------------------------------------------------
// Alasan & badge
// ---------------------------------------------------------------------------

function matchDescription(
  candidate: ScoredCandidate,
  input: Pick<BundleInput, "style" | "undertone" | "skintone">,
): string {
  const s = candidate.shade;
  return [
    `undertone ${UNDERTONE_LABELS[input.undertone]} cocok`,
    `skintone ${SKINTONE_LABELS[input.skintone]} cocok`,
    `gaya ${STYLE_LABELS[input.style]}`,
    `rating ${s.rating.toFixed(1)}`,
  ].join(", ");
}

function stockNote(shade: BundleShade, rules: BundleRules): string {
  return shade.stockQty <= rules.lowStockThreshold
    ? ` Stok menipis (sisa ${shade.stockQty}).`
    : "";
}

function findDupeSource(shade: BundleShade, catalog: readonly BundleShade[]): BundleShade | null {
  if (shade.isHero || !shade.dupeGroup) return null;
  const hero = catalog.find(
    (s) => s.isHero && s.dupeGroup === shade.dupeGroup && s.productId !== shade.productId,
  );
  return hero ?? null;
}

function dupeSaving(shade: BundleShade, catalog: readonly BundleShade[]): number {
  const hero = findDupeSource(shade, catalog);
  if (!hero) return 0;
  return Math.max(0, hero.priceIdr - shade.priceIdr);
}

function itemFromCandidate(
  candidate: ScoredCandidate,
  opts: { optional?: boolean; badge: string | null; reason: string },
): BundleItem {
  const s = candidate.shade;
  return {
    shadeId: s.shadeId,
    productId: s.productId,
    brand: s.brand,
    productName: s.productName,
    category: s.category,
    shadeName: s.shadeName,
    hex: s.hex,
    priceIdr: s.priceIdr,
    stockQty: s.stockQty,
    rating: s.rating,
    isHero: s.isHero,
    dupeGroup: s.dupeGroup,
    imageFile: s.imageFile ?? null,
    role: s.category,
    optional: opts.optional ?? false,
    badge: opts.badge,
    score: candidate.score,
    reason: opts.reason,
  };
}

function mainItem(
  candidate: ScoredCandidate,
  input: BundleInput,
  catalog: readonly BundleShade[],
  mode: "budget" | "no-budget",
  budgetIdr: number | null,
  rules: BundleRules,
): BundleItem {
  const shade = candidate.shade;
  const saving = dupeSaving(shade, catalog);
  const dupeHero = saving > 0 ? findDupeSource(shade, catalog) : null;
  const categoryLabel = CATEGORY_LABELS[shade.category];
  let badge: string | null = null;
  let lead: string;

  if (mode === "no-budget") {
    if (shade.isHero) {
      badge = "Hero";
      lead = `Hero ${categoryLabel} pilihan: ${matchDescription(candidate, input)}, skor ${candidate.score}.`;
    } else {
      lead = `Belum ada hero yang cocok; dipilih skor tertinggi: ${matchDescription(candidate, input)}, skor ${candidate.score}.`;
    }
  } else if (shade.isHero) {
    badge = "Hero";
    lead = `Hero ${categoryLabel}: ${matchDescription(candidate, input)}, skor ${candidate.score}.`;
  } else if (dupeHero) {
    badge = "Dupe";
    const heroFits = budgetIdr !== null && dupeHero.priceIdr <= budgetIdr;
    lead = heroFits
      ? `Alternatif dupe dari ${dupeHero.brand} ${dupeHero.productName} (${formatIdr(saving)} lebih hemat). ${matchDescription(candidate, input)}, skor ${candidate.score}.`
      : `Merek utama ${dupeHero.brand} ${dupeHero.productName} tidak muat budget; dipilih dupe (${formatIdr(saving)} lebih hemat). ${matchDescription(candidate, input)}, skor ${candidate.score}.`;
  } else {
    lead = `Skor tertinggi yang muat budget: ${matchDescription(candidate, input)}, skor ${candidate.score}.`;
  }

  return itemFromCandidate(candidate, { badge, reason: lead + stockNote(shade, rules) });
}

function optionalItem(
  candidate: ScoredCandidate,
  input: BundleInput,
  leftoverIdr: number | null,
  rules: BundleRules,
): BundleItem {
  const shade = candidate.shade;
  const prefix =
    leftoverIdr !== null
      ? `Opsional — sisa budget ${formatIdr(leftoverIdr)} cukup untuk item ini.`
      : "Opsional — pelengkap look.";
  return itemFromCandidate(candidate, {
    optional: true,
    badge: "Opsional",
    reason: `${prefix} ${matchDescription(candidate, input)}, skor ${candidate.score}.${stockNote(shade, rules)}`,
  });
}

// ---------------------------------------------------------------------------
// Fungsi utama (murni, tanpa I/O)
// ---------------------------------------------------------------------------

export function buildBundle(
  input: BundleInput,
  catalog: readonly BundleShade[],
  rules: BundleRules = BUNDLE_CONFIG,
): BundleResult {
  const budget = input.budgetIdr;
  const requiredCategories = [
    ...new Set(input.requiredCategories ?? rules.defaultRequiredCategories),
  ];
  const normalizedInput = {
    style: input.style,
    undertone: input.undertone,
    skintone: input.skintone,
    budgetIdr: budget,
    requiredCategories,
  };

  const emptyResult = (status: BundleStatus, extra: Partial<BundleResult>): BundleResult => ({
    status,
    input: normalizedInput,
    items: [],
    totalIdr: 0,
    leftoverIdr: null,
    optionals: [],
    saver: null,
    upgrade: null,
    minimumBudgetIdr: null,
    minimumBudgetItems: [],
    missingCategories: [],
    message: null,
    ...extra,
  });

  const candidatesByCategory = new Map<Category, ScoredCandidate[]>();
  for (const category of requiredCategories) {
    const candidates = catalog
      .filter((shade) => shade.category === category && matchesProfile(shade, input))
      .map((shade) => scoreShade(shade, input, rules))
      .sort(compareCandidates);
    candidatesByCategory.set(category, candidates);
  }

  const missingCategories = requiredCategories.filter(
    (category) => (candidatesByCategory.get(category)?.length ?? 0) === 0,
  );
  if (missingCategories.length > 0) {
    return emptyResult("NO_CANDIDATES", {
      missingCategories,
      message: `Belum ada shade yang cocok untuk kategori: ${missingCategories
        .map((c) => CATEGORY_LABELS[c])
        .join(", ")}. Coba ubah undertone, skintone, atau gaya.`,
    });
  }

  const optionalCandidates = (category: Category): ScoredCandidate[] =>
    catalog
      .filter((shade) => shade.category === category && matchesProfile(shade, input))
      .map((shade) => scoreShade(shade, input, rules))
      .sort(compareCandidates);

  // ---- Tanpa budget: hero products dengan skor & rating tertinggi ----------
  if (budget === null) {
    const picks = requiredCategories.map((category) => {
      const candidates = candidatesByCategory.get(category)!;
      const heroes = candidates.filter((c) => c.shade.isHero);
      return (heroes.length > 0 ? heroes : candidates)[0];
    });
    const items = picks.map((p) =>
      mainItem(p, input, catalog, "no-budget", null, rules),
    );
    const optionals: BundleItem[] = [];
    for (const category of rules.optionalCategories) {
      const candidates = optionalCandidates(category);
      if (candidates.length > 0) {
        optionals.push(optionalItem(candidates[0], input, null, rules));
      }
    }
    return emptyResult("OK", {
      items,
      totalIdr: items.reduce((sum, item) => sum + item.priceIdr, 0),
      optionals,
    });
  }

  // ---- Budget minimum yang dibutuhkan --------------------------------------
  const minimumPicks = requiredCategories.map((category) => {
    const candidates = [...candidatesByCategory.get(category)!].sort((a, b) => {
      if (a.shade.priceIdr !== b.shade.priceIdr) return a.shade.priceIdr - b.shade.priceIdr;
      return compareCandidates(a, b);
    });
    return candidates[0];
  });
  const minimumBudgetItems: MinimumBudgetItem[] = minimumPicks.map((p) => ({
    category: p.shade.category,
    brand: p.shade.brand,
    productName: p.shade.productName,
    shadeName: p.shade.shadeName,
    priceIdr: p.shade.priceIdr,
  }));
  const minimumBudgetIdr = minimumBudgetItems.reduce((sum, item) => sum + item.priceIdr, 0);

  if (!Number.isFinite(budget) || budget < minimumBudgetIdr) {
    return emptyResult("BUDGET_TOO_LOW", {
      minimumBudgetIdr,
      minimumBudgetItems,
      message: `Budget belum cukup. Budget minimum yang dibutuhkan ${formatIdr(minimumBudgetIdr)} untuk ${requiredCategories
        .map((c) => CATEGORY_LABELS[c])
        .join(", ")}.`,
    });
  }

  // ---- Kombinasi terbaik dengan total <= budget ----------------------------
  const best = findBestCombination(candidatesByCategory, requiredCategories, budget);
  if (!best) {
    return emptyResult("BUDGET_TOO_LOW", {
      minimumBudgetIdr,
      minimumBudgetItems,
      message: `Budget belum cukup. Budget minimum yang dibutuhkan ${formatIdr(minimumBudgetIdr)}.`,
    });
  }

  const mainCandidates = best.picks;
  const items = mainCandidates.map((p) => mainItem(p, input, catalog, "budget", budget, rules));
  const totalIdr = items.reduce((sum, item) => sum + item.priceIdr, 0);
  const leftoverIdr = budget - totalIdr;

  // ---- Opsional bila sisa budget cukup -------------------------------------
  const optionals: BundleItem[] = [];
  for (const category of rules.optionalCategories) {
    const fitting = optionalCandidates(category).filter(
      (candidate) => candidate.shade.priceIdr <= leftoverIdr,
    );
    if (fitting.length > 0) {
      optionals.push(optionalItem(fitting[0], input, leftoverIdr, rules));
    }
  }

  // ---- Swap "Lebih Hemat" (dupe) -------------------------------------------
  let saver: BundleAlternative | null = null;
  if (totalIdr > 0) {
    let replacedAny = false;
    const saverItems = mainCandidates.map((mainPick, index) => {
      const mainShade = mainPick.shade;
      const pool = [...candidatesByCategory.get(mainShade.category)!].filter(
        (c) => c.shade.priceIdr < mainShade.priceIdr,
      );
      const sameDupeGroup = mainShade.dupeGroup
        ? pool.filter(
            (c) =>
              c.shade.dupeGroup === mainShade.dupeGroup &&
              c.shade.productId !== mainShade.productId,
          )
        : [];
      const choicePool = sameDupeGroup.length > 0 ? sameDupeGroup : pool;
      const cheaper = choicePool[0];
      if (!cheaper) return items[index];

      replacedAny = true;
      const saving = mainShade.priceIdr - cheaper.shade.priceIdr;
      const sameGroup = Boolean(mainShade.dupeGroup && cheaper.shade.dupeGroup === mainShade.dupeGroup);
      const label = sameGroup ? "grup dupe sama" : "harga lebih rendah";
      const isDupeBadge = dupeSaving(cheaper.shade, catalog) > 0 || sameGroup;
      return itemFromCandidate(cheaper, {
        badge: isDupeBadge ? "Dupe" : "Lebih Hemat",
        reason: `Lebih hemat ${formatIdr(saving)} dari ${mainShade.brand} ${mainShade.productName} ${mainShade.shadeName} (${label}). ${matchDescription(cheaper, input)}, skor ${cheaper.score}.${stockNote(cheaper.shade, rules)}`,
      });
    });
    if (replacedAny) {
      const saverTotal = saverItems.reduce((sum, item) => sum + item.priceIdr, 0);
      const saving = totalIdr - saverTotal;
      if (saving > 0) {
        saver = {
          mode: "SAVER",
          label: "Lebih Hemat",
          items: saverItems,
          totalIdr: saverTotal,
          differenceIdr: saving,
          overBudgetRatio: null,
          note: `Hemat ${formatIdr(saving)} dari bundle utama dengan memilih dupe/pilihan lebih murah yang tetap cocok.`,
        };
      }
    }
  }

  // ---- Swap "Naik Kelas" (maks. 15% di atas budget, atas pilihan customer) --
  let upgrade: BundleAlternative | null = null;
  const maxUpgradeCost = Math.floor(budget * (1 + rules.upgradeMaxOverBudgetRatio));
  if (maxUpgradeCost > budget) {
    const upgradeBest = findBestCombination(
      candidatesByCategory,
      requiredCategories,
      maxUpgradeCost,
      (cost) => cost > budget,
    );
    if (
      upgradeBest &&
      upgradeBest.score > best.score &&
      comboKey(upgradeBest) !== comboKey(best)
    ) {
      const upgradeItems = upgradeBest.picks.map((pick) =>
        itemFromCandidate(pick, {
          badge: pick.shade.isHero ? "Hero" : "Naik Kelas",
          reason: `Naik kelas: ${matchDescription(pick, input)}, skor ${pick.score}.${stockNote(pick.shade, rules)}`,
        }),
      );
      const upgradeTotal = upgradeItems.reduce((sum, item) => sum + item.priceIdr, 0);
      const over = upgradeTotal - budget;
      upgrade = {
        mode: "UPGRADE",
        label: `Naik Kelas (+${formatIdr(over)} di atas budget)`,
        items: upgradeItems,
        totalIdr: upgradeTotal,
        differenceIdr: over,
        overBudgetRatio: budget > 0 ? over / budget : null,
        note: `Melebihi budget ${formatIdr(over)} (${Math.round((over / budget) * 100)}%, maksimal ${Math.round(rules.upgradeMaxOverBudgetRatio * 100)}%). Hanya dipilih jika Anda setuju — bundle utama tetap dalam budget.`,
      };
    }
  }

  return emptyResult("OK", {
    items,
    totalIdr,
    leftoverIdr,
    optionals,
    saver,
    upgrade,
  });
}
