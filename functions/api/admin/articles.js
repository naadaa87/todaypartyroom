import { api, requireAdmin } from '../../../lib/auth.js';
import { all, one, insertId } from '../../../lib/db.js';
import { json, err, readBody, slugify, toInt } from '../../../lib/util.js';
import { getSettings } from '../../../lib/db.js';
import { canonicalSite, indexNow } from '../../../lib/seo.js';
/** 'Q. 질문 / A. 답' 줄 묶음을 [{q,a}] 로 */
export function parseFaq(text) {
  const out = []; let cur = null;
  for (const line of String(text || '').split('\n').map(l => l.trim()).filter(Boolean)) {
    const q = line.match(/^Q[.:]\s*(.+)$/i), a = line.match(/^A[.:]\s*(.+)$/i);
    if (q) { cur = { q: q[1].slice(0, 200), a: '' }; out.push(cur); }
    else if (cur) cur.a = (cur.a ? cur.a + ' ' : '') + (a ? a[1] : line);
  }
  return out.filter(f => f.q && f.a).slice(0, 12).map(f => ({ q: f.q, a: f.a.slice(0, 800) }));
}
export const onRequestGet = api(async (context) => { await requireAdmin(context); return json({ ok: true, articles: await all(context.env.DB, 'SELECT id, slug, title, summary, category, region_id, published, updated_at FROM articles ORDER BY updated_at DESC LIMIT 300') }); });
export const onRequestPost = api(async (context) => {
  await requireAdmin(context); const b = await readBody(context.request);
  const title = String(b.title || '').trim(); if (title.length < 2) return err('제목을 입력하세요.');
  let slug = slugify(b.slug || '');
  if (!slug) slug = `post-${Date.now().toString(36)}`;
  let n = 1, base = slug; while (await one(context.env.DB, 'SELECT id FROM articles WHERE slug = ?', [slug])) { n += 1; slug = `${base}-${n}`; }
  const id = await insertId(context.env.DB, 'INSERT INTO articles (slug, title, summary, body, category, region_id, published, faq_json) VALUES (?,?,?,?,?,?,?,?)', [slug, title, String(b.summary || '').slice(0, 300), String(b.body || '').slice(0, 50000), String(b.category || 'guide').slice(0, 20), toInt(b.region_id, 0) || null, b.published ? 1 : 0, JSON.stringify(parseFaq(b.faq_text))]);
  if (b.published) { const settings = await getSettings(context.env.DB); context.waitUntil(indexNow(context.env, settings, canonicalSite(context.env, context.request, settings), [`/magazine/${slug}`, '/magazine'])); }
  return json({ ok: true, id, slug });
});
