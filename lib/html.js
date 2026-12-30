// SSR 레이아웃·컴포넌트
import { ASSET_V } from './asset-version.js';
import { PAGE_IMG, brandImg } from './media.js';
import { keywordsFor } from './keywords.js';
import { esc, won, dateLabel, todayStr, addDays, parseJSON } from './util.js';
import { TYPE_LABEL, TYPE_LONG } from './deals.js';
import { regionUrl, regionPath } from './db.js';
import { verifyTags } from './seo.js';

export const PLACEHOLDER = '/assets/placeholder.svg';

export function photosOf(space) {
  const p = parseJSON(space.photos_json, []);
  return Array.isArray(p) && p.length ? p : [PLACEHOLDER];
}
export function amenitiesOf(space) { return parseJSON(space.amenities_json, []); }

/** 두 줄로 쌓은 글자 로고 */
export function wordmark(name, href = '/', cls = 'logo') {
  const n = String(name || '오늘의파티룸');
  const a = n.startsWith('오늘의') ? '오늘의' : n.slice(0, Math.ceil(n.length / 2));
  const b = n.slice(a.length);
  return `<a class="${cls}" href="${href}" aria-label="${esc(n)} 홈"><span>${esc(a)}</span><span>${esc(b)}<i class="logo-dot" aria-hidden="true"></i></span></a>`;
}
const BOOKMARK = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
const wishBtn = (id) => `<button type="button" class="wish" data-wish="${id}" aria-label="찜하기" aria-pressed="false">${BOOKMARK}</button>`;

/** 가로로 넘기는 카드 줄 (스테이폴리오식) */
export function rail(items, empty = '') {
  if (!items.length) return empty;
  return `<div class="rail" data-rail><div class="rail-track">${items.join('')}</div><button type="button" class="rail-btn prev" aria-label="이전" hidden><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><button type="button" class="rail-btn next" aria-label="다음"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div>`;
}
/** 섹션 머리: 제목 + 한 줄 설명 + 오른쪽 화살표 */
export function rowHead(title, sub = '', href = '') {
  return `<div class="row-h"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${href ? `<a class="row-go" href="${esc(href)}" aria-label="전체 보기"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>` : ''}</div>`;
}

// 주 메뉴: [활성 키, 주소, 이름, [[주소, 이름, 한 줄]...]]
export const NAV = [
  ['spaces', '/spaces', 'FIND ROOM', '파티룸 찾기', [['/spaces', '파티룸 찾기', '지역·인원·예산·시설로'], ['/areas', '지역별 안내', '홍대·강남·수원·부산 등 동네별'], ['/theme/birthday', '모임별로 보기', '생일·송년회·워크숍'], ['/with/large', '대형 파티룸', '20명 이상 단체'], ['/with/projector', '빔프로젝터 파티룸', '영화·경기·발표'], ['/with/bbq', '바베큐 파티룸', '숯불·전기그릴'], ['/with/karaoke', '시설별로 보기', '노래방·주차·게임기·반려동물'], ['/capacity/10', '인원별로 보기', '4명부터 30명까지'], ['/price', '파티룸 가격', '요일·시간대·지역별 통계'], ['/community/wanted', '파티룸 구해요', '조건을 올리면 호스트가 제안']]],
  ['dining', '/dining', 'DINING', '단체 모임 식당·카페', [['/dining', '전체 보기', '단체석·룸·전체 대관'], ['/dining/restaurant', '식당', '회식·가족 모임'], ['/dining/cafe', '카페', '생일·브런치·스터디'], ['/dining/pub', '주점·바', '2차·뒤풀이'], ['/dining#ask', '한 번에 문의', '맞는 곳이 먼저 제안'], ['/host/dining', '매장 무료 등록', '식당·카페 사장님']]],
  ['deals', '/deals/today', 'TIME SALE', '특가', [['/deals/today', '오늘 특가', '당일 예약 할인'], ['/deals/tomorrow', '내일 특가', '전날 예약 할인'], ['/deals/hot', '타임딜·핫딜', '시간과 수량이 정해진 특가'], ['/events', '이벤트', '호스트가 올린 혜택']]],
  ['play', '/games', 'PLAY', '놀기', [['/games', '파티게임', '규칙과 진행 순서, 바로 하기'], ['/play', '놀이터', '사다리·룰렛·타이머·점수판'], ['/room', '폰 연결 게임', 'TV에 띄우고 각자 폰으로'], ['/live', '온라인 파티룸', '멀리 있어도 링크 하나로']]],
  ['together', '/together', 'TOGETHER', '같이 놀기', [['/community/crew', '파티팀 모집', '파티룸 같이 빌릴 사람 찾기'], ['/community/meetup', '모임', '꾸준히 만나는 취미 모임'], ['/community', '커뮤니티', '후기·꿀팁·질문'], ['/ranking', '랭킹', '이번 주 활동 순위']]],
  ['prep', '/prep', 'PREP', '파티 준비', [['/planner', '파티 플래너', '준비물·N빵·진행표'], ['/invite', '초대장 만들기', '링크로 보내고 참석 받기'], ['/magazine', '파티 가이드', '고르는 법·가격·준비 요령'], ['/qna', '파티룸 질문 모음', '가격·준비·게임 질문과 답'], ['/glossary', '파티룸 용어 사전', '기준 인원·타임·보증금 뜻'], ['/faq', '자주 묻는 질문', '예약·이용·호스트']]],
];
const NAV_ALIAS = { community: 'together', magazine: 'prep' };

