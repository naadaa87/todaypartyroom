// 입점 신청으로 만든 호스트 계정 시작: GET ?token= 확인 / POST {token, password, agree} 비밀번호 정하고 로그인
import { api, hashPassword, sessionCookie, COOKIE_HOST, HttpError } from '../../../lib/auth.js';
import { one, run } from '../../../lib/db.js';
import { json, readBody } from '../../../lib/util.js';
import { sha256hex, rateLimit, clientIp } from '../../../lib/agent.js';

async function findHost(db, token) {
  if (!/^[a-f0-9]{40}$/.test(String(token || ''))) return null;
  return one(db, `SELECT id, email, name, last_login_at FROM hosts WHERE claim_token = ? AND claim_expires >= datetime('now') AND status = 'active'`, [await sha256hex(token)]);
}
const mask = (e) => { const [u, d] = String(e).split('@'); return (u.length <= 2 ? u[0] + '*' : u.slice(0, 2) + '*'.repeat(Math.min(6, u.length - 2))) + '@' + d; };

export const onRequestGet = api(async (context) => {
  await rateLimit(context.env.DB, `start:${clientIp(context.request)}`, 30, 600);
  const h = await findHost(context.env.DB, new URL(context.request.url).searchParams.get('token'));
  if (!h) throw new HttpError('링크가 만료되었거나 이미 사용되었습니다. 운영팀에 새 링크를 요청해 주세요.', 404);
  const sp = await one(context.env.DB, 'SELECT name FROM spaces WHERE host_id = ? ORDER BY id DESC LIMIT 1', [h.id]);
  return json({ ok: true, name: h.name, email: mask(h.email), space: sp ? sp.name : '', reset: !!h.last_login_at });
});
export const onRequestPost = api(async (context) => {
  const db = context.env.DB;
  await rateLimit(db, `start:${clientIp(context.request)}`, 30, 600);
  const b = await readBody(context.request);
  const h = await findHost(db, b.token);
  if (!h) throw new HttpError('링크가 만료되었거나 이미 사용되었습니다. 운영팀에 새 링크를 요청해 주세요.', 404);
  if (!b.password || String(b.password).length < 8) throw new HttpError('비밀번호는 8자 이상이어야 합니다.');
  if (!b.agree) throw new HttpError('이용약관과 개인정보처리방침에 동의해 주세요.');
  await run(db, `UPDATE hosts SET password_hash = ?, claim_token = NULL, claim_expires = NULL, reset_requested_at = NULL, last_login_at = datetime('now') WHERE id = ?`, [await hashPassword(String(b.password)), h.id]);
  return json({ ok: true, email: h.email }, 200, { 'set-cookie': await sessionCookie(context.env, COOKIE_HOST, { t: 'host', id: h.id }) });
});
