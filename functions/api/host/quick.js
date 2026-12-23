// 간편 등록: 4단계(기본정보 → 사진 → 요금·예약 → 소개·검수 요청)를 한 주소로 처리합니다.
// GET  ?space_id=          진행 상태 + 자동 작성 초안
// GET  ?suggest=1&sido=&sigungu=&bname=&address=   주소로 상권 추천
// POST { step: basic | photos | price | finish, space_id?, ... }
import { api, requireHost, HttpError } from '../../../lib/auth.js';
import { one, all, run, insertId, getRegions, getSettings } from '../../../lib/db.js';
import { json, readBody, toInt, toWon, clamp, parseJSON, won } from '../../../lib/util.js';
import { ownSpace, serializeSpace, checkReady, pickSpaceFields, defaultSlug } from '../../../lib/host-api.js';
import { isDining, venueType, diningDraft, groupIssues, DINING_AMENITIES, VENUES } from '../../../lib/venues.js';
import { romanize } from '../../../lib/romanize.js';
import { onRequestPut as slotsPut } from './spaces/[id]/slots.js';
import { onRequestPost as submitPost } from './spaces/[id]/submit.js';

/* ---------- 주소 → 상권 ---------- */
const SIDO = { 서울특별시: '서울', 경기도: '경기', 인천광역시: '인천', 부산광역시: '부산', 대구광역시: '대구', 대전광역시: '대전', 광주광역시: '광주', 울산광역시: '울산', 세종특별자치시: '세종', 강원도: '강원', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전라북도: '전북', 전북특별자치도: '전북', 전라남도: '전남', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주' };
const SI_SLUG = { 서울: 'seoul', 경기: 'gyeonggi', 인천: 'incheon', 부산: 'busan', 대구: 'daegu', 대전: 'daejeon', 광주: 'gwangju', 울산: 'ulsan', 세종: 'sejong', 강원: 'gangwon', 충북: 'chungbuk', 충남: 'chungnam', 전북: 'jeonbuk', 전남: 'jeonnam', 경북: 'gyeongbuk', 경남: 'gyeongnam', 제주: 'jeju' };
const normSido = s => { s = String(s || '').trim(); return SIDO[s] || s.replace(/(특별자치시|특별자치도|특별시|광역시|도)$/, '') || s; };
// 법정동 → 기존 상권 (주소 검색 결과의 동 이름으로 상권을 고를 때 씁니다)
const DONG_ALIAS = {
  홍대: ['서교', '동교'], '합정·상수': ['합정', '상수', '당인'], 연남: ['연남'], 망원: ['망원'],
  신촌: ['창천', '노고산', '신촌'], 이대: ['대현', '대신'], 강남역: ['역삼', '서초'], 역삼: ['역삼'], '삼성·선릉': ['삼성', '대치'], '압구정·청담': ['압구정', '신사', '청담', '논현'],
  건대: ['화양'], '구의·자양': ['구의', '자양'], 잠실: ['잠실', '신천'], '석촌·송리단길': ['석촌', '송파', '방이'], 종로: ['관철', '인사', '익선', '낙원', '종로'], '혜화·대학로': ['혜화', '명륜', '동숭'],
  을지로: ['을지로', '충무로', '저', '수표', '인현'], 명동: ['명동', '회현', '남대문로'], 신림: ['신림', '서원', '신원', '난곡'], 서울대입구: ['봉천', '낙성대', '인헌', '청룡', '행운'], 노량진: ['노량진'], '사당·이수': ['사당'],
  이태원: ['이태원', '한남'], 용산역: ['한강로', '원효로'], '교대·서초': ['서초', '반포'], 영등포역: ['영등포', '당산'], 여의도: ['여의도', '여의'], 성수: ['성수'], 왕십리: ['행당', '도선', '왕십리'], 마곡: ['마곡', '가양', '발산'], 노원역: ['상계', '중계'],
  '수원역·인계동': ['인계', '매산', '고등'], 광교: ['이의', '하동', '원천'], '분당·서현': ['서현', '수내', '정자'], 판교: ['백현', '삼평', '판교'], 일산: ['장항', '백석', '마두', '주엽', '대화'], 부천역: ['심곡', '원미'], '수지·죽전': ['죽전', '풍덕천', '상현'], '범계·평촌': ['호계', '평촌'], 부평역: ['부평'],
};
const guShort = g => { const t = String(g || '').replace(/(시|군|구)$/, ''); return t.length >= 2 ? t : String(g || ''); };
const areaBase = b => String(b || '').trim().replace(/\d*(동|가|읍|면|리)$/, '').replace(/\d+$/, '');

function parseAddr(q) {
  let sido = normSido(q.sido), sigungu = String(q.sigungu || '').trim(), bname = String(q.bname || '').trim();
  const addr = String(q.address || '').trim();
  if ((!sido || !sigungu) && addr) {
    const t = addr.split(/\s+/);
    sido = sido || normSido(t[0]);
    sigungu = sigungu || t[1] || '';
    if (!bname) bname = (t.slice(2).find(x => /(동|가|읍|면)$/.test(x) && !/(로|길)$/.test(x)) || '');
  }
  const guName = sigungu.split(/\s+/)[0];
  return { sido, guName, bname };
}
async function suggestRegion(db, q) {
  const p = parseAddr(q);
  const R = await getRegions(db);
  const si = R.rows.find(r => r.level === 'si' && r.name === p.sido);
  const gu = si ? R.rows.find(r => r.level === 'gu' && r.parent_id === si.id && r.name === p.guName) : null;
  const areas = gu ? R.rows.filter(r => r.level === 'area' && r.parent_id === gu.id) : [];
  const base = areaBase(p.bname);
  const match = base ? (areas.find(a => (DONG_ALIAS[a.name] || []).includes(base)) || areas.find(a => a.name.split('·').some(n => n === base || base.startsWith(n) || n.startsWith(base)))) : null;
  return {
    sido: p.sido, sigungu: p.guName, bname: p.bname, found: !!gu,
    areas: areas.map(a => ({ id: a.id, name: a.name })),
    suggested_id: match ? match.id : (areas.length === 1 ? areas[0].id : null),
    // 동 이름을 모르면(직접 친 도로명 주소) 기존 상권 중에서 고르게 하고, 구 이름으로 새 상권을 만들지 않습니다.
    new_area: !p.sido || !p.guName || match ? '' : base ? base : (areas.length ? '' : guShort(p.guName)),
    preselect_new: !match && !areas.length,
  };
}
async function uniqueRegionSlug(db, parentId, base) {
  const root = (base || 'area').replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'area';
  let slug = root, n = 1;
  while (await one(db, 'SELECT id FROM regions WHERE parent_id IS ? AND slug = ?', [parentId, slug])) { n += 1; slug = `${root}-${n}`; }
  return slug;
}
/** 고른 상권 id 확인, 또는 주소로 새 상권(필요하면 시/도·구까지) 만들기 */
async function ensureRegion(db, b) {
  if (b.region_id && b.region_id !== 'new') {
    const r = await one(db, "SELECT id FROM regions WHERE id = ? AND level = 'area'", [toInt(b.region_id)]);
    if (r) return r.id;
  }
  const p = parseAddr(b);
  if (!p.sido || !p.guName) throw new HttpError('주소에서 시/도와 구·시·군을 찾지 못했어요. "주소 찾기"로 다시 입력해 주세요.');
  let si = await one(db, "SELECT id FROM regions WHERE level = 'si' AND name = ?", [p.sido]);
  if (!si) si = { id: await insertId(db, "INSERT INTO regions (level, parent_id, slug, name, sort) VALUES ('si', NULL, ?, ?, 90)", [await uniqueRegionSlug(db, null, SI_SLUG[p.sido] || romanize(p.sido)), p.sido]) };
  let gu = await one(db, "SELECT id FROM regions WHERE level = 'gu' AND parent_id = ? AND name = ?", [si.id, p.guName]);
  if (!gu) gu = { id: await insertId(db, "INSERT INTO regions (level, parent_id, slug, name, sort) VALUES ('gu', ?, ?, ?, 90)", [si.id, await uniqueRegionSlug(db, si.id, romanize(p.guName)), p.guName]) };
  const existing = await one(db, "SELECT COUNT(*) AS n FROM regions WHERE level = 'area' AND parent_id = ?", [gu.id]);
  const name = String(b.region_new_name || areaBase(p.bname) || (existing.n ? '' : guShort(p.guName))).trim().slice(0, 20);
  if (!name || name === p.guName) throw new HttpError('손님이 찾는 지역을 하나 골라 주세요. 가장 가까운 곳이면 돼요.');
  const same = await one(db, "SELECT id FROM regions WHERE level = 'area' AND parent_id = ? AND name = ?", [gu.id, name]);
  if (same) return same.id;
  return insertId(db, "INSERT INTO regions (level, parent_id, slug, name, sort) VALUES ('area', ?, ?, ?, 90)", [gu.id, await uniqueRegionSlug(db, gu.id, romanize(name)), name]);
}

/* ---------- 자동 초안 ---------- */
const hasBatchim = w => { const c = String(w || '').trim().slice(-1).charCodeAt(0) - 0xac00; return c >= 0 && c <= 11171 ? c % 28 !== 0 : false; };
const josa = (w, a, b) => `${w}${hasBatchim(w) ? a : b}`;
async function drafts(db, s, slots) {
  const region = s.region_id ? await one(db, 'SELECT r.name, g.name AS gu FROM regions r LEFT JOIN regions g ON g.id = r.parent_id WHERE r.id = ?', [s.region_id]) : null;
  const themes = await all(db, 'SELECT t.name FROM themes t JOIN space_themes st ON st.theme_id = t.id WHERE st.space_id = ?', [s.id]);
  const am = parseJSON(s.amenities_json, []);
  if (isDining(s.venue_type)) return diningDraft(s, region, am);
  const where = region ? `${region.gu ? region.gu + ' ' : ''}${region.name}` : '';
  const intro = [region ? region.name : '', `최대 ${s.capacity_max}명`, am.slice(0, 2).join('·')].filter(Boolean).join(' · ') + (s.venue_type === 'lounge' ? ' 라운지' : ' 파티룸');
  const fit = themes.length ? themes.map(t => t.name.replace('·', ', ')).slice(0, 3).join(', ') : '생일파티, 친구 모임, 작은 회식';
  const lines = [
    `${josa(s.name, '은', '는')} ${where ? where + '에 있는 ' : ''}${s.venue_type === 'lounge' ? '라운지·세미나 공간' : '파티룸'}입니다. 최대 ${s.capacity_max}명까지 쓸 수 있어 ${fit} 같은 모임에 잘 맞습니다.`,
    am.length ? `공간에는 ${josa(am.slice(0, 8).join(', '), '이', '가')} 준비되어 있습니다.` : '',
    slots.length ? `이용 시간은 ${slots.map(x => `${x.name}(${x.start_time}~${x.end_time})`).join(', ')}이고, 평일 ${won(Math.min(...slots.map(x => x.price_weekday)))}부터 이용할 수 있습니다.` : '',
    '요금과 비는 시간은 오늘의파티룸에서 바로 확인할 수 있고, 비어 있는 날에는 전날·당일 할인이 열립니다. 예약 전 궁금한 점은 문의나 예약 신청으로 남겨 주세요.',
  ].filter(Boolean);
  return { intro: intro.slice(0, 120), description: lines.join('\n\n') };
}

/* ---------- 다른 처리 코드 재사용 ---------- */
async function forward(context, handler, path, method, body, params) {
  const req = new Request(new URL(path, context.request.url), { method, headers: { cookie: context.request.headers.get('cookie') || '', 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const res = await handler({ ...context, request: req, params });
  const d = await res.json().catch(() => ({}));
  return { status: res.status, d };
}

async function state(env, host, id) {
  const s = await ownSpace(env, host, id);
  const slots = await all(env.DB, 'SELECT * FROM slots WHERE space_id = ? AND active = 1 ORDER BY sort, id', [s.id]);
  const region = s.region_id ? await one(env.DB, 'SELECT r.name, g.name AS gu FROM regions r LEFT JOIN regions g ON g.id = r.parent_id WHERE r.id = ?', [s.region_id]) : null;
  return { space: await serializeSpace(env, s), region, issues: checkReady(s, slots), draft: await drafts(env.DB, s, slots) };
}

export const onRequestGet = api(async (context) => {
  const host = await requireHost(context);
  const url = new URL(context.request.url);
  const q = Object.fromEntries(url.searchParams.entries());
  if (q.suggest) return json({ ok: true, ...(await suggestRegion(context.env.DB, q)) });
  const settings = await getSettings(context.env.DB);
  const themes = await all(context.env.DB, 'SELECT id, name, icon FROM themes ORDER BY sort, id');
  const base = { ok: true, host_phone: host.phone || '', dining_amenities: DINING_AMENITIES, venues: Object.entries(VENUES).map(([k, v]) => [k, v.name]), amenities: Array.isArray(settings.amenities) ? settings.amenities : parseJSON(settings.amenities, []), themes };
  if (!q.space_id) return json(base);
  return json({ ...base, ...(await state(context.env, host, q.space_id)) });
});

export const onRequestPost = api(async (context) => {
  const { env } = context;
  const host = await requireHost(context);
  const b = await readBody(context.request);
  const db = env.DB;
  let id = toInt(b.space_id, 0);
  if (id) {
    const s = await ownSpace(env, host, id);
    if (['approved', 'hidden', 'pending'].includes(s.status) && b.step !== 'finish') throw new HttpError('이미 검수 중이거나 공개된 공간이에요. 공간 관리 화면에서 고쳐 주세요.');
  }

  if (b.step === 'basic') {
    const name = String(b.name || '').trim();
    if (name.length < 2) throw new HttpError('공간 이름을 적어 주세요.');
    const address = String(b.address || '').trim();
    if (address.length < 5) throw new HttpError('주소를 입력해 주세요. "주소 찾기"를 누르면 쉽게 넣을 수 있어요.');
    const max = clamp(toInt(b.capacity_max, 0), 1, 1000);
    if (!toInt(b.capacity_max, 0)) throw new HttpError('최대 인원을 적어 주세요.');
    const regionId = await ensureRegion(db, b);
    const f = pickSpaceFields({ name, address, address_detail: b.address_detail || '', amenities: Array.isArray(b.amenities) ? b.amenities : [] });
    f.venue_type = venueType(b.venue_type);
    f.region_id = regionId; f.capacity_max = max; f.capacity_std = Math.min(max, clamp(toInt(b.capacity_std, Math.min(4, max)), 1, 500));
    if (!id) {
      const n = await one(db, "SELECT COUNT(*) AS n FROM spaces WHERE host_id = ? AND status = 'draft'", [host.id]);
      if (n.n >= 10) throw new HttpError('작성 중인 공간이 너무 많아요. 기존 초안을 먼저 마무리해 주세요.');
      id = await insertId(db, "INSERT INTO spaces (host_id, slug, name, status) VALUES (?, NULL, ?, 'draft')", [host.id, name]);
      await run(db, 'INSERT OR IGNORE INTO auto_rules (space_id, enabled) VALUES (?, 0)', [id]);
    }
    const keys = Object.keys(f);
    await run(db, `UPDATE spaces SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`, [...keys.map(k => f[k]), id]);
    const cur = await one(db, 'SELECT slug FROM spaces WHERE id = ?', [id]);
    if (!cur.slug || /^(space|[a-z0-9-]+)-\d+$/.test(cur.slug)) await run(db, 'UPDATE spaces SET slug = ? WHERE id = ?', [await defaultSlug(env, { id, region_id: regionId }), id]);
    if (Array.isArray(b.theme_ids)) {
      await run(db, 'DELETE FROM space_themes WHERE space_id = ?', [id]);
      for (const t of b.theme_ids.map(Number).filter(Boolean).slice(0, 6)) await run(db, 'INSERT OR IGNORE INTO space_themes (space_id, theme_id) VALUES (?,?)', [id, t]);
    }
    return json({ ok: true, space_id: id, ...(await state(env, host, id)) });
  }
  if (!id) throw new HttpError('먼저 기본 정보를 저장해 주세요.');

  if (b.step === 'photos') {
    const f = pickSpaceFields({ photos: Array.isArray(b.photos) ? b.photos : [] });
    await run(db, `UPDATE spaces SET photos_json = ?, updated_at = datetime('now') WHERE id = ?`, [f.photos_json, id]);
    return json({ ok: true, space_id: id, ...(await state(env, host, id)) });
  }

  if (b.step === 'price') {
    const sp = await one(db, 'SELECT venue_type FROM spaces WHERE id = ?', [id]);
    const dining = isDining(sp.venue_type);
    const people = clamp(toInt(b.base_people, 4), 1, 500), extra = Math.max(0, toWon(b.extra_fee, 0));
    const slots = (Array.isArray(b.slots) ? b.slots : []).slice(0, 6).filter(x => !dining || String(x.price_weekday || '').trim()).map(x => ({ id: x.id || '', name: String(x.name || '').trim(), kind: x.kind === 'hourly' ? 'hourly' : 'package', start_time: x.start_time, end_time: x.end_time, price_weekday: toWon(x.price_weekday, 0), price_weekend: toWon(x.price_weekend || x.price_weekday, 0), price_fri: '', price_sun: '', base_people: people, extra_fee: extra }));
    // 식음료 매장은 단체 메뉴가 기본이고, 대관 요금은 있을 때만 받는다
    if (dining && !slots.length) await run(db, 'UPDATE slots SET active = 0 WHERE space_id = ?', [id]);
    else {
    const r = await forward(context, slotsPut, `/api/host/spaces/${id}/slots`, 'PUT', { slots }, { id: String(id) });
    if (r.status >= 400 || r.d.ok === false) throw new HttpError(r.d.error || '요금을 저장하지 못했어요.', r.status);
    }
    const tel = b.use_phone ? host.phone : String(b.booking_tel || '').trim();
    const ch = pickSpaceFields({ booking_tel: tel, booking_url: String(b.booking_url || '').trim(), booking_kakao: String(b.booking_kakao || '').trim(), ...(dining ? { group: b.group || {} } : {}) });
    if (!ch.booking_tel && !ch.booking_url && !ch.booking_kakao) throw new HttpError('예약 받을 곳을 하나는 정해 주세요. 휴대폰으로 받기를 켜 두면 가장 간단해요.');
    ch.booking_type = ch.booking_url ? 'link' : ch.booking_kakao ? 'kakao' : 'tel';
    const cap = await one(db, 'SELECT capacity_max FROM spaces WHERE id = ?', [id]);
    const g0 = dining ? parseJSON(ch.group_json, {}) : null;
    if (g0) { const iss = groupIssues({ group_json: ch.group_json }); if (iss.length) throw new HttpError(iss[0]); }
    if (g0 && g0.min_people > cap.capacity_max) throw new HttpError('단체 최소 인원이 최대 인원보다 많아요.');
    ch.capacity_std = Math.min(g0 ? (g0.min_people || 1) : people, cap.capacity_max || people);
    const keys = Object.keys(ch);
    await run(db, `UPDATE spaces SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`, [...keys.map(k => ch[k]), id]);
    return json({ ok: true, space_id: id, ...(await state(env, host, id)) });
  }

  if (b.step === 'finish') {
    const f = pickSpaceFields({ intro: b.intro, description: b.description, rules: b.rules || '', refund_policy: b.refund_policy || '' });
    for (const k of ['rules', 'refund_policy']) if (!f[k]) delete f[k];
    const keys = Object.keys(f);
    if (keys.length) await run(db, `UPDATE spaces SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`, [...keys.map(k => f[k]), id]);
    if (!b.submit) return json({ ok: true, space_id: id, ...(await state(env, host, id)) });
    const s = await one(db, 'SELECT status FROM spaces WHERE id = ?', [id]);
    if (s.status === 'pending' || s.status === 'approved') return json({ ok: true, space_id: id, submitted: true, ...(await state(env, host, id)) });
    const r = await forward(context, submitPost, `/api/host/spaces/${id}/submit`, 'POST', {}, { id: String(id) });
    if (r.status >= 400 || r.d.ok === false) return json({ ok: false, error: r.d.error || '검수 요청을 보내지 못했어요.', issues: r.d.issues || [] }, 400);
    return json({ ok: true, space_id: id, submitted: true, ...(await state(env, host, id)) });
  }
  throw new HttpError('알 수 없는 단계입니다.');
});
