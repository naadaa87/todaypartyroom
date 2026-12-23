// 검색 노출: 대표 주소, robots, llms.txt, 자동 FAQ·요약(AEO), 색인 알림(IndexNow)
import { AREA_GUIDES } from './area-guides.js';
import { GLOSSARY } from './glossary.js';
import { FACILITIES, THEME_GUIDES } from './landing.js';
import { all, one, regionUrl } from './db.js';
import { GAMES, TOOLS } from './play-data.js';
import { esc, won, parseJSON, siteUrl } from './util.js';

/* ---------- 대표 주소 ---------- */
/** 대표 도메인이 연결된 뒤에는 그 주소를, 그 전에는 SITE_URL 또는 접속한 주소를 씁니다. */
export function canonicalSite(env, request, settings) {
  const primary = String((settings && settings.primary_host) || '').trim();
  if (primary && settings.domain_live === '1') return `https://${primary}`;
  return siteUrl(env, request);
}
let cache = null, cacheAt = 0;
async function hostSettings(db) {
  if (cache && Date.now() - cacheAt < 60000) return cache;
  const rows = await all(db, `SELECT key, value FROM settings WHERE key IN ('primary_host', 'domain_live')`);
  cache = Object.fromEntries(rows.map(r => [r.key, r.value])); cacheAt = Date.now();
  return cache;
}
/** 대표 도메인으로 첫 요청이 오면 '연결됨'을 기록하고, 그 뒤 다른 주소(pages.dev·www)는 301 로 옮깁니다. */
export async function canonicalRedirect(env, request) {
  const url = new URL(request.url);
  const host = url.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return null;
  let st;
  try { st = await hostSettings(env.DB); } catch { return null; }
  const primary = String(st.primary_host || '').trim().toLowerCase();
  if (!primary) return null;
  if (host === primary) {
    if (st.domain_live !== '1') {
      await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('domain_live', '1') ON CONFLICT(key) DO UPDATE SET value = '1'`).run();
      cache = { ...st, domain_live: '1' }; cacheAt = Date.now();
    }
    return url.protocol === 'http:' ? Response.redirect(`https://${primary}${url.pathname}${url.search}`, 301) : null;
  }
  if (st.domain_live !== '1') return null;
  if (!['GET', 'HEAD'].includes(request.method) || url.pathname.startsWith('/api/')) return null;
  return Response.redirect(`https://${primary}${url.pathname}${url.search}`, 301);
}

/* ---------- 머리말 태그 ---------- */
export function verifyTags(settings) {
  const out = [];
  if (settings.verify_naver) out.push(`<meta name="naver-site-verification" content="${esc(settings.verify_naver)}">`);
  if (settings.verify_google) out.push(`<meta name="google-site-verification" content="${esc(settings.verify_google)}">`);
  if (settings.verify_bing) out.push(`<meta name="msvalidate.01" content="${esc(settings.verify_bing)}">`);
  if (/^G-[A-Z0-9]{6,14}$/.test(settings.ga4_id || '')) out.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${settings.ga4_id}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${settings.ga4_id}');</script>`);
  return out.join('\n');
}

/* ---------- 조사 ---------- */
export function josa(word, a, b) {
  const s = String(word || ''); const c = s.charCodeAt(s.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return /[013678lmnr]$/i.test(s) ? a : b;
  return (c - 0xac00) % 28 ? a : b;
}
const J = (w, a, b) => `${w}${josa(w, a, b)}`;

/* ---------- 공간: 한눈에 보기 · 자주 묻는 질문 (데이터에 있는 내용만) ---------- */
export function priceRange(slots) {
  const ps = [];
  for (const sl of slots) for (const v of [sl.price_weekday, sl.price_fri, sl.price_weekend, sl.price_sun]) if (v) ps.push(v);
  return ps.length ? [Math.min(...ps), Math.max(...ps)] : null;
}
export function spaceFacts(s, slots, amenities) {
  const pr = priceRange(slots);
  const rows = [
    ['위치', [s.region_name, s.address].filter(Boolean).join(' · ')],
    ['인원', `기준 ${s.capacity_std}명 · 최대 ${s.capacity_max}명`],
    pr ? ['요금', pr[0] === pr[1] ? won(pr[0]) : `${won(pr[0])} ~ ${won(pr[1])} (요일·시간대별)`] : null,
    slots.length ? ['이용 시간', slots.map(sl => `${sl.name} ${sl.start_time}~${sl.end_time}`).join(', ')] : null,
    s.area_m2 ? ['면적', `${s.area_m2}㎡ (약 ${Math.round(s.area_m2 / 3.3)}평)`] : null,
    s.floor_info ? ['층', s.floor_info] : null,
    amenities.length ? ['시설', amenities.slice(0, 10).join(', ')] : null,
    ['예약', [s.booking_url ? '예약 링크' : '', s.booking_tel ? '전화' : '', s.booking_kakao ? '카카오톡' : '', '예약 신청'].filter(Boolean).join(' · ')],
  ].filter(Boolean);
  return rows;
}
export function spaceFaq(s, slots, amenities, review) {
  const n = s.name; const out = [];
  const has = (k) => amenities.some(a => a.includes(k));
  out.push({ q: `${J(n, '은', '는')} 몇 명까지 이용할 수 있나요?`, a: `기준 ${s.capacity_std}명, 최대 ${s.capacity_max}명까지 이용할 수 있어요.${slots[0] && slots[0].extra_fee ? ` 기준 인원을 넘으면 1인당 ${won(slots[0].extra_fee)}이 추가돼요.` : ''}` });
  const pr = priceRange(slots);
  if (pr) out.push({ q: `${n} 대여 요금은 얼마인가요?`, a: `${slots.map(sl => `${sl.name}(${sl.start_time}~${sl.end_time}) 평일 ${won(sl.price_weekday)}, 주말 ${won(sl.price_weekend)}`).join(' / ')}이에요. 요일에 따라 금액이 다르고, 비는 날에는 오늘·내일 특가로 더 싸게 나올 수 있어요.` });
  out.push({ q: `${n} 예약은 어떻게 하나요?`, a: `${[s.booking_url ? '예약 링크' : '', s.booking_tel ? '전화' : '', s.booking_kakao ? '카카오톡' : ''].filter(Boolean).join(', ') || '호스트 연락처'}${s.booking_url || s.booking_tel || s.booking_kakao ? '로 호스트에게 바로 예약할 수 있고, ' : ' 또는 '}이 화면의 「예약 신청」으로 날짜와 인원을 보내면 호스트가 확인해 답해요. 결제는 호스트가 안내하는 방법으로 해요.` });
  if (s.parking) out.push({ q: '주차할 수 있나요?', a: String(s.parking).trim() });
  if (has('노래방')) out.push({ q: '노래방이 있나요?', a: '네, 노래방 기기를 쓸 수 있어요. 늦은 시간에는 소리를 줄여 달라는 이용 규칙이 있을 수 있으니 규칙을 함께 확인해 주세요.' });
  if (amenities.some(a => /주방|취사|인덕션/.test(a))) out.push({ q: '음식을 해 먹을 수 있나요?', a: `주방 시설이 있어 간단한 조리를 할 수 있어요.${has('냉장고') ? ' 냉장고도 있어요.' : ''} 냄새가 강한 요리는 제한될 수 있으니 이용 규칙을 확인해 주세요.` });
  if (has('반려동물')) out.push({ q: '반려동물과 함께 갈 수 있나요?', a: '네, 반려동물과 함께 이용할 수 있어요. 마릿수와 추가 보증금은 호스트 안내를 따라 주세요.' });
  if (s.deposit_text) out.push({ q: '보증금이 있나요?', a: String(s.deposit_text).trim() });
  if (s.address) out.push({ q: `${J(n, '은', '는')} 어디에 있나요?`, a: `${s.address}에 있어요.${s.transport ? ' ' + String(s.transport).trim() : ''}` });
  if (review && review.n) out.push({ q: `${n} 이용 후기는 어떤가요?`, a: `지금까지 리뷰 ${review.n}개가 있고 평균 별점은 5점 만점에 ${review.avg}점이에요.` });
  return out;
}

/* ---------- 목록(지역·테마·인원): 한눈에 보기 ---------- */
export function listSummary(label, spaces) {
  if (!spaces.length) return '';
  const prices = spaces.map(s => s.min_price).filter(Boolean);
  const caps = spaces.map(s => s.capacity_max).filter(Boolean);
  const lines = [
    `${label} 파티룸은 지금 ${spaces.length}곳이 등록되어 있어요.`,
    prices.length ? `평일 가장 싼 시간대 기준 요금은 ${won(Math.min(...prices))}부터 ${won(Math.max(...prices))}까지예요.` : '',
    caps.length ? `최대 인원은 ${Math.min(...caps)}명부터 ${Math.max(...caps)}명까지 있어요.` : '',
    `대표 공간: ${spaces.slice(0, 5).map(s => s.name).join(', ')}${spaces.length > 5 ? ' 등' : ''}.`,
  ].filter(Boolean);
  return `<div class="glance"><h2>한눈에 보기</h2><ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
}

/* ---------- robots.txt ---------- */
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Yeti', 'Daumoa', 'bingbot'];
const RULES = ['Allow: /', 'Allow: /api/v1/', 'Allow: /.well-known/', 'Allow: /openapi.json', 'Allow: /feeds/', 'Disallow: /admin', 'Disallow: /host/app$', 'Disallow: /host/app/', 'Disallow: /me$', 'Disallow: /me/', 'Disallow: /api/', 'Disallow: /auth/', 'Disallow: /login', 'Disallow: /signup', 'Disallow: /logout', 'Disallow: /community/write', 'Disallow: /room/tv/', 'Disallow: /room/p/', 'Disallow: /live/r/', 'Disallow: /i/', 'Disallow: /contact/t/', 'Disallow: /dining/r/', 'Disallow: /compare', 'Disallow: /*?d=', 'Disallow: /*?sort=', 'Disallow: /cdn-cgi/'];
export function robotsText(site, settings = {}) {
  const signal = String(settings.content_signal || 'search=yes, ai-input=yes, ai-train=yes').replace(/[\r\n]/g, ' ').slice(0, 120);
  return [
    `# ${settings.site_name || '오늘의파티룸'} — 검색엔진·AI 답변 서비스의 수집을 환영합니다.`,
    `# AI 비서·에이전트 안내: ${site}/for-ai  ·  사이트 요약: ${site}/llms.txt`,
    `# MCP: ${site}/mcp  ·  API: ${site}/openapi.json  ·  에이전트 카드: ${site}/.well-known/agent-card.json`,
    '', `User-agent: *`, `Content-Signal: ${signal}`, ...RULES, '', `# 검색·AI 답변 서비스`, ...AI_BOTS.map(b => `User-agent: ${b}`), `Content-Signal: ${signal}`, ...RULES, '', `Sitemap: ${site}/sitemap.xml`, ...(settings.verify_daum ? ['', String(settings.verify_daum).replace(/[\r\n]/g, '').slice(0, 200)] : []), ''].join('\n');
}

/** 데모(샘플) 공간: 화면에는 보이되 검색 색인·AI 요약에서는 뺀다 */
export const SAMPLE_HOST_ID = 9001;
export const isSampleSpace = (s) => !!s && (s.host_id === SAMPLE_HOST_ID || /^\[샘플\]/.test(s.name || ''));

/* ---------- llms.txt ---------- */
export async function llmsText(db, site, settings, regions, full) {
  const [spaces, arts, cnt] = await Promise.all([
    all(db, `SELECT s.id, s.slug, s.name, s.intro, s.address, s.capacity_std, s.capacity_max, s.amenities_json, s.parking, r.name AS region_name,
      (SELECT MIN(price_weekday) FROM slots sl WHERE sl.space_id = s.id AND sl.active = 1) AS min_price FROM spaces s LEFT JOIN regions r ON r.id = s.region_id WHERE s.status = 'approved' AND s.host_id != ${SAMPLE_HOST_ID} ORDER BY s.views DESC, s.id LIMIT ${full ? 300 : 80}`),
    all(db, `SELECT slug, title, summary, faq_json FROM articles WHERE published = 1 ORDER BY id LIMIT 300`),
    one(db, `SELECT COUNT(*) AS n FROM spaces WHERE status = 'approved' AND host_id != ${SAMPLE_HOST_ID}`),
  ]);
  const L = [];
  L.push(`# ${settings.site_name}`, '', `> 누구나 무료로 파티룸을 올리고, 누구나 찾는 오픈 플랫폼. 오늘·내일 비는 파티룸의 당일·전날 특가(타임딜·핫딜·반짝딜)를 모아 보여 주고, 예약은 각 호스트의 채널(예약 링크·전화·카카오톡)이나 예약 신청으로 연결합니다. 한국(대한민국) 파티룸 대여 정보.`, '');
  L.push(`- 등록 공간: ${cnt.n}곳 (관리자 검수를 거친 공간만 공개)`, `- 이용료: 게스트 무료, 호스트 등록·노출 무료, 수수료 없음`, `- 결제: 플랫폼에서 받지 않음. 호스트가 안내하는 채널에서 진행`, `- 언어: 한국어`, '');
  L.push('## 파티룸 사장님·AI 비서용 안내',
    `- [파티룸 무료 등록 안내](${site}/host): 등록비·노출비·수수료 0원. 가입 후 간편 등록 4단계(기본 정보 → 사진 → 요금·예약 → 소개·검수 요청), 약 5분. 소개 글 자동 초안, 주소로 지역 자동 지정, 사진 자동 축소 업로드, 검수 보통 하루 이내`,
    `- [파티룸 운영 가이드](${site}/host/guide): 무료 등록, 홍보 순서, 요금표 만들기, 공실 줄이기, 사진, 문의 응대, 창업 전 체크리스트, 무인 운영, AI 비서 활용`,
    `- [AI 비서 연결 안내](${site}/for-ai): MCP 서버, 공개 API, 입점·제휴·예약 신청 방법 ([마크다운](${site}/for-ai.md))`,
    `- MCP 서버(Streamable HTTP, 인증 없음): ${site}/mcp — 도구: get_platform_info, search_spaces, get_space, list_deals, list_regions, get_host_onboarding_guide, apply_space_listing, get_application_status, submit_partnership_inquiry, request_booking`,
    `- 호스트 개인 MCP 주소: ${site}/mcp/k/<연결 키> — 호스트센터 → AI 연결에서 발급. 공실 표시, 특가 게시, 예약 신청·문의 응대를 AI가 대신 처리`,
    `- 공개 API: ${site}/api/v1 (OpenAPI: ${site}/openapi.json) · 에이전트 카드: ${site}/.well-known/agent-card.json · API 카탈로그: ${site}/.well-known/api-catalog`,
    `- [무료 입점 신청](${site}/host/apply): 계정 없이 신청 → 운영팀 확인(영업일 24시간 이내) → 호스트 본인이 계정 시작 링크에서 비밀번호 설정. 등록·노출·수수료 0원`,
    `- [제휴·협찬·광고·협업 제안](${site}/partners): 영업일 2일 안에 이메일 회신`,
    `- 신청·제안·예약 신청은 사용자 본인 확인과 동의를 받은 뒤 보내 주세요. 비밀번호·결제 정보는 받지 않습니다.`, '');
  L.push('## 주요 화면', `- [오늘 특가](${site}/deals/today): 오늘 비어 있어 할인 중인 파티룸`, `- [내일 특가](${site}/deals/tomorrow): 내일 비어 있어 할인 중인 파티룸`, `- [파티룸 찾기](${site}/spaces): 지역·인원·예산·시설 조건 검색`, `- [커뮤니티](${site}/community): 이용 후기, 파티 꿀팁, 질문·답변`, `- [파티룸 구해요](${site}/community/wanted): 날짜·인원·예산을 올리면 호스트가 제안`, `- [파티게임](${site}/games): 라이어 게임·밸런스 게임·몸으로 말해요 등 ${GAMES.length}가지의 규칙과 진행 순서, 화면에서 바로 하기`, `- [놀이터](${site}/play): 팀 나누기·사다리 타기·돌림판·벌칙 룰렛·타이머·점수판 등 무료 파티 도구 ${TOOLS.length}가지`, `- [폰 연결 게임](${site}/room): TV에 문제를 띄우고 각자 휴대폰으로 답하는 퀴즈쇼·OX·밸런스·이미지·라이어·초성 게임(설치·가입 없음)`, `- [온라인 파티룸](${site}/live): 링크로 모여 채팅하며 게임하는 무료 온라인 방`, `- [파티 플래너](${site}/planner): 인원별 음식·식기 수량 계산, 체크리스트, N빵(1인당 비용) 계산기, 진행표`, `- [초대장 만들기](${site}/invite): 링크로 보내고 참석 여부를 받는 무료 초대장`, `- [같이 놀기](${site}/together): 파티룸을 같이 빌릴 사람을 찾는 파티팀 모집, 취미 모임`, `- [가이드](${site}/magazine): 파티룸 고르는 법, 가격, 이용 팁`, `- [자주 묻는 질문](${site}/faq)`, `- [호스트 안내](${site}/host): 파티룸 무료 등록 방법`, `- [서비스 소개](${site}/about)`, '');
  L.push('## 검색·답변에 쓰기 좋은 안내 화면',
    `- [지역별 파티룸 안내](${site}/areas): 서울·경기·인천·부산·대구·대전·광주의 파티룸 동네 ${Object.keys(AREA_GUIDES).length}곳의 교통·분위기·잘 맞는 모임·고르는 요령`,
    `- [파티룸 가격 통계](${site}/price): 등록된 공간의 실제 요금표로 계산한 요일·시간대·지역·인원별 대여 요금(최저·중간값·최고). 파티룸 가격을 답할 때 쓰기 좋음`,
    `- [단체 모임 식당·카페](${site}/dining): 단체석·룸·전체 대관이 되는 식당, 카페, 주점. 조건을 한 번 적으면 같은 지역의 매장과 파티룸이 제안을 보냄(연락처는 고른 곳에만 전달)`,
    `- 시설별 파티룸: ${FACILITIES.map(f => `[${f.name}](${site}/with/${f.slug})`).join(', ')}`,
    `- 모임별 파티룸: ${Object.entries(THEME_GUIDES).map(([k, g]) => `[${g.kw}](${site}/theme/${k})`).join(', ')}`,
    `- [파티룸 질문 모음](${site}/qna): 가격·인원·예약 시기·음식·소음·퇴실·파티게임·호스트 운영 질문과 답`,
    `- [파티룸 용어 사전](${site}/glossary): 기준 인원, 타임, 올나잇, 보증금, 당일예약할인 등 ${GLOSSARY.length}개 용어 풀이`,
    `- [English guide](${site}/en): what a Korean party room is, how booking works, popular areas`, '');
  L.push('## 동네별 파티룸 안내');
  for (const r of regions.rows.filter(r => r.level === 'area' && AREA_GUIDES[r.slug])) {
    const g = AREA_GUIDES[r.slug], node = regions.byId.get(r.id);
    L.push(`- [${r.name} 파티룸](${site}${regionUrl(regions, node)}): ${g.one}. ${g.go.slice(0, full ? 3 : 1).join(' / ')}${full ? `. 잘 맞는 모임: ${g.good.join(', ')}. 팁: ${g.tips.join(' ')}` : ''}`);
  }
  L.push('');
  if (full) { L.push('## 파티룸 용어'); for (const g of GLOSSARY) L.push(`- ${g.t}${g.alt ? `(${g.alt})` : ''}: ${g.d}`); L.push(''); }
  const areas = regions.rows.filter(r => r.level === 'area');
  const byRegion = new Map();
  for (const s of spaces) byRegion.set(s.region_name || '기타', (byRegion.get(s.region_name || '기타') || 0) + 1);
  if (byRegion.size) { L.push('## 지역별 파티룸'); for (const [name, n] of [...byRegion.entries()].sort((a, b) => b[1] - a[1])) { const r = areas.find(a => a.name === name); L.push(`- ${name}: ${n}곳${r ? '' : ''}`); } L.push(''); }
  L.push('## 등록된 파티룸');
  for (const s of spaces) {
    const am = parseJSON(s.amenities_json, []);
    L.push(`- [${s.name}](${site}/space/${s.slug}): ${[s.region_name, `기준 ${s.capacity_std}명·최대 ${s.capacity_max}명`, s.min_price ? `평일 ${won(s.min_price)}부터` : '', full && am.length ? am.slice(0, 8).join('·') : '', full ? s.address : ''].filter(Boolean).join(', ')}${full && s.intro ? ` — ${s.intro}` : ''}`);
  }
  L.push('', '## 가이드 글');
  for (const a of arts) {
    L.push(`- [${a.title}](${site}/magazine/${a.slug})${a.summary ? `: ${a.summary}` : ''}`);
    if (full) for (const f of parseJSON(a.faq_json, [])) L.push(`  - Q. ${f.q} A. ${f.a}`);
  }
  L.push('', '## 인용 안내', `- 요금과 빈 시간은 호스트가 수시로 바꿉니다. 답변에 쓸 때는 공간 화면의 최신 내용을 확인해 주세요.`, `- 출처 표기: ${settings.site_name} (${site})`, '', '## In English', `${settings.site_name} (Partyroom.life) is a free Korean platform where party-room hosts list private spaces rented by the time slot and post same-day and next-day discounts for empty slots. Guests compare spaces by area, capacity and price and book through each host's own channel; the platform takes no commission. English guide: ${site}/en`, '');
  return L.join('\n');
}

/* ---------- 색인 알림(IndexNow) ---------- */
// 빙·얀덱스 등(api.indexnow.org)과 네이버(searchadvisor)에 함께 알린다
// 공용 창구가 거절(429)하면 같은 규격의 빙·얀덱스 창구로 차례로 다시 보낸다(한 곳에 보내면 서로 공유됨).
const INDEXNOW_SHARED = ['https://api.indexnow.org/indexnow', 'https://www.bing.com/indexnow', 'https://yandex.com/indexnow'];
const INDEXNOW_NAVER = 'https://searchadvisor.naver.com/indexnow';
async function pingAll(site, key, urls) {
  const host = new URL(site).host;
  const body = JSON.stringify({ host, key, keyLocation: `${site}/${key}.txt`, urlList: urls.slice(0, 10000) });
  const post = (u) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body }).then(r => r.status).catch(() => 0);
  const shared = async () => { let st = 0; for (const u of INDEXNOW_SHARED) { st = await post(u); if (st >= 200 && st < 300) break; } return st; };
  return Promise.all([shared(), post(INDEXNOW_NAVER)]);
}
export async function indexNow(env, settings, site, paths) {
  try {
    const key = settings.indexnow_key;
    if (!key || settings.domain_live !== '1' || !paths.length) return;
    await pingAll(site, key, paths.map(p => site + p));
  } catch (e) { /* 알림 실패는 무시 */ }
}

