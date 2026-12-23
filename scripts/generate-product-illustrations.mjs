// Generator ilustrasi produk dummy (SVG orisinal, bukan foto dari situs lain).
// Jalankan: npm run generate:product-images
// Hasil: public/products/<slug>.svg

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public", "products");
mkdirSync(outDir, { recursive: true });

function frame({ bg1, bg2, accent, glow = "#ffffff", defs = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Ilustrasi produk dummy">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg1}"/>
      <stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="36%" r="58%">
      <stop offset="0" stop-color="${glow}" stop-opacity="0.95"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" x="-35%" y="-35%" width="170%" height="170%">
      <feDropShadow dx="0" dy="16" stdDeviation="14" flood-color="#7a2148" flood-opacity="0.2"/>
    </filter>
    <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="10"/>
    </filter>
    ${defs}
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <rect width="512" height="512" fill="url(#halo)"/>
  <circle cx="438" cy="78" r="118" fill="#ffffff" opacity="0.38"/>
  <circle cx="68" cy="438" r="96" fill="${accent}" opacity="0.14"/>
  <circle cx="410" cy="420" r="34" fill="none" stroke="${accent}" stroke-opacity="0.25" stroke-width="3"/>
  <ellipse cx="256" cy="424" rx="152" ry="28" fill="#7d2b50" opacity="0.14" filter="url(#soft)"/>
  ${body}
</svg>
`;
}

// ---------- Template bentuk produk ----------

function bottle({ accent, accent2, glass1 = "#fff7f2", glass2 = "#f2cbb4", cap1 = "#f4a9bd", cap2 = "#d81b6a", dark = "#8a5a44" }) {
  return frame({
    bg1: "#fff5f9",
    bg2: "#ffe1eb",
    accent,
    defs: `<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${glass1}"/><stop offset="1" stop-color="${glass2}"/></linearGradient>
    <linearGradient id="cap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cap1}"/><stop offset="1" stop-color="${cap2}"/></linearGradient>`,
    body: `<g filter="url(#shadow)">
      <rect x="248" y="92" width="26" height="34" rx="8" fill="url(#cap)"/>
      <rect x="212" y="118" width="98" height="46" rx="12" fill="url(#cap)"/>
      <rect x="222" y="132" width="14" height="20" rx="7" fill="#ffffff" opacity="0.4"/>
      <rect x="190" y="156" width="142" height="250" rx="30" fill="url(#glass)"/>
      <rect x="204" y="190" width="114" height="186" rx="22" fill="${accent2}" opacity="0.28"/>
      <rect x="210" y="214" width="102" height="112" rx="12" fill="#ffffff" opacity="0.8"/>
      <rect x="228" y="238" width="62" height="9" rx="4.5" fill="${accent}"/>
      <rect x="228" y="262" width="40" height="6" rx="3" fill="${dark}" opacity="0.35"/>
      <rect x="228" y="280" width="52" height="5" rx="2.5" fill="${dark}" opacity="0.22"/>
      <rect x="204" y="176" width="14" height="208" rx="7" fill="#ffffff" opacity="0.4"/>
    </g>`,
  });
}

function dropper({ accent, liquid1, liquid2, cap = "#ffffff", capEdge = "#f0c9d8", glass = "#fff8fb" }) {
  return frame({
    bg1: "#fff6fa",
    bg2: "#ffe4ee",
    accent,
    defs: `<linearGradient id="liquid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${liquid1}"/><stop offset="1" stop-color="${liquid2}"/></linearGradient>
    <linearGradient id="cap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${cap}"/><stop offset="1" stop-color="${capEdge}"/></linearGradient>`,
    body: `<g filter="url(#shadow)">
      <rect x="238" y="84" width="36" height="58" rx="18" fill="url(#cap)"/>
      <rect x="226" y="138" width="60" height="24" rx="8" fill="url(#cap)"/>
      <rect x="226" y="156" width="60" height="34" rx="10" fill="url(#cap)"/>
      <rect x="190" y="190" width="132" height="220" rx="34" fill="${glass}" stroke="#ffffff" stroke-width="3"/>
      <rect x="202" y="220" width="108" height="174" rx="24" fill="url(#liquid)"/>
      <rect x="202" y="220" width="108" height="24" rx="12" fill="#ffffff" opacity="0.35"/>
      <rect x="218" y="248" width="12" height="124" rx="6" fill="#ffffff" opacity="0.45"/>
      <circle cx="286" cy="318" r="10" fill="#ffffff" opacity="0.35"/>
      <rect x="190" y="190" width="132" height="220" rx="34" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2"/>
    </g>`,
  });
}

function compact({ accent, case1 = "#ffffff", case2 = "#f7a8c4", powder1, powder2, petals = false, sparkles = false }) {
  return frame({
    bg1: "#fff7fa",
    bg2: "#ffe0ec",
    accent,
    defs: `<linearGradient id="case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${case1}"/><stop offset="1" stop-color="${case2}"/></linearGradient>
    <radialGradient id="powder" cx="42%" cy="36%" r="68%"><stop offset="0" stop-color="${powder1}"/><stop offset="1" stop-color="${powder2}"/></radialGradient>`,
    body: `<g filter="url(#shadow)">
      <ellipse cx="256" cy="188" rx="142" ry="94" fill="url(#case)"/>
      <ellipse cx="256" cy="188" rx="116" ry="72" fill="#ffffff" opacity="0.65"/>
      <ellipse cx="232" cy="168" rx="54" ry="20" fill="#ffffff" opacity="0.65" transform="rotate(-18 232 168)"/>
      <circle cx="256" cy="318" r="132" fill="url(#case)"/>
      <circle cx="256" cy="318" r="104" fill="url(#powder)"/>
      <circle cx="256" cy="318" r="104" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="4"/>
      <ellipse cx="224" cy="282" rx="42" ry="16" fill="#ffffff" opacity="0.28" transform="rotate(-24 224 282)"/>
      ${
        petals
          ? `<g opacity="0.85"><ellipse cx="256" cy="292" rx="16" ry="28" fill="#ffffff" opacity="0.35"/><ellipse cx="238" cy="318" rx="26" ry="13" fill="#ffffff" opacity="0.28" transform="rotate(40 238 318)"/><ellipse cx="274" cy="318" rx="26" ry="13" fill="#ffffff" opacity="0.28" transform="rotate(-40 274 318)"/><circle cx="256" cy="318" r="9" fill="#ffffff" opacity="0.5"/></g>`
          : ""
      }
      ${
        sparkles
          ? `<g fill="#ffffff" opacity="0.85"><path d="M300 276 l7 18 18 7 -18 7 -7 18 -7 -18 -18 -7 18 -7z"/><path d="M214 342 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z"/><circle cx="330" cy="348" r="4"/></g>`
          : ""
      }
    </g>`,
  });
}

function tube({ accent, body1, body2, cap1 = "#ffffff", cap2 = "#f3d4e0", label = "#ffffff" }) {
  return frame({
    bg1: "#fff7fa",
    bg2: "#ffe1eb",
    accent,
    defs: `<linearGradient id="body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${body1}"/><stop offset="1" stop-color="${body2}"/></linearGradient>
    <linearGradient id="cap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cap1}"/><stop offset="1" stop-color="${cap2}"/></linearGradient>`,
    body: `<g filter="url(#shadow)" transform="rotate(-10 256 256)">
      <rect x="190" y="384" width="132" height="36" rx="14" fill="url(#cap)"/>
      <path d="M198 112 h116 l20 236 a32 32 0 0 1 -32 36 h-92 a32 32 0 0 1 -32 -36 z" fill="url(#body)"/>
      <path d="M198 112 h116 l4 48 h-124 z" fill="#ffffff" opacity="0.35"/>
      <rect x="212" y="180" width="88" height="150" rx="12" fill="${label}" opacity="0.82"/>
      <rect x="230" y="206" width="52" height="8" rx="4" fill="${accent}"/>
      <rect x="230" y="228" width="34" height="5" rx="2.5" fill="${accent}" opacity="0.4"/>
      <rect x="230" y="242" width="44" height="5" rx="2.5" fill="${accent}" opacity="0.25"/>
      <rect x="216" y="132" width="12" height="230" rx="6" fill="#ffffff" opacity="0.35"/>
    </g>`,
  });
}

function jar({ accent, glass1 = "#ffffff", glass2 = "#f6c9da", content1, content2, capColor = "#e91e78", lidText = "#ffffff" }) {
  return frame({
    bg1: "#fff7fa",
    bg2: "#ffe2ed",
    accent,
    defs: `<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${glass1}"/><stop offset="1" stop-color="${glass2}"/></linearGradient>
    <radialGradient id="cream" cx="42%" cy="38%" r="66%"><stop offset="0" stop-color="${content1}"/><stop offset="1" stop-color="${content2}"/></radialGradient>`,
    body: `<g filter="url(#shadow)">
      <g transform="translate(320 146) rotate(16)">
        <rect x="0" y="0" width="132" height="50" rx="20" fill="${capColor}"/>
        <rect x="14" y="10" width="70" height="10" rx="5" fill="#ffffff" opacity="0.3"/>
        <rect x="0" y="36" width="132" height="14" rx="7" fill="#000000" opacity="0.08"/>
      </g>
      <rect x="148" y="250" width="216" height="140" rx="42" fill="url(#glass)"/>
      <ellipse cx="256" cy="256" rx="108" ry="32" fill="url(#cream)"/>
      <ellipse cx="232" cy="250" rx="46" ry="12" fill="#ffffff" opacity="0.45"/>
      <ellipse cx="256" cy="372" rx="102" ry="26" fill="${accent}" opacity="0.18"/>
      <rect x="166" y="292" width="16" height="72" rx="8" fill="#ffffff" opacity="0.4"/>
      <circle cx="330" cy="342" r="14" fill="#ffffff" opacity="0.25"/>
      <ellipse cx="256" cy="310" rx="30" ry="10" fill="${lidText}" opacity="0.18"/>
    </g>`,
  });
}

function lipstick({ accent, case1, case2, bullet1, bullet2, gold1 = "#ffe7b8", gold2 = "#d9a557" }) {
  return frame({
    bg1: "#fff6fa",
    bg2: "#ffdfea",
    accent,
    defs: `<linearGradient id="case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${case1}"/><stop offset="1" stop-color="${case2}"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${gold1}"/><stop offset="0.5" stop-color="${gold2}"/><stop offset="1" stop-color="${gold1}"/></linearGradient>
    <linearGradient id="bullet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bullet1}"/><stop offset="1" stop-color="${bullet2}"/></linearGradient>`,
    body: `<g filter="url(#shadow)">
      <rect x="196" y="288" width="120" height="128" rx="16" fill="url(#case)"/>
      <rect x="196" y="312" width="120" height="12" fill="url(#gold)" opacity="0.9"/>
      <rect x="210" y="338" width="14" height="58" rx="7" fill="#ffffff" opacity="0.25"/>
      <rect x="208" y="252" width="96" height="46" rx="8" fill="url(#gold)"/>
      <path d="M220 252 v-88 c0 -28 18 -50 50 -62 c8 22 34 34 34 72 v78 z" fill="url(#bullet)"/>
      <path d="M232 244 v-72 c0 -18 10 -32 28 -42 c4 24 22 34 22 58 v56 z" fill="#ffffff" opacity="0.18"/>
      <ellipse cx="242" cy="146" rx="10" ry="22" fill="#ffffff" opacity="0.25" transform="rotate(18 242 146)"/>
    </g>`,
  });
}

function lipTube({ accent, caseColor = "#ffffff", liquid1, liquid2, cap = "#f3c3d6", wand = true }) {
  return frame({
    bg1: "#fff6fa",
    bg2: "#ffdeea",
    accent,
    defs: `<linearGradient id="liquid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${liquid1}"/><stop offset="1" stop-color="${liquid2}"/></linearGradient>
    <linearGradient id="tube" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${caseColor}"/><stop offset="1" stop-color="#f4dbe5"/></linearGradient>`,
    body: `<g filter="url(#shadow)">
      ${
        wand
          ? `<g transform="rotate(18 350 240)"><rect x="326" y="128" width="30" height="70" rx="12" fill="${cap}"/><rect x="335" y="196" width="12" height="120" rx="6" fill="#ffffff"/><path d="M329 300 h24 l-4 44 -8 16 -8 -16z" fill="${liquid2}"/></g>`
          : ""
      }
      <rect x="174" y="232" width="112" height="190" rx="26" fill="url(#tube)" opacity="0.92"/>
      <rect x="186" y="250" width="88" height="160" rx="18" fill="url(#liquid)"/>
      <rect x="174" y="160" width="112" height="84" rx="20" fill="${cap}"/>
      <rect x="190" y="172" width="16" height="54" rx="8" fill="#ffffff" opacity="0.35"/>
      <rect x="196" y="262" width="10" height="112" rx="5" fill="#ffffff" opacity="0.4"/>
      <circle cx="242" cy="360" r="9" fill="#ffffff" opacity="0.35"/>
    </g>`,
  });
}

