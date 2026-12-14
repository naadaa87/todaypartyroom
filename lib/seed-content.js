// 가이드 글 기본 등록 — 글 묶음 버전이 바뀔 때만 새 글을 더합니다(이미 있는 글은 건드리지 않음).
import { ARTICLES, ARTICLES_VERSION } from './content-articles.js';

export async function applyContentSeed(db) {
  const cur = await db.prepare(`SELECT value FROM settings WHERE key = 'articles_version'`).first();
  if (cur && cur.value === ARTICLES_VERSION) return 0;
  const st = ARTICLES.map(a => db.prepare(`INSERT INTO articles (slug, title, summary, body, category, published, faq_json) VALUES (?,?,?,?,?,1,?) ON CONFLICT(slug) DO NOTHING`)
    .bind(a.slug, a.title, a.summary || '', a.body || '', a.category || 'guide', JSON.stringify(a.faq || [])));
  st.push(db.prepare(`INSERT INTO settings (key, value) VALUES ('articles_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(ARTICLES_VERSION));
  await db.batch(st);
  return ARTICLES.length;
}
