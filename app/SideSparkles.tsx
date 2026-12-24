// Ornamen bintang & sparkle silver sebagai BACKGROUND yang menyebar di
// seluruh halaman (di belakang konten, z-0; konten utama z-10) dengan opacity
// rendah agar menghiasi tanpa menutupi tulisan. Murni dekoratif (aria-hidden);
// animasi dinonaktifkan untuk prefers-reduced-motion.

type Sparkle = {
  top: string;
  left: string;
  size: number;
  delay: string;
  duration: string;
  kind: "star" | "dot" | "cross";
  tint?: "silver" | "pink" | "white";
};

const SPARKLES: Sparkle[] = [
  // Bawah-atas menyebar di seluruh lebar & tinggi halaman
  { top: "6%", left: "4%", size: 26, delay: "0s", duration: "4.4s", kind: "star" },
  { top: "10%", left: "18%", size: 14, delay: "1.2s", duration: "3.4s", kind: "cross", tint: "pink" },
  { top: "8%", left: "33%", size: 16, delay: "0.6s", duration: "3.9s", kind: "dot" },
  { top: "12%", left: "47%", size: 22, delay: "2.1s", duration: "4.6s", kind: "star", tint: "white" },
  { top: "7%", left: "62%", size: 14, delay: "0.9s", duration: "3.6s", kind: "cross" },
  { top: "11%", left: "77%", size: 28, delay: "1.7s", duration: "4.3s", kind: "star", tint: "pink" },
  { top: "9%", left: "92%", size: 18, delay: "2.6s", duration: "3.8s", kind: "star" },
  { top: "24%", left: "8%", size: 20, delay: "0.4s", duration: "4.1s", kind: "star", tint: "pink" },
  { top: "21%", left: "24%", size: 12, delay: "2.4s", duration: "3.2s", kind: "dot" },
  { top: "26%", left: "39%", size: 24, delay: "1.5s", duration: "4.7s", kind: "star" },
  { top: "22%", left: "55%", size: 15, delay: "0.2s", duration: "3.5s", kind: "cross", tint: "pink" },
  { top: "28%", left: "69%", size: 22, delay: "2.8s", duration: "4.5s", kind: "star", tint: "white" },
  { top: "24%", left: "84%", size: 16, delay: "1.9s", duration: "3.7s", kind: "cross" },
  { top: "38%", left: "15%", size: 22, delay: "0.8s", duration: "4.2s", kind: "star", tint: "white" },
  { top: "41%", left: "30%", size: 14, delay: "2.2s", duration: "3.3s", kind: "cross" },
  { top: "36%", left: "44%", size: 18, delay: "0s", duration: "4s", kind: "star", tint: "pink" },
  { top: "43%", left: "58%", size: 26, delay: "1.4s", duration: "4.8s", kind: "star" },
  { top: "39%", left: "73%", size: 13, delay: "0.5s", duration: "3.6s", kind: "dot" },
  { top: "44%", left: "90%", size: 22, delay: "2.5s", duration: "4.3s", kind: "cross", tint: "pink" },
  { top: "56%", left: "5%", size: 24, delay: "1.1s", duration: "4.4s", kind: "star" },
  { top: "60%", left: "20%", size: 15, delay: "2.7s", duration: "3.8s", kind: "cross", tint: "pink" },
  { top: "54%", left: "35%", size: 20, delay: "0.3s", duration: "4.2s", kind: "star", tint: "white" },
  { top: "61%", left: "50%", size: 14, delay: "1.8s", duration: "3.5s", kind: "dot" },
  { top: "57%", left: "65%", size: 24, delay: "2.3s", duration: "4.6s", kind: "star", tint: "pink" },
  { top: "62%", left: "79%", size: 17, delay: "0.7s", duration: "3.9s", kind: "cross" },
  { top: "58%", left: "93%", size: 26, delay: "1.6s", duration: "4.5s", kind: "star", tint: "white" },
  { top: "74%", left: "11%", size: 18, delay: "2.6s", duration: "3.7s", kind: "cross" },
  { top: "78%", left: "26%", size: 26, delay: "0.9s", duration: "4.3s", kind: "star" },
  { top: "72%", left: "41%", size: 14, delay: "2s", duration: "3.4s", kind: "star", tint: "pink" },
  { top: "80%", left: "56%", size: 20, delay: "1.1s", duration: "4.1s", kind: "cross", tint: "white" },
  { top: "75%", left: "71%", size: 15, delay: "0.4s", duration: "3.6s", kind: "dot" },
  { top: "79%", left: "86%", size: 24, delay: "2.4s", duration: "4.4s", kind: "star" },
  { top: "90%", left: "4%", size: 18, delay: "1.5s", duration: "3.9s", kind: "star", tint: "pink" },
  { top: "88%", left: "21%", size: 22, delay: "0.5s", duration: "4.5s", kind: "star" },
  { top: "93%", left: "37%", size: 14, delay: "2.2s", duration: "3.5s", kind: "cross" },
  { top: "89%", left: "52%", size: 26, delay: "1.3s", duration: "4.6s", kind: "star", tint: "white" },
  { top: "92%", left: "68%", size: 15, delay: "0.8s", duration: "3.8s", kind: "cross", tint: "pink" },
  { top: "87%", left: "82%", size: 22, delay: "2.7s", duration: "4.2s", kind: "star" },
  { top: "93%", left: "95%", size: 14, delay: "0.2s", duration: "3.4s", kind: "dot" },
];

