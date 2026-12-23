import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const base = new URL("../src/content/blog/", import.meta.url);
const slugRe = /^[a-z0-9-]+$/;
function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
  return fm;
}
let entries;
try { entries = await readdir(base, { withFileTypes: true }); } catch { process.exit(0); }
const bySlug = new Map();
for (const e of entries) {
  if (!e.isDirectory()) continue;
  const files = (await readdir(join(base.pathname, e.name))).filter((f) => f.endsWith(".md"));
  for (const f of files) {
    const fm = parseFrontmatter(await readFile(join(base.pathname, e.name, f), "utf8"));
    if (!fm) throw new Error(`Missing frontmatter: ${e.name}/${f}`);
    if (!slugRe.test(fm.slug ?? "")) throw new Error(`Invalid blog slug: ${fm.slug ?? f}`);
    if (fm.draft !== "true") {
      if (!bySlug.has(fm.slug)) bySlug.set(fm.slug, {});
      bySlug.get(fm.slug)[fm.locale] = fm;
    }
  }
}
for (const [slug, locales] of bySlug) {
  if (!locales.en || !locales.ja) throw new Error(`Blog slug ${slug} needs both en.md and ja.md`);
  if (locales.en.publishedAt !== locales.ja.publishedAt) throw new Error(`Blog slug ${slug} publishedAt mismatch between en and ja`);
}
console.log(`validate-blog: ${bySlug.size} published blog slug(s) OK`);