function stickHighlighter({ accent, body1 = "#ffffff", body2 = "#e9d7ff", core1 = "#ffe8d6", core2 = "#ffc2d8" }) {
  return frame({
    bg1: "#fff7fb",
    bg2: "#f3e4ff",
    accent,
    defs: `<linearGradient id="body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${body1}"/><stop offset="1" stop-color="${body2}"/></linearGradient>
    <linearGradient id="core" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${core1}"/><stop offset="1" stop-color="${core2}"/></linearGradient>`,
    body: `<g filter="url(#shadow)" transform="rotate(14 256 260)">
      <rect x="196" y="154" width="120" height="272" rx="34" fill="url(#body)" stroke="#ffffff" stroke-width="4"/>
      <rect x="214" y="184" width="84" height="152" rx="24" fill="url(#core)"/>
      <rect x="226" y="204" width="16" height="112" rx="8" fill="#ffffff" opacity="0.5"/>
      <ellipse cx="256" cy="388" rx="40" ry="24" fill="#ffffff" opacity="0.35"/>
      <path d="M312 206 l8 20 20 8 -20 8 -8 20 -8 -20 -20 -8 20 -8z" fill="#ffffff" opacity="0.9"/>
      <path d="M172 318 l5 13 13 5 -13 5 -5 13 -5 -13 -13 -5 13 -5z" fill="#ffffff" opacity="0.8"/>
    </g>`,
  });
}

