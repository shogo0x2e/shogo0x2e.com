import { getCollection } from "astro:content";
import { renderBlogOgpPng } from "../../../../lib/ogp";

export async function getStaticPaths() {
  const posts = await getCollection("blog", ({ data }) => !data.draft);
  return posts.map((post) => ({
    params: { locale: post.data.locale, slug: post.data.slug },
    props: { title: post.data.title, locale: post.data.locale },
  }));
}
export async function GET({ props }: any) {
  const png = await renderBlogOgpPng({ title: props.title, locale: props.locale });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
}
