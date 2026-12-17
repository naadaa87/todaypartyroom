// 커뮤니티 — 게시판 정의와 화면 조각
import { all, one } from './db.js';
import { esc, parseJSON, todayStr, won } from './util.js';
import { currentAdmin } from './auth.js';
import { levelOf } from './members.js';

export const BOARDS = {
  free: { name: '자유 수다', desc: '파티, 모임, 일상 이야기를 편하게 나눠요.', icon: '💬' },
  review: { name: '이용 후기', desc: '다녀온 파티룸 이야기를 사진 없이도 솔직하게 남겨요.', icon: '⭐' },
  tip: { name: '파티 꿀팁', desc: '준비물, 음식, 게임, 진행 요령을 공유해요.', icon: '💡' },
  qna: { name: '질문·답변', desc: '파티룸 고르기, 예약, 이용 방법을 묻고 답해요.', icon: '❓' },
  wanted: { name: '파티룸 구해요', desc: '날짜·인원·예산을 올리면 호스트가 공간을 제안해요.', icon: '📣' },
  crew: { name: '파티팀 모집', desc: '파티룸을 같이 빌릴 사람을 찾아요. 날짜·지역·모집 인원을 올리면 참여 신청을 받을 수 있어요.', icon: '🙌' },
  meetup: { name: '모임', desc: '꾸준히 만나는 취미 모임을 소개하고 새 멤버를 맞아요.', icon: '🧩' },
  host: { name: '호스트 라운지', desc: '운영 노하우와 고민을 호스트끼리 나눠요.', icon: '🏠' },
  notice: { name: '공지', desc: '서비스 소식과 안내예요.', icon: '📌' },
};
export const BOARD_ORDER = ['crew', 'meetup', 'wanted', 'review', 'tip', 'qna', 'free', 'host', 'notice'];

export async function canWrite(context, user, board) {
  if (board === 'notice') return !!(await currentAdmin(context));
  if (board === 'host') return !!user.host_id;
  return true;
}

export const PAGE_SIZE = 20;
const SELECT = `SELECT p.id, p.board, p.title, p.body, p.meta_json, p.views, p.likes, p.comments_n, p.pinned, p.best, p.created_at, p.user_id, p.space_id,
  u.nickname, u.avatar, u.exp, (SELECT COUNT(*) FROM post_joins j WHERE j.post_id = p.id) AS joins_n FROM posts p JOIN users u ON u.id = p.user_id`;

export async function listPosts(db, { board, page = 1, size = PAGE_SIZE, sort = 'new', userId, q } = {}) {
  const where = [`p.status = 'ok'`]; const params = [];
  if (board) { where.push('p.board = ?'); params.push(board); }
  if (userId) { where.push('p.user_id = ?'); params.push(userId); }
  if (q) { where.push('(p.title LIKE ? OR p.body LIKE ?)'); const k = `%${q.replace(/[%_]/g, '')}%`; params.push(k, k); }
  const order = sort === 'hot' ? 'p.pinned DESC, (p.likes * 3 + p.comments_n * 2 + p.views / 10) DESC, p.id DESC' : 'p.pinned DESC, p.id DESC';
  const [rows, total] = await Promise.all([
    all(db, `${SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`, [...params, size, (page - 1) * size]),
    one(db, `SELECT COUNT(*) AS n FROM posts p WHERE ${where.join(' AND ')}`, params),
  ]);
  return { rows, total: total.n, pages: Math.max(1, Math.ceil(total.n / size)) };
}
export async function getPost(db, id) {
  return await one(db, `${SELECT} WHERE p.id = ? AND p.status = 'ok'`, [id]);
}
export async function hotPosts(db, limit = 5, days = 14) {
  return await all(db, `${SELECT} WHERE p.status = 'ok' AND p.board != 'notice' AND p.created_at >= datetime('now', ?) ORDER BY (p.likes * 3 + p.comments_n * 2 + p.views / 10) DESC, p.id DESC LIMIT ?`, [`-${days} day`, limit]);
}

