// 호스트 응대함: 예약 신청·문의·리뷰를 한곳에서 확인하고 답합니다.
// GET /api/host/inbox            → 목록 + 미처리 건수
// POST /api/host/inbox           → { kind: 'request'|'inquiry'|'review', id, action?, reply? }
import { api, requireHost, HttpError } from '../../../lib/auth.js';
import { all, one, run } from '../../../lib/db.js';
import { json, readBody, toInt } from '../../../lib/util.js';
import { hostGroupCount } from '../../../lib/group.js';
import { notify, cleanText } from '../../../lib/members.js';

export async function inboxCounts(db, hostId) {
  const grp = await hostGroupCount(db, hostId);
  const r = await one(db, `SELECT
    (SELECT COUNT(*) FROM booking_requests b JOIN spaces s ON s.id = b.space_id WHERE s.host_id = ?1 AND b.status = 'new') AS req,
    (SELECT COUNT(*) FROM inquiries q JOIN spaces s ON s.id = q.space_id WHERE s.host_id = ?1 AND q.status = 'ok' AND (q.answer IS NULL OR q.answer = '')) AS inq,
    (SELECT COUNT(*) FROM reviews v JOIN spaces s ON s.id = v.space_id WHERE s.host_id = ?1 AND v.status = 'visible' AND v.user_id IS NOT NULL AND (v.reply IS NULL OR v.reply = '')) AS rev`, [hostId]);
  return { req: r.req || 0, inq: r.inq || 0, rev: r.rev || 0, grp, total: grp + (r.req || 0) + (r.inq || 0) + (r.rev || 0) };
}

export const onRequestGet = api(async (context) => {
  const host = await requireHost(context);
  const db = context.env.DB;
  const [requests, inquiries, reviews, counts] = await Promise.all([
    all(db, `SELECT b.id, b.space_id, s.name AS space_name, b.name, b.phone, b.date, b.slot_name, b.people, b.message, b.detail_json, b.status, b.host_reply, b.replied_at, b.created_at, (b.user_id IS NOT NULL) AS member
      FROM booking_requests b JOIN spaces s ON s.id = b.space_id WHERE s.host_id = ? ORDER BY (b.status = 'new') DESC, b.id DESC LIMIT 150`, [host.id]),
    all(db, `SELECT q.id, q.space_id, s.name AS space_name, s.slug, q.body, q.secret, q.answer, q.answered_at, q.created_at, u.nickname
      FROM inquiries q JOIN spaces s ON s.id = q.space_id JOIN users u ON u.id = q.user_id WHERE s.host_id = ? AND q.status = 'ok' ORDER BY (q.answer IS NULL OR q.answer = '') DESC, q.id DESC LIMIT 150`, [host.id]),
    all(db, `SELECT v.id, v.space_id, s.name AS space_name, s.slug, v.rating, v.body, v.photos_json, v.link_url, v.reply, v.replied_at, v.created_at, u.nickname
      FROM reviews v JOIN spaces s ON s.id = v.space_id LEFT JOIN users u ON u.id = v.user_id WHERE s.host_id = ? AND v.status = 'visible' ORDER BY (v.reply IS NULL OR v.reply = '') DESC, v.id DESC LIMIT 150`, [host.id]),
    inboxCounts(db, host.id),
  ]);
  return json({ ok: true, requests, inquiries, reviews, counts });
});

export const onRequestPost = api(async (context) => {
  const host = await requireHost(context);
  const db = context.env.DB;
  const b = await readBody(context.request);
  const id = toInt(b.id);
  const reply = cleanText(b.reply, 800);
  if (b.kind === 'request') {
    const r = await one(db, `SELECT b.*, s.name AS space_name FROM booking_requests b JOIN spaces s ON s.id = b.space_id WHERE b.id = ? AND s.host_id = ?`, [id, host.id]);
    if (!r) throw new HttpError('신청을 찾을 수 없습니다.', 404);
    const status = { accept: 'accepted', decline: 'declined', done: 'done', reopen: 'new' }[b.action];
    if (!status) throw new HttpError('처리 방법을 골라 주세요.');
    await run(db, `UPDATE booking_requests SET status = ?, host_reply = CASE WHEN ? != '' THEN ? ELSE host_reply END, replied_at = datetime('now') WHERE id = ?`, [status, reply, reply, id]);
    if (r.user_id && status !== 'new') await notify(db, r.user_id, 'request', `「${r.space_name}」 예약 신청에 호스트가 답했어요: ${{ accepted: '예약 가능', declined: '예약이 어려워요', done: '이용 완료' }[status]}`, '/me#req');
    return json({ ok: true, status });
  }
  if (b.kind === 'inquiry') {
    const q = await one(db, `SELECT q.*, s.name AS space_name, s.slug FROM inquiries q JOIN spaces s ON s.id = q.space_id WHERE q.id = ? AND s.host_id = ?`, [id, host.id]);
    if (!q) throw new HttpError('문의를 찾을 수 없습니다.', 404);
    if (reply.length < 2) throw new HttpError('답변을 적어 주세요.');
    await run(db, `UPDATE inquiries SET answer = ?, answered_at = datetime('now') WHERE id = ?`, [reply, id]);
    await notify(db, q.user_id, 'inquiry', `「${q.space_name}」 문의에 호스트가 답했어요.`, `/space/${q.slug}#qna`);
    return json({ ok: true });
  }
  if (b.kind === 'review') {
    const v = await one(db, `SELECT v.*, s.name AS space_name, s.slug FROM reviews v JOIN spaces s ON s.id = v.space_id WHERE v.id = ? AND s.host_id = ?`, [id, host.id]);
    if (!v) throw new HttpError('리뷰를 찾을 수 없습니다.', 404);
    if (reply.length < 2) throw new HttpError('답글을 적어 주세요.');
    await run(db, `UPDATE reviews SET reply = ?, replied_at = datetime('now') WHERE id = ?`, [reply, id]);
    if (v.user_id) await notify(db, v.user_id, 'review', `「${v.space_name}」 리뷰에 호스트가 답글을 남겼어요.`, `/space/${v.slug}#reviews`);
    return json({ ok: true });
  }
  throw new HttpError('알 수 없는 요청입니다.');
});
