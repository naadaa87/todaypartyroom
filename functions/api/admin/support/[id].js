// GET /api/admin/support/:id — 문의 한 건 / POST — 답변, 종료, 다시 열기, 메모, 삭제
import { api, requireAdmin, HttpError } from '../../../../lib/auth.js';
import { all, one, run, getSettings } from '../../../../lib/db.js';
import { json, readBody, toInt } from '../../../../lib/util.js';
import { cleanText, notify } from '../../../../lib/members.js';
import { canonicalSite } from '../../../../lib/seo.js';
import { CAT_NAME, ST_NAME, ticketMessages, ticketUrl } from '../../../../lib/support.js';

async function load(db, id) {
  const t = await one(db, 'SELECT * FROM support_tickets WHERE id = ?', [id]);
  if (!t) throw new HttpError('문의를 찾을 수 없습니다.', 404);
  return t;
}
function share(site, siteName, t) {
  const url = ticketUrl(site, t);
  const text = `[${siteName}] ${t.name ? t.name + '님, ' : ''}남겨 주신 문의(${t.code})에 답변을 드렸어요. 아래 링크에서 확인해 주세요.\n${url}`;
  return { url, text, phone: t.phone || '', email: t.email || '', subject: `[${siteName}] 문의(${t.code}) 답변 안내` };
}

export const onRequestGet = api(async (context) => {
  await requireAdmin(context);
  const { env, request } = context; const db = env.DB;
  const t = await load(db, toInt(context.params.id));
  const settings = await getSettings(db); const site = canonicalSite(env, request, settings);
  const [messages, host, user, others] = await Promise.all([
    ticketMessages(db, t.id),
    t.host_id ? one(db, 'SELECT id, name, email, phone, status, created_at FROM hosts WHERE id = ?', [t.host_id]) : null,
    t.user_id ? one(db, 'SELECT id, nickname, email FROM users WHERE id = ?', [t.user_id]) : null,
    all(db, 'SELECT id, code, subject, status, created_at FROM support_tickets WHERE email = ? AND id != ? ORDER BY id DESC LIMIT 10', [t.email, t.id]),
  ]);
  const spaces = host ? await all(db, 'SELECT id, name, status FROM spaces WHERE host_id = ? ORDER BY id', [host.id]) : [];
  return json({ ok: true, ticket: { ...t, token: undefined, category_name: CAT_NAME[t.category] || '기타', status_name: ST_NAME[t.status] || t.status }, messages, host, spaces, user, others: others.map(o => ({ ...o, status_name: ST_NAME[o.status] || o.status })), share: share(site, settings.site_name, t) });
});

export const onRequestPost = api(async (context) => {
  await requireAdmin(context);
  const { env, request } = context; const db = env.DB;
  const t = await load(db, toInt(context.params.id));
  const b = await readBody(request);
  if (b.action === 'reply') {
    const body = cleanText(b.body, 4000);
    if (body.length < 2) throw new HttpError('답변을 적어 주세요.');
    await run(db, `INSERT INTO support_messages (ticket_id, author, body) VALUES (?, 'admin', ?)`, [t.id, body]);
    await run(db, `UPDATE support_tickets SET status = ?, last_admin_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`, [b.close ? 'closed' : 'answered', t.id]);
    if (t.user_id) await notify(db, t.user_id, 'support', `1:1 문의(${t.code})에 운영팀 답변이 도착했어요.`, `/contact/t/${t.token}`);
    const settings = await getSettings(db);
    return json({ ok: true, share: share(canonicalSite(env, request, settings), settings.site_name, t) });
  }
  if (b.action === 'close' || b.action === 'reopen') {
    await run(db, `UPDATE support_tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`, [b.action === 'close' ? 'closed' : 'new', t.id]);
    return json({ ok: true });
  }
  if (b.action === 'note') {
    await run(db, 'UPDATE support_tickets SET admin_note = ? WHERE id = ?', [cleanText(b.note, 1000), t.id]);
    return json({ ok: true });
  }
  if (b.action === 'delete') {
    await run(db, 'DELETE FROM support_messages WHERE ticket_id = ?', [t.id]);
    await run(db, 'DELETE FROM support_tickets WHERE id = ?', [t.id]);
    return json({ ok: true });
  }
  throw new HttpError('알 수 없는 요청입니다.');
});
