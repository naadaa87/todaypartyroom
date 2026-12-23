// /api/m/* — 회원 기능 API (가입·로그인·출석·커뮤니티·찜·리뷰·문의·예약 신청·방문 집계)
import { checkUrl } from '../../../lib/space-view.js';
import { requestDetail } from '../../../lib/venues.js';
import { api, HttpError, hashPassword, verifyPassword, currentHost, sessionCookie, COOKIE_HOST } from '../../../lib/auth.js';
import { one, all, run, insertId } from '../../../lib/db.js';
import { json, readBody, todayStr, normalizePhone, isValidPhone, toInt, addDays } from '../../../lib/util.js';
import { currentUser, requireUser, userCookies, logoutCookies, withCookies, publicUser, freeNickname, NICK_RE, award, attend, checkBadges, notify, maskPhones, cleanText, BADGES, levelOf } from '../../../lib/members.js';
import { BOARDS, canWrite } from '../../../lib/community.js';
import { recordPv, bump } from '../../../lib/kpi.js';

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,100}\.[^\s@]{2,20}$/;
const AVATARS = ['🎉', '🎈', '🥳', '🎂', '🍰', '🍕', '🍻', '🎤', '🎲', '🎮', '🌙', '⭐', '🐶', '🐱', '🦊', '🐻', '🐰', '🌷', '🍀', '🔥'];
const J = (data, cookies) => cookies ? new Response(JSON.stringify(data), { headers: withCookies(cookies, { 'content-type': 'application/json; charset=utf-8' }) }) : json(data);

function checkPw(pw) {
  const s = String(pw || '');
  if (s.length < 8 || s.length > 64) throw new HttpError('비밀번호는 8~64자로 정해 주세요.');
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) throw new HttpError('비밀번호에는 영문과 숫자를 함께 넣어 주세요.');
  return s;
}
async function activePost(db, id) {
  const p = await one(db, `SELECT * FROM posts WHERE id = ? AND status = 'ok'`, [toInt(id)]);
  if (!p) throw new HttpError('글을 찾을 수 없습니다.', 404);
  return p;
}
async function liveSpace(db, id) {
  const s = await one(db, `SELECT s.*, h.user_id AS host_user_id FROM spaces s LEFT JOIN hosts h ON h.id = s.host_id WHERE s.id = ? AND s.status = 'approved'`, [toInt(id)]);
  if (!s) throw new HttpError('공간을 찾을 수 없습니다.', 404);
  return s;
}

