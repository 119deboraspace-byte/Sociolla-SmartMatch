// Pustaka gaya & tren makeup terbuka (open-type) berbasis sumber terbuka/edukasi.
// Referensi tren 2025–2026 (disusun ulang, bukan hasil scraping situs brand):
// - Pinterest Beauty Trend Report 2026 (Makeup Maximalism, Cheeky Flush, Arctic Frost, Romantic Reverie)
// - Allure "The Biggest Makeup Trends of 2026" & "Summer 2026 Makeup Trends"
// - Harper's Bazaar "The Best 2026 Makeup Trends"; Vogue "The Playful Makeup Trend" (2026)
// - Female Daily Editorial & fin.co.id (tren Douyin, Clean Girl, Latte, Strawberry Girl, Mob Wife, dll.)
//
// Semua aturan di sini murni & deterministik (tanpa API berbayar). Pengguna bebas
// menulis deskripsi gaya dengan kata-kata sendiri; AI Style Match memetakan teks
// ke tren yang cocok sekaligus mempertimbangkan hasil analisis wajah.

import { roundTo } from "./color";
import {
  FACE_SHAPE_LABELS,
  SKINTONE_LABELS,
  STYLE_LABELS,
  UNDERTONE_LABELS,
  type Category,
  type FaceShape,
  type Skintone,
  type Style,
  type Undertone,
} from "./constants";
import { rankStyles, type StyleProfile } from "./style-match";

export type MakeupTrend = {
  id: string;
  label: string;
  /** Gaya dasar kanonik untuk tag produk (douyin | soft_glam | natural | bold). */
  canonicalStyle: Style;
  /** Kategori produk yang relevan dengan look ini (dinamis, bukan daftar kategori tetap). */
  categories: readonly Category[];
  summary: string;
  /** Kata kunci Indonesia + Inggris (frase dicocokkan per kata utuh). */
  keywords: readonly string[];
  faceShapes: readonly FaceShape[];
  undertones: readonly Undertone[];
  skintones: readonly Skintone[];
  trendNote: string;
  source: string;
};

