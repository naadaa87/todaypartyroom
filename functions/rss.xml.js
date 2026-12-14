// 새 글 피드: 가이드 글 + 커뮤니티 글
import { getSettings, all } from '../lib/db.js';
import { canonicalSite } from '../lib/seo.js';
const x = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export async function onRequestGet({ env, request }) {
  const settings = await getSettings(env.DB);
  const site = canonicalSite(env, request, settings);
  const [arts, posts] = await Promise.all([
    all(env.DB, `SELECT slug, title, summary, updated_at FROM articles WHERE published = 1 ORDER BY updated_at DESC LIMIT 30`),
    all(env.DB, `SELECT id, title, body, created_at FROM posts WHERE status = 'ok' AND board != 'host' AND length(body) >= 30 ORDER BY id DESC LIMIT 30`),
  ]);
  const items = [
    ...arts.map(a => ({ t: a.title, l: `${site}/magazine/${a.slug}`, d: a.summary, at: a.updated_at })),
    ...posts.map(p => ({ t: p.title, l: `${site}/community/post/${p.id}`, d: p.body.replace(/\s+/g, ' ').slice(0, 200), at: p.created_at })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 50);
  const rfc = (d) => new Date(String(d || '').replace(' ', 'T') + 'Z').toUTCString();
  const body = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${x(settings.site_name)}</title><link>${site}/</link><description>${x(settings.site_tagline)}</description><language>ko</language>${items.map(i => `<item><title>${x(i.t)}</title><link>${i.l}</link><guid>${i.l}</guid><description>${x(i.d)}</description><pubDate>${rfc(i.at)}</pubDate></item>`).join('')}</channel></rss>`;
  return new Response(body, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
}
