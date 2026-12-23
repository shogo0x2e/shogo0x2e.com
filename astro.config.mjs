import { satteri } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import blogFigurePlugin from "./src/lib/rehype-blog-figure.mjs";
import blogXEmbedPlugin from "./src/lib/rehype-blog-x-embed.mjs";

export default defineConfig({
  site: "https://shogo0x2e.com",
  output: "static",
  trailingSlash: "always",
  markdown: {
    processor: satteri({ hastPlugins: [blogFigurePlugin, blogXEmbedPlugin] }),
  },
  build: {
    inlineStylesheets: "always",
  },
  integrations: [sitemap()],
});
