// "AI Style Match" berbasis aturan yang bisa dijelaskan (tanpa API berbayar).
// Memberi peringkat gaya dari profil wajah; UI menampilkan 2 gaya teratas + alasan.

import { roundTo } from "./color";
import { STYLE_MATCH_CONFIG } from "./config";
import {
  FACE_SHAPE_LABELS,
  SKINTONE_LABELS,
  STYLES,
  STYLE_LABELS,
  UNDERTONE_LABELS,
  type FaceShape,
  type Skintone,
  type Style,
  type Undertone,
} from "./constants";

export type StyleProfile = {
  faceShape: FaceShape;
  undertone: Undertone;
  skintone: Skintone;
};

export type StyleMatch = {
  style: Style;
  label: string;
  score: number;
  maxScore: number;
  /** skor / maxScore (0..1) */
  matchRatio: number;
  reasons: string[];
  summary: string;
};

/** Peringkat semua gaya dari profil wajah (deterministik; skor seri mengikuti urutan STYLES). */
export function rankStyles(profile: StyleProfile): StyleMatch[] {
  const { weights, styles } = STYLE_MATCH_CONFIG;
  const maxScore = weights.faceShape + weights.undertone + weights.skintone;

  const ranked = STYLES.map((style, order) => {
    const rule = styles[style];
    const reasons: string[] = [];
    let score = 0;

    if (rule.faceShapes.includes(profile.faceShape)) {
      score += weights.faceShape;
      reasons.push(
        `Bentuk wajah ${FACE_SHAPE_LABELS[profile.faceShape]} cocok dengan karakter gaya ${STYLE_LABELS[style]}.`,
      );
    }
    if (rule.undertones.includes(profile.undertone)) {
      score += weights.undertone;
      reasons.push(`Undertone ${UNDERTONE_LABELS[profile.undertone]} mendukung palet warna gaya ini.`);
    }
    if (rule.skintones.includes(profile.skintone)) {
      score += weights.skintone;
      reasons.push(`Skintone ${SKINTONE_LABELS[profile.skintone]} sesuai dengan intensitas warna gaya ini.`);
    }
    if (reasons.length === 0) {
      reasons.push("Profil Anda tetap bisa memakai gaya ini dengan penyesuaian warna dan intensitas.");
    }

    const match: StyleMatch = {
      style,
      label: STYLE_LABELS[style],
      score: roundTo(score, 2),
      maxScore,
      matchRatio: roundTo(score / maxScore, 4),
      reasons,
      summary: rule.summary,
    };
    return { match, order };
  });

  ranked.sort((a, b) => (b.match.score !== a.match.score ? b.match.score - a.match.score : a.order - b.order));
  return ranked.map((item) => item.match);
}

/** Dua gaya teratas untuk "AI Style Match". */
export function topStyleMatches(profile: StyleProfile, count = 2): StyleMatch[] {
  return rankStyles(profile).slice(0, count);
}
