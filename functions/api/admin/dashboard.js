// GET /api/admin/dashboard — KPI
import { api, requireAdmin } from '../../../lib/auth.js';
import { all, one } from '../../../lib/db.js';
import { json, todayStr } from '../../../lib/util.js';
export const onRequestGet = api(async (context) => {
  await requireAdmin(context);
  const db = context.env.DB; const today = todayStr();
  const [spaces, hosts, deals, claims, subs, reports, events, pending, recent] = await Promise.all([
    all(db, `SELECT status, subscription_status, COUNT(*) AS n FROM spaces GROUP BY status, subscription_status`),
    one(db, `SELECT COUNT(*) AS n, SUM(CASE WHEN created_at >= datetime('now','-30 day') THEN 1 ELSE 0 END) AS new30 FROM hosts`),
    all(db, `SELECT type, origin, status, COUNT(*) AS n FROM deals WHERE created_at >= datetime('now','-30 day') GROUP BY type, origin, status`),
    one(db, `SELECT COUNT(*) AS n, SUM(CASE WHEN status='used' THEN 1 ELSE 0 END) AS used FROM claims WHERE issued_at >= datetime('now','-30 day')`),
    one(db, `SELECT COUNT(*) AS n FROM alert_subs WHERE active = 1`),
    one(db, `SELECT COUNT(*) AS n FROM reports WHERE status = 'open'`),
    all(db, `SELECT type, COUNT(*) AS n FROM event_log WHERE created_at >= datetime('now','-30 day') GROUP BY type`),
    one(db, `SELECT COUNT(*) AS n FROM spaces WHERE status = 'pending'`),
    all(db, `SELECT substr(created_at,1,10) AS day, COUNT(*) AS n FROM event_log WHERE type='click_channel' AND created_at >= datetime('now','-14 day') GROUP BY day ORDER BY day`),
  ]);
  const [v2, kp] = await Promise.all([
    one(db, `SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM users WHERE created_at >= datetime('now','-7 day')) AS users7,
      (SELECT COUNT(*) FROM posts WHERE status = 'ok') AS posts, (SELECT COUNT(*) FROM booking_requests WHERE status = 'new') AS req_new,
      (SELECT COUNT(*) FROM booking_requests WHERE created_at >= datetime('now','-7 day')) AS req7,
      (SELECT COUNT(*) FROM inquiries WHERE status = 'ok' AND (answer IS NULL OR answer = '')) AS inq_open,
      (SELECT COUNT(*) FROM flags WHERE status = 'open') AS flags_open,
      (SELECT COUNT(*) FROM host_applications WHERE status IN ('new','reviewing')) AS apps_open,
      (SELECT COUNT(*) FROM partnership_inquiries WHERE status = 'new') AS ptn_open`),
    all(db, `SELECT day, metric, n FROM kpi_daily WHERE day >= date(?, '-13 day') AND k = '' AND metric IN ('uv','pv')`, [today]),
  ]);
  const resets = await one(db, `SELECT COUNT(*) AS n FROM hosts WHERE reset_requested_at IS NOT NULL`).catch(() => ({ n: 0 }));
  const sup = await one(db, `SELECT COUNT(*) AS n FROM support_tickets WHERE status = 'new'`).catch(() => ({ n: 0 }));
  const grp = await one(db, `SELECT COUNT(*) AS n FROM group_requests WHERE status = 'open' AND date >= date('now', '+9 hours')`).catch(() => ({ n: 0 }));
  return json({ ok: true, support_new: sup ? sup.n : 0, group_open: grp ? grp.n : 0, resets: resets ? resets.n : 0, spaces, hosts, deals, claims, subs: subs.n, reports_open: reports.n, events: Object.fromEntries(events.map(e => [e.type, e.n])), pending: pending.n, recent, v2, visits: kp, today });
});
