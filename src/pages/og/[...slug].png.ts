import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { renderOgPng } from '../../og/render-og';
import { formatDate } from '../../utils';

export async function getStaticPaths() {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  return posts.map((post) => ({
    params: { slug: post.id },
    props: {
      title: post.data.title,
      description: post.data.description,
      badge: `${post.data.category} · ${formatDate(post.data.pubDate)}`
    }
  }));
}

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOgPng(props as { title: string; description: string; badge: string });
  return new Response(png, {
    headers: { 'Content-Type': 'image/png' }
  });
};
