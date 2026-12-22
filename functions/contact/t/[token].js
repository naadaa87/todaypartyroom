// /contact/t/:token — 문의한 분만 보는 답변 화면 (검색 비노출)
import { pageCtx } from '../../../lib/page.js';
import { layout } from '../../../lib/html.js';
import { html, redirect } from '../../../lib/util.js';
import { one, run } from '../../../lib/db.js';
import { ticketMessages, publicTicket } from '../../../lib/support.js';
import { ticketBody } from '../../../lib/support-pages.js';
export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const token = String(context.params.token || '');
  const t = /^[a-f0-9]{36}$/.test(token) ? await one(p.db, 'SELECT * FROM support_tickets WHERE token = ?', [token]) : null;
  if (!t) return redirect('/contact#find');
  const msgs = await ticketMessages(p.db, t.id);
  await run(p.db, `UPDATE support_tickets SET user_seen_at = datetime('now') WHERE id = ?`, [t.id]);
  return html(layout({ settings: p.settings, regions: p.regions, region: p.region, site: p.site, title: `문의 ${t.code} — ${p.settings.site_name}`, noindex: true, body: ticketBody(publicTicket(t, msgs)) }), 200, { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' });
}