export const MAKEUP_TRENDS: readonly MakeupTrend[] = [
  {
    id: "clean-girl",
    label: "Clean Girl",
    canonicalStyle: "natural",
    categories: ["base", "blush", "lip"],
    summary: "Kulit sehat glowing, alis rapi, blush tipis, dan bibir natural yang effortless.",
    keywords: [
      "clean girl",
      "clean",
      "minimalis",
      "minimal",
      "no makeup",
      "no makeup makeup",
      "makeup natural",
      "natural",
      "segar",
      "fresh",
      "daily",
      "sehari hari",
      "kuliah",
      "kantor",
      "kerja",
      "ringan",
      "nude",
      "bersih",
      "glossy lips",
      "bibir glossy",
      "brushed brows",
    ],
    faceShapes: ["oval", "heart", "round"],
    undertones: ["neutral", "cool", "warm"],
    skintones: ["fair", "light", "medium", "tan"],
    trendNote: "Tren abadi 2025–2026: skin-first & effortless.",
    source: "Allure 2026; Harper's Bazaar 2026",
  },
  {
    id: "glass-skin",
    label: "Glass Skin / Dewy Glow",
    canonicalStyle: "natural",
    categories: ["base", "highlighter", "blush", "lip"],
    summary: "Fokus pada kulit lembap, dewy, dan bercahaya seperti kaca; makeup lain dibuat minimal.",
    keywords: [
      "glass skin",
      "kulit kaca",
      "dewy",
      "glowing",
      "glow",
      "glowy",
      "berkilau",
      "kulit lembap",
      "hydrated",
      "juicy skin",
      "fresh glossy skin",
      "glazed donut",
      "luminous",
      "berseri",
    ],
    faceShapes: ["oval", "round", "heart"],
    undertones: ["cool", "neutral", "warm"],
    skintones: ["fair", "light", "medium", "tan"],
    trendNote: "Tren 2026: high-shine finish & fresh glossy skin.",
    source: "Harper's Bazaar 2026; Marie Claire Summer 2026",
  },
  {
    id: "soft-glam",
    label: "Soft Glam",
    canonicalStyle: "soft_glam",
    categories: ["base", "setting_powder", "blush", "eyeshadow", "lip"],
    summary: "Look elegan seimbang: mata netral hangat, blush peach, highlight halus, bibir nude satin.",
    keywords: [
      "soft glam",
      "softglam",
      "elegan",
      "anggun",
      "wedding",
      "kondangan",
      "pesta elegan",
      "makan malam",
      "formal",
      "netral hangat",
      "warm neutral",
      "satin",
      "glow halus",
      "natural glam",
    ],
    faceShapes: ["oval", "heart", "round"],
    undertones: ["neutral", "warm"],
    skintones: ["light", "medium", "tan"],
    trendNote: "Andalan 2026 untuk acara formal & wisuda.",
    source: "fin.co.id 2026; Vogue Thailand 2026",
  },
  {
    id: "latte",
    label: "Latte Makeup",
    canonicalStyle: "soft_glam",
    categories: ["base", "setting_powder", "blush", "eyeshadow", "lip"],
    summary: "Palet monokromatik cokelat-karamel-kopi yang hangat dan earthy di mata, pipi, dan bibir.",
    keywords: [
      "latte",
      "latte makeup",
      "kopi",
      "karamel",
      "caramel",
      "cokelat",
      "coklat",
      "brown",
      "earthy",
      "earthy tones",
      "monokrom cokelat",
      "warm brown",
      "bronze",
      "bronzed",
      "mocha",
      "kopi susu",
    ],
    faceShapes: ["oval", "square", "oblong", "heart"],
    undertones: ["warm", "neutral"],
    skintones: ["medium", "tan", "deep", "light"],
    trendNote: "Tren viral 2025–2026, makin populer di Gen Z.",
    source: "fin.co.id 2026; Fimela 2026; Vogue Thailand 2026",
  },
  {
    id: "cloud-skin",
    label: "Cloud Skin / Soft Focus",
    canonicalStyle: "soft_glam",
    categories: ["base", "setting_powder", "blush", "lip"],
    summary: "Kulit soft-focus, blur lembut, matte velvety, blush dan bibir membaur natural.",
    keywords: [
      "cloud skin",
      "soft focus",
      "soft-focus",
      "blur",
      "blurred",
      "matte lembut",
      "velvet",
      "velvety",
      "diffused",
      "fokus lembut",
      "matte natural",
    ],
    faceShapes: ["oval", "square", "oblong"],
    undertones: ["neutral", "warm", "cool"],
    skintones: ["light", "medium", "tan", "deep"],
    trendNote: "Tren 2026: soft-focus matte yang tetap breathable.",
    source: "Pinterest Beauty Trend Report 2026; Harper's Bazaar Arabia 2026",
  },
  {
    id: "douyin",
    label: "Douyin / K-Beauty",
    canonicalStyle: "douyin",
    categories: ["base", "blush", "eyeshadow", "lip", "highlighter"],
    summary: "Look dreamy ala China-Korea: kulit glass skin, mata berkilau, blush pink peach, bibir gradasi juicy.",
    keywords: [
      "douyin",
      "douyin makeup",
      "korean",
      "k pop",
      "kbeauty",
      "k-beauty",
      "k beauty",
      "aegyo sal",
      "gradient lip",
      "bibir gradasi",
      "manis",
      "sweet",
      "doll",
      "doll like",
      "anime",
      "shimmer",
      "berkilau",
      "glossy",
      "bibir juicy",
      "juicy",
      "pink peach",
    ],
    faceShapes: ["round", "heart", "oval"],
    undertones: ["cool", "neutral"],
    skintones: ["fair", "light", "medium"],
    trendNote: "Tren viral berkelanjutan di Indonesia & Asia 2026.",
    source: "Female Daily Editorial 2026; Vogue Thailand 2026",
  },
  {
    id: "strawberry-girl",
    label: "Strawberry Girl",
    canonicalStyle: "douyin",
    categories: ["base", "blush", "lip", "highlighter"],
    summary: "Blush merah-pink cerah di pipi dan hidung, faux freckles, bibir glossy segar.",
    keywords: [
      "strawberry",
      "strawberry girl",
      "stroberi",
      "blush merah",
      "blush pink",
      "blush cerah",
      "red blush",
      "berry blush",
      "freckles",
      "faux freckles",
      "sunburn blush",
      "sunburn",
      "pipi kemerahan",
      "tomato girl",
      "peach blush",
      "segar youthful",
    ],
    faceShapes: ["round", "heart", "oval"],
    undertones: ["cool", "neutral", "warm"],
    skintones: ["fair", "light", "medium"],
    trendNote: "Tren 2026: blush-forward & playful flush.",
    source: "Pinterest Cheeky Flush 2026; fin.co.id 2026; Marie Claire 2026",
  },
  {
    id: "coquette",
    label: "Coquette / Easy Romance",
    canonicalStyle: "douyin",
    categories: ["base", "blush", "eyeshadow", "lip"],
    summary: "Pink lembut, pipi merona, bulu mata lentik, dan bibir rosy yang romantis.",
    keywords: [
      "coquette",
      "romantis",
      "romantic",
      "easy romance",
      "girly",
      "feminin",
      "pink lembut",
      "soft pink",
      "pastel pink",
      "rosy",
      "rose",
      "ribbon",
      "fluffy lashes",
      "bulu mata lentik",
      "manis romantis",
    ],
    faceShapes: ["heart", "round", "oval"],
    undertones: ["cool", "neutral"],
    skintones: ["fair", "light", "medium"],
    trendNote: "Tren 2026: Romantic Reverie.",
    source: "Harper's Bazaar 2026; Pinterest Romantic Reverie 2026",
  },
  {
    id: "bold-crimson",
    label: "Crimson Lips & Statement Liner",
    canonicalStyle: "bold",
    categories: ["base", "lip", "eyeshadow", "blush", "setting_powder"],
    summary: "Bibir merah tegas atau berry dengan eyeliner presisi; kulit dibuat lebih bersih agar fokus pada satu statement.",
    keywords: [
      "bold",
      "berani",
      "statement",
      "red lip",
      "red lips",
      "lipstik merah",
      "bibir merah",
      "crimson",
      "crimson lips",
      "berry",
      "plum",
      "eyeliner",
      "cat eye",
      "winged liner",
      "graphic liner",
      "statement liner",
      "tegas",
      "malam",
      "clubbing",
      "pesta",
      "glam",
      "full glam",
    ],
    faceShapes: ["square", "heart", "oblong"],
    undertones: ["warm", "neutral", "cool"],
    skintones: ["light", "medium", "tan", "deep"],
    trendNote: "Tren 2026: Crimson Lips & Statement Liner.",
    source: "Harper's Bazaar 2026; Allure 2026",
  },
  {
    id: "smoky-grunge",
    label: "Smoky Grunge",
    canonicalStyle: "bold",
    categories: ["base", "eyeshadow", "lip", "setting_powder"],
    summary: "Smoky eye gelap yang dibaurkan, eyeliner smudged, dan kulit minimal dengan kesan edgy.",
    keywords: [
      "smokey",
      "smoky",
      "smoky eye",
      "smokey eye",
      "grunge",
      "grungy",
      "hitam",
      "black",
      "dark",
      "gelap",
      "edgy",
      "rebel",
      "messy",
      "undone",
      "eyeliner smudge",
      "smudged",
      "vampir",
      "vampy",
    ],
    faceShapes: ["square", "oval", "oblong"],
    undertones: ["cool", "neutral", "warm"],
    skintones: ["fair", "light", "medium", "tan", "deep"],
    trendNote: "Tren 2026: lived-in smoky eye & grunge.",
    source: "Allure Summer 2026; Allure 2026; Vogue 2026",
  },
  {
    id: "mob-wife",
    label: "Mob Wife / Baddie",
    canonicalStyle: "bold",
    categories: ["base", "lip", "blush", "eyeshadow"],
    summary: "Contour tajam, alis terdefinisi, bibir merah tua/berry, dan bulu mata dramatis yang percaya diri.",
    keywords: [
      "mob wife",
      "baddie",
      "baddie makeup",
      "fierce",
      "contour tajam",
      "sculpted",
      "dramatis",
      "dramatic",
      "bulu mata tebal",
      "volume lash",
      "dark berry",
      "merah tua",
      "lip liner cokelat",
      "polished",
      "percaya diri",
    ],
    faceShapes: ["square", "heart", "oblong"],
    undertones: ["warm", "neutral"],
    skintones: ["medium", "tan", "deep"],
    trendNote: "Tren 2025–2026 yang tetap dicari.",
    source: "Trenasia 2025; Female Daily Editorial 2026",
  },
  {
    id: "frosted-icy",
    label: "Frosted Icy / Cosmic Shimmer",
    canonicalStyle: "douyin",
    categories: ["base", "eyeshadow", "highlighter", "lip"],
    summary: "Kilau metalik dingin: silver liner, eyeshadow icy/pastel biru, bibir frosted, dan highlight kristal.",
    keywords: [
      "frosted",
      "frost",
      "icy",
      "silver",
      "perak",
      "metallic",
      "metalik",
      "chrome",
      "chrome lids",
      "pastel blue",
      "biru pastel",
      "eyeshadow biru",
      "biru",
      "blue",
      "crystal",
      "kristal",
      "futuristic",
      "space",
      "cosmic",
      "y2k",
      "glitter",
      "rhinestone",
    ],
    faceShapes: ["oval", "heart", "oblong", "round"],
    undertones: ["cool", "neutral"],
    skintones: ["fair", "light", "medium", "tan", "deep"],
    trendNote: "Tren 2026: Arctic Frost & cosmic shimmer.",
    source: "Pinterest Arctic Frost 2026; InStyle 2026; Allure 2026",
  },
  {
    id: "dopamine-playful",
    label: "Dopamine / Playful Maximalism",
    canonicalStyle: "bold",
    categories: ["base", "eyeshadow", "blush", "lip", "highlighter"],
    summary: "Warna saturated, blush berani, gem/glitter, dan eksperimen tanpa aturan untuk look yang playful.",
    keywords: [
      "dopamine",
      "playful",
      "colorful",
      "warna warna",
      "warna cerah",
      "berwarna",
      "meriah",
      "neon",
      "ungu",
      "purple",
      "pelangi",
      "rainbow",
      "eksperimental",
      "experimental",
      "editorial",
      "maximalist",
      "maximalis",
      "gem",
      "face gems",
      "bold lip combo",
      "saturated",
    ],
    faceShapes: ["round", "heart", "square", "oval"],
    undertones: ["warm", "neutral", "cool"],
    skintones: ["fair", "light", "medium", "tan", "deep"],
    trendNote: "Tren 2026: playful maximalism & dopamine beauty.",
    source: "Vogue 2026; Allure 2026; Pinterest Makeup Maximalism 2026",
  },
];

