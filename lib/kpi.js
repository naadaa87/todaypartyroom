// 방문·활동 집계 (관리자 → KPI)
import { all, one } from './db.js';
import { todayStr, addDays, nowKST, pad2 } from './util.js';

const BOT = /bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|facebookexternalhit|kakaotalk-scrap|yeti|daum|bingpreview|python|curl|wget|axios|node-fetch/i;

export function pageType(path) {
  const p = String(path || '/');
  if (p === '/') return 'home';
  if (p.startsWith('/space/')) return /\/deal\//.test(p) ? 'deal' : 'space';
  if (p.startsWith('/deals') || p === '/events') return 'deals';
  if (p.startsWith('/community/post/')) return 'post';
  if (p.startsWith('/community')) return 'community';
  if (p.startsWith('/magazine')) return 'magazine';
  if (p.startsWith('/theme/') || p.startsWith('/capacity/')) return 'theme';
  if (p.startsWith('/spaces') || p.startsWith('/search') || p.startsWith('/compare')) return 'search';
  if (/^\/(games|play|room|live)/.test(p)) return 'play';
  if (/^\/(tools|planner|invite|prep|i\/)/.test(p)) return 'tools';
  if (p.startsWith('/together')) return 'community';
  if (p.startsWith('/ranking')) return 'ranking';
  if (p.startsWith('/host')) return 'host';
  if (/^\/(login|signup|me)/.test(p)) return 'member';
  if (/^\/(help|faq|about|terms|privacy)/.test(p)) return 'info';
  return 'region';
}
export const PAGE_TYPE_LABEL = { home: '첫 화면', space: '공간 상세', deal: '딜 상세', deals: '특가 목록', region: '지역', theme: '테마·인원', search: '찾기·비교', community: '커뮤니티 목록', post: '게시글', magazine: '가이드', tools: '파티 준비(플래너·초대장)', play: '놀기(게임·놀이터·방)', ranking: '랭킹', host: '호스트 안내', member: '로그인·마이', info: '안내·약관' };

const UPSERT = `INSERT INTO kpi_daily (day, metric, k, n) VALUES (?, ?, ?, ?) ON CONFLICT(day, metric, k) DO UPDATE SET n = n + excluded.n`;
export async function bump(db, metric, k = '', n = 1) {
  try { await db.prepare(UPSERT).bind(todayStr(), metric, String(k || '').slice(0, 120), n).run(); } catch (e) { /* 집계 실패는 무시 */ }
}

/** 화면에서 보내는 페이지 조회 1건 */
export async function recordPv(db, b, request) {
  try {
    const ua = request.headers.get('user-agent') || '';
    if (!ua || BOT.test(ua)) return;
    const path = String(b.p || '/').split('?')[0].slice(0, 120);
    if (!path.startsWith('/') || /^\/(admin|api|host\/app)/.test(path)) return;
    const vid = String(b.v || '').replace(/[^a-z0-9]/gi, '').slice(0, 24);
    if (vid.length < 8) return;
    const day = todayStr();
    const st = [
      db.prepare(UPSERT).bind(day, 'pv', '', 1),
      db.prepare(UPSERT).bind(day, 'pvt', pageType(path), 1),
      db.prepare(UPSERT).bind(day, 'path', path, 1),
      db.prepare(UPSERT).bind(day, 'hour', pad2(nowKST().getUTCHours()), 1),
    ];
    const ins = await db.prepare('INSERT OR IGNORE INTO kpi_visitors (day, vid) VALUES (?, ?)').bind(day, vid).run();
    if (ins.meta && ins.meta.changes) {
      st.push(db.prepare(UPSERT).bind(day, 'uv', '', 1));
      st.push(db.prepare(UPSERT).bind(day, 'dev', /Mobi|Android|iPhone/i.test(ua) ? '모바일' : 'PC', 1));
      if (b.n) st.push(db.prepare(UPSERT).bind(day, 'newv', '', 1));
      const ref = String(b.r || '').toLowerCase().replace(/^www\./, '').slice(0, 60);
      st.push(db.prepare(UPSERT).bind(day, 'ref', ref && /^[a-z0-9.-]+$/.test(ref) ? ref : '직접 방문', 1));
    }
    if (Math.random() < 0.005) st.push(db.prepare('DELETE FROM kpi_visitors WHERE day < ?').bind(addDays(day, -40)));
    await db.batch(st);
  } catch (e) { /* 집계 실패는 화면에 영향을 주지 않습니다 */ }
}

