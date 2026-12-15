// 호스트 AI 연결 키로 쓰는 도구 — 호스트센터와 같은 처리 코드를 그대로 씁니다(검증·알림·자동 특가 연동 포함).
import { signSession, COOKIE_HOST, HttpError } from './auth.js';
import { all } from './db.js';
import { todayStr, addDays, toInt } from './util.js';
import { inboxCounts, onRequestGet as inboxGet, onRequestPost as inboxPost } from '../functions/api/host/inbox.js';
import { onRequestGet as vacGet, onRequestPut as vacPut } from '../functions/api/host/spaces/[id]/vacancies.js';
import { onRequestGet as dealsGet, onRequestPost as dealsPost } from '../functions/api/host/spaces/[id]/deals.js';
import { onRequestGet as statsGet } from '../functions/api/host/spaces/[id]/stats.js';

async function asHost(env, hostId, handler, { method = 'GET', path = '/', params = {}, body = null } = {}) {
  const token = await signSession(env, { t: 'host', id: hostId }, 1);
  const request = new Request('https://agent.internal' + path, { method, headers: { cookie: `${COOKIE_HOST}=${token}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const waits = [];
  const res = await handler({ env, request, params, waitUntil: p => waits.push(p), next: async () => new Response('', { status: 404 }) });
  let d = {}; try { d = await res.json(); } catch { }
  if (waits.length) await Promise.allSettled(waits);
  if (!res.ok || d.ok === false) throw new HttpError(d.error || '처리하지 못했습니다.', res.status >= 400 ? res.status : 400);
  return d;
}
async function ownedSpaceId(env, hostId, spaceId) {
  const rows = await all(env.DB, 'SELECT id FROM spaces WHERE host_id = ?', [hostId]);
  const ids = rows.map(r => r.id);
  const id = toInt(spaceId, 0) || (ids.length === 1 ? ids[0] : 0);
  if (!id) throw new HttpError(ids.length ? `space_id 를 지정해 주세요. 내 공간: ${ids.join(', ')}` : '등록된 공간이 없습니다.');
  if (!ids.includes(id)) throw new HttpError('내 공간이 아닙니다.', 403);
  return id;
}

export async function mySpaces(env, site, hostId) {
  const db = env.DB;
  const [spaces, slots, counts] = await Promise.all([
    all(db, 'SELECT id, slug, name, status, review_note, capacity_std, capacity_max, address, booking_url, booking_tel, booking_kakao, updated_at FROM spaces WHERE host_id = ? ORDER BY id', [hostId]),
    all(db, 'SELECT sl.id, sl.space_id, sl.name, sl.start_time, sl.end_time, sl.price_weekday, sl.price_weekend FROM slots sl JOIN spaces s ON s.id = sl.space_id WHERE s.host_id = ? AND sl.active = 1 ORDER BY sl.sort, sl.id', [hostId]),
    inboxCounts(db, hostId),
  ]);
  const ST = { draft: '초안', pending: '검수 대기', revision: '보완 요청', approved: '공개 중', rejected: '반려', hidden: '비공개' };
  return {
    inbox_open: counts,
    spaces: spaces.map(s => ({ id: s.id, name: s.name, status: s.status, status_label: ST[s.status] || s.status, review_note: s.status === 'revision' || s.status === 'rejected' ? s.review_note : '', url: s.status === 'approved' ? `${site}/space/${s.slug}` : '', capacity: { standard: s.capacity_std, max: s.capacity_max }, slots: slots.filter(x => x.space_id === s.id).map(x => ({ id: x.id, name: x.name, time: `${x.start_time}~${x.end_time}`, weekday: x.price_weekday, weekend: x.price_weekend })) })),
    host_center: `${site}/host/app`,
  };
}

export async function getInbox(env, hostId, input = {}) {
  const d = await asHost(env, hostId, inboxGet, { path: '/api/host/inbox' });
  const open = input.only_open !== false;
  const req = d.requests.filter(r => !open || r.status === 'new').slice(0, 30).map(r => ({ id: r.id, space: r.space_name, name: r.name, phone: r.phone, date: r.date, slot: r.slot_name, people: r.people, message: r.message, status: r.status, received_at: r.created_at }));
  const inq = d.inquiries.filter(q => !open || !q.answer).slice(0, 30).map(q => ({ id: q.id, space: q.space_name, from: q.nickname, question: q.body, answer: q.answer || '', secret: !!q.secret, received_at: q.created_at }));
  const rev = d.reviews.filter(v => !open || !v.reply).slice(0, 30).map(v => ({ id: v.id, space: v.space_name, from: v.nickname || '', rating: v.rating, text: v.body, reply: v.reply || '', received_at: v.created_at }));
  return { counts: d.counts, booking_requests: req, inquiries: inq, reviews: rev, note: '손님 연락처는 예약 응대 목적으로만 쓰세요.' };
}
export async function replyRequest(env, hostId, input) {
  const action = { accept: 'accept', decline: 'decline', done: 'done', '가능': 'accept', '불가': 'decline' }[input.action];
  if (!action) throw new HttpError('action 은 accept(예약 가능) · decline(어려움) · done(이용 완료) 중 하나입니다.');
  return asHost(env, hostId, inboxPost, { method: 'POST', path: '/api/host/inbox', body: { kind: 'request', id: toInt(input.request_id), action, reply: input.message || '' } });
}
export async function answerInquiry(env, hostId, input) {
  return asHost(env, hostId, inboxPost, { method: 'POST', path: '/api/host/inbox', body: { kind: 'inquiry', id: toInt(input.inquiry_id), reply: input.answer || '' } });
}
export async function replyReview(env, hostId, input) {
  return asHost(env, hostId, inboxPost, { method: 'POST', path: '/api/host/inbox', body: { kind: 'review', id: toInt(input.review_id), reply: input.reply || '' } });
}
export async function getVacancies(env, hostId, input = {}) {
  const id = await ownedSpaceId(env, hostId, input.space_id);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(input.from || '') ? input.from : todayStr();
  const to = /^\d{4}-\d{2}-\d{2}$/.test(input.to || '') ? input.to : addDays(from, 13);
  const d = await asHost(env, hostId, vacGet, { path: `/api/host/spaces/${id}/vacancies?from=${from}&to=${to}`, params: { id: String(id) } });
  return { space_id: id, from: d.from, to: d.to, marked: d.vacancies, weekly_pattern: d.pattern, paused_until: d.paused_until, legend: { vacant: '비어 있음(특가 대상)', booked: '예약됨', closed: '휴무' } };
}
export async function setVacancy(env, hostId, input = {}) {
  const id = await ownedSpaceId(env, hostId, input.space_id);
  const items = (Array.isArray(input.items) ? input.items : []).slice(0, 200).map(x => ({ slot_id: toInt(x.slot_id), date: String(x.date || ''), status: String(x.status || '') }));
  if (!items.length) throw new HttpError('items 에 {slot_id, date, status} 를 1개 이상 넣어 주세요. status: vacant | booked | closed | clear');
  const d = await asHost(env, hostId, vacPut, { method: 'PUT', path: `/api/host/spaces/${id}/vacancies`, params: { id: String(id) }, body: { items } });
  return { space_id: id, updated: d.updated, note: d.updated < items.length ? '지난 날짜이거나 내 공간의 슬롯이 아닌 칸은 건너뛰었습니다.' : '반영했습니다. 비어 있음으로 바꾼 칸은 자동 할인 조건에 맞으면 곧 특가로 열립니다.' };
}
export async function listMyDeals(env, hostId, input = {}) {
  const id = await ownedSpaceId(env, hostId, input.space_id);
  const d = await asHost(env, hostId, dealsGet, { path: `/api/host/spaces/${id}/deals`, params: { id: String(id) } });
  return { space_id: id, manual: d.deals.slice(0, 30).map(x => ({ id: x.id, type: x.type, title: x.title, status: x.status, starts_at: x.starts_at, ends_at: x.ends_at, discount: `${x.discount_mode} ${x.discount_value}`, claims: x.claim_n, targets: x.targets })), auto: d.auto };
}
export async function createDeal(env, hostId, input = {}) {
  const id = await ownedSpaceId(env, hostId, input.space_id);
  const body = { ...input }; delete body.space_id;
  const d = await asHost(env, hostId, dealsPost, { method: 'POST', path: `/api/host/spaces/${id}/deals`, params: { id: String(id) }, body });
  const { ok, ...rest } = d;
  return { space_id: id, ...rest, note: '특가를 게시했습니다. 공간 화면과 특가 목록에 바로 보입니다.' };
}
export async function getStats(env, hostId, input = {}) {
  const id = await ownedSpaceId(env, hostId, input.space_id);
  const d = await asHost(env, hostId, statsGet, { path: `/api/host/spaces/${id}/stats`, params: { id: String(id) } });
  delete d.ok;
  return { space_id: id, period: '최근 30일', ...d };
}