const TREND_BY_ID = new Map(MAKEUP_TRENDS.map((trend) => [trend.id, trend]));

function normalizeText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchKeywords(normalizedText: string, keywords: readonly string[]): string[] {
  if (!normalizedText) return [];
  const padded = ` ${normalizedText} `;
  const matched: string[] = [];
  for (const keyword of keywords) {
    const normalizedKeyword = normalizeText(keyword);
    if (!normalizedKeyword) continue;
    if (padded.includes(` ${normalizedKeyword} `)) {
      matched.push(keyword);
    }
  }
  return matched;
}

/** Skor kecocokan tren dengan profil wajah (0..1). */
export function trendProfileFit(trend: MakeupTrend, profile: StyleProfile): number {
  let score = 0;
  if (trend.faceShapes.includes(profile.faceShape)) score += 0.4;
  if (trend.undertones.includes(profile.undertone)) score += 0.3;
  if (trend.skintones.includes(profile.skintone)) score += 0.3;
  return roundTo(score, 4);
}

export type OpenStyleAlternative = {
  id: string;
  label: string;
  canonicalStyle: Style;
  summary: string;
  matchRatio: number;
};

export type OpenStyleRecommendation = {
  trend: MakeupTrend;
  /** Gaya kanonik untuk filter tag produk. */
  canonicalStyle: Style;
  label: string;
  summary: string;
  score: number;
  matchRatio: number;
  reasons: string[];
  /** Kata kunci dari deskripsi pengguna yang cocok dengan tren ini. */
  matchedKeywords: string[];
  matchedFromDescription: boolean;
  alternatives: OpenStyleAlternative[];
  trendNote: string;
  source: string;
};

