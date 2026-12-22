// POST /api/support/lookup — 문의번호 + 이메일로 내 문의 찾기
import { api, HttpError } from '../../../lib/auth.js';
import { one } from '../../../lib/db.js';
import { json, readBody } from '../../../lib/util.js';
import { rateLimit, ipHash } from '../../../lib/agent.js';
export const onRequestPost = api(async (context) => {
  const { env, request } = context;
  await rateLimit(env.DB, `support-look:${await ipHash(env, request)}`, 10, 3600);
  const b = await readBody(request);
  const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const email = String(b.email || '').trim().toLowerCase();
  const t = code && email ? await one(env.DB, 'SELECT token FROM support_tickets WHERE code = ? AND email = ?', [code, email]) : null;
  if (!t) throw new HttpError('맞는 문의를 찾지 못했어요. 문의번호와 이메일을 다시 확인해 주세요.', 404);
  return json({ ok: true, url: `/contact/t/${t.token}` });
});
