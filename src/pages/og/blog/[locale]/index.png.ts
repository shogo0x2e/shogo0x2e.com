import { renderBlogOgpPng, BLOG_INDEX_TITLES } from "../../../../lib/ogp";

export function getStaticPaths() {
  return (["en", "ja"] as const).map((locale) => ({ params: { locale }, props: { locale } }));
}
export async function GET({ props }: any) {
  const locale = props.locale as "en" | "ja";
  const png = await renderBlogOgpPng({ title: BLOG_INDEX_TITLES[locale], locale });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
}