export type OpenStyleResult = {
  /** Deskripsi yang sudah dirapikan (boleh kosong). */
  description: string;
  recommendation: OpenStyleRecommendation;
  ranked: OpenStyleRecommendation[];
};

function buildReasonList(
  trend: MakeupTrend,
  profile: StyleProfile,
  canonicalMatchRatio: number,
  matchedKeywords: string[],
): string[] {
  const reasons: string[] = [];
  if (matchedKeywords.length > 0) {
    reasons.push(
      `Deskripsi Anda cocok dengan tren ${trend.label} (kata kunci: ${matchedKeywords.slice(0, 4).join(", ")}).`,
    );
  }
  const profileReasons: string[] = [];
  if (trend.faceShapes.includes(profile.faceShape)) {
    profileReasons.push(`Bentuk wajah ${FACE_SHAPE_LABELS[profile.faceShape]} cocok dengan karakter tren ini.`);
  }
  if (trend.undertones.includes(profile.undertone)) {
    profileReasons.push(`Undertone ${UNDERTONE_LABELS[profile.undertone]} mendukung palet warna tren ini.`);
  }
  if (trend.skintones.includes(profile.skintone)) {
    profileReasons.push(`Skintone ${SKINTONE_LABELS[profile.skintone]} sesuai dengan intensitas warnanya.`);
  }
  if (profileReasons.length > 0) {
    reasons.push(...profileReasons);
  } else {
    reasons.push(
      `Profil ${FACE_SHAPE_LABELS[profile.faceShape]} · ${UNDERTONE_LABELS[profile.undertone]} · ${SKINTONE_LABELS[profile.skintone]} tetap bisa memakai tren ini dengan penyesuaian warna dan intensitas.`,
    );
  }
  reasons.push(
    `Gaya dasar untuk pemilihan produk: ${STYLE_LABELS[trend.canonicalStyle]} (kecocokan profil ${Math.round(canonicalMatchRatio * 100)}%).`,
  );
  return reasons;
}

