import { describe, expect, it } from "vitest";
import { rankStyles, topStyleMatches } from "@/lib/style-match";

describe("AI Style Match (aturan yang dapat dijelaskan)", () => {
  const profile = { faceShape: "round" as const, undertone: "cool" as const, skintone: "fair" as const };

  it("mengembalikan dua gaya teratas terurut menurut skor", () => {
    const top = topStyleMatches(profile);
    expect(top).toHaveLength(2);
    expect(top[0].score).toBeGreaterThanOrEqual(top[1].score);
    expect(top[0].style).toBe("douyin");
    expect(top[0].matchRatio).toBe(1);
    expect(top[0].reasons.length).toBeGreaterThanOrEqual(1);
    expect(top[0].reasons.join(" ")).toMatch(/Bulat/);
    expect(top[0].reasons.join(" ")).toMatch(/Cool/);
  });

  it("deterministik dan mengembalikan semua gaya", () => {
    const a = rankStyles(profile);
    const b = rankStyles(profile);
    expect(a).toEqual(b);
    expect(a).toHaveLength(4);
    expect(new Set(a.map((m) => m.style)).size).toBe(4);
  });

  it("setiap gaya selalu punya alasan, termasuk saat tidak ada kecocokan", () => {
    const matches = rankStyles({ faceShape: "oval", undertone: "cool", skintone: "fair" });
    for (const match of matches) {
      expect(match.reasons.length).toBeGreaterThanOrEqual(1);
      expect(match.summary.length).toBeGreaterThan(10);
      expect(match.score).toBeGreaterThanOrEqual(0);
      expect(match.matchRatio).toBeGreaterThanOrEqual(0);
    }
    const bold = matches.find((m) => m.style === "bold")!;
    expect(bold.score).toBe(0);
    expect(bold.reasons[0]).toMatch(/penyesuaian/i);
  });

  it("gaya natural cocok untuk semua undertone", () => {
    for (const undertone of ["cool", "neutral", "warm"] as const) {
      const natural = rankStyles({ faceShape: "oval", undertone, skintone: "medium" }).find(
        (m) => m.style === "natural",
      )!;
      expect(natural.reasons.join(" ")).toMatch(/Undertone/);
    }
  });
});
