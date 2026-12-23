// 페이지 공통 컨텍스트 + 자주 쓰는 조회
import { all, getSettings, getRegions } from './db.js';
import { cookies, todayStr } from './util.js';
import { canonicalSite } from './seo.js';

export async function pageCtx(context) {
  const { env, request } = context;
  const [settings, regions, themes] = await Promise.all([getSettings(env.DB), getRegions(env.DB), all(env.DB, 'SELECT * FROM themes ORDER BY sort, id')]);
  const c = cookies(request);
  const region = c.tpr_region ? regions.byId.get(Number(c.tpr_region)) || null : null;
  return { env, db: env.DB, request, settings, regions, themes, region, site: canonicalSite(env, request, settings), url: new URL(request.url) };
}

// 샘플 공간(호스트 9001)은 실제 공간이 10곳 넘게 쌓이면 목록에서 자동으로 빠집니다.
export const NO_SAMPLE = `(s.host_id != 9001 OR (SELECT COUNT(*) FROM spaces rs WHERE rs.status = 'approved' AND rs.host_id != 9001) < 10)`;
/** 노출 가능한 공간 조건(업종 구분 없이) */
export const LIVE_ANY_SQL = `s.status = 'approved' AND ${NO_SAMPLE} AND ((s.subscription_status IN ('trial','active') AND (s.subscription_until IS NULL OR s.subscription_until >= ?)) OR (s.subscription_status = 'cancelled' AND s.subscription_until >= ?))`;
/** 파티룸·라운지만. 식당·카페·주점은 /dining 에서 따로 보여 준다 */
export const LIVE_SQL = `s.venue_type NOT IN ('restaurant','cafe','pub') AND ${LIVE_ANY_SQL}`;
export const DINING_SQL = `s.venue_type IN ('restaurant','cafe','pub') AND ${LIVE_ANY_SQL}`;
export const LIVE_PARAMS = () => [todayStr(), todayStr()];

const RATING_COLS = `(SELECT ROUND(AVG(rating), 1) FROM reviews rv WHERE rv.space_id = s.id AND rv.status = 'visible' AND rv.rating > 0) AS rating,
  (SELECT COUNT(*) FROM reviews rv WHERE rv.space_id = s.id AND rv.status = 'visible') AS review_n`;

/** 공개된 공간 목록. 조건: 지역·테마·인원·예산(평일 최저가)·시설·검색어, 정렬: new | price | cap | popular | rating */
export async function liveSpaces(db, { areaIds, themeId, limit = 60, people, maxPrice, amenity, q, sort = 'new', ids, dining = false, venue, minCap } = {}) {
  const params = LIVE_PARAMS();
  let where = dining ? DINING_SQL : ids && ids.length ? LIVE_ANY_SQL : LIVE_SQL;
  if (venue) { where += ` AND s.venue_type = ?`; params.push(venue); }
  if (minCap) { where += ` AND s.capacity_max >= ? AND NOT (s.venue_type = 'lounge' AND s.capacity_max < 40)`; params.push(minCap); }
  if (dining && people) { where += ` AND s.capacity_max >= ?`; params.push(people); people = 0; }
  if (areaIds && areaIds.length) { where += ` AND s.region_id IN (${areaIds.map(() => '?').join(',')})`; params.push(...areaIds); }
  if (ids && ids.length) { where += ` AND s.id IN (${ids.map(() => '?').join(',')})`; params.push(...ids); }
  if (themeId) { where += ` AND s.id IN (SELECT space_id FROM space_themes WHERE theme_id = ?)`; params.push(themeId); }
  if (people) { where += ` AND s.capacity_max >= ? AND s.capacity_std <= ?`; params.push(people, Math.max(people, 2)); }
  if (maxPrice) { where += ` AND (SELECT MIN(price_weekday) FROM slots sl WHERE sl.space_id = s.id AND sl.active = 1) <= ?`; params.push(maxPrice); }
  if (amenity) { where += ` AND s.amenities_json LIKE ?`; params.push(`%"${String(amenity).replace(/[%_"]/g, '')}"%`); }
  if (q) { const k = `%${String(q).replace(/[%_]/g, '')}%`; where += ` AND (s.name LIKE ? OR s.intro LIKE ? OR s.address LIKE ? OR r.name LIKE ? OR s.amenities_json LIKE ? OR s.group_json LIKE ?)`; params.push(k, k, k, k, k, k); }
  const order = { price: 'min_price IS NULL, min_price ASC', cap: 's.capacity_max DESC', popular: 's.views DESC', rating: 'rating IS NULL, rating DESC, review_n DESC' }[sort] || 's.updated_at DESC';
  return await all(db, `SELECT s.*, r.name AS region_name, (SELECT MIN(price_weekday) FROM slots sl WHERE sl.space_id = s.id AND sl.active = 1) AS min_price, (SELECT MIN(price_weekend) FROM slots sl WHERE sl.space_id = s.id AND sl.active = 1 AND sl.price_weekend > 0) AS min_weekend, ${RATING_COLS}
    FROM spaces s LEFT JOIN regions r ON r.id = s.region_id WHERE ${where} ORDER BY ${order}, s.id DESC LIMIT ${Number(limit)}`, params);
}

/** 지역(area)별 노출 공간 수 */
export async function areaCounts(db) {
  const rows = await all(db, `SELECT s.region_id AS id, COUNT(*) AS n FROM spaces s WHERE ${LIVE_SQL} GROUP BY s.region_id`, LIVE_PARAMS());
  return new Map(rows.map(r => [r.id, r.n]));
}
export function countInRegion(regions, region, counts) {
  let n = 0; const walk = r => { if (r.level === 'area') n += counts.get(r.id) || 0; (r.children || []).forEach(walk); }; walk(region); return n;
}
