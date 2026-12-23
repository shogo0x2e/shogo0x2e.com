# OGP fonts (offline, OFL 1.1)

Static TTFs used only at build time by `src/lib/ogp.ts` (satori). No webfont
or network fetch at runtime or build time.

| File | Source |
|---|---|
| Inter-700.ttf, Inter-800.ttf | Inter, OFL 1.1 (rsms) |
| JetBrainsMono-500.ttf | JetBrains Mono, OFL 1.1 (JetBrains) |
| NotoSerifJP-700.ttf | Noto Serif JP, OFL 1.1 (Google/Noto) — subset with pyftsubset from the full 700 face: U+0020-007E, U+2000-206F, U+3000-303F, U+3040-309F, U+30A0-30FF, U+FF00-FFEF, U+4E00-9FAF (CJK Unified Ideographs, incl. JIS Level 1+2 common kanji) |

All fonts are licensed under the SIL Open Font License 1.1. See the OFL text
at https://openfontlicense.org and the upstream repositories for full
attribution. The Noto Serif JP subset drops CJK Extension A / rare codepoints
outside U+4E00-9FAF; verify new Japanese titles render without tofu before
publishing.
