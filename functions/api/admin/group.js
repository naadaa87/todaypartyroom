// GET /api/admin/group — 단체 문의 전체 / POST { id, action: close|reopen|delete }
import { api, requireAdmin, HttpError } from '../../../lib/auth.js';
import { all, run, getRegions, getSettings } from '../../../lib/db.js';
import { json, readBody, toInt } from '../../../lib/util.js';
import { canonicalSite } from '../../../lib/seo.js';
import { pubRequest } from '../../../lib/group.js';
export const onRequestGet = api(async (context) => {
  await requireAdmin(context);
  const db = context.env.DB, regions = await getRegions(db), site = canonicalSite(context.env, context.request, await getSettings(db));
  const [rows, offers] = await Promise.all([all(db, 'SELECT * FROM group_requests ORDER BY id DESC LIMIT 200'), all(db, `SELECT o.*, s.name AS space_name, s.slug FROM group_offers o JOIN spaces s ON s.id = o.space_id ORDER BY o.id`)]);
  return json({ ok: true, requests: rows.map(r => ({ ...pubRequest(regions, r), name: r.name, phone: r.phone, url: `${site}/dining/r/${r.token}`, offers: offers.filter(o => o.request_id === r.id) })) });
});
export const onRequestPost = api(async (context) => {
  await requireAdmin(context); const db = context.env.DB, b = await readBody(context.request), id = toInt(b.id);
  if (b.action === 'delete') { await run(db, 'DELETE FROM group_offers WHERE request_id = ?', [id]); await run(db, 'DELETE FROM group_requests WHERE id = ?', [id]); }
  else if (b.action === 'close' || b.action === 'reopen') await run(db, 'UPDATE group_requests SET status = ? WHERE id = ?', [b.action === 'close' ? 'closed' : 'open', id]);
  else throw new HttpError('알 수 없는 요청입니다.');
  return json({ ok: true });
});
