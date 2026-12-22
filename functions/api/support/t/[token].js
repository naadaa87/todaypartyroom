// GET /api/support/t/:token — 문의 내용과 답변 / POST — 이어서 묻기, 문의 종료
import { api, HttpError } from '../../../../lib/auth.js';
import { one, run } from '../../../../lib/db.js';
import { json, readBody } from '../../../../lib/util.js';
import { rateLimit, ipHash } from '../../../../lib/agent.js';
import { ticketMessages, publicTicket, userAction } from '../../../../lib/support.js';
async function load(db, token) {
  const t = /^[a-f0-9]{36}$/.test(token) ? await one(db, 'SELECT * FROM support_tickets WHERE token = ?', [token]) : null;
  if (!t) throw new HttpError('문의를 찾을 수 없어요. 링크를 다시 확인해 주세요.', 404);
  return t;
}
export const onRequestGet = api(async (context) => {
  const db = context.env.DB; const t = await load(db, String(context.params.token));
  const msgs = await ticketMessages(db, t.id);
  await run(db, `UPDATE support_tickets SET user_seen_at = datetime('now') WHERE id = ?`, [t.id]);
  return json({ ok: true, ticket: publicTicket(t, msgs) });
});
export const onRequestPost = api(async (context) => {
  const { env, request } = context;
  await rateLimit(env.DB, `support-msg:${await ipHash(env, request)}`, 20, 3600);
  const t = await load(env.DB, String(context.params.token));
  await userAction(env.DB, t, await readBody(request));
  return json({ ok: true });
});
