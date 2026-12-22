// GET /api/admin/support?status=new|answered|closed|all&q= — 1:1 문의함
import { api, requireAdmin } from '../../../lib/auth.js';
import { all, one } from '../../../lib/db.js';
import { json } from '../../../lib/util.js';
import { CAT_NAME, ST_NAME } from '../../../lib/support.js';
export const onRequestGet = api(async (context) => {
  await requireAdmin(context);
  const db = context.env.DB;
  const u = new URL(context.request.url);
  const st = ['new', 'answered', 'closed', 'all'].includes(u.searchParams.get('status')) ? u.searchParams.get('status') : 'new';
  const q = String(u.searchParams.get('q') || '').trim().slice(0, 60);
  const where = [], params = [];
  if (st !== 'all') { where.push('t.status = ?'); params.push(st); }
  if (q) { const k = `%${q.replace(/[%_]/g, '')}%`; where.push('(t.code LIKE ? OR t.email LIKE ? OR t.name LIKE ? OR t.phone LIKE ? OR t.subject LIKE ? OR t.space_ref LIKE ?)'); params.push(k, k, k, k, k, k); }
  const rows = await all(db, `SELECT t.id, t.code, t.category, t.subject, t.name, t.email, t.phone, t.host_id, t.user_id, t.space_ref, t.status, t.created_at, t.updated_at, h.name AS host_name,
    (SELECT body FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_body,
    (SELECT author FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_author,
    (SELECT COUNT(*) FROM support_messages m WHERE m.ticket_id = t.id) AS msg_n
    FROM support_tickets t LEFT JOIN hosts h ON h.id = t.host_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${st === 'new' ? 't.updated_at ASC' : 't.updated_at DESC'}, t.id DESC LIMIT 200`, params);
  const c = await one(db, `SELECT SUM(status = 'new') AS new, SUM(status = 'answered') AS answered, SUM(status = 'closed') AS closed, COUNT(*) AS total FROM support_tickets`);
  return json({ ok: true, status: st, counts: { new: c.new || 0, answered: c.answered || 0, closed: c.closed || 0, all: c.total || 0 }, tickets: rows.map(r => ({ ...r, category_name: CAT_NAME[r.category] || '기타', status_name: ST_NAME[r.status] || r.status, last_body: String(r.last_body || '').slice(0, 140) })) });
});
