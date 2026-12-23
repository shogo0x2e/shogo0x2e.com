import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { loadDefaultJapaneseParser } from "budoux";

const root = dirname(fileURLToPath(new URL("../..", import.meta.url)));
const fontDir = join(root, "src/assets/ogp-fonts");
const avatarPath = join(root, "public/favicon.png");

let cached: Promise<{ fonts: any[]; avatarDataUri: string; parser: any }> | null = null;
function loadAssets() {
  if (!cached) {
    cached = (async () => {
      const [inter700, inter800, mono500, serif700, avatarBuf] = await Promise.all([
        readFile(join(fontDir, "Inter-700.ttf")),
        readFile(join(fontDir, "Inter-800.ttf")),
        readFile(join(fontDir, "JetBrainsMono-500.ttf")),
        readFile(join(fontDir, "NotoSerifJP-700.ttf")),
        readFile(avatarPath),
      ]);
      return {
        fonts: [
          { name: "Inter", data: inter700, weight: 700, style: "normal" },
          { name: "Inter", data: inter800, weight: 800, style: "normal" },
          { name: "JetBrains Mono", data: mono500, weight: 500, style: "normal" },
          { name: "Noto Serif JP", data: serif700, weight: 700, style: "normal" },
        ],
        avatarDataUri: `data:image/png;base64,${avatarBuf.toString("base64")}`,
        parser: loadDefaultJapaneseParser(),
      };
    })();
  }
  return cached;
}

const T = { ink: "#17202a", ocean: "#16558c" };

function jaChunks(text: string, parser: any): string[] {
  const rawChunks: string[] = parser.parse(text);
  const chunks: string[] = [];
  for (const raw of rawChunks) {
    if (chunks.length > 0 && /^\s+/.test(raw)) {
      const leading = raw.match(/^\s+/)?.[0] ?? "";
      chunks[chunks.length - 1] += leading;
      const rest = raw.slice(leading.length);
      if (rest) chunks.push(rest);
    } else if (raw) chunks.push(raw);
  }
  return chunks;
}

function jaFontSize(len: number) { return len <= 38 ? 56 : len <= 55 ? 48 : 42; }
function enFontSize(len: number) { return len <= 70 ? 52 : len <= 100 ? 44 : 38; }

function titleNode(lang: "en" | "ja", title: string, parser: any) {
  if (lang === "ja") {
    return {
      type: "div",
      props: {
        style: {
          display: "flex", flexWrap: "wrap", alignItems: "baseline", width: "964px",
          fontFamily: "Noto Serif JP, Inter", fontWeight: 700, fontSize: `${jaFontSize([...title].length)}px`,
          lineHeight: 1.46, letterSpacing: "-0.02em", color: T.ink,
        },
        children: jaChunks(title, parser).map((chunk, i) => ({
          type: "span", key: i, props: { style: { whiteSpace: "pre" }, children: chunk },
        })),
      },
    };
  }
  return {
    type: "div",
    props: {
      style: {
        display: "flex", width: "964px", fontFamily: "Inter", fontWeight: 800,
        fontSize: `${enFontSize(title.length)}px`, lineHeight: 1.18, letterSpacing: "-0.035em", color: T.ink,
      },
      children: title,
    },
  };
}

function authorLockup(avatarDataUri: string) {
  return {
    type: "div",
    props: {
      style: { display: "flex", flexDirection: "row", alignItems: "center", gap: "14px" },
      children: [
        { type: "img", props: { src: avatarDataUri, width: 40, height: 40, style: { width: "40px", height: "40px", borderRadius: "20px", border: "1.5px solid #cbd6e2" } } },
        { type: "span", props: { style: { fontFamily: "Inter", fontWeight: 700, fontSize: "23px", color: T.ink, letterSpacing: "-0.015em" }, children: "Shogo Kitada" } },
      ],
    },
  };
}

const BG_SVG = `<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="grid2" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#ebf0f6" stroke-width="1"/>
    </pattern>
    <linearGradient id="bar2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#16558c"/><stop offset="62%" stop-color="#2aa4da"/><stop offset="100%" stop-color="#38c5eb"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#fcfcfd"/>
  <rect width="1164" height="630" fill="url(#grid2)"/>
  <rect x="56" y="48" width="1052" height="534" fill="rgba(252,252,253,0.72)" stroke="#dce4ee" stroke-width="1"/>
  <g stroke="#2aa4da" stroke-width="1.75">
    <line x1="48" y1="48" x2="64" y2="48"/><line x1="56" y1="40" x2="56" y2="56"/>
    <line x1="1100" y1="48" x2="1116" y2="48"/><line x1="1108" y1="40" x2="1108" y2="56"/>
    <line x1="48" y1="582" x2="64" y2="582"/><line x1="56" y1="574" x2="56" y2="590"/>
    <line x1="1100" y1="582" x2="1116" y2="582"/><line x1="1108" y1="574" x2="1108" y2="590"/>
  </g>
  <rect x="1164" y="0" width="36" height="630" fill="url(#bar2)"/>
</svg>`;

export async function renderBlogOgpPng({ title, locale }: { title: string; locale: "en" | "ja" }): Promise<Buffer> {
  const { fonts, avatarDataUri, parser } = await loadAssets();
  const fg = {
    type: "div",
    props: {
      style: { display: "flex", flexDirection: "column", justifyContent: "space-between", width: "964px", height: "446px", marginTop: "92px", marginLeft: "100px" },
      children: [
        { type: "div", props: { style: { display: "flex", height: "8px" } } },
        titleNode(locale, title, parser),
        {
          type: "div",
          props: {
            style: { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "964px" },
            children: [
              authorLockup(avatarDataUri),
              { type: "span", props: { style: { fontFamily: "JetBrains Mono", fontWeight: 500, fontSize: "20px", color: T.ocean }, children: "shogo0x2e.com/blog" } },
            ],
          },
        },
      ],
    },
  };
  const bgPng = new Resvg(BG_SVG, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  const fgSvg = await satori(fg as any, { width: 1200, height: 630, fonts });
  const fgPng = new Resvg(fgSvg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  return sharp(bgPng).composite([{ input: fgPng, top: 0, left: 0 }]).png().toBuffer();
}

export const BLOG_INDEX_TITLES = { en: "Blog", ja: "Blog" } as const;
