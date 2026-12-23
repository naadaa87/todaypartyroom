// POST /api/group — 단체 자리 한 번에 문의
import { api } from '../../../lib/auth.js';
import { currentUser } from '../../../lib/members.js';
import { json, readBody } from '../../../lib/util.js';
import { rateLimit, ipHash } from '../../../lib/agent.js';
import { createGroup } from '../../../lib/group.js';
export const onRequestPost = api(async (context) => {
  const db = context.env.DB, ip = await ipHash(context.env, context.request);
  await rateLimit(db, `group:${ip}`, 5, 3600);
  const r = await createGroup(db, await readBody(context.request), await currentUser(context), ip);
  return json({ ok: true, url: `/dining/r/${r.token}`, matched: r.matched });
});