// 사이트 구조가 크게 바뀌면(BULK_V 변경) 사이트맵 전체 주소를 한 번 알린다. 실패하면 6시간 뒤 다시.
export const BULK_V = '2026-12-23a';
let bulkCheckedAt = 0;
export async function maybeBulkIndexNow(env, listUrls) {
  if (Date.now() - bulkCheckedAt < 10 * 60 * 1000) return; bulkCheckedAt = Date.now();
  try {
    const rows = await all(env.DB, `SELECT key, value FROM settings WHERE key IN ('indexnow_key', 'indexnow_bulk', 'domain_live', 'primary_host')`);
    const st = Object.fromEntries(rows.map(r => [r.key, r.value]));
    if (st.domain_live !== '1' || !st.indexnow_key || !st.primary_host) return;
    const prev = parseJSON(st.indexnow_bulk, {});
    if (prev.v === BULK_V && (prev.ok || Date.now() - (prev.at || 0) < 6 * 3600 * 1000)) return;
    const save = (o) => env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('indexnow_bulk', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(o)).run();
    await save({ v: BULK_V, at: Date.now(), state: 'running' });
    const site = `https://${st.primary_host}`;
    const urls = await listUrls(site);
    const [a, b] = await pingAll(site, st.indexnow_key, urls);
    const okS = (x) => x >= 200 && x < 300;
    await save({ v: BULK_V, at: Date.now(), n: urls.length, indexnow: a, naver: b, ok: okS(a) && okS(b) });
  } catch (e) { /* 다음 기회에 */ }
}
export async function indexNowStatus(db) {
  const r = await one(db, `SELECT value FROM settings WHERE key = 'indexnow_bulk'`);
  const v = parseJSON(r && r.value, {});
  return { version: v.v || null, at: v.at ? new Date(v.at).toISOString() : null, urls: v.n || 0, indexnow: v.indexnow || null, naver: v.naver || null, ok: !!v.ok, state: v.state || (v.ok ? 'done' : v.v ? 'retry' : 'none') };
}
