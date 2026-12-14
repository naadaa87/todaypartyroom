// 회원 세션 · 활동 점수 · 등급 · 뱃지 · 알림
import { cookies, setCookie, clearCookie, todayStr, addDays, dayOfWeek } from './util.js';
import { readSession, signSession, HttpError } from './auth.js';
import { one, all, run } from './db.js';

export const COOKIE_USER = 'tpr_user';
export const COOKIE_USER_HINT = 'tpr_u'; // 화면에서 로그인 여부만 확인하는 표시용(값 없음)

/* ---------- 등급 ---------- */
export const LEVELS = [
  { lv: 1, name: '새싹 게스트', min: 0, icon: '🌱' },
  { lv: 2, name: '파티 입문', min: 100, icon: '🎈' },
  { lv: 3, name: '파티 피플', min: 300, icon: '🎉' },
  { lv: 4, name: '파티 플래너', min: 800, icon: '🗓️' },
  { lv: 5, name: '파티 마스터', min: 2000, icon: '🏅' },
  { lv: 6, name: '파티 레전드', min: 5000, icon: '🏆' },
  { lv: 7, name: '파티 히어로', min: 12000, icon: '👑' },
];
export function levelOf(exp) {
  const e = Number(exp || 0);
  let cur = LEVELS[0];
  for (const l of LEVELS) if (e >= l.min) cur = l;
  const next = LEVELS.find(l => l.lv === cur.lv + 1) || null;
  return { ...cur, next, toNext: next ? next.min - e : 0, pct: next ? Math.min(100, Math.round(((e - cur.min) / (next.min - cur.min)) * 100)) : 100 };
}

/* ---------- 점수 규칙: [점수, 하루 한도(회), 설명] ---------- */
export const POINT_RULES = {
  signup: [100, 1, '가입 축하'],
  attend: [10, 1, '출석 체크'],
  streak7: [30, 1, '7일 연속 출석'],
  streak30: [150, 1, '30일 연속 출석'],
  post: [10, 5, '게시글 작성'],
  wanted: [15, 2, '파티룸 구해요 작성'],
  comment: [3, 20, '댓글 작성'],
  review: [50, 3, '공간 리뷰 작성'],
  liked: [2, 30, '내 글이 공감을 받음'],
  best: [100, 0, '베스트 글 선정'],
  inquiry: [3, 5, '공간 문의'],
  request: [10, 3, '예약 신청'],
  claim: [10, 3, '특가 코드 받기'],
  host_space: [200, 0, '공간 등록(검수 통과)'],
  admin: [0, 0, '운영자 지급'],
};

export const BADGES = {
  welcome: ['👋', '첫 발걸음', '회원 가입'],
  first_post: ['✍️', '첫 글', '게시글 1개 작성'],
  writer10: ['📚', '이야기꾼', '게시글 10개 작성'],
  first_review: ['⭐', '첫 리뷰', '공간 리뷰 1개 작성'],
  reviewer5: ['🌟', '믿고 보는 리뷰어', '공간 리뷰 5개 작성'],
  helper: ['🤝', '해결사', '댓글 30개 작성'],
  popular: ['💖', '공감 수집가', '공감 30개 받음'],
  streak7: ['🔥', '일주일 개근', '7일 연속 출석'],
  streak30: ['🌋', '한 달 개근', '30일 연속 출석'],
  deal_hunter: ['🏷️', '특가 사냥꾼', '특가 코드 3번 받음'],
  planner: ['🗓️', '파티 기획자', '예약 신청 3번'],
  host: ['🏠', '호스트', '공간을 등록해 공개함'],
  best: ['🏆', '베스트 작성자', '베스트 글 선정'],
  early: ['🚀', '초기 멤버', '서비스 초기에 가입'],
};