/**
 * Rekomendasi gaya makeup terbuka:
 * - `description` kosong → AI Style Match memilih tren paling cocok dengan profil wajah.
 * - `description` berisi → tren yang disebut/dideskripsikan diprioritaskan, tetap
 *   diberi skor kecocokan dengan profil wajah agar saran tetap selaras hasil analisis.
 */
export function recommendOpenStyle(profile: StyleProfile, description: string): OpenStyleResult {
  const trimmed = description.trim().replace(/\s+/g, " ").slice(0, 300);
  const normalized = normalizeText(trimmed);
  const hasDescription = normalized.length > 0;
  const rankedCanonical = rankStyles(profile);
  const canonicalRatioByStyle = new Map<Style, number>(
    rankedCanonical.map((match) => [match.style, match.matchRatio]),
  );

  const scored = MAKEUP_TRENDS.map((trend, order) => {
    const canonicalMatchRatio = canonicalRatioByStyle.get(trend.canonicalStyle) ?? 0;
    const affinity = trendProfileFit(trend, profile);
    const profileScore = 0.6 * canonicalMatchRatio + 0.4 * affinity;
    const matchedKeywords = matchKeywords(normalized, trend.keywords);
    let textScore = 0;
    if (matchedKeywords.length > 0) {
      const longestPhraseWords = Math.max(
        ...matchedKeywords.map((keyword) => normalizeText(keyword).split(" ").length),
      );
      textScore = Math.min(1, 0.6 + 0.15 * (matchedKeywords.length - 1) + 0.05 * Math.max(0, longestPhraseWords - 1));
    }
    const matched = matchedKeywords.length > 0;
    // Saat pengguna menulis deskripsi, tren yang cocok dengan teks diprioritaskan;
    // tren yang tidak disebut hanya menjadi cadangan berbobot kecil (tetap ikut profil wajah).
    const score = hasDescription
      ? matched
        ? 0.35 * profileScore + 0.65 * textScore
        : 0.25 * profileScore
      : profileScore;
    return { trend, order, canonicalMatchRatio, profileScore, matchedKeywords, matched, score };
  });

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.order - b.order));

  const toRecommendation = (entry: (typeof scored)[number]): OpenStyleRecommendation => ({
    trend: entry.trend,
    canonicalStyle: entry.trend.canonicalStyle,
    label: entry.trend.label,
    summary: entry.trend.summary,
    score: roundTo(entry.score, 4),
    matchRatio: roundTo(entry.score, 4),
    reasons: buildReasonList(entry.trend, profile, entry.canonicalMatchRatio, entry.matchedKeywords),
    matchedKeywords: entry.matchedKeywords,
    matchedFromDescription: entry.matched,
    alternatives: [],
    trendNote: entry.trend.trendNote,
    source: entry.trend.source,
  });

  const ranked = scored.map(toRecommendation);
  const [top, ...rest] = ranked;
  const recommendation: OpenStyleRecommendation = {
    ...top,
    alternatives: rest.slice(0, 3).map((item) => ({
      id: item.trend.id,
      label: item.label,
      canonicalStyle: item.canonicalStyle,
      summary: item.summary,
      matchRatio: item.matchRatio,
    })),
  };

  return { description: trimmed, recommendation, ranked };
}

