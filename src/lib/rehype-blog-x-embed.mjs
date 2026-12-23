import { fileURLToPath } from "node:url";

/**
 * Blog-only Sätteri hast plugin: convert a paragraph consisting solely of
 * a single X/Twitter status URL into an official embed blockquote.
 * Dependency-free; uses only the visitor context.
 *
 * Only files under `src/content/blog/` are touched (via `ctx.fileURL`),
 * so projects, writing, and every other page render exactly as before.
 *
 * A bare URL (text node) or an autolink (`<a>` whose text is the URL
 * itself) is converted; an explicit text link such as
 * `[本文](https://x.com/...)` is left untouched.
 */
const STATUS_URL_RE =
  /^https?:\/\/(?:(?:www|mobile)\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:[/?#].*)?$/;

export default {
  name: "blog-x-embed",
  element: {
    filter: ["p"],
    visit(node, ctx) {
      if (!ctx.fileURL) return;
      let sourcePath;
      try {
        sourcePath = fileURLToPath(ctx.fileURL);
      } catch {
        return;
      }
      if (!sourcePath.includes("/content/blog/")) return;

      const children = Array.isArray(node.children) ? node.children : [];
      const meaningful = children.filter(
        (child) => !(child.type === "text" && child.value.trim() === ""),
      );
      if (meaningful.length !== 1) return;

      const only = meaningful[0];
      let match = null;

      if (only.type === "text") {
        match = STATUS_URL_RE.exec(only.value.trim());
      } else if (
        only.type === "element" &&
        only.tagName === "a" &&
        Array.isArray(only.children) &&
        only.children.every((child) => child.type === "text")
      ) {
        const text = only.children.map((child) => child.value).join("").trim();
        match = STATUS_URL_RE.exec(text);
      }
      if (!match) return;

      const [, user, id] = match;
      ctx.replaceNode(node, {
        type: "element",
        tagName: "div",
        properties: { className: ["blog-x-embed"] },
        children: [
          {
            type: "element",
            tagName: "blockquote",
            properties: {
              className: ["twitter-tweet"],
              dataDnt: "true",
              dataAlign: "center",
            },
            children: [
              {
                type: "element",
                tagName: "a",
                properties: {
                  href: `https://twitter.com/${user}/status/${id}`,
                },
                children: [
                  { type: "text", value: `https://x.com/${user}/status/${id}` },
                ],
              },
            ],
          },
        ],
      });
    },
  },
};