/* ---------- 세션 ---------- */
export async function currentUser(context) {
  const c = cookies(context.request);
  const s = await readSession(context.env, c[COOKIE_USER]);
  if (!s || s.t !== 'user') return null;
  const u = await one(context.env.DB, 'SELECT * FROM users WHERE id = ?', [s.id]);
  if (!u || u.status !== 'active') return null;
  return u;
}
export async function requireUser(context) {
  const u = await currentUser(context);
  if (!u) throw new HttpError('로그인이 필요합니다.', 401);
  return u;
}
export async function userCookies(env, userId) {
  return [
    setCookie(COOKIE_USER, await signSession(env, { t: 'user', id: userId }, 60), { maxAge: 60 * 86400 }),
    setCookie(COOKIE_USER_HINT, '1', { maxAge: 60 * 86400, httpOnly: false }),
  ];
}
export function logoutCookies() { return [clearCookie(COOKIE_USER), clearCookie(COOKIE_USER_HINT)]; }
/** 여러 Set-Cookie 를 담은 Headers */
export function withCookies(list, base = {}) {
  const h = new Headers(base);
  for (const c of list) h.append('set-cookie', c);
  return h;
}
export function publicUser(u) {
  if (!u) return null;
  const lv = levelOf(u.exp);
  return { id: u.id, nickname: u.nickname, avatar: u.avatar, level: lv.lv, level_name: lv.name, level_icon: lv.icon, exp: u.exp, points: u.points, to_next: lv.toNext, pct: lv.pct, next_name: lv.next ? lv.next.name : '', host_id: u.host_id || null };
}

/* ---------- 닉네임 ---------- */
export const NICK_RE = /^[가-힣a-zA-Z0-9_]{2,12}$/;
const ADJ = ['신나는', '느긋한', '반짝이는', '포근한', '유쾌한', '든든한', '상냥한', '씩씩한', '말랑한', '산뜻한'];
const NOUN = ['풍선', '케이크', '폭죽', '마이크', '주사위', '리본', '촛불', '캔들', '젤리', '쿠키'];
export async function freeNickname(db, wish) {
  let base = String(wish || '').replace(/[^가-힣a-zA-Z0-9_]/g, '').slice(0, 10);
  if (base.length < 2) base = ADJ[Math.floor(Math.random() * ADJ.length)] + NOUN[Math.floor(Math.random() * NOUN.length)];
  let nick = base.slice(0, 12);
  for (let i = 0; i < 8; i++) {
    if (!(await one(db, 'SELECT id FROM users WHERE nickname = ?', [nick]))) return nick;
    nick = base.slice(0, 8) + Math.floor(1000 + Math.random() * 9000);
  }
  return base.slice(0, 6) + Date.now().toString(36).slice(-6);
}

/* ---------- 점수 ---------- */
/** 점수 지급. 하루 한도를 넘으면 0 을 돌려줍니다. */
export async function award(db, userId, action, ref = '', custom = null) {
  const rule = POINT_RULES[action];
  if (!rule || !userId) return 0;
  const [pts, cap] = rule;
  const points = custom != null ? custom : pts;
  const day = todayStr();
  if (cap > 0) {
    const r = await one(db, 'SELECT COUNT(*) AS n FROM points_log WHERE user_id = ? AND action = ? AND day = ?', [userId, action, day]);
    if ((r?.n || 0) >= cap) return 0;
  }
  if (ref) {
    const dup = await one(db, 'SELECT id FROM points_log WHERE user_id = ? AND action = ? AND ref = ?', [userId, action, String(ref)]);
    if (dup) return 0;
  }
  await db.batch([
    db.prepare('INSERT INTO points_log (user_id, action, points, ref, day) VALUES (?,?,?,?,?)').bind(userId, action, points, String(ref || ''), day),
    db.prepare('UPDATE users SET points = MAX(0, points + ?), exp = MAX(0, exp + ?) WHERE id = ?').bind(points, Math.max(0, points), userId),
  ]);
  return points;
}

export async function notify(db, userId, kind, body, link = '') {
  if (!userId) return;
  await run(db, 'INSERT INTO notifications (user_id, kind, body, link) VALUES (?,?,?,?)', [userId, kind, String(body).slice(0, 200), link]);
}