export function timeAgo(dt) {
  if (!dt) return '';
  const t = new Date(String(dt).replace(' ', 'T') + 'Z').getTime();
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return '방금'; if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24); if (d < 7) return `${d}일 전`;
  return String(dt).slice(0, 10);
}
export function userChip(r) {
  const lv = levelOf(r.exp);
  return `<span class="uchip"><i>${esc(r.avatar || '🎉')}</i>${esc(r.nickname)}<em title="${esc(lv.name)}">${lv.icon} Lv.${lv.lv}</em></span>`;
}
export function wantedMeta(meta) {
  const m = typeof meta === 'string' ? parseJSON(meta, {}) : (meta || {});
  if (!m.date) return '';
  const closed = !m.open || m.date < todayStr();
  return `<span class="wmeta ${closed ? 'closed' : ''}"><b>${closed ? '마감' : '구하는 중'}</b>${esc(m.area || '')} · ${esc(m.date.slice(5).replace('-', '/'))} · ${m.people}명${m.budget ? ` · 예산 ${won(m.budget)}` : ''}${m.purpose ? ` · ${esc(m.purpose)}` : ''}</span>`;
}
/** 파티팀 모집·모임 글의 조건 한 줄 */
export function joinMeta(board, meta, joins = 0) {
  const m = typeof meta === 'string' ? parseJSON(meta, {}) : (meta || {});
  const full = m.need && joins >= m.need;
  const closed = !m.open || full || (board === 'crew' && m.date && m.date < todayStr());
  const st = closed ? (full ? '모집 완료' : '마감') : '모집 중';
  const bits = board === 'crew'
    ? [m.area, m.date ? m.date.slice(5).replace('-', '/') : '', m.need ? `${joins}/${m.need}명` : '', m.fee ? `1인 ${won(m.fee)}쯤` : '', m.purpose]
    : [m.area, m.when, m.topic, m.need ? `${joins}/${m.need}명` : (joins ? `${joins}명 참여` : '')];
  return `<span class="wmeta ${closed ? 'closed' : ''}"><b>${st}</b>${bits.filter(Boolean).map(esc).join(' · ')}</span>`;
}
export const isJoinBoard = (b) => b === 'crew' || b === 'meetup';
export function postRow(r) {
  const b = BOARDS[r.board] || BOARDS.free;
  return `<a class="prow" href="/community/post/${r.id}">
    <div class="prow-t">${r.pinned ? '<span class="tag pin">고정</span>' : ''}${r.best ? '<span class="tag best">베스트</span>' : ''}<span class="tag">${esc(b.name)}</span><b>${esc(r.title)}</b>${r.comments_n ? `<span class="cn">[${r.comments_n}]</span>` : ''}</div>
    ${r.board === 'wanted' ? wantedMeta(r.meta_json) : isJoinBoard(r.board) ? joinMeta(r.board, r.meta_json, r.joins_n) : `<p>${esc(String(r.body).replace(/\s+/g, ' ').slice(0, 90))}</p>`}
    <div class="prow-m">${userChip(r)}<span>${timeAgo(r.created_at)}</span><span>조회 ${r.views}</span><span>공감 ${r.likes}</span></div></a>`;
}
/** 본문: 줄바꿈 유지, 주소는 링크(검색엔진 추적 제외) */
export function renderText(text) {
  return esc(text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" rel="nofollow ugc noopener" target="_blank">$1</a>').replace(/\n/g, '<br>');
}
export function pager(base, page, pages) {
  if (pages <= 1) return '';
  const sep = base.includes('?') ? '&' : '?';
  const from = Math.max(1, page - 3), to = Math.min(pages, from + 6);
  let out = '';
  if (page > 1) out += `<a href="${base}${page - 1 > 1 ? `${sep}page=${page - 1}` : ''}" rel="prev">‹ 이전</a>`;
  for (let i = from; i <= to; i++) out += i === page ? `<b>${i}</b>` : `<a href="${base}${i > 1 ? `${sep}page=${i}` : ''}">${i}</a>`;
  if (page < pages) out += `<a href="${base}${sep}page=${page + 1}" rel="next">다음 ›</a>`;
  return `<nav class="pager" aria-label="페이지">${out}</nav>`;
}