const routes = {
  /* ---------- 가입·로그인 ---------- */
  'POST signup': async (ctx, b) => {
    const db = ctx.env.DB;
    const email = String(b.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpError('이메일 주소를 확인해 주세요.');
    const pw = checkPw(b.password);
    if (!b.agree) throw new HttpError('이용약관과 개인정보 처리방침에 동의해 주세요.');
    if (await one(db, 'SELECT id FROM users WHERE email = ?', [email])) throw new HttpError('이미 가입된 이메일입니다. 로그인해 주세요.');
    let nick = String(b.nickname || '').trim();
    if (nick) {
      if (!NICK_RE.test(nick)) throw new HttpError('닉네임은 한글·영문·숫자 2~12자로 정해 주세요.');
      if (await one(db, 'SELECT id FROM users WHERE nickname = ?', [nick])) throw new HttpError('이미 쓰고 있는 닉네임입니다.');
    } else nick = await freeNickname(db, email.split('@')[0]);
    const id = await insertId(db, `INSERT INTO users (email, password_hash, nickname, provider, marketing, last_login_at) VALUES (?,?,?,?,?,datetime('now'))`, [email, await hashPassword(pw), nick, 'local', b.marketing ? 1 : 0]);
    await award(db, id, 'signup', 'signup');
    await checkBadges(db, id);
    await bump(db, 'signup', 'local');
    return J({ ok: true, user: publicUser(await one(db, 'SELECT * FROM users WHERE id = ?', [id])) }, await userCookies(ctx.env, id));
  },
  'POST login': async (ctx, b) => {
    const db = ctx.env.DB;
    const email = String(b.email || '').trim().toLowerCase();
    const u = email ? await one(db, 'SELECT * FROM users WHERE email = ?', [email]) : null;
    if (!u || !u.password_hash || !(await verifyPassword(String(b.password || ''), u.password_hash))) {
      if (u && !u.password_hash) throw new HttpError(`이 이메일은 ${u.provider === 'kakao' ? '카카오' : '구글'} 로그인으로 가입되어 있어요.`, 401);
      throw new HttpError('이메일 또는 비밀번호가 맞지 않습니다.', 401);
    }
    if (u.status !== 'active') throw new HttpError('이용이 정지된 계정입니다. 고객센터로 문의해 주세요.', 403);
    await run(db, `UPDATE users SET last_login_at = datetime('now') WHERE id = ?`, [u.id]);
    return J({ ok: true, user: publicUser(u) }, await userCookies(ctx.env, u.id));
  },
  'POST logout': async () => J({ ok: true }, logoutCookies()),
  'GET me': async (ctx) => {
    const u = await currentUser(ctx);
    if (!u) return J({ ok: true, user: null });
    const [badges, unread] = await Promise.all([
      all(ctx.env.DB, 'SELECT badge, created_at FROM user_badges WHERE user_id = ? ORDER BY created_at', [u.id]),
      one(ctx.env.DB, 'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0', [u.id]),
    ]);
    return J({ ok: true, user: { ...publicUser(u), email: u.email, phone: u.phone, bio: u.bio, streak: u.streak, attended: u.last_attend === todayStr(), provider: u.provider }, badges: badges.map(x => ({ key: x.badge, icon: BADGES[x.badge]?.[0], name: BADGES[x.badge]?.[1] })), unread: unread.n });
  },
  'POST profile': async (ctx, b) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const nick = String(b.nickname || u.nickname).trim();
    if (!NICK_RE.test(nick)) throw new HttpError('닉네임은 한글·영문·숫자 2~12자로 정해 주세요.');
    if (nick !== u.nickname && await one(db, 'SELECT id FROM users WHERE nickname = ? AND id != ?', [nick, u.id])) throw new HttpError('이미 쓰고 있는 닉네임입니다.');
    const avatar = AVATARS.includes(b.avatar) ? b.avatar : u.avatar;
    const phone = b.phone ? normalizePhone(b.phone) : u.phone;
    if (b.phone && !isValidPhone(phone)) throw new HttpError('휴대폰 번호를 확인해 주세요.');
    await run(db, 'UPDATE users SET nickname = ?, avatar = ?, bio = ?, phone = ? WHERE id = ?', [nick, avatar, cleanText(b.bio, 100), phone || '', u.id]);
    if (b.password) { await run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(checkPw(b.password)), u.id]); }
    return J({ ok: true });
  },
  'POST attend': async (ctx) => { const u = await requireUser(ctx); return J(await attend(ctx.env.DB, u)); },
  'GET notifications': async (ctx) => {
    const u = await requireUser(ctx);
    const rows = await all(ctx.env.DB, 'SELECT id, kind, body, link, read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40', [u.id]);
    await run(ctx.env.DB, 'UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0', [u.id]);
    return J({ ok: true, items: rows });
  },
  /** 회원 → 호스트센터 바로 들어가기 (호스트 계정이 없으면 같은 이메일로 만들어 연결) */
  'POST host-link': async (ctx) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    let host = u.host_id ? await one(db, 'SELECT * FROM hosts WHERE id = ?', [u.host_id]) : null;
    if (!host && u.email) host = await one(db, 'SELECT * FROM hosts WHERE email = ? AND (user_id IS NULL OR user_id = ?)', [u.email, u.id]);
    if (host && host.email === u.email && u.provider === 'local' && !u.host_id) {
      // 같은 이메일의 호스트 계정이 이미 있으면, 본인 확인을 위해 호스트 로그인으로 보냅니다.
      const same = host.password_hash && u.password_hash && host.password_hash === u.password_hash;
      if (!same && !host.user_id) throw new HttpError('같은 이메일로 만든 호스트 계정이 있어요. 호스트센터에서 그 비밀번호로 로그인해 주세요.', 409);
    }
    if (!host) {
      const email = u.email || `u${u.id}@member.partyroom.local`;
      const id = await insertId(db, `INSERT INTO hosts (email, password_hash, name, phone, status, user_id) VALUES (?, '!member', ?, ?, 'active', ?)`, [email, u.nickname, u.phone || '', u.id]);
      host = { id, status: 'active' };
    }
    if (host.status !== 'active') throw new HttpError('이용이 정지된 호스트 계정입니다.', 403);
    await db.batch([db.prepare('UPDATE users SET host_id = ? WHERE id = ?').bind(host.id, u.id), db.prepare('UPDATE hosts SET user_id = ? WHERE id = ? AND user_id IS NULL').bind(u.id, host.id)]);
    return J({ ok: true, url: '/host/app#home' }, [await sessionCookie(ctx.env, COOKIE_HOST, { t: 'host', id: host.id }, 30)]);
  },

  'GET my-spaces': async (ctx) => {
    const u = await currentUser(ctx);
    if (!u || !u.host_id) return J({ ok: true, spaces: [] });
    return J({ ok: true, spaces: await all(ctx.env.DB, `SELECT id, name FROM spaces WHERE host_id = ? AND status = 'approved' ORDER BY id`, [u.host_id]) });
  },

  /* ---------- 커뮤니티 ---------- */
  'POST posts': async (ctx, b) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const board = BOARDS[b.board] ? b.board : null;
    if (!board) throw new HttpError('게시판을 골라 주세요.');
    if (!(await canWrite(ctx, u, board))) throw new HttpError(board === 'notice' ? '공지는 운영자만 쓸 수 있습니다.' : '호스트 라운지는 공간을 등록한 호스트만 쓸 수 있습니다.', 403);
    const title = cleanText(b.title, 80), body = maskPhones(cleanText(b.body, 5000));
    if (title.length < 2) throw new HttpError('제목을 2자 이상 적어 주세요.');
    if (body.length < 5) throw new HttpError('내용을 5자 이상 적어 주세요.');
    const n = await one(db, `SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND created_at >= datetime('now', '-1 day')`, [u.id]);
    if (n.n >= 30) throw new HttpError('하루에 쓸 수 있는 글 수를 넘었습니다. 내일 다시 써 주세요.', 429);
    let meta = {};
    if (board === 'wanted') {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : '';
      meta = { date, people: Math.max(0, Math.min(200, toInt(b.people))), budget: Math.max(0, toInt(b.budget)), area: cleanText(b.area, 30), purpose: cleanText(b.purpose, 20), open: 1 };
      if (!meta.date || !meta.people || !meta.area) throw new HttpError('날짜, 인원, 희망 지역을 적어 주세요.');
    }
    if (board === 'crew') {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : '';
      meta = { date, need: Math.max(0, Math.min(50, toInt(b.need))), fee: Math.max(0, toInt(b.fee)), area: cleanText(b.area, 30), purpose: cleanText(b.purpose, 20), open: 1 };
      if (!meta.date || !meta.need || !meta.area) throw new HttpError('날짜, 모집 인원, 지역을 적어 주세요.');
      if (meta.date < todayStr()) throw new HttpError('지난 날짜로는 모집할 수 없어요.');
    }
    if (board === 'meetup') {
      meta = { topic: cleanText(b.topic, 20), area: cleanText(b.area, 30), when: cleanText(b.when, 30), need: Math.max(0, Math.min(100, toInt(b.need))), open: 1 };
      if (!meta.topic || !meta.area || !meta.when) throw new HttpError('모임 주제, 지역, 모이는 때를 적어 주세요.');
    }
    const spaceId = b.space_id ? toInt(b.space_id) : null;
    const id = await insertId(db, 'INSERT INTO posts (board, user_id, title, body, meta_json, space_id) VALUES (?,?,?,?,?,?)', [board, u.id, title, body, JSON.stringify(meta), spaceId]);
    const pts = await award(db, u.id, board === 'wanted' ? 'wanted' : 'post', `post:${id}`);
    const badges = await checkBadges(db, u.id);
    await bump(db, 'post', board);
    return J({ ok: true, id, points: pts, badges, url: `/community/post/${id}` });
  },
  'PUT posts/:id': async (ctx, b, id) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const p = await activePost(db, id);
    if (p.user_id !== u.id) throw new HttpError('내가 쓴 글만 고칠 수 있습니다.', 403);
    if (b.close !== undefined && ['wanted', 'crew', 'meetup'].includes(p.board)) {
      const meta = JSON.parse(p.meta_json || '{}'); meta.open = b.close ? 0 : 1;
      await run(db, 'UPDATE posts SET meta_json = ? WHERE id = ?', [JSON.stringify(meta), p.id]);
      return J({ ok: true });
    }
    const title = cleanText(b.title, 80), body = maskPhones(cleanText(b.body, 5000));
    if (title.length < 2 || body.length < 5) throw new HttpError('제목과 내용을 확인해 주세요.');
    await run(db, `UPDATE posts SET title = ?, body = ?, updated_at = datetime('now') WHERE id = ?`, [title, body, p.id]);
    return J({ ok: true, url: `/community/post/${p.id}` });
  },
  'POST posts/:id/join': async (ctx, b, id) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const p = await activePost(db, id);
    if (p.board !== 'crew' && p.board !== 'meetup') throw new HttpError('참여 신청을 받는 글이 아니에요.');
    if (p.user_id === u.id) throw new HttpError('내가 올린 글이에요.');
    const had = await one(db, 'SELECT 1 AS x FROM post_joins WHERE post_id = ? AND user_id = ?', [p.id, u.id]);
    if (had) { await run(db, 'DELETE FROM post_joins WHERE post_id = ? AND user_id = ?', [p.id, u.id]); return J({ ok: true, joined: false }); }
    const meta = JSON.parse(p.meta_json || '{}');
    const n = await one(db, 'SELECT COUNT(*) AS n FROM post_joins WHERE post_id = ?', [p.id]);
    if (!meta.open || (meta.need && n.n >= meta.need) || (p.board === 'crew' && meta.date && meta.date < todayStr())) throw new HttpError('모집이 끝난 글이에요.');
    await run(db, 'INSERT OR IGNORE INTO post_joins (post_id, user_id, note) VALUES (?,?,?)', [p.id, u.id, maskPhones(cleanText(b.note, 60))]);
    await notify(db, p.user_id, 'join', `${u.nickname}님이 "${p.title.slice(0, 20)}"에 참여를 신청했어요.`, `/community/post/${p.id}`);
    return J({ ok: true, joined: true });
  },
  'DELETE posts/:id': async (ctx, b, id) => {
    const u = await requireUser(ctx);
    const p = await activePost(ctx.env.DB, id);
    if (p.user_id !== u.id) throw new HttpError('내가 쓴 글만 지울 수 있습니다.', 403);
    await run(ctx.env.DB, `UPDATE posts SET status = 'deleted' WHERE id = ?`, [p.id]);
    return J({ ok: true });
  },
  'POST posts/:id/like': async (ctx, b, id) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const p = await activePost(db, id);
    if (p.user_id === u.id) throw new HttpError('내 글에는 공감할 수 없어요.');
    const had = await one(db, 'SELECT 1 AS x FROM post_likes WHERE post_id = ? AND user_id = ?', [p.id, u.id]);
    if (had) { await db.batch([db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').bind(p.id, u.id), db.prepare('UPDATE posts SET likes = MAX(0, likes - 1) WHERE id = ?').bind(p.id)]); return J({ ok: true, liked: false, likes: Math.max(0, p.likes - 1) }); }
    await db.batch([db.prepare('INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)').bind(p.id, u.id), db.prepare('UPDATE posts SET likes = likes + 1 WHERE id = ?').bind(p.id)]);
    await award(db, p.user_id, 'liked', `like:${p.id}:${u.id}`);
    await checkBadges(db, p.user_id);
    return J({ ok: true, liked: true, likes: p.likes + 1 });
  },
  'POST posts/:id/comments': async (ctx, b, id) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const p = await activePost(db, id);
    const body = cleanText(b.body, 1000);
    if (body.length < 2) throw new HttpError('댓글을 2자 이상 적어 주세요.');
    // 호스트로 답하기: 내 공간을 골라 제안(파티룸 구해요·질문 글)
    let asHost = 0, spaceId = null;
    if (b.space_id && u.host_id) {
      const s = await one(db, `SELECT id FROM spaces WHERE id = ? AND host_id = ? AND status = 'approved'`, [toInt(b.space_id), u.host_id]);
      if (s) { asHost = 1; spaceId = s.id; }
    }
    const text = asHost ? body : maskPhones(body);
    const cid = await insertId(db, 'INSERT INTO comments (post_id, user_id, body, as_host, space_id) VALUES (?,?,?,?,?)', [p.id, u.id, text, asHost, spaceId]);
    await run(db, 'UPDATE posts SET comments_n = comments_n + 1 WHERE id = ?', [p.id]);
    const pts = await award(db, u.id, 'comment', `comment:${cid}`);
    await checkBadges(db, u.id);
    if (p.user_id !== u.id) await notify(db, p.user_id, 'comment', `${u.nickname}님이 「${p.title.slice(0, 20)}」에 ${asHost ? '공간을 제안했어요' : '댓글을 남겼어요'}.`, `/community/post/${p.id}`);
    await bump(db, 'comment', p.board);
    return J({ ok: true, id: cid, points: pts });
  },
  'DELETE comments/:id': async (ctx, b, id) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const c = await one(db, `SELECT * FROM comments WHERE id = ? AND status = 'ok'`, [toInt(id)]);
    if (!c || c.user_id !== u.id) throw new HttpError('내가 쓴 댓글만 지울 수 있습니다.', 403);
    await db.batch([db.prepare(`UPDATE comments SET status = 'deleted' WHERE id = ?`).bind(c.id), db.prepare('UPDATE posts SET comments_n = MAX(0, comments_n - 1) WHERE id = ?').bind(c.post_id)]);
    return J({ ok: true });
  },
  'POST flag': async (ctx, b) => {
    const u = await currentUser(ctx);
    const type = ['post', 'comment', 'review', 'inquiry', 'space'].includes(b.type) ? b.type : null;
    if (!type || !toInt(b.id)) throw new HttpError('신고 대상을 확인해 주세요.');
    await run(ctx.env.DB, 'INSERT INTO flags (target_type, target_id, user_id, reason) VALUES (?,?,?,?)', [type, toInt(b.id), u ? u.id : null, cleanText(b.reason, 300)]);
    return J({ ok: true });
  },

  /* ---------- 공간: 찜·리뷰·문의·예약 신청 ---------- */
  'GET wish': async (ctx) => {
    const u = await currentUser(ctx);
    if (!u) return J({ ok: true, ids: [] });
    return J({ ok: true, ids: (await all(ctx.env.DB, 'SELECT space_id FROM wishlist WHERE user_id = ?', [u.id])).map(r => r.space_id) });
  },
  'POST wish': async (ctx, b) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const s = await liveSpace(db, b.space_id);
    const had = await one(db, 'SELECT 1 AS x FROM wishlist WHERE user_id = ? AND space_id = ?', [u.id, s.id]);
    if (had) await run(db, 'DELETE FROM wishlist WHERE user_id = ? AND space_id = ?', [u.id, s.id]);
    else { await run(db, 'INSERT OR IGNORE INTO wishlist (user_id, space_id) VALUES (?, ?)', [u.id, s.id]); await bump(db, 'wish', ''); }
    return J({ ok: true, on: !had });
  },
  'POST reviews': async (ctx, b) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const s = await liveSpace(db, b.space_id);
    if (s.host_user_id === u.id) throw new HttpError('내 공간에는 리뷰를 쓸 수 없어요.');
    const rating = Math.max(1, Math.min(5, toInt(b.rating)));
    const body = maskPhones(cleanText(b.body, 1500));
    if (!toInt(b.rating)) throw new HttpError('별점을 골라 주세요.');
    if (body.length < 20) throw new HttpError('다른 분들께 도움이 되도록 20자 이상 적어 주세요.');
    if (await one(db, `SELECT id FROM reviews WHERE space_id = ? AND user_id = ? AND created_at >= datetime('now', '-30 day')`, [s.id, u.id])) throw new HttpError('같은 공간의 리뷰는 한 달에 한 번만 쓸 수 있어요.');
    const photos = [...new Set((Array.isArray(b.photos) ? b.photos : []).map(String).filter(x => /^\/img\/review\/[\w/-]+\.(jpg|png|webp|gif)$/.test(x)))].slice(0, 5);
    const link = checkUrl(b.link_url, '후기');
    const id = await insertId(db, 'INSERT INTO reviews (space_id, user_id, rating, body, photos_json, link_url) VALUES (?,?,?,?,?,?)', [s.id, u.id, rating, body, JSON.stringify(photos), link]);
    const pts = await award(db, u.id, 'review', `review:${id}`);
    const badges = await checkBadges(db, u.id);
    if (s.host_user_id) await notify(db, s.host_user_id, 'review', `「${s.name}」에 새 리뷰가 올라왔어요.`, `/space/${s.slug}#reviews`);
    await bump(db, 'review', '');
    return J({ ok: true, id, points: pts, badges });
  },
  'POST inquiries': async (ctx, b) => {
    const u = await requireUser(ctx); const db = ctx.env.DB;
    const s = await liveSpace(db, b.space_id);
    const body = cleanText(b.body, 800);
    if (body.length < 5) throw new HttpError('문의 내용을 5자 이상 적어 주세요.');
    const id = await insertId(db, 'INSERT INTO inquiries (space_id, user_id, body, secret) VALUES (?,?,?,?)', [s.id, u.id, b.secret ? body : maskPhones(body), b.secret ? 1 : 0]);
    await award(db, u.id, 'inquiry', `inq:${id}`);
    if (s.host_user_id) await notify(db, s.host_user_id, 'inquiry', `「${s.name}」에 새 문의가 들어왔어요.`, '/host/app');
    await bump(db, 'inquiry', '');
    return J({ ok: true, id });
  },
  'POST requests': async (ctx, b) => {
    const u = await currentUser(ctx); const db = ctx.env.DB;
    const s = await liveSpace(db, b.space_id);
    const name = cleanText(b.name, 20), phone = normalizePhone(b.phone);
    if (name.length < 2) throw new HttpError('예약자 이름을 적어 주세요.');
    if (!isValidPhone(phone)) throw new HttpError('휴대폰 번호를 확인해 주세요.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') || b.date < todayStr() || b.date > addDays(todayStr(), 180)) throw new HttpError('이용 날짜를 확인해 주세요.');
    if (!b.agree) throw new HttpError('연락처를 호스트에게 전달하는 데 동의해 주세요.');
    const slot = b.slot_id ? await one(db, 'SELECT id, name, start_time, end_time FROM slots WHERE id = ? AND space_id = ? AND active = 1', [toInt(b.slot_id), s.id]) : null;
    const dup = await one(db, `SELECT COUNT(*) AS n FROM booking_requests WHERE phone = ? AND created_at >= datetime('now', '-1 day')`, [phone]);
    if (dup.n >= 10) throw new HttpError('하루에 보낼 수 있는 신청 수를 넘었습니다.', 429);
    const det = requestDetail(b);
    const id = await insertId(db, 'INSERT INTO booking_requests (space_id, user_id, name, phone, date, slot_id, slot_name, people, message, detail_json) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [s.id, u ? u.id : null, name, phone, b.date, slot ? slot.id : null, slot ? `${slot.name} ${slot.start_time}~${slot.end_time}` : (det.time || '시간 협의'), Math.max(1, Math.min(300, toInt(b.people, 1))), cleanText(b.message, 500), JSON.stringify(det)]);
    let pts = 0, badges = [];
    if (u) { pts = await award(db, u.id, 'request', `req:${id}`); badges = await checkBadges(db, u.id); if (!u.phone) await run(db, 'UPDATE users SET phone = ? WHERE id = ?', [phone, u.id]); }
    if (s.host_user_id) await notify(db, s.host_user_id, 'request', `「${s.name}」에 예약 신청이 들어왔어요 (${b.date}).`, '/host/app');
    await bump(db, 'request', '');
    return J({ ok: true, id, points: pts, badges, member: !!u });
  },

  /* ---------- 방문 집계 ---------- */
  'POST pv': async (ctx, b) => { await recordPv(ctx.env.DB, b, ctx.request); return J({ ok: true }); },
};

async function handle(context) {
  const parts = (context.params.path || []).filter(Boolean);
  const m = context.request.method;
  const candidates = [
    [`${m} ${parts.join('/')}`, null],
    parts.length === 2 ? [`${m} ${parts[0]}/:id`, parts[1]] : null,
    parts.length === 3 ? [`${m} ${parts[0]}/:id/${parts[2]}`, parts[1]] : null,
  ].filter(Boolean);
  for (const [key, id] of candidates) {
    if (routes[key]) {
      const body = m === 'GET' ? {} : await readBody(context.request);
      return routes[key](context, body, id);
    }
  }
  throw new HttpError('없는 주소입니다.', 404);
}
export const onRequest = api(handle);