/** 조건을 채운 뱃지를 새로 줍니다. 새로 받은 뱃지 키 목록을 돌려줍니다. */
export async function checkBadges(db, userId) {
  const [u, have, c] = await Promise.all([
    one(db, 'SELECT * FROM users WHERE id = ?', [userId]),
    all(db, 'SELECT badge FROM user_badges WHERE user_id = ?', [userId]),
    one(db, `SELECT
      (SELECT COUNT(*) FROM posts WHERE user_id = ?1 AND status = 'ok') AS posts,
      (SELECT COUNT(*) FROM comments WHERE user_id = ?1 AND status = 'ok') AS comments,
      (SELECT COUNT(*) FROM reviews WHERE user_id = ?1 AND status = 'visible') AS reviews,
      (SELECT COALESCE(SUM(likes), 0) FROM posts WHERE user_id = ?1 AND status = 'ok') AS likes,
      (SELECT COUNT(*) FROM claims WHERE user_id = ?1) AS claims,
      (SELECT COUNT(*) FROM booking_requests WHERE user_id = ?1) AS reqs,
      (SELECT COUNT(*) FROM posts WHERE user_id = ?1 AND best = 1) AS best,
      (SELECT COUNT(*) FROM spaces s JOIN hosts h ON h.id = s.host_id WHERE h.user_id = ?1 AND s.status = 'approved') AS spaces`, [userId]),
  ]);
  if (!u) return [];
  const got = new Set(have.map(b => b.badge));
  const want = [];
  const add = (k, ok) => { if (ok && !got.has(k)) want.push(k); };
  add('welcome', true);
  add('early', u.id <= 1000);
  add('first_post', c.posts >= 1); add('writer10', c.posts >= 10);
  add('first_review', c.reviews >= 1); add('reviewer5', c.reviews >= 5);
  add('helper', c.comments >= 30); add('popular', c.likes >= 30);
  add('streak7', u.streak >= 7); add('streak30', u.streak >= 30);
  add('deal_hunter', c.claims >= 3); add('planner', c.reqs >= 3);
  add('host', c.spaces >= 1); add('best', c.best >= 1);
  if (!want.length) return [];
  await db.batch([
    ...want.map(k => db.prepare('INSERT OR IGNORE INTO user_badges (user_id, badge) VALUES (?, ?)').bind(userId, k)),
    ...want.map(k => db.prepare('INSERT INTO notifications (user_id, kind, body, link) VALUES (?,?,?,?)').bind(userId, 'badge', `뱃지를 받았어요: ${BADGES[k][0]} ${BADGES[k][1]}`, '/me')),
  ]);
  return want;
}

/** 출석 체크 */
export async function attend(db, u) {
  const today = todayStr();
  if (u.last_attend === today) return { ok: true, already: true, streak: u.streak, points: 0 };
  const streak = u.last_attend === addDays(today, -1) ? (u.streak || 0) + 1 : 1;
  await run(db, 'UPDATE users SET last_attend = ?, streak = ? WHERE id = ?', [today, streak, u.id]);
  let points = await award(db, u.id, 'attend', today);
  if (streak > 0 && streak % 30 === 0) points += await award(db, u.id, 'streak30', today);
  else if (streak > 0 && streak % 7 === 0) points += await award(db, u.id, 'streak7', today);
  const badges = await checkBadges(db, u.id);
  return { ok: true, already: false, streak, points, badges };
}

/* ---------- 랭킹 ---------- */
export function weekStart(today = todayStr()) { const d = dayOfWeek(today); return addDays(today, -((d + 6) % 7)); } // 월요일
export async function ranking(db, period = 'week', limit = 50) {
  const today = todayStr();
  if (period === 'all') {
    return await all(db, `SELECT id, nickname, avatar, exp, exp AS score FROM users WHERE status = 'active' AND exp > 0 ORDER BY exp DESC, id LIMIT ?`, [limit]);
  }
  const from = period === 'month' ? today.slice(0, 8) + '01' : weekStart(today);
  return await all(db, `SELECT u.id, u.nickname, u.avatar, u.exp, SUM(p.points) AS score FROM points_log p JOIN users u ON u.id = p.user_id
    WHERE p.day >= ? AND p.points > 0 AND u.status = 'active' GROUP BY u.id HAVING score > 0 ORDER BY score DESC, u.id LIMIT ?`, [from, limit]);
}

/** 글·댓글에서 연락처처럼 보이는 숫자는 가립니다(공개 게시판 보호). */
export function maskPhones(text) {
  return String(text || '').replace(/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/g, m => m.slice(0, 3) + '-****-' + m.replace(/\D/g, '').slice(-4));
}
export function cleanText(v, max) { return String(v == null ? '' : v).replace(/\r/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max); }