/** Cari tren berdasarkan id (dipakai untuk query string /bundle). */
export function getMakeupTrend(id: string | null | undefined): MakeupTrend | null {
  if (!id) return null;
  return TREND_BY_ID.get(id) ?? null;
}

/** Ringkasan tren untuk chip contoh di UI (bukan pilihan terbatas). */
export const TREND_EXAMPLES: readonly { id: string; label: string; example: string }[] = [
  { id: "clean-girl", label: "Clean Girl", example: "Aku ingin clean girl yang fresh dan ringan untuk kuliah, bibir glossy natural." },
  { id: "latte", label: "Latte Makeup", example: "Latte makeup hangat dengan palet cokelat karamel untuk acara malam." },
  { id: "strawberry-girl", label: "Strawberry Girl", example: "Strawberry girl dengan blush pink cerah dan bibir merah glossy." },
  { id: "soft-glam", label: "Soft Glam", example: "Soft glam elegan untuk kondangan dengan highlight halus." },
  { id: "douyin", label: "Douyin", example: "Douyin makeup ala Korea: mata berkilau, blush peach, bibir gradasi juicy." },
  { id: "bold-crimson", label: "Crimson Lips", example: "Tampil berani dengan lipstik merah dan eyeliner cat eye yang tegas." },
  { id: "smoky-grunge", label: "Smoky Grunge", example: "Smoky eye gelap grunge yang edgy untuk konser malam." },
  { id: "frosted-icy", label: "Frosted Icy", example: "Look frosted icy dengan silver liner dan eyeshadow biru pastel." },
  { id: "dopamine-playful", label: "Dopamine Playful", example: "Dopamine makeup warna cerah playful dengan gem dan glitter." },
];
