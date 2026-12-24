import { describe, expect, it } from "vitest";
import { STYLES } from "@/lib/constants";
import {
  getMakeupTrend,
  MAKEUP_TRENDS,
  recommendOpenStyle,
  TREND_EXAMPLES,
  trendProfileFit,
} from "@/lib/makeup-styles";

const profile = { faceShape: "round" as const, undertone: "cool" as const, skintone: "fair" as const };

describe("pustaka tren makeup open type", () => {
  it("id tren unik, setiap tren memakai gaya dasar kanonik yang valid, dan contoh tren valid", () => {
    const ids = MAKEUP_TRENDS.map((trend) => trend.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(MAKEUP_TRENDS.length).toBeGreaterThanOrEqual(10);
    for (const trend of MAKEUP_TRENDS) {
      expect(STYLES).toContain(trend.canonicalStyle);
      expect(trend.categories.length).toBeGreaterThan(0);
      expect(new Set(trend.categories).size).toBe(trend.categories.length);
      expect(trend.label.length).toBeGreaterThan(0);
      expect(trend.keywords.length).toBeGreaterThan(0);
      expect(trend.summary.length).toBeGreaterThan(10);
      expect(getMakeupTrend(trend.id)?.id).toBe(trend.id);
    }
    for (const example of TREND_EXAMPLES) {
      expect(getMakeupTrend(example.id)).not.toBeNull();
      expect(example.example.length).toBeGreaterThan(10);
    }
    expect(getMakeupTrend("tidak-ada")).toBeNull();
  });

  it("skor kecocokan profil 0..1", () => {
    for (const trend of MAKEUP_TRENDS) {
      const fit = trendProfileFit(trend, profile);
      expect(fit).toBeGreaterThanOrEqual(0);
      expect(fit).toBeLessThanOrEqual(1);
    }
  });
});

describe("AI Style Match open type", () => {
  it("deskripsi kosong memilih tren paling cocok dengan profil wajah", () => {
    const result = recommendOpenStyle(profile, "   ");
    expect(result.description).toBe("");
    expect(result.recommendation.trend.id).toBe("douyin");
    expect(result.recommendation.canonicalStyle).toBe("douyin");
    expect(result.recommendation.matchedFromDescription).toBe(false);
    expect(result.recommendation.reasons.length).toBeGreaterThan(0);
    expect(result.recommendation.alternatives.length).toBeGreaterThan(0);
  });

  it("deskripsi bebas dipetakan ke tren yang dimaksud walau profil condong ke gaya lain", () => {
    const latte = recommendOpenStyle(profile, "Aku mau latte makeup hangat dengan palet cokelat karamel");
    expect(latte.recommendation.trend.id).toBe("latte");
    expect(latte.recommendation.canonicalStyle).toBe("soft_glam");
    expect(latte.recommendation.matchedFromDescription).toBe(true);
    expect(latte.recommendation.matchedKeywords.join(" ")).toMatch(/latte|cokelat|karamel/i);
    expect(latte.recommendation.reasons.join(" ")).toMatch(/Deskripsi Anda cocok/i);
    expect(latte.recommendation.reasons.join(" ")).toMatch(/Soft Glam/);

    const strawberry = recommendOpenStyle(profile, "strawberry girl dengan blush pink dan bibir glossy");
    expect(strawberry.recommendation.trend.id).toBe("strawberry-girl");

    const bold = recommendOpenStyle(profile, "tampil berani dengan lipstik merah dan eyeliner cat eye");
    expect(bold.recommendation.trend.id).toBe("bold-crimson");
    expect(bold.recommendation.canonicalStyle).toBe("bold");

    const frost = recommendOpenStyle(profile, "ingin look frosted icy dengan silver liner dan eyeshadow biru pastel");
    expect(frost.recommendation.trend.id).toBe("frosted-icy");
  });

  it("deskripsi di luar kamus tetap jatuh ke rekomendasi profil tanpa error", () => {
    const result = recommendOpenStyle(profile, "qwerty zxcvb asdfg");
    expect(result.recommendation.trend.id).toBe("douyin");
    expect(result.recommendation.matchedFromDescription).toBe(false);
    expect(result.recommendation.reasons.length).toBeGreaterThan(0);
  });

  it("deterministik dan membatasi panjang deskripsi", () => {
    const long = `${"latte makeup ".repeat(40)}`;
    const a = recommendOpenStyle(profile, long);
    const b = recommendOpenStyle(profile, long);
    expect(a).toEqual(b);
    expect(a.description.length).toBeLessThanOrEqual(300);
    expect(new Set(a.ranked.map((item) => item.trend.id)).size).toBe(MAKEUP_TRENDS.length);
  });
});