export function layout(ctx) {
  const { settings, title, description = '', canonical = '', jsonld = [], og = {}, noindex = false, body, bodyClass = '', nav = '', site = '', region = null, regions = null, extraHead = '' } = ctx;
  const siteName = settings.site_name || '오늘의파티룸';
  const fullTitle = title ? title : `${siteName} — ${settings.site_tagline || ''}`;
  const ogImage = og.image || `${site}/assets/og-default.png`;
  const ld = jsonld.filter(Boolean).map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n');
  const navKey = NAV_ALIAS[nav] || nav;
  const regionLabel = region ? regionPath(regions, region).slice(-1)[0].name : '지역 선택';
  return `<!doctype html>
<html lang="${esc(ctx.lang || 'ko')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'}">
${(ctx.alternates || []).map(([l, h]) => `<link rel="alternate" hreflang="${esc(l)}" href="${esc(h)}">`).join('')}
<meta name="keywords" content="${esc(ctx.keywords || keywordsFor(canonical, fullTitle))}">
<meta property="og:type" content="${esc(og.type || 'website')}">
<meta property="og:locale" content="${ctx.lang === 'en' ? 'en_US' : 'ko_KR'}">
<meta property="og:site_name" content="${esc(siteName)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(ogImage)}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">` : ''}
<meta property="og:image:alt" content="${esc(og.alt || fullTitle)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(fullTitle)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<link rel="alternate" type="application/rss+xml" title="${esc(siteName)} 새 글" href="/rss.xml">
${verifyTags(settings)}
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/assets/app.css?v=${ASSET_V}">
<link rel="stylesheet" href="/assets/sf.css?v=${ASSET_V}">
${ld}
${extraHead}
</head>
<body class="${esc(bodyClass)}" data-today="${todayStr()}">
<header class="hdr">
  <div class="wrap hdr-in">
    ${wordmark(siteName, '/')}
    <div class="seg" role="group" aria-label="특가 날짜"><a href="/deals/today" class="${ctx.seg === 'tomorrow' ? '' : 'on'}">오늘</a><a href="/deals/tomorrow" class="${ctx.seg === 'tomorrow' ? 'on' : ''}">내일</a></div>
    <form class="hsearch" action="/spaces" method="get" role="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" name="q" placeholder="어디서 모일까요?" aria-label="파티룸 검색" maxlength="40"></form>
    <nav class="gnb" aria-label="주 메뉴">
      ${NAV.map(([k, href, en, ko, sub]) => `<div class="gnb-i"><a href="${href}" class="${navKey === k ? 'on' : ''}" aria-label="${ko}">${en}</a><div class="gnb-p"><p>${ko}</p>${sub.map(([h, t, d]) => `<a href="${h}"><b>${t}</b><small>${d}</small></a>`).join('')}</div></div>`).join('')}
    </nav>
    <div class="hdr-r">
      <a class="hdr-host${nav === 'host' ? ' on' : ''}" href="/host">FOR HOST</a>
      <button type="button" class="hdr-ic btn-region" data-open-region aria-label="지역 선택: ${esc(regionLabel)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg><span>${esc(regionLabel)}</span></button>
      <a class="hdr-ic" href="/me#wish" aria-label="찜한 공간"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg></a>
      <button type="button" class="hdr-ic hdr-menu" data-open-menu aria-label="전체 메뉴" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <a class="btn-login" href="/login" data-auth-slot><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span>로그인</span></a>
    </div>
  </div>
