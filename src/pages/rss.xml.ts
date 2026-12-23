import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
const posts = (await getCollection("blog", ({ data }) => !data.draft && data.locale === "en")).sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf());
export const GET = () => rss({
  title: "shogo0x2e Blog",
  description: "Notes on technology and research.",
  site: import.meta.env.SITE ?? "https://shogo0x2e.com",
  items: posts.map((post) => ({ title: post.data.title, description: post.data.description, pubDate: post.data.publishedAt, link: `/blog/${post.data.slug}/`, categories: post.data.tags })),
});
