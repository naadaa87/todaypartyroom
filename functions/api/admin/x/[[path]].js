// 관리자 v2 API: KPI · 회원 · 커뮤니티 · 리뷰/문의 · 신고 · 예약 신청 · 연동 상태
import { api, requireAdmin, HttpError, hashPassword } from '../../../../lib/auth.js';
import { all, one, run, getSettings } from '../../../../lib/db.js';
import { json, readBody, toInt, todayStr, randomCode } from '../../../../lib/util.js';
import { kpiReport, PAGE_TYPE_LABEL } from '../../../../lib/kpi.js';
import { award, notify, levelOf, cleanText, checkBadges } from '../../../../lib/members.js';
import { BOARDS } from '../../../../lib/community.js';
import { canonicalSite } from '../../../../lib/seo.js';
import { convertApplication, newClaimToken, APP_STATUS, PARTNER_STATUS, PARTNER_KINDS } from '../../../../lib/agent.js';

const PAGE = 50;
const paging = (url) => { const page = Math.max(1, toInt(url.searchParams.get('page'), 1)); return { page, off: (page - 1) * PAGE }; };
const like = (q) => `%${String(q || '').replace(/[%_]/g, '').slice(0, 40)}%`;

const R = {
  'GET kpi': async (ctx, url) => {
    const days = [1, 7, 14, 30, 90].includes(toInt(url.searchParams.get('days'))) ? toInt(url.searchParams.get('days')) : 30;
    const rep = await kpiReport(ctx.env.DB, days);
    return json({ ok: true, ...rep, page_type_label: PAGE_TYPE_LABEL });
  },

  'GET overview': async (ctx) => {
    const db = ctx.env.DB; const today = todayStr();
    const [t, kp] = await Promise.all([
      one(db, `SELECT
        (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM users WHERE created_at >= datetime('now','-7 day')) AS users7,
        (SELECT COUNT(*) FROM posts WHERE status = 'ok') AS posts, (SELECT COUNT(*) FROM posts WHERE created_at >= datetime('now','-7 day')) AS posts7,
        (SELECT COUNT(*) FROM booking_requests WHERE status = 'new') AS req_new, (SELECT COUNT(*) FROM booking_requests WHERE created_at >= datetime('now','-7 day')) AS req7,
        (SELECT COUNT(*) FROM inquiries WHERE status = 'ok' AND (answer IS NULL OR answer = '')) AS inq_open,
        (SELECT COUNT(*) FROM flags WHERE status = 'open') AS flags_open,
        (SELECT COUNT(*) FROM reviews WHERE status = 'visible') AS reviews`),
      all(db, `SELECT metric, n FROM kpi_daily WHERE day = ? AND k = '' AND metric IN ('uv','pv','signup','request')`, [today]),
    ]);
    return json({ ok: true, totals: t, today: Object.fromEntries(kp.map(r => [r.metric, r.n])) });
  },

  /* ---------- 회원 ---------- */
  'GET members': async (ctx, url) => {
    const db = ctx.env.DB; const { page, off } = paging(url);
    const q = url.searchParams.get('q') || ''; const st = url.searchParams.get('status') || '';
    const where = ['1=1'], pa = [];
    if (q) { where.push('(u.nickname LIKE ? OR u.email LIKE ?)'); pa.push(like(q), like(q)); }
    if (['active', 'suspended'].includes(st)) { where.push('u.status = ?'); pa.push(st); }
    const sort = url.searchParams.get('sort') === 'exp' ? 'u.exp DESC' : 'u.id DESC';
    const [rows, cnt] = await Promise.all([
      all(db, `SELECT u.id, u.email, u.nickname, u.avatar, u.provider, u.exp, u.points, u.streak, u.status, u.host_id, u.created_at, u.last_login_at,
        (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id AND p.status = 'ok') AS posts,
        (SELECT COUNT(*) FROM comments c WHERE c.user_id = u.id AND c.status = 'ok') AS comments,
        (SELECT COUNT(*) FROM reviews r WHERE r.user_id = u.id) AS reviews
        FROM users u WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT ? OFFSET ?`, [...pa, PAGE, off]),
      one(db, `SELECT COUNT(*) AS n FROM users u WHERE ${where.join(' AND ')}`, pa),
    ]);
    return json({ ok: true, members: rows.map(r => ({ ...r, level: levelOf(r.exp) })), total: cnt.n, page, pages: Math.max(1, Math.ceil(cnt.n / PAGE)) });
  },
  'PUT members': async (ctx, url, id, b) => {
    const db = ctx.env.DB;
    const u = await one(db, 'SELECT * FROM users WHERE id = ?', [id]);
    if (!u) throw new HttpError('회원을 찾을 수 없습니다.', 404);
    if (b.action === 'suspend') { await run(db, `UPDATE users SET status = 'suspended' WHERE id = ?`, [id]); return json({ ok: true, message: '이용을 정지했어요.' }); }
    if (b.action === 'activate') { await run(db, `UPDATE users SET status = 'active' WHERE id = ?`, [id]); return json({ ok: true, message: '정지를 풀었어요.' }); }
    if (b.action === 'points') {
      const amount = toInt(b.amount, 0);
      if (!amount || Math.abs(amount) > 100000) throw new HttpError('조정할 점수를 확인해 주세요.');
      await award(db, id, 'admin', '', amount);
      await checkBadges(db, id);
      await notify(db, id, 'points', `운영팀이 점수 ${amount > 0 ? '+' : ''}${amount}점을 ${amount > 0 ? '지급' : '조정'}했어요.${b.reason ? ` (${cleanText(b.reason, 60)})` : ''}`, '/me');
      return json({ ok: true, message: '점수를 반영했어요.' });
    }
    if (b.action === 'reset_password') {
      if (u.provider !== 'local' && !u.password_hash) throw new HttpError('카카오·구글로 가입한 회원이라 비밀번호가 없습니다.');
      const temp = `${randomCode(4)}-${randomCode(4)}-${randomCode(4)}`.toLowerCase();
      await run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(temp), id]);
      return json({ ok: true, temp, message: '임시 비밀번호를 만들었어요. 회원에게 직접 전달하고, 로그인 후 바꾸도록 안내해 주세요.' });
    }
    throw new HttpError('알 수 없는 요청입니다.');
  },

  /* ---------- 커뮤니티 ---------- */
  'GET posts': async (ctx, url) => {
    const db = ctx.env.DB; const { page, off } = paging(url);
    const where = ['1=1'], pa = [];
    const board = url.searchParams.get('board'); if (BOARDS[board]) { where.push('p.board = ?'); pa.push(board); }
    const st = url.searchParams.get('status'); if (['ok', 'hidden', 'deleted'].includes(st)) { where.push('p.status = ?'); pa.push(st); }
    const q = url.searchParams.get('q'); if (q) { where.push('(p.title LIKE ? OR p.body LIKE ? OR u.nickname LIKE ?)'); pa.push(like(q), like(q), like(q)); }
    const [rows, cnt] = await Promise.all([
      all(db, `SELECT p.id, p.board, p.title, substr(p.body, 1, 140) AS excerpt, p.views, p.likes, p.comments_n, p.pinned, p.best, p.status, p.created_at, p.user_id, u.nickname,
        (SELECT COUNT(*) FROM flags f WHERE f.target_type = 'post' AND f.target_id = p.id AND f.status = 'open') AS flags
        FROM posts p JOIN users u ON u.id = p.user_id WHERE ${where.join(' AND ')} ORDER BY p.id DESC LIMIT ? OFFSET ?`, [...pa, PAGE, off]),
      one(db, `SELECT COUNT(*) AS n FROM posts p JOIN users u ON u.id = p.user_id WHERE ${where.join(' AND ')}`, pa),
    ]);
    return json({ ok: true, posts: rows, boards: Object.fromEntries(Object.entries(BOARDS).map(([k, v]) => [k, v.name])), total: cnt.n, page, pages: Math.max(1, Math.ceil(cnt.n / PAGE)) });
  },
  'PUT posts': async (ctx, url, id, b) => {
    const db = ctx.env.DB;
    const p = await one(db, 'SELECT * FROM posts WHERE id = ?', [id]);
    if (!p) throw new HttpError('글을 찾을 수 없습니다.', 404);
    const set = { hide: `status = 'hidden'`, show: `status = 'ok'`, pin: 'pinned = 1', unpin: 'pinned = 0', best: 'best = 1', unbest: 'best = 0' }[b.action];
    if (!set) throw new HttpError('알 수 없는 요청입니다.');
    await run(db, `UPDATE posts SET ${set} WHERE id = ?`, [id]);
    if (b.action === 'best' && !p.best) { await award(db, p.user_id, 'best', `post:${id}`); await checkBadges(db, p.user_id); await notify(db, p.user_id, 'best', `「${p.title.slice(0, 20)}」 글이 베스트에 뽑혔어요.`, `/community/post/${id}`); }
    if (b.action === 'hide') await notify(db, p.user_id, 'mod', `「${p.title.slice(0, 20)}」 글이 운영 기준에 따라 가려졌어요.${b.reason ? ` 사유: ${cleanText(b.reason, 80)}` : ''}`, '/help');
    return json({ ok: true });
  },
  'GET comments': async (ctx, url) => {
    const db = ctx.env.DB; const { page, off } = paging(url);
    const rows = await all(db, `SELECT c.id, c.post_id, c.body, c.status, c.as_host, c.created_at, u.nickname, p.title FROM comments c JOIN users u ON u.id = c.user_id JOIN posts p ON p.id = c.post_id ORDER BY c.id DESC LIMIT ? OFFSET ?`, [PAGE, off]);
    return json({ ok: true, comments: rows, page });
  },
  'PUT comments': async (ctx, url, id, b) => {
    const db = ctx.env.DB;
    const c = await one(db, 'SELECT * FROM comments WHERE id = ?', [id]);
    if (!c) throw new HttpError('댓글을 찾을 수 없습니다.', 404);
    const to = b.action === 'show' ? 'ok' : 'hidden';
    if (c.status !== to) {
      await run(db, 'UPDATE comments SET status = ? WHERE id = ?', [to, id]);
      await run(db, `UPDATE posts SET comments_n = (SELECT COUNT(*) FROM comments WHERE post_id = ? AND status = 'ok') WHERE id = ?`, [c.post_id, c.post_id]);
    }
    return json({ ok: true });
  },

  /* ---------- 리뷰·문의 ---------- */
  'GET reviews': async (ctx, url) => {
    const { page, off } = paging(url);
    const rows = await all(ctx.env.DB, `SELECT v.id, v.rating, v.body, v.reply, v.status, v.created_at, s.name AS space_name, s.slug, u.nickname FROM reviews v JOIN spaces s ON s.id = v.space_id LEFT JOIN users u ON u.id = v.user_id ORDER BY v.id DESC LIMIT ? OFFSET ?`, [PAGE, off]);
    return json({ ok: true, reviews: rows, page });
  },
  'PUT reviews': async (ctx, url, id, b) => { await run(ctx.env.DB, 'UPDATE reviews SET status = ? WHERE id = ?', [b.action === 'show' ? 'visible' : 'hidden', id]); return json({ ok: true }); },
  'GET inquiries': async (ctx, url) => {
    const { page, off } = paging(url);
    const rows = await all(ctx.env.DB, `SELECT q.id, q.body, q.answer, q.secret, q.status, q.created_at, q.answered_at, s.name AS space_name, s.slug, u.nickname FROM inquiries q JOIN spaces s ON s.id = q.space_id JOIN users u ON u.id = q.user_id ORDER BY q.id DESC LIMIT ? OFFSET ?`, [PAGE, off]);
    return json({ ok: true, inquiries: rows, page });
  },
  'PUT inquiries': async (ctx, url, id, b) => { await run(ctx.env.DB, 'UPDATE inquiries SET status = ? WHERE id = ?', [b.action === 'show' ? 'ok' : 'hidden', id]); return json({ ok: true }); },

  /* ---------- 신고 ---------- */
  'GET flags': async (ctx, url) => {
    const db = ctx.env.DB; const st = url.searchParams.get('status') === 'done' ? `f.status != 'open'` : `f.status = 'open'`;
    const rows = await all(db, `SELECT f.id, f.target_type, f.target_id, f.reason, f.status, f.created_at, u.nickname AS reporter,
      CASE f.target_type
        WHEN 'post' THEN (SELECT title FROM posts WHERE id = f.target_id)
        WHEN 'comment' THEN (SELECT substr(body, 1, 120) FROM comments WHERE id = f.target_id)
        WHEN 'review' THEN (SELECT substr(body, 1, 120) FROM reviews WHERE id = f.target_id)
        WHEN 'inquiry' THEN (SELECT substr(body, 1, 120) FROM inquiries WHERE id = f.target_id)
        WHEN 'space' THEN (SELECT name FROM spaces WHERE id = f.target_id) END AS target_text,
      CASE f.target_type
        WHEN 'post' THEN '/community/post/' || f.target_id
        WHEN 'comment' THEN '/community/post/' || (SELECT post_id FROM comments WHERE id = f.target_id)
        WHEN 'review' THEN '/space/' || (SELECT s.slug FROM reviews v JOIN spaces s ON s.id = v.space_id WHERE v.id = f.target_id) || '#reviews'
        WHEN 'inquiry' THEN '/space/' || (SELECT s.slug FROM inquiries q JOIN spaces s ON s.id = q.space_id WHERE q.id = f.target_id) || '#qna'
        WHEN 'space' THEN '/space/' || (SELECT slug FROM spaces WHERE id = f.target_id) END AS link
      FROM flags f LEFT JOIN users u ON u.id = f.user_id WHERE ${st} ORDER BY f.id DESC LIMIT 200`);
    return json({ ok: true, flags: rows });
  },
  'PUT flags': async (ctx, url, id, b) => {
    const db = ctx.env.DB;
    const f = await one(db, 'SELECT * FROM flags WHERE id = ?', [id]);
    if (!f) throw new HttpError('신고를 찾을 수 없습니다.', 404);
    if (b.action === 'hide') {
      const t = { post: [`UPDATE posts SET status = 'hidden' WHERE id = ?`], comment: [`UPDATE comments SET status = 'hidden' WHERE id = ?`], review: [`UPDATE reviews SET status = 'hidden' WHERE id = ?`], inquiry: [`UPDATE inquiries SET status = 'hidden' WHERE id = ?`] }[f.target_type];
      if (!t) throw new HttpError('공간 신고는 공간 메뉴에서 비공개로 처리해 주세요.');
      await run(db, t[0], [f.target_id]);
      if (f.target_type === 'comment') await run(db, `UPDATE posts SET comments_n = (SELECT COUNT(*) FROM comments c WHERE c.post_id = posts.id AND c.status = 'ok') WHERE id = (SELECT post_id FROM comments WHERE id = ?)`, [f.target_id]);
      await run(db, `UPDATE flags SET status = 'done' WHERE target_type = ? AND target_id = ? AND status = 'open'`, [f.target_type, f.target_id]);
      return json({ ok: true, message: '가리고 신고를 닫았어요.' });
    }
    await run(db, `UPDATE flags SET status = 'dismissed' WHERE id = ?`, [id]);
    return json({ ok: true, message: '문제없음으로 닫았어요.' });
  },

  /* ---------- 예약 신청 현황 ---------- */
  'GET requests': async (ctx, url) => {
    const { page, off } = paging(url);
    const db = ctx.env.DB;
    const [rows, st] = await Promise.all([
      all(db, `SELECT b.id, b.date, b.slot_name, b.people, b.status, b.created_at, b.replied_at, b.name, s.name AS space_name, s.slug, h.name AS host_name,
        CAST((julianday(b.replied_at) - julianday(b.created_at)) * 24 * 60 AS INTEGER) AS reply_min
        FROM booking_requests b JOIN spaces s ON s.id = b.space_id JOIN hosts h ON h.id = s.host_id ORDER BY b.id DESC LIMIT ? OFFSET ?`, [PAGE, off]),
      all(db, `SELECT status, COUNT(*) AS n FROM booking_requests GROUP BY status`),
    ]);
    return json({ ok: true, requests: rows, by_status: Object.fromEntries(st.map(r => [r.status, r.n])), page });
  },

  /* ---------- 입점 신청·제휴 제안·AI 연결 현황 ---------- */
  'GET intake': async (ctx, url) => {
    const db = ctx.env.DB;
    const st = url.searchParams.get('status') || 'open';
    const where = st === 'all' ? '1=1' : st === 'open' ? `status IN ('new','reviewing','need_info')` : 'status = ?';
    const pa = ['all', 'open'].includes(st) ? [] : [st];
    const [apps, ptns, ac, pc, usage, keys] = await Promise.all([
      all(db, `SELECT * FROM host_applications WHERE ${where} ORDER BY id DESC LIMIT 100`, pa),
      all(db, `SELECT * FROM partnership_inquiries WHERE ${st === 'open' ? `status IN ('new','reviewing')` : where} ORDER BY id DESC LIMIT 100`, pa),
      all(db, `SELECT status, COUNT(*) AS n FROM host_applications GROUP BY status`),
      all(db, `SELECT status, COUNT(*) AS n FROM partnership_inquiries GROUP BY status`),
      all(db, `SELECT metric, k, SUM(n) AS n FROM kpi_daily WHERE day >= date('now', '+9 hours', '-29 day') AND metric IN ('mcp_call','mcp_client','api_call','agent_ua','discovery','application','partnership','request_src') GROUP BY metric, k ORDER BY n DESC`),
      one(db, `SELECT COUNT(*) AS n, COUNT(DISTINCT host_id) AS hosts, SUM(calls) AS calls FROM host_agent_keys WHERE revoked = 0`),
    ]);
    const settings = await getSettings(db);
    const site = canonicalSite(ctx.env, ctx.request, settings);
    const pj = (v) => { try { return JSON.parse(v || '[]'); } catch { return []; } };
    return json({ ok: true, site, app_status: APP_STATUS, partner_status: PARTNER_STATUS, partner_kinds: PARTNER_KINDS,
      applications: apps.map(a => ({ ...a, photo_urls: pj(a.photo_urls_json), amenities: pj(a.amenities_json), wants: pj(a.wants_json) })), partnerships: ptns,
      counts: { applications: Object.fromEntries(ac.map(r => [r.status, r.n])), partnerships: Object.fromEntries(pc.map(r => [r.status, r.n])) },
      usage, keys });
  },
  'PUT applications': async (ctx, url, id, b) => {
    const db = ctx.env.DB;
    const settings = await getSettings(db);
    const site = canonicalSite(ctx.env, ctx.request, settings);
    if (b.action === 'convert') {
      const r = await convertApplication(ctx.env, id);
      return json({ ok: true, ...r, start_url: r.claim_token ? `${site}/host/app#start/${r.claim_token}` : '', message: r.existing_host ? '같은 이메일의 호스트 계정이 있어 그 계정에 공간 초안을 붙였습니다. 호스트에게 로그인해서 확인하라고 안내해 주세요.' : '호스트 계정과 공간 초안을 만들었습니다. 아래 시작 링크를 호스트 이메일·문자로 보내 주세요(14일 유효, 한 번만 보입니다).' });
    }
    if (b.action === 'relink') {
      const a = await one(db, 'SELECT host_id FROM host_applications WHERE id = ?', [id]);
      if (!a || !a.host_id) throw new HttpError('아직 계정을 만들지 않은 신청입니다.');
      const h = await one(db, `SELECT password_hash FROM hosts WHERE id = ?`, [a.host_id]);
      if (h && h.password_hash !== '!claim') throw new HttpError('호스트가 이미 비밀번호를 정했습니다. 비밀번호를 잊었다면 호스트 메뉴에서 처리해 주세요.');
      const t = await newClaimToken(db, a.host_id);
      return json({ ok: true, start_url: `${site}/host/app#start/${t}`, message: '새 시작 링크를 만들었습니다. 이전 링크는 더 이상 쓸 수 없습니다.' });
    }
    const status = Object.keys(APP_STATUS).includes(b.status) ? b.status : null;
    if (!status) throw new HttpError('상태를 골라 주세요.');
    await run(db, `UPDATE host_applications SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?`, [status, cleanText(b.note, 500), id]);
    return json({ ok: true, message: '바꿨어요.' });
  },
  'PUT partnerships': async (ctx, url, id, b) => {
    const status = Object.keys(PARTNER_STATUS).includes(b.status) ? b.status : null;
    if (!status) throw new HttpError('상태를 골라 주세요.');
    await run(ctx.env.DB, `UPDATE partnership_inquiries SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?`, [status, cleanText(b.note, 500), id]);
    return json({ ok: true, message: '바꿨어요.' });
  },

  /* ---------- 로그인 연동·도메인 상태 ---------- */
  'GET integrations': async (ctx) => {
    const settings = await getSettings(ctx.env.DB);
    const site = canonicalSite(ctx.env, ctx.request, settings);
    const base = settings.primary_host ? `https://${settings.primary_host}` : site;
    return json({ ok: true, site, primary_host: settings.primary_host || '', domain_live: settings.domain_live === '1',
      google: !!(ctx.env.GOOGLE_CLIENT_ID && ctx.env.GOOGLE_CLIENT_SECRET), kakao: !!ctx.env.KAKAO_REST_KEY,
      session_secret: !!ctx.env.SESSION_SECRET, images: !!ctx.env.IMAGES,
      redirect: { google: `${base}/auth/google/callback`, kakao: `${base}/auth/kakao/callback` },
      indexnow_key: settings.indexnow_key || '', sitemap: `${base}/sitemap.xml`, rss: `${base}/rss.xml`, llms: `${base}/llms.txt` });
  },
};

async function handle(context) {
  await requireAdmin(context);
  const parts = (context.params.path || []).filter(Boolean);
  const url = new URL(context.request.url);
  const m = context.request.method;
  const fn = R[`${m} ${parts[0]}`];
  if (!fn) throw new HttpError('없는 주소입니다.', 404);
  if (m === 'GET') return fn(context, url);
  const id = toInt(parts[1]);
  if (!id) throw new HttpError('대상을 찾을 수 없습니다.', 404);
  return fn(context, url, id, await readBody(context.request));
}
export const onRequestGet = api(handle);
export const onRequestPut = api(handle);
