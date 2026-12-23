// Ornamen bintang kecil & sparkle silver di sisi kiri/kanan background (layar lebar).
// Murni dekoratif (aria-hidden), animasi dinonaktifkan untuk prefers-reduced-motion.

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
  // kiri
  { top: "13%", inset: "2%", side: "left", size: 30, delay: "0s", duration: "4.2s", kind: "star" },
  { top: "23%", inset: "6.5%", side: "left", size: 14, delay: "1.2s", duration: "3.4s", kind: "cross", tint: "pink" },
  { top: "33%", inset: "3.5%", side: "left", size: 11, delay: "0.6s", duration: "3.8s", kind: "dot" },
  { top: "44%", inset: "8%", side: "left", size: 22, delay: "2.1s", duration: "4.6s", kind: "star", tint: "white" },
  { top: "56%", inset: "2.8%", side: "left", size: 16, delay: "0.9s", duration: "3.6s", kind: "star", tint: "pink" },
  { top: "67%", inset: "7.2%", side: "left", size: 26, delay: "1.7s", duration: "4.4s", kind: "star" },
  { top: "78%", inset: "4%", side: "left", size: 12, delay: "2.6s", duration: "3.3s", kind: "cross" },
  { top: "88%", inset: "8.5%", side: "left", size: 18, delay: "0.3s", duration: "4.1s", kind: "star", tint: "white" },
  // kanan
  { top: "9%", inset: "3%", side: "right", size: 24, delay: "0.8s", duration: "4.3s", kind: "star" },
  { top: "20%", inset: "7.5%", side: "right", size: 13, delay: "2.2s", duration: "3.2s", kind: "cross", tint: "pink" },
  { top: "31%", inset: "2.6%", side: "right", size: 32, delay: "1.4s", duration: "4.8s", kind: "star", tint: "white" },
  { top: "42%", inset: "6%", side: "right", size: 12, delay: "0.2s", duration: "3.5s", kind: "dot" },
  { top: "52%", inset: "8.4%", side: "right", size: 20, delay: "2.7s", duration: "4s", kind: "star", tint: "pink" },
  { top: "63%", inset: "3.4%", side: "right", size: 28, delay: "0.5s", duration: "4.5s", kind: "star" },
  { top: "74%", inset: "7%", side: "right", size: 15, delay: "1.9s", duration: "3.7s", kind: "cross" },
  { top: "85%", inset: "4.2%", side: "right", size: 22, delay: "1.1s", duration: "4.2s", kind: "star", tint: "white" },
];

const TINTS: Record<NonNullable<Sparkle["tint"]>, [string, string, string]> = {
  silver: ["#ffffff", "#e5e7f0", "#a9afc0"],
  white: ["#ffffff", "#f6f7fb", "#cfd4e2"],
  pink: ["#ffffff", "#ffd6e6", "#d7a8bd"],
};

export function SideSparkles() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden xl:block">
      {/* glow lembut di sisi kiri/kanan */}
      <div className="absolute inset-y-0 left-0 w-[16%] bg-[radial-gradient(ellipse_at_left,rgba(248,196,225,0.38),transparent_68%)]" />
      <div className="absolute inset-y-0 right-0 w-[16%] bg-[radial-gradient(ellipse_at_right,rgba(248,196,225,0.38),transparent_68%)]" />

      {SPARKLES.map((sparkle, index) => {
        const [c1, c2, c3] = TINTS[sparkle.tint ?? "silver"];
        const gradientId = `sparkle-grad-${index}`;
        const position = sparkle.side === "left" ? { left: sparkle.inset } : { right: sparkle.inset };
        return (
          <span
            key={index}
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
                  background: `radial-gradient(circle at 35% 35%, ${c1} 0%, ${c2} 38%, ${c3} 70%, transparent 74%)`,
                  boxShadow: `0 0 ${Math.round(sparkle.size * 0.6)}px rgba(226,232,240,0.85)`,
                }}
              />
            ) : (
              <svg viewBox="0 0 24 24" className="h-full w-full overflow-visible">
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={c1} />
                    <stop offset="0.52" stopColor={c2} />
                    <stop offset="1" stopColor={c3} />
                  </linearGradient>
                </defs>
                {sparkle.kind === "star" ? (
                  <path
                    d="M12 0c.9 7.2 4.8 11.1 12 12-7.2.9-11.1 4.8-12 12-.9-7.2-4.8-11.1-12-12 7.2-.9 11.1-4.8 12-12Z"
                    fill={`url(#${gradientId})`}
                    style={{ filter: "drop-shadow(0 0 4px rgba(255,255,255,0.9)) drop-shadow(0 0 9px rgba(206,214,230,0.75))" }}
                  />
                ) : (
                  <path
                    d="M12 1.5c.7 6.3 4.2 9.8 10.5 10.5-6.3.7-9.8 4.2-10.5 10.5C11.3 16.2 7.8 12.7 1.5 12 7.8 11.3 11.3 7.8 12 1.5Z"
                    fill={`url(#${gradientId})`}
                    style={{ filter: "drop-shadow(0 0 4px rgba(255,255,255,0.9))" }}
                  />
                )}
              </svg>
            )}
          </span>
        );
      })}
    </div>
  );
}