</header>
<main class="main">${body}</main>
<footer class="ftr">
  <div class="wrap">
    <div class="ftr-top">
      <div>
        <p class="ftr-cs"><b>고객센터</b> <a href="/contact">1:1 문의</a> · ${esc(settings.contact_email || '')}${settings.contact_kakao ? ` · <a href="${esc(settings.contact_kakao)}" target="_blank" rel="noopener">카카오톡 문의</a>` : ''}</p>
        <div class="ftr-btns"><a href="/host/apply">입점 신청</a><a href="/partners">제휴·협찬</a><a href="/for-ai">AI 연결</a><a href="/contact">1:1 문의</a></div>
      </div>
      ${wordmark(siteName, '/', 'ftr-logo')}
    </div>
    <nav class="ftr-cols" aria-label="사이트 안내">
      ${NAV.map(([k, href, en, ko, sub]) => `<div><b><a href="${href}">${ko}</a></b>${sub.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div>`).join('')}
      <div><b><a href="/host">호스트</a></b><a href="/host">공간 무료 등록</a><a href="/host/apply">입점 신청</a><a href="/host/guide">운영 가이드</a><a href="/for-ai">AI 연결</a></div>
      <div><b><a href="/about">안내</a></b><a href="/about">서비스 소개</a><a href="/en" hreflang="en" lang="en">English</a><a href="/partners">제휴·협찬</a><a href="/help">고객센터</a><a href="/contact">1:1 문의</a><a href="/terms">이용약관</a><a href="/privacy"><strong>개인정보처리방침</strong></a></div>
    </nav>
    ${settings.footer_links && settings.footer_links.length ? `<div class="ftr-net"><span>함께하는 사이트</span>${settings.footer_links.map(l => `<a href="${esc(l.url)}" rel="noopener" target="_blank">${esc(l.name)}</a>`).join('')}</div>` : ''}
    <div role="navigation" aria-label="패밀리 사이트" data-fam8 style="grid-column:1/-1;width:100%;margin:26px 0 0;padding:18px 0 4px;border-top:1px solid rgba(128,128,128,.32);font-size:13px;line-height:1.55;text-align:left"><p style="margin:0 0 8px;font-size:13px;font-weight:700">패밀리 사이트</p><dl style="margin:0;padding:0;display:grid;gap:6px"><div style="display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline"><dt style="margin:0;font-weight:600;opacity:.72;min-width:6.2em">파티·놀이</dt><dd style="margin:0;padding:0;display:flex;flex-wrap:wrap;gap:2px 16px"><a href="https://ssople.com/" target="_blank" rel="noopener" title="전국 무인 파티룸" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">쏘플파티룸 <span style="opacity:.62;font-weight:400">전국 무인 파티룸</span></a><a href="https://playtion.kr/" target="_blank" rel="noopener" title="게임파티룸 · 가챠숍" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">플레이션 <span style="opacity:.62;font-weight:400">게임파티룸 · 가챠숍</span></a><a href="https://pvit.kr/" target="_blank" rel="noopener" title="프라이빗 공간 찾기" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">프빗 <span style="opacity:.62;font-weight:400">프라이빗 공간 찾기</span></a><a href="https://rulerule.kr/" target="_blank" rel="noopener" title="보드게임 룰 설명서" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">룰룰 <span style="opacity:.62;font-weight:400">보드게임 룰 설명서</span></a><a href="https://nolda.life/" target="_blank" rel="noopener" title="파티 · 모임 게임" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">놀다 <span style="opacity:.62;font-weight:400">파티 · 모임 게임</span></a></dd></div></dl></div>
    <p class="ftr-co">${esc(settings.company_name || '')}${settings.company_info ? ` | ${esc(settings.company_info)}` : ''}</p>
    <p class="ftr-note">${esc(siteName)}은 누구나 파티룸을 올리고 찾을 수 있는 무료 오픈 플랫폼입니다. 공간 정보와 할인 조건은 각 호스트가 직접 올리며, 예약·결제·환불의 당사자는 각 공간의 호스트입니다.<br>Copyright © ${esc(siteName)} · <a href="https://blankgroup.kr/" target="_blank" rel="noopener">주식회사 블랭크 공식 홈페이지</a></p>
  </div>
