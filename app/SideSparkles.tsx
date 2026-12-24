// Ornamen bintang kecil & sparkle silver di sisi kiri/kanan background.
// Ditempatkan HANYA di gutter luar di luar konten max-w-6xl (72rem) agar tidak
// pernah menutupi konten/tulisan. Murni dekoratif (aria-hidden); animasi
// dinonaktifkan untuk prefers-reduced-motion.

type Sparkle = {
  top: string;
  inset: string;
  side: "left" | "right";
  size: number;
  delay: string;
  duration: string;
  kind: "star" | "dot" | "cross";
  tint?: "silver" | "pink" | "white";
};

const SPARKLES: Sparkle[] = [
  // kiri (inset = persentase lebar rail; sparkle besar dekat tepi luar agar tidak terpotong)
  { top: "12%", inset: "2%", side: "left", size: 42, delay: "0s", duration: "4.2s", kind: "star" },
  { top: "21%", inset: "50%", side: "left", size: 22, delay: "1.2s", duration: "3.4s", kind: "cross", tint: "pink" },
  { top: "29%", inset: "60%", side: "left", size: 16, delay: "0.6s", duration: "3.8s", kind: "dot" },
  { top: "38%", inset: "20%", side: "left", size: 20, delay: "2.4s", duration: "4.4s", kind: "cross", tint: "silver" },
  { top: "46%", inset: "35%", side: "left", size: 30, delay: "2.1s", duration: "4.6s", kind: "star", tint: "white" },
  { top: "56%", inset: "4%", side: "left", size: 24, delay: "0.9s", duration: "3.6s", kind: "star", tint: "pink" },
  { top: "65%", inset: "16%", side: "left", size: 36, delay: "1.7s", duration: "4.4s", kind: "star" },
  { top: "74%", inset: "30%", side: "left", size: 18, delay: "2.6s", duration: "3.3s", kind: "cross" },
  { top: "83%", inset: "45%", side: "left", size: 24, delay: "0.3s", duration: "4.1s", kind: "star", tint: "white" },
  { top: "91%", inset: "6%", side: "left", size: 30, delay: "1.5s", duration: "4.7s", kind: "star", tint: "pink" },
  // kanan
  { top: "8%", inset: "6%", side: "right", size: 36, delay: "0.8s", duration: "4.3s", kind: "star" },
  { top: "17%", inset: "46%", side: "right", size: 21, delay: "2.2s", duration: "3.2s", kind: "cross", tint: "pink" },
  { top: "27%", inset: "2%", side: "right", size: 42, delay: "1.4s", duration: "4.8s", kind: "star", tint: "white" },
  { top: "37%", inset: "58%", side: "right", size: 17, delay: "0.2s", duration: "3.5s", kind: "dot" },
  { top: "45%", inset: "24%", side: "right", size: 24, delay: "2.7s", duration: "3.9s", kind: "cross", tint: "silver" },
  { top: "54%", inset: "4%", side: "right", size: 34, delay: "2.7s", duration: "4s", kind: "star", tint: "pink" },
  { top: "64%", inset: "12%", side: "right", size: 38, delay: "0.5s", duration: "4.5s", kind: "star" },
  { top: "73%", inset: "32%", side: "right", size: 20, delay: "1.9s", duration: "3.7s", kind: "cross" },
  { top: "82%", inset: "40%", side: "right", size: 28, delay: "1.1s", duration: "4.2s", kind: "star", tint: "white" },
  { top: "91%", inset: "5%", side: "right", size: 26, delay: "0.4s", duration: "4.6s", kind: "star", tint: "pink" },
];

// Warna lebih kontras (ada tonal gelap di ujung) agar sparkle terlihat jelas di background terang.
const TINTS: Record<NonNullable<Sparkle["tint"]>, [string, string, string]> = {
  silver: ["#ffffff", "#cfd7e8", "#6f7b98"],
  white: ["#ffffff", "#dfe6f3", "#77829c"],
  pink: ["#ffffff", "#ffb8d8", "#b84d86"],
};

const STAR_PATH =
  "M12 0c.9 7.2 4.8 11.1 12 12-7.2.9-11.1 4.8-12 12-.9-7.2-4.8-11.1-12-12 7.2-.9 11.1-4.8 12-12Z";
const CROSS_PATH = "M12 1.5c.7 6.3 4.2 9.8 10.5 10.5-6.3.7-9.8 4.2-10.5 10.5C11.3 16.2 7.8 12.7 1.5 12 7.8 11.3 11.3 7.8 12 1.5Z";

// Lebar gutter kiri/kanan di luar konten max-w-6xl (72rem), dikurangi 4px pengaman.
const RAIL_WIDTH = "max(0px, calc((100% - 72rem) / 2 - 4px))";

export function SideSparkles() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden min-[1250px]:block"
    >
      {/* glow lembut di sisi kiri/kanan (di belakang konten, bukan elemen bintang) */}
      <div className="absolute inset-y-0 left-0 w-[16%] bg-[radial-gradient(ellipse_at_left,rgba(248,196,225,0.42),transparent_70%)]" />
      <div className="absolute inset-y-0 right-0 w-[16%] bg-[radial-gradient(ellipse_at_right,rgba(248,196,225,0.42),transparent_70%)]" />

      {(["left", "right"] as const).map((side) => (
        <div
          key={side}
          className="absolute inset-y-0 overflow-hidden"
          style={{ width: RAIL_WIDTH, ...(side === "left" ? { left: 0 } : { right: 0 }) }}
        >
          {SPARKLES.filter((sparkle) => sparkle.side === side).map((sparkle, index) => {
            const [c1, c2, c3] = TINTS[sparkle.tint ?? "silver"];
            const gradientId = `sparkle-grad-${side}-${index}`;
            const position = side === "left" ? { left: `${sparkle.inset}` } : { right: `${sparkle.inset}` };
            return (
              <span
                key={`${side}-${index}`}
                className="sparkle-star absolute block"
                style={{
                  top: sparkle.top,
                  ...position,
                  width: sparkle.size,
                  height: sparkle.size,
                  animationDelay: sparkle.delay,
                  animationDuration: sparkle.duration,
                }}
              >
                {sparkle.kind === "dot" ? (
                  <span
                    className="block h-full w-full rounded-full"
                    style={{
                      background: `radial-gradient(circle at 35% 35%, ${c1} 0%, ${c2} 42%, ${c3} 78%, transparent 82%)`,
                      boxShadow: `0 0 ${Math.round(sparkle.size * 0.8)}px rgba(148,163,184,0.95), 0 0 ${Math.round(sparkle.size * 0.35)}px rgba(255,255,255,0.95)`,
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
                    {sparkle.kind === "star" ? (
                      <path
                        d={STAR_PATH}
                        fill={`url(#${gradientId})`}
                        stroke="rgba(104,116,148,0.65)"
                        strokeWidth="0.85"
                        style={{
                          filter:
                            "drop-shadow(0 0 2.5px rgba(255,255,255,1)) drop-shadow(0 0 5px rgba(148,163,184,0.95)) drop-shadow(0 0 10px rgba(201,31,112,0.3))",
                        }}
                      />
                    ) : (
                      <path
                        d={CROSS_PATH}
                        fill={`url(#${gradientId})`}
                        stroke="rgba(104,116,148,0.6)"
                        strokeWidth="0.8"
                        style={{
                          filter:
                            "drop-shadow(0 0 2.5px rgba(255,255,255,1)) drop-shadow(0 0 5px rgba(148,163,184,0.9))",
                        }}
                      />
                    )}
                  </svg>
                )}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
