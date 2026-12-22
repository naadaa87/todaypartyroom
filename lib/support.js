// 1:1 문의 — 테이블, 분류, 공통 처리
// 손님·호스트 누구나 플랫폼 안에서 문의를 남기고, 관리자 화면에서 답합니다.
// 메일 발송 수단이 없으므로 확인은 문의번호(+이메일) 또는 개인 링크로, 회원·호스트는 로그인 화면에서 바로 봅니다.
import { all, one, run, insertId } from './db.js';
import { randomCode, normalizePhone, isValidPhone } from './util.js';
import { HttpError } from './auth.js';
import { cleanText } from './members.js';

export const SUPPORT_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS support_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL, token TEXT UNIQUE NOT NULL,
    category TEXT DEFAULT 'other', subject TEXT DEFAULT '',
    name TEXT DEFAULT '', email TEXT DEFAULT '', phone TEXT DEFAULT '',
    host_id INTEGER, user_id INTEGER, space_ref TEXT DEFAULT '',
    status TEXT DEFAULT 'new', admin_note TEXT DEFAULT '', ip_hash TEXT DEFAULT '',
    user_seen_at TEXT, last_admin_at TEXT,
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_support_status ON support_tickets(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_support_host ON support_tickets(host_id)`,
  `CREATE INDEX IF NOT EXISTS idx_support_user ON support_tickets(user_id)`,
  `CREATE TABLE IF NOT EXISTS support_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL,
    author TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_support_msg ON support_messages(ticket_id, id)`,
];

// 회사 정보: 운영 DB에 예시 값이 그대로 있을 때만 바꿉니다(관리자가 직접 넣은 값은 건드리지 않음).
const COMPANY = [
  ['company_name', '주식회사 블랭크', ['(회사명을 입력하세요)']],
  ['company_info', '사업자등록번호 161-86-03494 | 대표 최시준 | 서울특별시 강남구 영동대로 602, 6층 제트71(삼성동, 삼성동 미켈란 107)', ['사업자등록번호 000-00-00000 | 대표 홍길동 | 서울특별시 ○○구 ○○로 00']],
  ['contact_email', 'spaceblank0100@gmail.com', ['hello@example.com']],
  ['privacy_officer', '최시준 (대표) · spaceblank0100@gmail.com', []],
  ['policy_date', '2026-12-22', []],
];
export const COMPANY_SETTINGS = COMPANY.map(([k, v, olds]) => [
  `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value
   WHERE settings.value IS NULL OR settings.value = ''${olds.map(() => ' OR settings.value = ?').join('')}`,
  [k, v, ...olds],
]);

// 분류: [키, 묶음, 이름]
export const CATS = [
  ['host_join', '호스트', '호스트 가입·로그인'],
  ['host_space', '호스트', '공간 등록·검수'],
  ['host_edit', '호스트', '사진·정보·요금 수정'],
  ['host_deal', '호스트', '공실·특가 설정'],
  ['guest_use', '이용', '파티룸 찾기·예약'],
  ['guest_deal', '이용', '특가 코드·할인'],
  ['account', '이용', '회원 계정'],
  ['partner', '기타', '제휴·제안'],
  ['other', '기타', '그 밖의 문의'],
];
export const CAT_NAME = Object.fromEntries(CATS.map(([k, , n]) => [k, n]));
export const ST_NAME = { new: '답변 대기', answered: '답변 완료', closed: '종료' };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const longToken = () => [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join('');
export const ticketUrl = (site, t) => `${site}/contact/t/${t.token}`;

/** 새 문의. who = { host, user } (로그인 상태면 자동 연결) */
export async function createTicket(db, b, who = {}, ipHash = '') {
  if (String(b.website || '').trim()) throw new HttpError('접수하지 못했어요. 다시 시도해 주세요.'); // 스팸 봇 함정 칸
  const category = CAT_NAME[b.category] ? b.category : 'other';
  const body = cleanText(b.body, 3000);
  if (body.length < 5) throw new HttpError('문의 내용을 조금 더 적어 주세요.');
  const host = who.host || null, user = who.user || null;
  const email = cleanText(b.email || (host && host.email) || (user && user.email) || '', 120).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError('답변을 확인할 이메일을 정확히 적어 주세요.');
  const phoneRaw = normalizePhone(b.phone || (host && host.phone) || '');
  if (phoneRaw && !isValidPhone(phoneRaw)) throw new HttpError('휴대폰 번호를 다시 확인해 주세요. 비워 두셔도 돼요.');
  if (!host && !user && !b.agree) throw new HttpError('개인정보 수집·이용에 동의해 주세요.');
  const name = cleanText(b.name || (host && host.name) || (user && user.nickname) || '', 40);
  const subject = cleanText(b.subject, 80) || body.split('\n')[0].slice(0, 40);
  const spaceRef = cleanText(b.space, 120);
  let code = '';
  for (let i = 0; i < 5; i++) { code = 'Q' + randomCode(7); if (!(await one(db, 'SELECT id FROM support_tickets WHERE code = ?', [code]))) break; }
  const token = longToken();
  const id = await insertId(db, `INSERT INTO support_tickets (code, token, category, subject, name, email, phone, host_id, user_id, space_ref, ip_hash, user_seen_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?, datetime('now'))`, [code, token, category, subject, name, email, phoneRaw, host ? host.id : null, user ? user.id : null, spaceRef, ipHash]);
  await run(db, `INSERT INTO support_messages (ticket_id, author, body) VALUES (?, 'user', ?)`, [id, body]);
  return { id, code, token };
}

export async function ticketMessages(db, id) {
  return await all(db, 'SELECT id, author, body, created_at FROM support_messages WHERE ticket_id = ? ORDER BY id', [id]);
}

/** 문의한 사람에게 보여 줄 모양 */
export function publicTicket(t, messages) {
  return { code: t.code, token: t.token, category: t.category, category_name: CAT_NAME[t.category] || '기타', subject: t.subject, status: t.status, status_name: ST_NAME[t.status] || t.status, space: t.space_ref, created_at: t.created_at, updated_at: t.updated_at, unread: !!(t.last_admin_at && (!t.user_seen_at || t.last_admin_at > t.user_seen_at)), messages: messages ? messages.map(m => ({ author: m.author, body: m.body, created_at: m.created_at })) : undefined };
}

/** 문의한 사람이 이어서 쓰기·종료 */
export async function userAction(db, t, b) {
  if (b.action === 'close') { await run(db, `UPDATE support_tickets SET status = 'closed', updated_at = datetime('now') WHERE id = ?`, [t.id]); return; }
  const body = cleanText(b.body, 2000);
  if (body.length < 2) throw new HttpError('내용을 적어 주세요.');
  const n = await one(db, `SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id = ? AND author = 'user' AND created_at > datetime('now', '-1 day')`, [t.id]);
  if (n && n.n >= 15) throw new HttpError('하루에 남길 수 있는 글 수를 넘었어요. 내일 다시 남겨 주세요.', 429);
  await run(db, `INSERT INTO support_messages (ticket_id, author, body) VALUES (?, 'user', ?)`, [t.id, body]);
  await run(db, `UPDATE support_tickets SET status = 'new', user_seen_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`, [t.id]);
}

/** 로그인한 호스트·회원의 문의 목록 */
export async function myTickets(db, { host, user }) {
  const cond = [], params = [];
  if (host) { cond.push('host_id = ?'); params.push(host.id); }
  if (user) { cond.push('user_id = ?'); params.push(user.id); }
  if (!cond.length) return [];
  const rows = await all(db, `SELECT * FROM support_tickets WHERE ${cond.join(' OR ')} ORDER BY updated_at DESC, id DESC LIMIT 50`, params);
  return rows.map(t => publicTicket(t));
}

export async function unreadCount(db, { host, user }) {
  const cond = [], params = [];
  if (host) { cond.push('host_id = ?'); params.push(host.id); }
  if (user) { cond.push('user_id = ?'); params.push(user.id); }
  if (!cond.length) return 0;
  const r = await one(db, `SELECT COUNT(*) AS n FROM support_tickets WHERE (${cond.join(' OR ')}) AND last_admin_at IS NOT NULL AND (user_seen_at IS NULL OR last_admin_at > user_seen_at)`, params);
  return r ? r.n : 0;
}