// Warna lembut (tidak terlalu gelap) agar sebagai background tetap halus di balik teks.
const TINTS: Record<NonNullable<Sparkle["tint"]>, [string, string, string]> = {
  silver: ["#ffffff", "#e2e8f3", "#aeb8cb"],
  white: ["#ffffff", "#edf1f8", "#b7c0d2"],
  pink: ["#ffffff", "#ffd9e9", "#dfa3c1"],
};

const STAR_PATH =
  "M12 0c.9 7.2 4.8 11.1 12 12-7.2.9-11.1 4.8-12 12-.9-7.2-4.8-11.1-12-12 7.2-.9 11.1-4.8 12-12Z";
const CROSS_PATH = "M12 1.5c.7 6.3 4.2 9.8 10.5 10.5-6.3.7-9.8 4.2-10.5 10.5C11.3 16.2 7.8 12.7 1.5 12 7.8 11.3 11.3 7.8 12 1.5Z";

export function SideSparkles() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden lg:block">
      {/* glow lembut di sisi kiri/kanan */}
      <div className="absolute inset-y-0 left-0 w-[18%] bg-[radial-gradient(ellipse_at_left,rgba(248,196,225,0.28),transparent_72%)]" />
      <div className="absolute inset-y-0 right-0 w-[18%] bg-[radial-gradient(ellipse_at_right,rgba(248,196,225,0.28),transparent_72%)]" />

      {SPARKLES.map((sparkle, index) => {
        const [c1, c2, c3] = TINTS[sparkle.tint ?? "silver"];
        const gradientId = `sparkle-grad-${index}`;
        return (
          <span
            key={index}
            className="absolute block -translate-x-1/2 -translate-y-1/2"
            style={{ top: sparkle.top, left: sparkle.left, width: sparkle.size, height: sparkle.size }}
          >
            <span
              className="sparkle-star block h-full w-full"
              style={{ animationDelay: sparkle.delay, animationDuration: sparkle.duration }}
            >
              {sparkle.kind === "dot" ? (
                <span
                  className="block h-full w-full rounded-full"
                  style={{
                    background: `radial-gradient(circle at 35% 35%, ${c1} 0%, ${c2} 45%, ${c3} 80%, transparent 84%)`,
                    boxShadow: `0 0 ${Math.round(sparkle.size * 0.5)}px rgba(148,163,184,0.5)`,
                  }}
                />
              ) : (
                <svg viewBox="0 0 24 24" className="h-full w-full overflow-visible">
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor={c1} />
                      <stop offset="0.5" stopColor={c2} />
                      <stop offset="1" stopColor={c3} />
                    </linearGradient>
                  </defs>
                  <path
                    d={sparkle.kind === "star" ? STAR_PATH : CROSS_PATH}
                    fill={`url(#${gradientId})`}
                    stroke="rgba(130,142,170,0.35)"
                    strokeWidth="0.6"
                    style={{
                      filter:
                        "drop-shadow(0 0 2px rgba(255,255,255,0.7)) drop-shadow(0 0 4px rgba(148,163,184,0.45))",
                    }}
                  />
                </svg>
              )}
            </span>
          </span>
        );
      })}
    </div>
  );
}
