// POST /api/group/:token — { action: 'pick', offer_id } | { action: 'close' }
import { api, HttpError } from '../../../lib/auth.js';
import { one, run } from '../../../lib/db.js';
import { json, readBody } from '../../../lib/util.js';
import { pickOffer } from '../../../lib/group.js';
export const onRequestPost = api(async (context) => {
  const db = context.env.DB, token = String(context.params.token);
  const r = /^[a-f0-9]{36}$/.test(token) ? await one(db, 'SELECT * FROM group_requests WHERE token = ?', [token]) : null;
  if (!r) throw new HttpError('문의를 찾을 수 없어요.', 404);
  const b = await readBody(context.request);
  if (b.action === 'pick') await pickOffer(db, r, b.offer_id);
  else if (b.action === 'close') await run(db, `UPDATE group_requests SET status = 'closed' WHERE id = ? AND status = 'open'`, [r.id]);
  else throw new HttpError('알 수 없는 요청입니다.');
  return json({ ok: true });
});