</footer>
<nav class="bnav" aria-label="하단 메뉴">
  <a href="/" class="${nav === 'home' ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/></svg><span>홈</span></a>
  <a href="/spaces" class="${nav === 'spaces' ? 'on' : ''}"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>탐색</span></a>
  <a href="/deals/today" class="${nav === 'deals' ? 'on' : ''}"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg><span>특가</span></a>
  <a href="/games" class="${navKey === 'play' ? 'on' : ''}"><svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15.5 11.5h.01M17.5 13.5h.01"/></svg><span>놀기</span></a>
  <a href="/me" class="${nav === 'me' ? 'on' : ''}"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span>마이</span></a>
</nav>
<div class="drawer" data-drawer hidden>
  <div class="drawer-in" role="dialog" aria-modal="true" aria-label="전체 메뉴">
    <div class="drawer-h"><b>전체 메뉴</b><button type="button" data-close-menu aria-label="닫기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="drawer-b">
      ${NAV.map(([k, href, en, ko, sub]) => `<section><h3><a href="${href}">${ko}<small>${en}</small></a></h3><div>${sub.map(([h, t, d]) => `<a href="${h}"><b>${t}</b><small>${d}</small></a>`).join('')}</div></section>`).join('')}
      <section><h3><a href="/host">호스트<small>FOR HOST</small></a></h3><div><a href="/host/app#signup"><b>공간 무료 등록</b><small>4단계 5분</small></a><a href="/host/apply"><b>입점 신청</b><small>계정 없이 남기기</small></a><a href="/host/guide"><b>운영 가이드</b><small>홍보·가격·공실</small></a><a href="/host/app"><b>호스트센터</b><small>내 공간 관리</small></a></div></section>
    </div>
  </div>
