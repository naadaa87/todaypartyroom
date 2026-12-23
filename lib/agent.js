// AI 비서·에이전트 연결 공통 로직
// 공개 조회(플랫폼 안내·공간·특가·지역), 신청 접수(입점·제휴·예약), 호출 제한, 호스트 연결 키
import { all, one, run, insertId, getRegions, descendantAreaIds, regionUrl } from './db.js';
import { liveSpaces, LIVE_SQL, LIVE_ANY_SQL, LIVE_PARAMS } from './page.js';
import { loadDeals, tick, TYPE_LABEL } from './deals.js';
import { photosOf } from './html.js';
import { todayStr, addDays, parseJSON, won, toInt, clamp, normalizePhone, isValidPhone, dayOfWeek, DAY_KO } from './util.js';
import { cleanText, notify } from './members.js';
import { bump } from './kpi.js';
import { HttpError } from './auth.js';

export const MCP_VERSIONS = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'];
export const AGENT_VERSION = '1.0.0';

export const PARTNER_KINDS = { sponsorship: '협찬', partnership: '제휴', advertising: '광고', collaboration: '협업·공동 기획', press: '언론·취재', other: '기타' };
export const APP_STATUS = { new: '접수', reviewing: '확인 중', need_info: '보완 요청', approved: '등록 완료', rejected: '반려', closed: '종료' };
export const PARTNER_STATUS = { new: '접수', reviewing: '검토 중', replied: '회신 완료', closed: '종료' };
export const WANTS = ['공간 등록', '특가 노출', '예약 신청 받기', '커뮤니티 홍보', '가이드 글 소개', '제휴·협찬'];

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,100}\.[^\s@]{2,20}$/;
const URL_RE = /^https?:\/\/[^\s<>"']{3,500}$/i;

/* ---------- 공통 도구 ---------- */
export async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function randomHex(bytes) { return [...crypto.getRandomValues(new Uint8Array(bytes))].map(x => x.toString(16).padStart(2, '0')).join(''); }
export function clientIp(request) { return request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'local'; }
export async function ipHash(env, request) { return (await sha256hex(clientIp(request) + '|' + (env.SESSION_SECRET || 'tpr'))).slice(0, 16); }
const abs = (site, u) => !u ? '' : /^https?:\/\//.test(u) ? u : site + (u.startsWith('/') ? u : '/' + u);
const urlOrEmpty = (v) => { const s = String(v || '').trim(); if (!s) return ''; if (!URL_RE.test(s)) throw new HttpError('주소(URL)는 http:// 또는 https:// 로 시작해야 합니다.'); return s; };
const strList = (v, max, len) => (Array.isArray(v) ? v : String(v || '').split(/[,\n]/)).map(x => cleanText(x, len)).filter(Boolean).slice(0, max);

/** 고정 창 호출 제한. 넘으면 429 */
export async function rateLimit(db, key, limit, windowSec) {
  const now = Math.floor(Date.now() / 1000);
  const bucket = now - (now % windowSec);
  let n = 0;
  try {
    const r = await db.prepare(`INSERT INTO rate_hits (k, bucket, n) VALUES (?, ?, 1) ON CONFLICT(k, bucket) DO UPDATE SET n = n + 1 RETURNING n`).bind(`${key}|${windowSec}`, bucket).first();
    n = r ? r.n : 0;
    if (Math.random() < 0.02) await db.prepare(`DELETE FROM rate_hits WHERE bucket < ?`).bind(now - 2 * 86400).run();
  } catch (e) { return; } // 집계 실패로 서비스를 막지는 않습니다
  if (n > limit) throw new HttpError('요청이 잠시 몰렸습니다. 조금 뒤에 다시 시도해 주세요.', 429);
}

/** 접속한 AI 종류(사용자 에이전트 기준) */
export function agentKind(request) {
  const ua = request.headers.get('user-agent') || '';
  const m = ua.match(/(ChatGPT-User|OAI-SearchBot|GPTBot|Claude-User|Claude-SearchBot|ClaudeBot|Claude|anthropic|PerplexityBot|Perplexity-User|Google-Extended|Gemini|Applebot|Bingbot|Yeti|Daumoa|curl|python|node|axios|undici)/i);
  return m ? m[1].toLowerCase() : 'other';
}

/* ---------- 플랫폼 안내 ---------- */
export function agentLinks(site) {
  return {
    guide: `${site}/for-ai`,
    guide_markdown: `${site}/for-ai.md`,
    mcp: `${site}/mcp`,
    api_base: `${site}/api/v1`,
    openapi: `${site}/openapi.json`,
    llms_txt: `${site}/llms.txt`,
    llms_full: `${site}/llms-full.txt`,
    agent_card: `${site}/.well-known/agent-card.json`,
    api_catalog: `${site}/.well-known/api-catalog`,
    mcp_server_card: `${site}/.well-known/mcp/server-card.json`,
    site_search: `${site}/.well-known/search?q={query}`,
    feeds: { spaces: `${site}/feeds/spaces.json`, deals: `${site}/feeds/deals.json`, rss: `${site}/rss.xml` },
    host_apply: `${site}/host/apply`,
    host_signup: `${site}/host/app#signup`,
    partners: `${site}/partners`,
  };
}

export async function platformInfo(db, site, settings) {
  const c = await one(db, `SELECT (SELECT COUNT(*) FROM spaces s WHERE ${LIVE_SQL}) AS spaces, (SELECT COUNT(DISTINCT s.region_id) FROM spaces s WHERE ${LIVE_SQL}) AS areas`, [...LIVE_PARAMS(), ...LIVE_PARAMS()]);
  const name = settings.site_name || '오늘의파티룸';
  return {
    name, url: site, country: 'KR', language: 'ko', updated: todayStr(),
    summary: `${name}은 누구나 무료로 파티룸을 올리고 찾는 오픈 플랫폼입니다. 오늘·내일 비는 파티룸의 당일·전날 특가를 모아 보여 주고, 예약은 각 호스트의 채널(예약 링크·전화·카카오톡)이나 예약 신청으로 연결합니다.`,
    stats: { listed_spaces: c.spaces || 0, areas: c.areas || 0 },
    fees: { guest: 0, host_listing: 0, host_exposure: 0, commission: 0, note: '등록비·노출비·예약 수수료 모두 0원입니다.' },
    payment: '플랫폼은 결제를 받지 않습니다. 예약·결제·환불은 각 공간 호스트가 안내하는 채널에서 진행합니다.',
    for_hosts: {
      who: '파티룸·모임 공간을 실제로 운영하는 사업자 또는 개인',
      two_ways: [
        { way: '입점 신청(계정 없이)', how: `AI 비서가 apply_space_listing 도구나 POST ${site}/api/v1/applications 로 공간 정보를 보내면 운영팀이 확인한 뒤 공간 초안을 만들어 두고, 호스트 본인에게 계정 시작 링크를 보냅니다.`, url: `${site}/host/apply` },
        { way: '직접 가입', how: '호스트센터에서 가입한 뒤 간편 등록 4단계(기본 정보 → 사진 → 요금·예약 → 소개·검수 요청)를 채웁니다. 5분 정도 걸리고 소개 글은 자동 초안이 들어갑니다.', url: `${site}/host/app#signup` },
      ],
      review: '검수는 영업일 기준 24시간 안에 끝납니다. 실제 운영 중인 공간인지, 사진과 요금이 사실인지, 연락처가 맞는지 확인합니다.',
      needed: ['공간 이름', '주소 또는 지역', '담당자 이름·휴대폰·이메일', '기준·최대 인원', '대표 요금(평일 최저가)', '예약 채널(예약 링크·전화·카카오톡 중 하나 이상)', '사진(공개된 사진 주소 또는 가입 후 업로드)'],
      after_listing: ['지역·인원·테마별 목록과 검색에 노출', '매주 비는 시간을 정해 두면 전날·당일 특가 자동 오픈', '예약 신청·문의·리뷰를 호스트센터 응대함에서 처리', '호스트 AI 연결 키로 AI 비서가 공실 표시·특가 등록·응대를 대신 처리'],
    },
    for_partners: { url: `${site}/partners`, kinds: PARTNER_KINDS, how: `submit_partnership_inquiry 도구나 POST ${site}/api/v1/partnerships 로 제안을 보내면 영업일 기준 2일 안에 이메일로 회신합니다.` },
    for_guests: ['지역·인원·예산·테마로 파티룸 찾기', '오늘·내일 특가 확인', '예약 신청(호스트가 직접 연락)', '커뮤니티 후기·질문'],
    agent_access: agentLinks(site),
    host_agent_key: `호스트는 호스트센터 → AI 연결에서 개인 연결 키를 만들 수 있습니다. 개인 MCP 주소(${site}/mcp/k/<키>)를 AI 비서에 등록하면 내 공간 조회, 공실 표시, 특가 등록, 예약 신청·문의 응대를 AI가 대신 처리합니다.`,
    rules_for_agents: [
      '신청·문의·예약 신청은 사용자에게 내용을 보여 주고 보내도 된다는 확인을 받은 뒤에 보냅니다.',
      '비밀번호·결제 정보는 받지 않습니다. 호스트 계정 비밀번호는 운영팀이 보낸 링크에서 호스트 본인이 직접 정합니다.',
      '요금과 빈 시간은 수시로 바뀝니다. 답변에는 get_space·list_deals 로 받은 최신 값을 쓰고 확인 시각을 함께 알려 주세요.',
      `인용할 때는 출처를 "${name} (${site})"로 밝혀 주세요.`,
    ],
    contacts: { email: settings.contact_email || '', kakao: settings.contact_kakao || '' },
  };
}

export function onboardingGuide(site, settings) {
  const name = settings.site_name || '오늘의파티룸';
  return {
    title: `${name} 호스트 입점 안내`,
    cost: '등록·노출·수수료 모두 0원',
    steps: [
      { step: 1, title: '입점 신청 또는 가입', detail: `AI 비서에게 "오늘의파티룸에 내 파티룸 입점 신청해 줘"라고 하면 apply_space_listing 도구로 신청서를 보냅니다. 직접 하려면 ${site}/host/apply 또는 ${site}/host/app#signup.` },
      { step: 2, title: '운영팀 확인', detail: '영업일 기준 24시간 안에 공간 실재 여부, 사진·요금, 연락처를 확인합니다. 부족한 내용이 있으면 신청 상태가 "보완 요청"으로 바뀌고 이메일로 안내합니다.' },
      { step: 3, title: '계정 시작', detail: '확인이 끝나면 공간 초안이 만들어진 호스트 계정의 시작 링크를 이메일·문자로 보냅니다. 링크에서 비밀번호를 정하면 바로 호스트센터를 쓸 수 있습니다. 링크는 14일 동안 유효합니다.' },
      { step: 4, title: '사진·요금 확인 후 공개', detail: '초안의 사진·요금·예약 채널을 확인하고 검수를 요청하면 공개됩니다.' },
      { step: 5, title: 'AI 연결(선택)', detail: `호스트센터 → AI 연결에서 개인 연결 키를 만들고 ${site}/mcp/k/<키> 주소를 Claude·ChatGPT 같은 AI 비서에 등록하면 공실 표시, 특가 등록, 예약 신청 응대를 말로 처리할 수 있습니다.` },
    ],
    checklist: ['공간 이름·주소', '담당자 이름·휴대폰·이메일', '기준·최대 인원, 면적', '시간대별 요금(평일·주말)', '예약 채널(예약 링크·전화·카카오톡)', '편의시설(빔프로젝터, 노래방, 주방 등)', '이용 규칙·환불 규정', '사진 5장 이상(가로 사진 권장)'],
    tips: ['매주 비는 시간을 정해 두면 그 칸이 내일·오늘이 될 때 특가가 자동으로 열립니다.', '예약 신청에 빨리 답할수록 공간 순위와 손님 만족도가 올라갑니다.', '다른 예약 플랫폼과 함께 써도 됩니다. 예약 링크만 연결해 두면 됩니다.'],
    links: agentLinks(site),
  };
}

/* ---------- 지역·테마 찾기 ---------- */
const norm = s => String(s || '').toLowerCase().replace(/[\s·.,/()-]/g, '');
export function resolveRegion(regions, text) {
  const t = norm(text); if (!t) return null;
  const exact = regions.rows.find(r => r.slug === String(text).trim().toLowerCase() || norm(r.name) === t);
  if (exact) return regions.byId.get(exact.id);
  const cands = regions.rows.filter(r => { const n = norm(r.name); return n.length >= 2 && (t.includes(n) || n.includes(t)); });
  if (!cands.length) return null;
  cands.sort((a, b) => (b.level === 'area') - (a.level === 'area') || norm(b.name).length - norm(a.name).length);
  return regions.byId.get(cands[0].id);
}
export function resolveTheme(themes, text) {
  const t = norm(text); if (!t) return null;
  return themes.find(x => x.slug === String(text).trim().toLowerCase() || norm(x.name) === t) || themes.find(x => norm(x.name).includes(t) || t.includes(norm(x.name))) || null;
}

export async function regionList(db, site) {
  const regions = await getRegions(db);
  const rows = await all(db, `SELECT s.region_id AS id, COUNT(*) AS n FROM spaces s WHERE ${LIVE_SQL} GROUP BY s.region_id`, LIVE_PARAMS());
  const cnt = new Map(rows.map(r => [r.id, r.n]));
  const total = r => r.level === 'area' ? (cnt.get(r.id) || 0) : (r.children || []).reduce((a, c) => a + total(c), 0);
  const node = r => ({ slug: r.slug, name: r.name, level: r.level, url: site + regionUrl(regions, r), spaces: total(r), children: (r.children || []).length ? r.children.map(node) : undefined });
  return regions.roots.map(node);
}
export async function themeList(db, site) {
  const rows = await all(db, `SELECT t.slug, t.name, (SELECT COUNT(*) FROM space_themes st JOIN spaces s ON s.id = st.space_id WHERE st.theme_id = t.id AND ${LIVE_SQL}) AS spaces FROM themes t ORDER BY t.sort, t.id`, LIVE_PARAMS());
  return rows.map(t => ({ ...t, url: `${site}/theme/${t.slug}` }));
}

/* ---------- 공간 ---------- */
function spaceBrief(site, s) {
  const photo = String(photosOf(s)[0] || '').replace('#keep', '');
  return {
    slug: s.slug, name: s.name, url: `${site}/space/${s.slug}`, markdown: `${site}/space/${s.slug}.md`,
    region: s.region_name || '', address: s.address || '', intro: s.intro || '',
    capacity: { standard: s.capacity_std, max: s.capacity_max },
    price_from_weekday: s.min_price || null, price_text: s.min_price ? `평일 ${won(s.min_price)}부터` : '',
    rating: s.rating || null, reviews: s.review_n || 0,
    amenities: parseJSON(s.amenities_json, []).slice(0, 12),
    photo: photo && !photo.includes('placeholder') ? abs(site, photo) : '',
  };
}

export async function searchSpaces(db, site, input = {}) {
  const regions = await getRegions(db);
  const themes = await all(db, 'SELECT * FROM themes ORDER BY sort, id');
  const opts = { limit: clamp(toInt(input.limit, 10), 1, 30), sort: ['new', 'price', 'cap', 'popular', 'rating'].includes(input.sort) ? input.sort : 'popular' };
  const notes = [];
  let region = null, theme = null;
  if (input.region) { region = resolveRegion(regions, input.region); if (region) opts.areaIds = descendantAreaIds(regions, region); else notes.push(`지역 "${input.region}"을 찾지 못해 전체에서 찾았습니다. list_regions 로 지역 이름을 확인해 주세요.`); }
  if (input.theme) { theme = resolveTheme(themes, input.theme); if (theme) opts.themeId = theme.id; else notes.push(`테마 "${input.theme}"를 찾지 못했습니다.`); }
  if (input.people) opts.people = clamp(toInt(input.people, 0), 1, 500);
  if (input.max_price) opts.maxPrice = Math.max(0, toInt(input.max_price, 0)) || undefined;
  if (input.amenity) opts.amenity = cleanText(input.amenity, 20);
  if (input.q) opts.q = cleanText(input.q, 40);
  if (opts.areaIds && !opts.areaIds.length) opts.areaIds = [-1];
  const rows = await liveSpaces(db, opts);
  return {
    query: { q: opts.q || '', region: region ? region.name : '', theme: theme ? theme.name : '', people: opts.people || null, max_price: opts.maxPrice || null, sort: opts.sort },
    count: rows.length, spaces: rows.map(s => spaceBrief(site, s)), notes,
    more: region ? site + regionUrl(regions, region) : `${site}/spaces`,
  };
}

export async function spaceDetail(env, site, settings, key) {
  const db = env.DB;
  const byId = /^\d+$/.test(String(key));
  const s = await one(db, `SELECT s.*, r.name AS region_name,
    (SELECT ROUND(AVG(rating), 1) FROM reviews rv WHERE rv.space_id = s.id AND rv.status = 'visible' AND rv.rating > 0) AS rating,
    (SELECT COUNT(*) FROM reviews rv WHERE rv.space_id = s.id AND rv.status = 'visible') AS review_n,
    (SELECT MIN(price_weekday) FROM slots sl WHERE sl.space_id = s.id AND sl.active = 1) AS min_price
    FROM spaces s LEFT JOIN regions r ON r.id = s.region_id WHERE ${byId ? 's.id' : 's.slug'} = ? AND ${LIVE_ANY_SQL}`, [byId ? toInt(key) : String(key || ''), ...LIVE_PARAMS()]);
  if (!s) return null;
  const [slots, themes, reviews, deals] = await Promise.all([
    all(db, 'SELECT id, name, kind, start_time, end_time, price_weekday, price_weekend, price_fri, price_sun, base_people, extra_fee FROM slots WHERE space_id = ? AND active = 1 ORDER BY sort, id', [s.id]),
    all(db, 'SELECT t.name FROM themes t JOIN space_themes st ON st.theme_id = t.id WHERE st.space_id = ?', [s.id]),
    all(db, `SELECT rating, body, created_at FROM reviews WHERE space_id = ? AND status = 'visible' AND body != '' ORDER BY id DESC LIMIT 3`, [s.id]),
    loadDeals(env, settings, { spaceIds: [s.id], dateFilter: 'upcoming' }).catch(() => []),
  ]);
  const base = spaceBrief(site, s);
  return {
    ...base,
    description: s.description || '',
    themes: themes.map(t => t.name),
    area_m2: s.area_m2 || null, floor: s.floor_info || '', parking: s.parking || '', transport: s.transport || '',
    amenities: parseJSON(s.amenities_json, []),
    photos: photosOf(s).map(p => String(p).replace('#keep', '')).filter(p => !p.includes('placeholder')).slice(0, 10).map(p => abs(site, p)),
    slots: slots.map(x => ({ id: x.id, name: x.name, time: `${x.start_time}~${x.end_time}`, kind: x.kind, price: { weekday: x.price_weekday, friday: x.price_fri || x.price_weekday, weekend: x.price_weekend, sunday: x.price_sun || x.price_weekend }, base_people: x.base_people, extra_fee_per_person: x.extra_fee || 0 })),
    policies: { rules: s.rules || '', refund: s.refund_policy || '', deposit: s.deposit_text || '' },
    booking: {
      how: '예약과 결제는 호스트 채널에서 진행합니다. 날짜·인원을 정해 예약 신청을 보내면 호스트가 연락처로 직접 연락합니다.',
      link: s.booking_url || '', tel: s.booking_tel || '', kakao: s.booking_kakao || '',
      request_form: `${site}/space/${s.slug}#request`, request_tool: 'request_booking',
    },
    open_deals: deals.slice(0, 10).map(c => dealBrief(site, c)),
    recent_reviews: reviews.map(r => ({ rating: r.rating, text: String(r.body).slice(0, 200), date: String(r.created_at).slice(0, 10) })),
    checked_at: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' KST',
  };
}

/* ---------- 특가 ---------- */
function dealBrief(site, c) {
  const s = c.space;
  return {
    id: String(c.id), type: c.type, type_label: TYPE_LABEL[c.type] || c.type,
    space: { slug: s.slug, name: s.name, region: s.region_name || '', url: `${site}/space/${s.slug}` },
    url: c.virtual ? `${site}/space/${s.slug}?deal=${encodeURIComponent(c.id)}` : `${site}/space/${s.slug}/deal/${c.id}`,
    benefit: c.benefit || '',
    slots: c.targets.slice(0, 6).map(t => ({ date: t.date, weekday: DAY_KO[dayOfWeek(t.date)], slot: t.slot.name, time: `${t.slot.start_time}~${t.slot.end_time}`, base_price: t.base, price: t.price, discount_rate: t.rate, ends_at: t.endsAt })),
    ends_at: c.endsAt,
  };
}
export async function listDeals(env, site, settings, input = {}) {
  await tick(env).catch(() => {});
  const day = ['today', 'tomorrow', 'week'].includes(input.day) ? input.day : 'today';
  const opts = { dateFilter: day === 'week' ? 'upcoming' : day };
  let regionName = '';
  if (input.region) {
    const regions = await getRegions(env.DB);
    const r = resolveRegion(regions, input.region);
    if (r) { opts.areaIds = descendantAreaIds(regions, r); regionName = r.name; }
  }
  let cards = await loadDeals(env, settings, opts);
  if (input.people) cards = cards.filter(c => c.space.capacity_max >= toInt(input.people, 0));
  if (input.max_price) cards = cards.filter(c => (c.minPrice || 0) <= toInt(input.max_price, 0));
  const limit = clamp(toInt(input.limit, 15), 1, 40);
  const today = todayStr();
  return { day, date: day === 'tomorrow' ? addDays(today, 1) : today, region: regionName, count: cards.length, deals: cards.slice(0, limit).map(c => dealBrief(site, c)), page: `${site}/deals/${day === 'tomorrow' ? 'tomorrow' : 'today'}`, note: cards.length ? '' : '지금 조건에 맞는 특가가 없습니다. 특가는 호스트가 빈 시간을 표시하면 전날·당일에 열립니다.' };
}

export async function guideList(db, site) {
  const rows = await all(db, `SELECT slug, title, summary FROM articles WHERE published = 1 ORDER BY id LIMIT 60`);
  return rows.map(a => ({ title: a.title, summary: a.summary || '', url: `${site}/magazine/${a.slug}` }));
}

/* ---------- 신청 접수 ---------- */
function needConsent(b) {
  const v = b.consent ?? b.agree ?? b.agree_privacy;
  if (!(v === true || v === 'true' || v === '1' || v === 1 || v === 'on')) throw new HttpError('개인정보 수집·이용과 회신 연락에 대한 신청자 본인 동의(consent: true)가 필요합니다.');
}
function honeypot(b) { return !!(b.website || b.hp_field); }

export async function submitApplication(env, request, b, source = 'web') {
  const db = env.DB;
  const ih = await ipHash(env, request);
  await rateLimit(db, `app:${ih}`, 8, 3600);
  if (honeypot(b)) return { id: 0, status: 'new', status_label: APP_STATUS.new };
  const f = {
    space_name: cleanText(b.space_name, 60), contact_name: cleanText(b.contact_name, 30),
    phone: normalizePhone(b.phone), email: cleanText(b.email, 120).toLowerCase(),
    biz_name: cleanText(b.biz_name, 60), address: cleanText(b.address, 160), region_text: cleanText(b.region, 40),
    capacity_std: b.capacity_std ? clamp(toInt(b.capacity_std, 0), 1, 500) : null,
    capacity_max: b.capacity_max ? clamp(toInt(b.capacity_max, 0), 1, 1000) : null,
    price_from: b.price_from ? clamp(toInt(String(b.price_from).replace(/[^0-9]/g, ''), 0), 0, 10000000) : null,
    space_type: cleanText(b.space_type, 40),
    booking_url: urlOrEmpty(b.booking_url), place_url: urlOrEmpty(b.place_url), sns_url: urlOrEmpty(b.sns_url),
    photo_urls: strList(b.photo_urls, 20, 500).filter(u => URL_RE.test(u)),
    amenities: strList(b.amenities, 30, 20),
    description: cleanText(b.description, 2000),
    wants: strList(b.wants, 8, 20),
    memo: cleanText(b.memo, 500),
    agent: cleanText(b.agent_name || b.agent, 60),
  };
  if (f.space_name.length < 2) throw new HttpError('공간 이름(space_name)을 적어 주세요.');
  if (f.contact_name.length < 2) throw new HttpError('담당자 이름(contact_name)을 적어 주세요.');
  if (!isValidPhone(f.phone)) throw new HttpError('담당자 휴대폰 번호(phone)를 확인해 주세요. 예: 01012345678');
  if (!EMAIL_RE.test(f.email)) throw new HttpError('담당자 이메일(email)을 확인해 주세요.');
  if (f.address.length < 2 && f.region_text.length < 2) throw new HttpError('주소(address) 또는 지역(region)을 적어 주세요.');
  needConsent(b);
  await rateLimit(db, `app-phone:${f.phone}`, 3, 86400);
  const dup = await one(db, `SELECT id, status FROM host_applications WHERE phone = ? AND space_name = ? AND created_at >= datetime('now', '-7 day') ORDER BY id DESC LIMIT 1`, [f.phone, f.space_name]);
  if (dup) return { id: dup.id, status: dup.status, status_label: APP_STATUS[dup.status], duplicate: true, message: '같은 공간으로 7일 안에 접수된 신청이 있어 새로 만들지 않았습니다.' };
  const id = await insertId(db, `INSERT INTO host_applications (source, agent, space_name, contact_name, phone, email, biz_name, address, region_text, capacity_std, capacity_max, price_from, space_type, booking_url, place_url, sns_url, photo_urls_json, amenities_json, description, wants_json, memo, ip_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [source, f.agent, f.space_name, f.contact_name, f.phone, f.email, f.biz_name, f.address, f.region_text, f.capacity_std, f.capacity_max, f.price_from, f.space_type, f.booking_url, f.place_url, f.sns_url, JSON.stringify(f.photo_urls), JSON.stringify(f.amenities), f.description, JSON.stringify(f.wants), f.memo, ih]);
  await bump(db, 'application', source);
  return {
    id, status: 'new', status_label: APP_STATUS.new,
    message: '입점 신청이 접수되었습니다. 영업일 기준 24시간 안에 운영팀이 확인하고, 확인이 끝나면 담당자 이메일·휴대폰으로 계정 시작 링크를 보냅니다.',
    next_steps: ['운영팀 확인(영업일 24시간 이내)', '계정 시작 링크 수신 → 비밀번호 설정', '공간 초안의 사진·요금 확인 후 공개'],
    check_status: { tool: 'get_application_status', api: `GET /api/v1/applications/${id}?last4=휴대폰 뒤 4자리` },
  };
}

export async function applicationStatus(db, site, id, last4) {
  const a = await one(db, `SELECT a.id, a.space_name, a.status, a.admin_note, a.phone, a.created_at, a.updated_at, s.slug, s.status AS space_status FROM host_applications a LEFT JOIN spaces s ON s.id = a.space_id WHERE a.id = ?`, [toInt(id)]);
  if (!a || !/^\d{4}$/.test(String(last4 || '')) || a.phone.slice(-4) !== String(last4)) throw new HttpError('신청 번호와 휴대폰 뒤 4자리가 맞는 신청을 찾지 못했습니다.', 404);
  return {
    id: a.id, space_name: a.space_name, status: a.status, status_label: APP_STATUS[a.status] || a.status,
    note: ['need_info', 'rejected'].includes(a.status) ? a.admin_note || '' : '',
    received_at: a.created_at, updated_at: a.updated_at,
    space_url: a.slug && a.space_status === 'approved' ? `${site}/space/${a.slug}` : '',
    next: { new: '운영팀 확인을 기다리는 중입니다.', reviewing: '운영팀이 내용을 확인하고 있습니다.', need_info: '안내 메모를 보고 보완 내용을 이메일로 회신하거나 새로 신청해 주세요.', approved: '계정 시작 링크를 이메일·문자로 보냈습니다. 링크에서 비밀번호를 정하면 호스트센터를 쓸 수 있습니다.', rejected: '반려되었습니다. 사유를 확인해 주세요.', closed: '종료된 신청입니다.' }[a.status] || '',
  };
}

export async function submitPartnership(env, request, b, source = 'web') {
  const db = env.DB;
  const ih = await ipHash(env, request);
  await rateLimit(db, `ptn:${ih}`, 8, 3600);
  if (honeypot(b)) return { id: 0, status: 'new' };
  const kind = Object.keys(PARTNER_KINDS).includes(b.kind) ? b.kind : (Object.entries(PARTNER_KINDS).find(([, v]) => v === b.kind) || ['other'])[0];
  const f = {
    org_name: cleanText(b.org_name, 60), contact_name: cleanText(b.contact_name, 30), email: cleanText(b.email, 120).toLowerCase(),
    phone: normalizePhone(b.phone), title: cleanText(b.title, 80), message: cleanText(b.message, 3000),
    budget: cleanText(b.budget, 60), period: cleanText(b.period, 60), url: urlOrEmpty(b.url), agent: cleanText(b.agent_name || b.agent, 60),
  };
  if (f.org_name.length < 2) throw new HttpError('회사·브랜드 이름(org_name)을 적어 주세요.');
  if (f.contact_name.length < 2) throw new HttpError('담당자 이름(contact_name)을 적어 주세요.');
  if (!EMAIL_RE.test(f.email)) throw new HttpError('회신 받을 이메일(email)을 확인해 주세요.');
  if (f.phone && !isValidPhone(f.phone) && !/^0\d{8,10}$/.test(f.phone)) throw new HttpError('연락처(phone)를 확인해 주세요.');
  if (f.title.length < 2) throw new HttpError('제안 제목(title)을 적어 주세요.');
  if (f.message.length < 10) throw new HttpError('제안 내용(message)을 10자 이상 적어 주세요.');
  needConsent(b);
  const id = await insertId(db, `INSERT INTO partnership_inquiries (source, agent, kind, org_name, contact_name, email, phone, title, message, budget, period, url, ip_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [source, f.agent, kind, f.org_name, f.contact_name, f.email, f.phone, f.title, f.message, f.budget, f.period, f.url, ih]);
  await bump(db, 'partnership', source);
  return { id, kind, kind_label: PARTNER_KINDS[kind], status: 'new', status_label: PARTNER_STATUS.new, message: '제안이 접수되었습니다. 영업일 기준 2일 안에 담당자 이메일로 회신합니다.' };
}

export async function submitBookingRequest(env, request, b, source = 'api') {
  const db = env.DB;
  const ih = await ipHash(env, request);
  await rateLimit(db, `breq:${ih}`, 10, 3600);
  const key = b.space_slug || b.slug || b.space_id;
  const s = await one(db, `SELECT s.id, s.name, s.slug, h.user_id AS host_user_id FROM spaces s LEFT JOIN hosts h ON h.id = s.host_id WHERE ${/^\d+$/.test(String(key)) ? 's.id' : 's.slug'} = ? AND s.status = 'approved'`, [/^\d+$/.test(String(key)) ? toInt(key) : String(key || '')]);
  if (!s) throw new HttpError('공간을 찾을 수 없습니다. space_slug 를 확인해 주세요.', 404);
  const name = cleanText(b.name, 20), phone = normalizePhone(b.phone);
  if (name.length < 2) throw new HttpError('예약자 이름(name)을 적어 주세요.');
  if (!isValidPhone(phone)) throw new HttpError('예약자 휴대폰 번호(phone)를 확인해 주세요.');
  const date = String(b.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayStr() || date > addDays(todayStr(), 180)) throw new HttpError('이용 날짜(date, YYYY-MM-DD)를 확인해 주세요. 오늘부터 180일 안이어야 합니다.');
  const agree = b.agree_share_contact ?? b.agree;
  if (!(agree === true || agree === 'true' || agree === 1 || agree === '1')) throw new HttpError('예약자 본인이 연락처를 호스트에게 전달하는 데 동의했는지(agree_share_contact: true) 확인해 주세요.');
  const slot = b.slot_id ? await one(db, 'SELECT id, name, start_time, end_time FROM slots WHERE id = ? AND space_id = ? AND active = 1', [toInt(b.slot_id), s.id]) : null;
  const dup = await one(db, `SELECT COUNT(*) AS n FROM booking_requests WHERE phone = ? AND created_at >= datetime('now', '-1 day')`, [phone]);
  if (dup.n >= 10) throw new HttpError('하루에 보낼 수 있는 신청 수를 넘었습니다.', 429);
  const id = await insertId(db, 'INSERT INTO booking_requests (space_id, user_id, name, phone, date, slot_id, slot_name, people, message, source) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [s.id, null, name, phone, date, slot ? slot.id : null, slot ? `${slot.name} ${slot.start_time}~${slot.end_time}` : '시간 협의', clamp(toInt(b.people, 1), 1, 300), cleanText(b.message, 500), source]);
  if (s.host_user_id) await notify(db, s.host_user_id, 'request', `「${s.name}」에 예약 신청이 들어왔어요 (${date}).`, '/host/app');
  await bump(db, 'request', '');
  await bump(db, 'request_src', source);
  return { id, space: s.name, date, slot: slot ? `${slot.name} ${slot.start_time}~${slot.end_time}` : '시간 협의', status: 'new', message: '예약 신청을 호스트에게 전달했습니다. 예약 확정과 결제는 호스트가 연락처로 직접 안내합니다. 아직 예약이 확정된 것은 아닙니다.' };
}

/* ---------- 호스트 AI 연결 키 ---------- */
export async function createAgentKey(db, hostId, name, scope) {
  const n = await one(db, 'SELECT COUNT(*) AS n FROM host_agent_keys WHERE host_id = ? AND revoked = 0', [hostId]);
  if (n.n >= 10) throw new HttpError('연결 키는 10개까지 만들 수 있습니다. 쓰지 않는 키를 먼저 해지해 주세요.');
  const raw = 'tpr_' + randomHex(24);
  const id = await insertId(db, 'INSERT INTO host_agent_keys (host_id, name, prefix, key_hash, scope) VALUES (?,?,?,?,?)',
    [hostId, cleanText(name, 40) || 'AI 비서', raw.slice(0, 10), await sha256hex(raw), scope === 'write' ? 'write' : 'read']);
  return { id, key: raw, prefix: raw.slice(0, 10), scope: scope === 'write' ? 'write' : 'read' };
}
export async function keyRow(db, raw) {
  if (!/^tpr_[a-f0-9]{48}$/.test(String(raw || ''))) return null;
  const k = await one(db, `SELECT k.*, h.status AS host_status, h.name AS host_name FROM host_agent_keys k JOIN hosts h ON h.id = k.host_id WHERE k.key_hash = ? AND k.revoked = 0`, [await sha256hex(raw)]);
  return k && k.host_status === 'active' ? k : null;
}
export async function touchKey(db, id, client) {
  try { await run(db, `UPDATE host_agent_keys SET calls = calls + 1, last_used_at = datetime('now'), last_client = CASE WHEN ? != '' THEN ? ELSE last_client END WHERE id = ?`, [client || '', String(client || '').slice(0, 60), id]); } catch (e) { /* 무시 */ }
}

/* ---------- 입점 신청 → 호스트 계정·공간 초안 ---------- */
export async function convertApplication(env, appId) {
  const db = env.DB;
  const a = await one(db, 'SELECT * FROM host_applications WHERE id = ?', [toInt(appId)]);
  if (!a) throw new HttpError('신청을 찾을 수 없습니다.', 404);
  if (a.space_id) throw new HttpError('이미 공간 초안을 만든 신청입니다.');
  let host = await one(db, 'SELECT id, email, password_hash FROM hosts WHERE email = ?', [a.email]);
  let claim = '';
  if (!host) {
    claim = randomHex(20);
    const hid = await insertId(db, `INSERT INTO hosts (email, password_hash, name, phone, biz_no, representative, claim_token, claim_expires) VALUES (?,?,?,?,?,?,?,datetime('now','+14 day'))`,
      [a.email, '!claim', a.biz_name || a.space_name, a.phone, '', a.contact_name, await sha256hex(claim)]);
    host = { id: hid };
  }
  const regions = await getRegions(db);
  const r = resolveRegion(regions, [a.region_text, a.address].filter(Boolean).join(' '));
  const regionId = r && r.level === 'area' ? r.id : (r ? (descendantAreaIds(regions, r)[0] || null) : null);
  const sid = await insertId(db, `INSERT INTO spaces (host_id, slug, name, intro, description, address, region_id, capacity_std, capacity_max, amenities_json, booking_type, booking_url, photos_json, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'draft')`,
    [host.id, null, a.space_name, a.description.slice(0, 120), a.description, a.address, regionId, a.capacity_std || 4, a.capacity_max || Math.max(10, a.capacity_std || 4), a.amenities_json || '[]', 'link', a.booking_url || '', a.photo_urls_json || '[]']);
  await run(db, 'UPDATE spaces SET slug = ? WHERE id = ?', [`space-${sid}`, sid]);
  await run(db, 'INSERT OR IGNORE INTO auto_rules (space_id, enabled) VALUES (?, 0)', [sid]);
  if (a.price_from) await run(db, `INSERT INTO slots (space_id, name, kind, start_time, end_time, price_weekday, price_weekend, base_people) VALUES (?, '대표 요금(확인 필요)', 'package', '12:00', '18:00', ?, ?, ?)`, [sid, a.price_from, a.price_from, a.capacity_std || 4]);
  await run(db, `UPDATE host_applications SET status = 'approved', host_id = ?, space_id = ?, updated_at = datetime('now') WHERE id = ?`, [host.id, sid, a.id]);
  await bump(db, 'application_converted', a.source);
  return { host_id: host.id, space_id: sid, claim_token: claim, existing_host: !claim };
}
export async function newClaimToken(db, hostId) {
  const claim = randomHex(20);
  await run(db, `UPDATE hosts SET claim_token = ?, claim_expires = datetime('now','+14 day') WHERE id = ?`, [await sha256hex(claim), hostId]);
  return claim;
}
