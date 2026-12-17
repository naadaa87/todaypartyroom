// /api/invite/* — 초대장 만들기·고치기·지우기, 참석 답장
import { api, HttpError } from '../../../lib/auth.js';
import { json, readBody } from '../../../lib/util.js';
import { one, run } from '../../../lib/db.js';
import { ipHash } from '../../../lib/agent.js';
import { cleanText } from '../../../lib/members.js';
import { currentUser } from '../../../lib/members.js';
import { INVITE_COVERS } from '../../../lib/media.js';
import { bump } from '../../../lib/kpi.js';

const token = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join(''); };
function fields(b) {
  const title = cleanText(b.title, 40); if (title.length < 2) throw new HttpError('초대장 제목을 2자 이상 적어 주세요.');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : '', time = /^\d{2}:\d{2}$/.test(b.time || '') ? b.time : '';
  let url = cleanText(b.place_url, 300); if (url && !/^https:\/\/[^\s<>"']+$/i.test(url)) throw new HttpError('장소 링크는 https:// 로 시작하는 주소만 넣을 수 있어요.');
  return { title, host_name: cleanText(b.host_name, 20), date, time, place: cleanText(b.place, 60), place_url: url, message: cleanText(b.message, 600), cover: INVITE_COVERS.some(c => c[0] === b.cover) ? b.cover : INVITE_COVERS[0][0], dress: cleanText(b.dress, 60), fee: cleanText(b.fee, 60), bring: cleanText(b.bring, 100), rsvp_on: b.rsvp_on === false || b.rsvp_on === '0' || b.rsvp_on === 0 ? 0 : 1 };
}
async function owned(db, id, key) {
  const inv = await one(db, `SELECT * FROM invites WHERE id = ? AND status = 'ok'`, [String(id || '')]);
  if (!inv) throw new HttpError('초대장을 찾을 수 없어요.', 404);
  if (key !== undefined && (!key || key !== inv.edit_key)) throw new HttpError('이 초대장을 고칠 수 있는 링크가 아니에요.', 403);
  return inv;
}

export const onRequest = api(async (context) => {
  const { request, env, params } = context; const db = env.DB, m = request.method;
  const parts = (params.path || []).filter(Boolean);
  const b = m === 'GET' ? {} : await readBody(request);
  if (m === 'POST' && !parts.length) {
    const f = fields(b), ip = await ipHash(env, request);
    const n = await one(db, `SELECT COUNT(*) AS n FROM invites WHERE ip_hash = ? AND created_at >= datetime('now', '-1 day')`, [ip]);
    if (n.n >= 10) throw new HttpError('하루에 만들 수 있는 초대장 수를 넘었어요. 내일 다시 만들어 주세요.', 429);
    const u = await currentUser(context);
    const id = token(8), key = token(18);
    await run(db, `INSERT INTO invites (id, edit_key, title, host_name, date, time, place, place_url, message, cover, dress, fee, bring, rsvp_on, ip_hash, user_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, key, f.title, f.host_name, f.date, f.time, f.place, f.place_url, f.message, f.cover, f.dress, f.fee, f.bring, f.rsvp_on, ip, u ? u.id : null]);
    context.waitUntil?.(bump(db, 'invite', f.cover));
    return json({ ok: true, id, key, url: `/i/${id}`, manage: `/i/${id}?k=${key}` });
  }
  const id = parts[0];
  if (m === 'PUT' && parts.length === 1) {
    const inv = await owned(db, id, b.k), f = fields(b);
    await run(db, `UPDATE invites SET title=?, host_name=?, date=?, time=?, place=?, place_url=?, message=?, cover=?, dress=?, fee=?, bring=?, rsvp_on=?, updated_at=datetime('now') WHERE id=?`, [f.title, f.host_name, f.date, f.time, f.place, f.place_url, f.message, f.cover, f.dress, f.fee, f.bring, f.rsvp_on, inv.id]);
    return json({ ok: true, url: `/i/${inv.id}?k=${inv.edit_key}` });
  }
  if (m === 'DELETE' && parts.length === 1) { const inv = await owned(db, id, b.k); await db.batch([db.prepare(`UPDATE invites SET status = 'deleted' WHERE id = ?`).bind(inv.id), db.prepare('DELETE FROM invite_rsvps WHERE invite_id = ?').bind(inv.id)]); return json({ ok: true }); }
  if (m === 'POST' && parts[1] === 'rsvp') {
    const inv = await owned(db, id);
    if (!inv.rsvp_on) throw new HttpError('이 초대장은 참석 답장을 받지 않아요.');
    const name = cleanText(b.name, 12); if (!name) throw new HttpError('이름을 적어 주세요.');
    const status = ['yes', 'no', 'maybe'].includes(b.status) ? b.status : 'yes';
    const guests = Math.max(1, Math.min(10, parseInt(b.guests, 10) || 1)), note = cleanText(b.note, 80);
    const tok = /^[a-z0-9]{12}$/.test(b.token || '') ? b.token : token(12);
    const ex = await one(db, 'SELECT id FROM invite_rsvps WHERE invite_id = ? AND token = ?', [inv.id, tok]);
    if (ex) await run(db, 'UPDATE invite_rsvps SET name = ?, status = ?, guests = ?, note = ? WHERE id = ?', [name, status, guests, note, ex.id]);
    else {
      const n = await one(db, 'SELECT COUNT(*) AS n FROM invite_rsvps WHERE invite_id = ?', [inv.id]);
      if (n.n >= 200) throw new HttpError('답장을 더 받을 수 없어요.');
      await run(db, 'INSERT INTO invite_rsvps (invite_id, name, status, guests, note, token) VALUES (?,?,?,?,?,?)', [inv.id, name, status, guests, note, tok]);
    }
    return json({ ok: true, token: tok });
  }
  if (m === 'DELETE' && parts[1] === 'rsvp' && parts[2]) { const inv = await owned(db, id, b.k); await run(db, 'DELETE FROM invite_rsvps WHERE invite_id = ? AND id = ?', [inv.id, Number(parts[2]) || 0]); return json({ ok: true }); }
  throw new HttpError('지원하지 않는 요청이에요.', 404);
});
