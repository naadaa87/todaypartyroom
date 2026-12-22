// POST /api/support — 1:1 문의 남기기 / GET — 로그인한 호스트·회원의 내 문의 목록
import { api, currentHost } from '../../../lib/auth.js';
import { currentUser } from '../../../lib/members.js';
import { json, readBody } from '../../../lib/util.js';
import { rateLimit, ipHash } from '../../../lib/agent.js';
import { createTicket, myTickets } from '../../../lib/support.js';

export const onRequestPost = api(async (context) => {
  const { env, request } = context;
  const ip = await ipHash(env, request);
  await rateLimit(env.DB, `support:${ip}`, 6, 3600);
  await rateLimit(env.DB, `support-day:${ip}`, 20, 86400);
  const b = await readBody(request);
  const [host, user] = await Promise.all([currentHost(context), currentUser(context)]);
  const t = await createTicket(env.DB, b, { host: host && !host.via ? host : null, user }, ip);
  return json({ ok: true, code: t.code, token: t.token, url: `/contact/t/${t.token}` });
});

export const onRequestGet = api(async (context) => {
  const [host, user] = await Promise.all([currentHost(context), currentUser(context)]);
  return json({ ok: true, tickets: await myTickets(context.env.DB, { host, user }) });
});