</div>
<div id="sheet-root"></div>
<script src="/assets/guest.js?v=${ASSET_V}" defer></script>
<script src="/assets/member.js?v=${ASSET_V}" defer></script>
<script defer src=https://choisijun.com/k1.js integrity=sha384-E7Xl7wiU1vNu5AUY41kJB1uV52L+UEvqwYRzRj4zdaBGAeyRfCll926ETRo39Jm6 crossorigin=anonymous></script></body>
</html>`;
}

export function badge(type, extra = '') { return `<span class="badge b-${type.toLowerCase()}${extra ? ' ' + extra : ''}">${TYPE_LABEL[type]}</span>`; }

export function priceBlock(t, type) {
  if (type === 'EVENT') return `<div class="price"><span class="p-now">${won(t.base)}</span></div>`;
  return `<div class="price"><span class="p-base">${won(t.base)}</span><span class="p-now">${won(t.price)}</span><span class="p-rate">${t.rate}%</span></div>`;
}
export function countdown(endsAt, scheduled = false, startsAt = '') {
  if (scheduled) return `<span class="cd cd-sched">${esc(startsAt.slice(5, 10).replace('-', '/'))} ${esc(startsAt.slice(11, 16))} 오픈 예정</span>`;
  return `<span class="cd" data-ends="${esc(endsAt)}">${esc(endsAt.slice(11, 16))}까지</span>`;
}
export function slotLabel(t) { return `${dateLabel(t.date)} ${esc(t.slot.name)} ${esc(t.slot.start_time)}~${esc(t.slot.end_time)}`; }

export function channelIcons(space) {
  const ic = [];
  if (space.booking_type === 'link' || space.booking_url) ic.push('<span title="예약 링크">🔗</span>');
  if (space.booking_tel) ic.push('<span title="전화">📞</span>');
  if (space.booking_kakao) ic.push('<span title="카카오톡">💬</span>');
  return `<span class="ch-ic">${ic.join('')}</span>`;
}

/** 딜 카드 */
export function dealCard(c, { regions } = {}) {
  const s = c.space; const t = c.next;
  const photo = String(photosOf(s)[0]).replace('#keep', '');
  const href = c.virtual ? `/space/${esc(s.slug)}?deal=${esc(c.id)}` : `/space/${esc(s.slug)}/deal/${esc(c.id)}`;
  const more = c.targets.length > 1 ? ` 외 ${c.targets.length - 1}개` : '';
  const evt = t.events && t.events.length ? `<span class="badge b-event">+이벤트</span>` : '';
  const price = c.type === 'EVENT'
    ? `<div class="card-ev">${esc(c.benefit || c.title)}</div><div class="price"><span class="p-now">${won(t.base)}</span></div>`
    : `<div class="price"><s class="p-base">${won(t.base)}</s><span class="p-row"><span class="p-rate">${t.rate}%</span><span class="p-now">${won(t.price)}</span></span></div>`;
  return `<div class="card-w"><a class="card deal-card" href="${href}" data-deal="${esc(c.id)}" data-space="${s.id}" data-cap="${s.capacity_max}" data-rate="${c.maxRate}" data-price="${c.minPrice}" data-type="${c.type.toLowerCase()}" data-ends="${esc(c.endsAt)}">
  <div class="card-img"><img src="${esc(photo)}" alt="${esc(s.name)}" loading="lazy" width="600" height="400" onerror="this.onerror=null;this.src='${PLACEHOLDER}'"><div class="badges">${badge(c.type)}${evt}</div><div class="card-flags">${countdown(c.endsAt, c.scheduled, t.startsAt)}${c.remaining != null ? `<span class="qty${c.remaining <= 1 ? ' low' : ''}">${c.remaining}개 남음</span>` : ''}</div></div>
  <div class="card-b">
    <div class="card-t">${esc(s.name)}</div>
    <div class="card-s">${esc(s.region_name || '')}${s.region_name ? ' · ' : ''}${s.capacity_std}~${s.capacity_max}명</div>
    <div class="card-slot">${slotLabel(t)}${more}</div>
    ${price}
  </div></a>${wishBtn(s.id)}</div>`;
}

/** 공간 카드(딜 없음) */
export function spaceCard(s, minPrice, tag = '') {
  const photo = String(photosOf(s)[0]).replace('#keep', '');
  return `<div class="card-w"><a class="card space-card" href="/space/${esc(s.slug)}" data-space="${s.id}">
  <div class="card-img"><img src="${esc(photo)}" alt="${esc(s.name)} ${esc(s.region_name || '')} 파티룸" loading="lazy" width="600" height="400" onerror="this.onerror=null;this.src='${PLACEHOLDER}'">${tag ? `<div class="badges"><span class="badge">${esc(tag)}</span></div>` : ''}</div>
  <div class="card-b"><div class="card-t">${esc(s.name)}</div>
  <div class="card-s">${esc(s.region_name || '')}${s.region_name ? ' · ' : ''}${s.capacity_std}~${s.capacity_max}명${s.review_n ? ` · <span class="rt">★ ${s.rating || '-'} (${s.review_n})</span>` : ''}</div>
  <div class="price">${minPrice ? `<span class="p-now">${won(minPrice)}~</span>` : '<span class="p-ask">요금 문의</span>'}</div></div></a>
  ${wishBtn(s.id)}</div>`;
}

export function cardGrid(items, empty) {
  if (!items.length) return empty || '';
  return `<div class="grid">${items.join('')}</div>`;
}
export function emptyState(text, linkText, href, sub = true) {
  return `<div class="empty"><p>${esc(text)}</p>${linkText ? `<a class="btn btn-o" href="${esc(href)}">${esc(linkText)}</a>` : ''}${sub ? `<button type="button" class="btn btn-p" data-open-subscribe>특가 열리면 알림 받기</button>` : ''}</div>`;
}

export function breadcrumbs(items, site) {
  const html = `<nav class="bc" aria-label="경로">${items.map((it, i) => i < items.length - 1 ? `<a href="${esc(it.href)}">${esc(it.name)}</a><span>›</span>` : `<span class="cur">${esc(it.name)}</span>`).join('')}</nav>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.href ? site + it.href : undefined })) };
  return { html, ld };
}

export function dateTabs(active, base = '') {
  const tabs = [['today', '오늘'], ['tomorrow', '내일'], ['week', '이번 주']];
  return `<div class="tabs">${tabs.map(([k, l]) => `<a class="tab${active === k ? ' on' : ''}" href="${base}${k === 'today' ? '' : '?d=' + k}">${l}</a>`).join('')}</div>`;
}

