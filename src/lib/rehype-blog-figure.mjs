import { fileURLToPath } from "node:url";

/**
 * Blog-only Sätteri hast plugin: wrap a paragraph containing exactly one
 * image in `<figure class="blog-figure">` and render a non-empty alt text
 * as `<figcaption>`. Dependency-free; uses only the visitor context.
 *
 * Only files under `src/content/blog/` are touched (via `ctx.fileURL`),
 * so projects and writing content render exactly as before.
 */
export default {
  name: "blog-figure",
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
      const img = meaningful[0];
      if (img.type !== "element" || img.tagName !== "img") return;

      const figureChildren = [
        { ...img, properties: { ...(img.properties ?? {}) }, children: [] },
      ];
      const alt = img.properties?.alt;
      if (typeof alt === "string" && alt.trim() !== "") {
        figureChildren.push({
          type: "element",
          tagName: "figcaption",
          properties: {},
          children: [{ type: "text", value: alt }],
        });
      }

      ctx.replaceNode(node, {
        type: "element",
        tagName: "figure",
        properties: { className: ["blog-figure"] },
        children: figureChildren,
      });
    },
  },
};
