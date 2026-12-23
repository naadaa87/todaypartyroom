// 단체 자리 한 번에 문의: 손님이 조건을 한 번 적으면, 같은 지역의 맞는 매장·파티룸 호스트가 제안을 보낸다.
// 손님 연락처는 손님이 고른 곳에만 전달한다.
import { all, one, run, insertId, getRegions, regionPath } from './db.js';
import { HttpError } from './auth.js';
import { rateLimit } from './agent.js';
import { cleanText, notify } from './members.js';
import { normalizePhone, isValidPhone, todayStr, addDays, toInt, toWon, parseJSON } from './util.js';
import { VENUES, venueType, NEEDS, PURPOSES } from './venues.js';

const tokenHex = () => [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join('');

export async function createGroup(db, b, user, ip) {
  if (String(b.website || '').trim()) throw new HttpError('접수하지 못했어요. 다시 시도해 주세요.');
  const regions = await getRegions(db);
  const region = regions.byId.get(toInt(b.region_id));
  if (!region) throw new HttpError('지역을 골라 주세요.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') || b.date < todayStr() || b.date > addDays(todayStr(), 180)) throw new HttpError('날짜를 확인해 주세요. 오늘부터 180일 안으로 고를 수 있어요.');
  const people = toInt(b.people, 0); if (people < 2 || people > 500) throw new HttpError('인원을 2명에서 500명 사이로 적어 주세요.');
  const types = [...new Set((Array.isArray(b.types) ? b.types : []).filter(x => VENUES[x]))]; if (!types.length) throw new HttpError('원하는 장소 종류를 하나 이상 골라 주세요.');
  const name = cleanText(b.name, 20), phone = normalizePhone(b.phone);
  if (name.length < 2) throw new HttpError('이름을 두 글자 이상 적어 주세요.');
  if (!isValidPhone(phone)) throw new HttpError('휴대폰 번호를 확인해 주세요.');
  if (!b.agree) throw new HttpError('개인정보 수집·이용에 동의해 주세요.');
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time || '') ? b.time : '';
  const needs = (Array.isArray(b.needs) ? b.needs : []).filter(x => NEEDS.includes(x));
  await rateLimit(db, `group:${ip}`, 5, 3600); // 입력 실수는 세지 않고 실제 접수만 센다
  const token = tokenHex();
  const id = await insertId(db, `INSERT INTO group_requests (token, user_id, region_id, date, time, people, types_json, needs_json, purpose, budget, message, name, phone, ip_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [token, user ? user.id : null, region.id, b.date, time, people, JSON.stringify(types), JSON.stringify(needs), PURPOSES.includes(b.purpose) ? b.purpose : '', Math.max(0, toWon(b.budget, 0)), cleanText(b.message, 500), name, phone, ip]);
  const r = await one(db, 'SELECT * FROM group_requests WHERE id = ?', [id]);
  const spaces = await matchSpaces(db, regions, r);
  const seen = new Set();
  for (const s of spaces) if (s.host_user_id && !seen.has(s.host_user_id)) { seen.add(s.host_user_id); await notify(db, s.host_user_id, 'request', `${region.name}에서 ${people}명 단체 문의가 들어왔어요. 제안을 보내 보세요.`, '/host/app#inbox/grp'); }
  return { token, matched: spaces.length };
}

/** 상권을 고르면 같은 구까지, 구를 고르면 그 구, 시·도를 고르면 전체에서 찾는다 */
function scopeId(regions, id) { const r = regions.byId.get(id); return r ? (r.level === 'area' ? r.parent_id : r.id) : 0; }
function inScope(regions, areaId, scope) { for (let c = regions.byId.get(areaId); c; c = c.parent_id ? regions.byId.get(c.parent_id) : null) if (c.id === scope) return true; return false; }
const fits = (regions, s, r) => s.capacity_max >= r.people && parseJSON(r.types_json, []).includes(venueType(s.venue_type)) && inScope(regions, s.region_id, scopeId(regions, r.region_id));

async function matchSpaces(db, regions, r) {
  const rows = await all(db, `SELECT s.id, s.region_id, s.capacity_max, s.venue_type, h.user_id AS host_user_id FROM spaces s JOIN hosts h ON h.id = s.host_id WHERE s.status = 'approved' AND s.host_id != 9001`);
  return rows.filter(s => fits(regions, s, r));
}
export const regionLabel = (regions, id) => { const r = regions.byId.get(id); return r ? regionPath(regions, r).map(x => x.name).join(' ') : ''; };
export function pubRequest(regions, r) {
  return { id: r.id, region: regionLabel(regions, r.region_id), date: r.date, time: r.time, people: r.people, types: parseJSON(r.types_json, []).map(x => VENUES[x] ? VENUES[x].name : x), needs: parseJSON(r.needs_json, []), purpose: r.purpose, budget: r.budget, message: r.message, status: r.status, created_at: r.created_at };
}

/** 호스트에게 보이는 문의: 연락처는 빼고, 보낼 수 있는 내 공간을 함께 준다 */
export async function hostGroups(db, hostId) {
  const spaces = await all(db, `SELECT id, name, region_id, capacity_max, venue_type FROM spaces WHERE host_id = ? AND status = 'approved'`, [hostId]);
  if (!spaces.length) return [];
  const regions = await getRegions(db);
  const [rows, offers] = await Promise.all([
    all(db, `SELECT * FROM group_requests WHERE status = 'open' AND date >= ? ORDER BY id DESC LIMIT 300`, [todayStr()]),
    all(db, `SELECT o.* FROM group_offers o JOIN spaces s ON s.id = o.space_id WHERE s.host_id = ?`, [hostId]),
  ]);
  return rows.map(r => ({ ...pubRequest(regions, r), spaces: spaces.filter(s => fits(regions, s, r)).map(s => ({ id: s.id, name: s.name })), offers: offers.filter(o => o.request_id === r.id).map(o => ({ space_id: o.space_id, price: o.price, message: o.message })) })).filter(r => r.spaces.length);
}
export async function hostGroupCount(db, hostId) { try { return (await hostGroups(db, hostId)).filter(r => !r.offers.length).length; } catch { return 0; } }

export async function sendOffer(db, host, b) {
  const r = await one(db, `SELECT * FROM group_requests WHERE id = ? AND status = 'open'`, [toInt(b.id)]);
  if (!r) throw new HttpError('이미 마감된 문의예요.', 404);
  const s = await one(db, `SELECT * FROM spaces WHERE id = ? AND host_id = ? AND status = 'approved'`, [toInt(b.space_id), host.id]);
  if (!s || !fits(await getRegions(db), s, r)) throw new HttpError('제안을 보낼 공간을 다시 골라 주세요.');
  const message = cleanText(b.message, 600), price = cleanText(b.price, 60);
  if (message.length < 5) throw new HttpError('가능한 자리와 조건을 조금 더 적어 주세요.');
  await run(db, `INSERT INTO group_offers (request_id, space_id, price, message) VALUES (?,?,?,?) ON CONFLICT(request_id, space_id) DO UPDATE SET price = excluded.price, message = excluded.message`, [r.id, s.id, price, message]);
  if (r.user_id) await notify(db, r.user_id, 'request', `「${s.name}」에서 단체 문의에 제안을 보냈어요.`, `/dining/r/${r.token}`);
}

/** 손님이 한 곳을 고르면 그 공간의 예약 신청으로 연락처를 넘긴다 */
export async function pickOffer(db, r, offerId) {
  if (r.status !== 'open') throw new HttpError('이미 마감된 문의예요.');
  const o = await one(db, `SELECT o.*, s.name AS space_name, h.user_id AS host_user_id FROM group_offers o JOIN spaces s ON s.id = o.space_id JOIN hosts h ON h.id = s.host_id WHERE o.id = ? AND o.request_id = ? AND s.status = 'approved'`, [toInt(offerId), r.id]);
  if (!o) throw new HttpError('제안을 찾을 수 없어요.', 404);
  const upd = await run(db, `UPDATE group_requests SET status = 'picked', picked_offer = ? WHERE id = ? AND status = 'open'`, [o.id, r.id]);
  if (upd && upd.meta && upd.meta.changes === 0) throw new HttpError('이미 마감된 문의예요.');
  await run(db, `UPDATE group_offers SET status = 'picked' WHERE id = ?`, [o.id]);
  const detail = { time: r.time, purpose: r.purpose, budget: r.budget, needs: parseJSON(r.needs_json, []) };
  await run(db, `INSERT INTO booking_requests (space_id, user_id, name, phone, date, slot_name, people, message, detail_json) VALUES (?,?,?,?,?,?,?,?,?)`,
    [o.space_id, r.user_id, r.name, r.phone, r.date, r.time || '시간 협의', r.people, `[단체 문의에서 이 제안을 골랐어요] 보낸 제안: ${[o.price, o.message].filter(Boolean).join(' · ')}`.slice(0, 500) + (r.message ? `\n손님 요청: ${r.message}` : ''), JSON.stringify(detail)]);
  if (o.host_user_id) await notify(db, o.host_user_id, 'request', `보내신 제안이 선택됐어요: 「${o.space_name}」 ${r.date} ${r.people}명`, '/host/app#inbox/req');
}

/** 모임 날짜가 90일 지난 문의는 연락처까지 함께 지운다 */
export async function purgeGroups(db) {
  const old = addDays(todayStr(), -90);
  await run(db, 'DELETE FROM group_offers WHERE request_id IN (SELECT id FROM group_requests WHERE date < ?)', [old]);
  await run(db, 'DELETE FROM group_requests WHERE date < ?', [old]);
}