const products = {
  "auralis-silk-veil-foundation": bottle({ slug: "auralis-silk-veil-foundation", accent: "#e91e78", accent2: "#f6c7a8", cap1: "#ffd0de", cap2: "#e91e78", dark: "#9b6a4a" }),
  "nusa-glow-second-skin-tint": bottle({ slug: "nusa-glow-second-skin-tint", accent: "#f06292", accent2: "#f7c6b2", glass1: "#fffaf5", glass2: "#f4d2b8", cap1: "#ffffff", cap2: "#f6b7cb", dark: "#a77455" }),
  "mirae-beauty-cloud-cushion": compact({ accent: "#9b7ede", case1: "#ffffff", case2: "#d9c8ff", powder1: "#fbe3d2", powder2: "#e9c0a4" }),
  "bening-beauty-daily-bb-cream": tube({ accent: "#e91e78", body1: "#fff3e8", body2: "#f0c4a3", cap1: "#ffffff", cap2: "#f6c6d8" }),
  "sekar-studio-petal-blush": compact({ accent: "#e91e78", case1: "#fff8fb", case2: "#ffb7cf", powder1: "#ffb6c9", powder2: "#ef6a90", petals: true }),
  "pijar-lab-blur-cheek-tint": dropper({ accent: "#f06292", liquid1: "#ffb39a", liquid2: "#f06d7e", cap: "#ffffff", capEdge: "#f5d0dc" }),
  "velvet-and-co-velvet-cheek-cream": jar({ accent: "#8f4b74", glass1: "#fff7fc", glass2: "#e7bcd6", content1: "#d9a0bd", content2: "#a65f84", capColor: "#8f4b74" }),
  "monika-atelier-satin-kiss-lipstick": lipstick({ accent: "#e91e78", case1: "#4b2739", case2: "#1f131a", bullet1: "#e58ba4", bullet2: "#b34468" }),
  "tinta-beauty-juicy-lip-stain": lipTube({ accent: "#e53965", caseColor: "#ffffff", liquid1: "#ff9a9a", liquid2: "#e02c52", cap: "#ffd2de" }),
  "ruang-rona-matte-muse-lip-matte": lipTube({ accent: "#d81b3f", caseColor: "#fff3f6", liquid1: "#e25563", liquid2: "#9c1730", cap: "#24141b", wand: false }),
  "auralis-soft-focus-powder": jar({ accent: "#e91e78", glass1: "#ffffff", glass2: "#f5d7e3", content1: "#fff6ec", content2: "#ecd4bb", capColor: "#f6a8c3" }),
  "nusa-glow-rice-veil-powder": jar({ accent: "#f06292", glass1: "#ffffff", glass2: "#f9dfd0", content1: "#fffaf2", content2: "#f0dcc8", capColor: "#f7c7d6" }),
  "sekar-studio-moon-glow-highlighter": compact({ accent: "#e0a84f", case1: "#fffdf8", case2: "#f6e3bd", powder1: "#fff2df", powder2: "#e9c896", sparkles: true }),
  "pijar-lab-dew-drop-highlighter": dropper({ accent: "#f4b469", liquid1: "#ffe7c9", liquid2: "#f5bfa0", cap: "#ffffff", capEdge: "#f3dfcf" }),
  "mirae-beauty-glass-skin-highlighter": stickHighlighter({ accent: "#a87ee6", body1: "#ffffff", body2: "#eadcff", core1: "#ffe8e0", core2: "#ffbed6" }),
};

let count = 0;
for (const [slug, svg] of Object.entries(products)) {
  writeFileSync(resolve(outDir, `${slug}.svg`), svg, "utf8");
  count += 1;
}
console.log(`Ilustrasi produk dibuat: ${count} file SVG di public/products/`);
