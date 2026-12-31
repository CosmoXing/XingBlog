import type { APIRoute } from 'astro';
import { renderOgPng } from '../../og/render-og';

export const GET: APIRoute = async () => {
  const png = await renderOgPng({
    title: 'CosmoXing · 深空观测站',
    description: '一个关于技术、生活与阅读的个人观测站。记录正在发生的思考，也收藏已经读过的书。',
    badge: 'OBSERVATION LOG'
  });
  return new Response(png, {
    headers: { 'Content-Type': 'image/png' }
  });
};
