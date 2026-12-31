import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { sortPosts, toISO } from '../utils';

/** 把 markdown 粗略压成可搜索的纯文本（去代码块、链接语法与标记符号） */
function plainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^[#>*\-+|\s]+/gm, ' ')
    .replace(/^\s*\d+\.\s+/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const GET: APIRoute = async () => {
  const posts = sortPosts(await getCollection('blog', ({ data }) => !data.draft));

  const index = posts.map((post) => ({
    title: post.data.title,
    description: post.data.description,
    category: post.data.category,
    tags: post.data.tags,
    url: `/posts/${post.id}/`,
    date: toISO(post.data.pubDate),
    content: plainText(post.body ?? '').slice(0, 4000)
  }));

  return new Response(JSON.stringify(index), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
};