/** 관리자 KPI: 기간 합계·전 기간 대비·일별 추이·상위 목록 */
export async function kpiReport(db, days = 30) {
  const today = todayStr();
  const from = addDays(today, -(days - 1)), prevFrom = addDays(from, -days), prevTo = addDays(from, -1);
  const SINGLE = ['uv', 'pv', 'newv', 'signup', 'request', 'inquiry', 'review', 'post', 'comment', 'wish', 'claim', 'view_space', 'click_channel', 'click_deal', 'search', 'subscribe', 'host_signup', 'space_submit'];
  const ph = SINGLE.map(() => '?').join(',');
  const [cur, prev, daily, pvt, paths, refs, hours, devs, topSpaces, chan, searches, pipeline, totals] = await Promise.all([
    all(db, `SELECT metric, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric IN (${ph}) GROUP BY metric`, [from, today, ...SINGLE]),
    all(db, `SELECT metric, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric IN (${ph}) GROUP BY metric`, [prevFrom, prevTo, ...SINGLE]),
    all(db, `SELECT day, metric, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric IN ('uv','pv','signup','request','claim','click_channel','view_space','post') GROUP BY day, metric`, [from, today]),
    all(db, `SELECT k, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric = 'pvt' GROUP BY k ORDER BY n DESC`, [from, today]),
    all(db, `SELECT k, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric = 'path' GROUP BY k ORDER BY n DESC LIMIT 20`, [from, today]),
    all(db, `SELECT k, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric = 'ref' GROUP BY k ORDER BY n DESC LIMIT 12`, [from, today]),
    all(db, `SELECT k, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric = 'hour' GROUP BY k ORDER BY k`, [from, today]),
    all(db, `SELECT k, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric = 'dev' GROUP BY k ORDER BY n DESC`, [from, today]),
    all(db, `SELECT s.id, s.name, s.slug,
        SUM(CASE WHEN e.type = 'view_space' THEN 1 ELSE 0 END) AS views,
        SUM(CASE WHEN e.type = 'click_channel' THEN 1 ELSE 0 END) AS clicks,
        (SELECT COUNT(*) FROM booking_requests b WHERE b.space_id = s.id AND date(b.created_at, '+9 hours') >= ?) AS reqs
      FROM event_log e JOIN spaces s ON s.id = e.space_id WHERE date(e.created_at, '+9 hours') >= ? GROUP BY s.id ORDER BY views DESC LIMIT 15`, [from, from]),
    all(db, `SELECT k, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric = 'channel' GROUP BY k ORDER BY n DESC`, [from, today]),
    all(db, `SELECT k, SUM(n) AS n FROM kpi_daily WHERE day BETWEEN ? AND ? AND metric = 'q' GROUP BY k ORDER BY n DESC LIMIT 15`, [from, today]),
    all(db, `SELECT status, COUNT(*) AS n FROM spaces GROUP BY status`),
    one(db, `SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM hosts) AS hosts, (SELECT COUNT(*) FROM posts WHERE status = 'ok') AS posts,
      (SELECT COUNT(*) FROM reviews WHERE status = 'visible') AS reviews, (SELECT COUNT(*) FROM booking_requests) AS requests, (SELECT COUNT(*) FROM booking_requests WHERE status = 'new') AS requests_new,
      (SELECT COUNT(*) FROM booking_requests WHERE status != 'new') AS requests_replied`),
  ]);
  const sum = Object.fromEntries(SINGLE.map(m => [m, 0])), before = { ...sum };
  for (const r of cur) sum[r.metric] = r.n;
  for (const r of prev) before[r.metric] = r.n;
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const series = {};
  for (const r of daily) { (series[r.metric] = series[r.metric] || {})[r.day] = r.n; }
  return {
    days, from, to: today, sum, before, dates,
    series: Object.fromEntries(Object.entries(series).map(([m, o]) => [m, dates.map(d => o[d] || 0)])),
    page_types: pvt, paths, refs, hours, devices: devs, top_spaces: topSpaces, channels: chan, searches,
    pipeline: Object.fromEntries(pipeline.map(r => [r.status, r.n])), totals,
  };
}