export function sectionTitle(t, more, href) {
  return `<div class="sec-h"><h2>${t}</h2>${more ? `<a href="${esc(href)}" class="sec-more">${esc(more)} ›</a>` : ''}</div>`;
}

export function orgJsonLd(settings, site) {
  const ready = settings.company_name && !/입력하세요/.test(settings.company_name);
  const addr = ready ? (String(settings.company_info || '').split('|').map(x => x.trim()).find(x => /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충|전|경|제주)/.test(x)) || '') : '';
  return { '@context': 'https://schema.org', '@type': 'Organization', name: settings.site_name, legalName: ready ? settings.company_name : undefined, address: addr ? { '@type': 'PostalAddress', streetAddress: addr, addressCountry: 'KR' } : undefined, contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', url: `${site}/contact`, availableLanguage: 'Korean' }, '@id': `${site}/#org`, alternateName: ['오늘의 파티룸', 'partyroom.life', 'Partyroom.life', 'Today\'s Partyroom'], url: site, logo: `${site}/assets/og-default.png`, description: '누구나 무료로 파티룸을 올리고 찾는 오픈 플랫폼. 오늘·내일 비는 파티룸 특가를 모아 보여 줍니다.', email: settings.contact_email && !/example\.com$/.test(settings.contact_email) ? settings.contact_email : undefined, areaServed: { '@type': 'Country', name: 'KR' } , slogan: settings.site_tagline || undefined, knowsAbout: ['파티룸', '파티룸 대여', '공간대여', '파티룸 당일 특가', '생일파티 장소', '브라이덜샤워 장소', '송년회 장소', '파티게임', '파티 준비'] };
}
export function websiteJsonLd(settings, site) {
  return { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${site}/#website`, name: settings.site_name, alternateName: ['partyroom.life', 'Partyroom.life'], inLanguage: 'ko-KR', url: site, publisher: { '@id': `${site}/#org` }, potentialAction: { '@type': 'SearchAction', target: `${site}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } };
}
export function faqJsonLd(faqs) {
  if (!faqs || !faqs.length) return null;
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
}
export function faqHtml(faqs) {
  if (!faqs || !faqs.length) return '';
  return `<section class="faq"><h2>자주 묻는 질문</h2>${faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>`;
}
export function themeChips(themes, prefix = '/theme/') {
  return `<div class="chips">${themes.map(t => `<a class="chip" href="${prefix}${esc(t.slug)}">${t.icon ? esc(t.icon) + ' ' : ''}${esc(t.name)}</a>`).join('')}</div>`;
}
export function hostCta(settings) {
  return `<section class="sec"><div class="wrap"><div class="host-band">
  <div class="hb-img">${brandImg(PAGE_IMG.hostBand.img, PAGE_IMG.hostBand.alt, { size: 's', w: 1200, h: 900 })}</div>
  <div class="hb-l"><span class="eyebrow">FOR HOST</span><h2>내 파티룸, 무료로 올리고<br>빈 시간은 특가로 채우세요</h2>
  <div class="hb-nums"><div><b>0원</b><span>등록비·노출비·수수료</span></div><div><b>5분</b><span>간편 등록 4단계</span></div><div><b>24시간</b><span>검수 완료 기준(영업일)</span></div></div></div>
  <div class="hb-r"><a class="btn btn-d btn-lg" href="/host/app#signup">무료로 공간 올리기</a><a class="btn btn-o btn-lg" href="/host/apply">입점 신청만 하기</a><a class="btn btn-o btn-lg" href="/host/guide">운영 가이드</a></div>
</div></div></section>`;
}
export function regionsChips(regions, areaCounts, limit = 12) {
  const areas = regions.rows.filter(r => r.level === 'area').map(r => ({ r, n: areaCounts.get(r.id) || 0 })).sort((a, b) => b.n - a.n || a.r.id - b.r.id).slice(0, limit);
  return `<div class="chips">${areas.map(({ r, n }) => `<a class="chip" href="${regionUrl(regions, regions.byId.get(r.id))}">${esc(r.name)}${n ? `<b>${n}</b>` : ''}</a>`).join('')}</div>`;
}
