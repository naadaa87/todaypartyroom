// 홈
import { diningCard } from '../lib/venues.js';
import { pageCtx, areaCounts, countInRegion, liveSpaces } from '../lib/page.js';
import { loadDeals, tick } from '../lib/deals.js';
import { layout, dealCard, sectionTitle, themeChips, hostCta, regionsChips, orgJsonLd, websiteJsonLd, spaceCard, rail, rowHead, photosOf, PLACEHOLDER } from '../lib/html.js';
import { descendantAreaIds, regionUrl, all } from '../lib/db.js';
import { html, esc, todayStr, addDays, won, parseJSON, dateLabel } from '../lib/util.js';
import { listPosts, hotPosts, postRow, timeAgo } from '../lib/community.js';
import { ranking, levelOf } from '../lib/members.js';
import { CAPACITIES } from './spaces.js';
import { HERO_BRAND, THEME_IMG, PAGE_IMG, articleImg, brandImg, brandSrc, ideasFor } from '../lib/media.js';
import { playHead } from '../lib/play-ui.js';
import { GAMES, TOOLS } from '../lib/play-data.js';
import { hubCard } from './prep.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, themes, region, site } = p;
  await tick(p.env);
  const areaIds = region ? descendantAreaIds(regions, region) : null;
  const [counts, today, tomorrow, special, recent, articles, wanted, hot, rank, stat, themeLists, dining] = await Promise.all([
    areaCounts(p.db),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'today', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'], limit: 12 }),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'tomorrow', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'], limit: 12 }),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'upcoming', types: ['TIME', 'HOT', 'FLASH'], includeScheduled: true, limit: 8 }),
    liveSpaces(p.db, { areaIds, limit: 8 }),
    all(p.db, 'SELECT slug, title, summary, category FROM articles WHERE published = 1 ORDER BY id LIMIT 6'),
    listPosts(p.db, { board: 'wanted', size: 4 }).then(r => r.rows),
    hotPosts(p.db, 5, 30),
    ranking(p.db, 'week', 5),
    all(p.db, `SELECT (SELECT COUNT(*) FROM users WHERE status = 'active') AS users, (SELECT COUNT(*) FROM posts WHERE status = 'ok') AS posts`).then(r => r[0] || {}),
    Promise.all(themes.slice(0, 4).map(t => liveSpaces(p.db, { areaIds, themeId: t.id, limit: 10 }))),
    liveSpaces(p.db, { dining: true, areaIds, sort: 'popular', limit: 8 }),
  ]);
  const CATS = [['/with/large', 'idea-reunion', '대형', '20명 이상'], ['/with/projector', 'space-spaceship', '빔프로젝터', '영화·경기'], ['/with/bbq', 'space-skewer', '바베큐', '숯불·전기그릴'], ['/dining', 'space-diner', '식당·카페', '단체석·룸'], ['/with/karaoke', 'space-disco', '노래방', '마이크 준비'], ['/theme/rooftop', 'theme-rooftop', '루프탑', '야경·테라스'], ['/with/gaming-pc', 'idea-arcade', '게임', 'PC·콘솔'], ['/with/pet', 'idea-pet', '반려동물', '함께 가요'], ['/theme/workshop', 'space-classroom', '세미나·라운지', '화면·마이크']];
  const catCard = ([href, img, n, d]) => `<a class="th-card" href="${href}"><div class="th-pic">${brandImg(img, '', { size: 's' })}</div><b>${n}</b><span>${d}</span></a>`;
  const totalLive = [...counts.values()].reduce((a, b) => a + b, 0);
  const scopeName = region ? region.name : '전국';
  const scopeUrl = region ? regionUrl(regions, region) : '/deals/today';
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || `<b>${i + 1}</b>`;
  const realPhoto = (sp) => { const ph = String(photosOf(sp)[0]).replace('#keep', ''); return ph === PLACEHOLDER ? '' : ph; };

  // 첫 화면 배너: 사진이 있는 공간으로 최대 5장
  const todayBySpace = new Map(); for (const c of today) if (!todayBySpace.has(c.space.id)) todayBySpace.set(c.space.id, c);
  // 관리자 설정(hero_spaces: 'slug#사진번호, ...')이 있으면 그 공간·사진만 씁니다.
  const picks = String(settings.hero_spaces || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 5).map(x => { const [slug, n] = x.split('#'); return { slug: slug.trim(), n: Math.max(1, Number(n) || 1) }; });
  let heroList = [];
  if (picks.length) {
    const rows = await all(p.db, `SELECT id, slug FROM spaces WHERE slug IN (${picks.map(() => '?').join(',')})`, picks.map(x => x.slug));
    const ids = rows.map(r => r.id);
    const found = ids.length ? await liveSpaces(p.db, { ids, limit: 10 }) : [];
    heroList = picks.map(pk => { const sp = found.find(f => f.slug === pk.slug); if (!sp) return null; const ph = photosOf(sp)[pk.n - 1]; return ph && ph !== PLACEHOLDER ? { sp, img: String(ph).replace('#keep', '') } : null; }).filter(Boolean);
  }
  if (!heroList.length) heroList = recent.filter(realPhoto).slice(0, 5).map(sp => ({ sp, img: realPhoto(sp) }));
  // 브랜드 배너 4장 사이에 실제 공간 사진(최대 3장)을 섞어 보여 줍니다.
  const brandSlide = (b) => ({ href: b.href, pc: brandSrc(b.pc), m: brandSrc(b.m), alt: b.alt, h: b.h, p: b.p, main: !!b.main });
  const spaceSlides = heroList.slice(0, 3).map(({ sp, img }) => {
    const c = todayBySpace.get(sp.id);
    return { href: `/space/${sp.slug}`, img, alt: `${sp.name} 파티룸`, h: esc(sp.name), p: `${esc(sp.region_name || '')} · ${sp.capacity_std}~${sp.capacity_max}명 · ${c ? `오늘 특가 ${c.maxRate}%` : (sp.min_price ? `${won(sp.min_price)}부터` : '요금 문의')}` };
  });
  const slides = [brandSlide(HERO_BRAND.dining), brandSlide(HERO_BRAND.cinema), ...spaceSlides, brandSlide(HERO_BRAND.birthday), brandSlide(HERO_BRAND.rooftop)];
  const slideImg = (sl, i) => {
    const at = i ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"';
    if (sl.pc) return `<picture><source media="(max-width:767px)" srcset="${sl.m}" width="816" height="1020"><img src="${sl.pc}" alt="${esc(sl.alt)}" ${at} width="1536" height="600"></picture>`;
    return sl.img ? `<img src="${esc(sl.img)}" alt="${esc(sl.alt)}" ${at} width="1200" height="520">` : '';
  };
  const pad = (n) => String(n).padStart(2, '0');
  const hero = `<section class="sf-hero-sec"><div class="wrap"><div class="sf-hero" data-hero>
  <div class="hero-track">${slides.map((sl, i) => `<a class="hero-slide" href="${sl.href}">${slideImg(sl, i)}<div class="hero-cap">${sl.main ? `<h1>${sl.h}</h1>` : `<p class="hero-h">${sl.h}</p>`}<p>${sl.p}</p></div></a>`).join('')}</div>
  ${slides.length > 1 ? `<button type="button" class="hero-arr prev" aria-label="이전 배너"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><button type="button" class="hero-arr next" aria-label="다음 배너"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
  <div class="hero-bar"><span style="width:${(100 / slides.length).toFixed(2)}%"></span></div><span class="hero-n"><b>01</b> / ${pad(slides.length)}</span>` : ''}
</div></div></section>`;

  // 타임세일 띠
  const live = today.filter(c => !c.scheduled).sort((a, b) => a.endsAt.localeCompare(b.endsAt));
  const tsale = live.length
    ? `<a class="tsale" href="${region ? scopeUrl : '/deals/today'}"><span class="ts-k">TIME SALE</span><span class="ts-t">가장 빨리 끝나는 오늘 특가까지</span><b class="ts-c" data-tsale="${esc(live[0].endsAt)}">--:--:--</b><span class="ts-s">지금 ${today.length}건이 열려 있어요</span><span class="ts-go">전체 보기 ›</span></a>`
    : tomorrow.length
      ? `<a class="tsale" href="/deals/tomorrow"><span class="ts-k">TIME SALE</span><span class="ts-t">오늘 특가는 모두 마감됐어요</span><span class="ts-s">내일 특가 ${tomorrow.length}건이 열려 있어요</span><span class="ts-go">내일 특가 보기 ›</span></a>`
      : `<div class="tsale"><span class="ts-k">TIME SALE</span><span class="ts-t">지금 열린 특가가 없어요</span><span class="ts-s">빈방 알림을 걸어 두면 특가가 열릴 때 알려 드려요</span><button type="button" class="ts-go link" data-open-subscribe>알림 받기 ›</button></div>`;

  // 테마별 줄 (공간이 2곳 이상인 테마 최대 2개)
  const themeRows = [];
  for (const t of themes.slice(0, 8)) {
    if (themeRows.length >= 2) break;
    const list = themeLists[themes.indexOf(t)] || await liveSpaces(p.db, { areaIds, themeId: t.id, limit: 10 });
    if (list.length >= 2) themeRows.push({ t, list });
  }

  const DAY = ['일', '월', '화', '수', '목', '금', '토'];
  const wantedCard = (r) => {
    const m = parseJSON(r.meta_json, {});
    const closed = !m.open || (m.date && m.date < todayStr());
    const d = m.date ? `${m.date.slice(5, 7)}.${m.date.slice(8, 10)} (${DAY[new Date(m.date + 'T00:00:00Z').getUTCDay()]})` : '날짜 협의';
    return `<a class="want-card" href="/community/post/${r.id}"><span class="wc-top"><span class="wc-st${closed ? ' done' : ''}">${closed ? '마감' : '구하는 중'}</span><span>${esc(timeAgo(r.created_at))}</span></span>
    <b class="wc-date">${d}${m.purpose ? ` <small>${esc(m.purpose)}</small>` : ''}</b><span class="wc-title">${esc(r.title)}</span>
    <span class="wc-meta">${esc(m.area || '지역 협의')} · ${m.people ? `${m.people}명` : '인원 협의'}${m.budget ? ` · 예산 ${won(m.budget)}` : ''}</span>
    <span class="wc-f">댓글 ${r.comments_n || 0} · 조회 ${r.views || 0}</span></a>`;
  };
  const CAT = { guide: 'GUIDE', tip: 'TIP', host: 'FOR HOST', report: 'REPORT' };
  const journalCard = (a) => `<a class="jr-card" href="/magazine/${esc(a.slug)}"><div class="jr-pic">${brandImg(articleImg(a.slug, a.category), '', { size: 's' })}</div><span class="eyebrow">${CAT[a.category] || 'GUIDE'}</span><b class="jr-t">${esc(a.title)}</b><p>${esc(a.summary)}</p></a>`;
  // 테마 카드 (사진 + 이름)
  const themeCard = (t) => { const ti = THEME_IMG[t.slug] || {}; return `<a class="th-card" href="/theme/${esc(t.slug)}"><div class="th-pic">${ti.img ? brandImg(ti.img, '', { size: 's' }) : ''}</div><b>${esc(t.name)}</b>${ti.sub ? `<span>${esc(ti.sub)}</span>` : ''}</a>`; };
  // 모임 아이디어 카드
  const ideas = ideasFor(Number(todayStr().slice(5, 7)), 10);
  const ideaCard = (d) => `<a class="idea-card" href="${esc(d.href)}"><div class="idea-pic">${brandImg(d.img, '', { size: 's' })}</div><b>${esc(d.t)}</b><span>${esc(d.s)}</span></a>`;

  const body = `
${hero}
<section class="sec sec-tight"><div class="wrap">${tsale}
  <div class="th-head"><h2>어떤 모임인가요?</h2><div class="chips"><a class="chip" href="/capacity/6">4~6인 소규모</a><a class="chip" href="/capacity/15">15인 이상</a><a class="chip" href="/planner#split">1인 비용 계산기</a></div></div>
  <div class="th-rail">${themes.slice(0, 9).map(themeCard).join('')}</div>
  <div class="th-head"><h2>어떤 공간을 찾으세요?</h2></div>
  <div class="th-rail">${CATS.map(catCard).join('')}</div>
</div></section>

${today.length ? `<section class="sec sf-row"><div class="wrap">
  ${rowHead(`오늘 비는 파티룸, 지금 할인 중이에요`, `쓰지 않으면 비어 있을 시간을 호스트가 직접 내렸어요.${region ? ` <span class="row-scope">${esc(scopeName)}</span>` : ''}`, region ? scopeUrl : '/deals/today')}
  ${rail(today.map(c => dealCard(c, { regions })))}
</div></section>` : ''}

${tomorrow.length ? `<section class="sec sf-row"><div class="wrap">
  ${rowHead('내일 모임, 하루 먼저 잡으면 가벼워져요', '전날 예약 할인이 붙은 공간만 모았어요.', region ? `${scopeUrl}?d=tomorrow` : '/deals/tomorrow')}
  ${rail(tomorrow.map(c => dealCard(c, { regions })))}
</div></section>` : ''}

${special.length ? `<section class="sec sf-row"><div class="wrap">
  ${rowHead('정해진 시간에만 열리는 특가', '타임딜·핫딜·반짝딜은 시간과 수량이 정해져 있어요.', '/deals/hot')}
  ${rail(special.map(c => dealCard(c, { regions })))}
</div></section>` : ''}

${recent.length ? `<section class="sec sf-row"><div class="wrap">
  ${rowHead(`${esc(scopeName)}에서 고르는 파티룸`, '호스트가 직접 올리고 운영팀이 확인한 공간이에요.', '/spaces')}
  ${rail(recent.map(s => spaceCard(s, s.min_price)))}
</div></section>` : ''}

<section class="sec sf-row"><div class="wrap">
  ${rowHead('단체 모임, 식당·카페에서도', '회식·생일·동창회. 조건을 한 번 적으면 자리가 되는 곳이 먼저 제안해요.', '/dining')}
  ${dining.length ? rail(dining.map(s => diningCard(s))) : ''}
  <div class="hero-ctl"><a class="btn btn-p" href="/dining#ask">한 번에 문의하기</a><a class="btn btn-o" href="/host/dining">우리 매장 올리기</a></div>
</div></section>

${themeRows.map(({ t, list }) => `<section class="sec sf-row"><div class="wrap">
  ${rowHead(`${esc(t.name)}, 이런 곳은 어때요`, `${esc(t.name)}에 맞춰 고른 공간이에요.`, `/theme/${esc(t.slug)}`)}
  ${rail(list.map(s => spaceCard(s, s.min_price, t.name)))}
</div></section>`).join('')}

<section class="sec sf-row"><div class="wrap">
  ${rowHead('이런 모임은 어때요', '요즘 많이 찾는 모임을 분위기별로 모았어요. 누르면 어울리는 공간을 보여 드려요.')}
  ${rail(ideas.map(ideaCard))}
</div></section>

<section class="sec sf-row"><div class="wrap">
  ${rowHead('파티 당일, 뭐 하고 놀까요?', '규칙부터 진행까지 화면에서 바로 해요. 설치도 가입도 없어요.', '/games')}
  <div class="hub-grid hub-home">
    ${hubCard('/games', PAGE_IMG.games.img, 'PARTY GAMES', `파티게임 ${GAMES.length}가지`, '라이어·밸런스·몸으로 말해요, 하는 법과 바로 하기')}
    ${hubCard('/play', PAGE_IMG.play.img, 'PLAYGROUND', `놀이터 도구 ${TOOLS.length}가지`, '팀 나누기·사다리·룰렛·타이머·점수판')}
    ${hubCard('/room', PAGE_IMG.room.img, 'PHONE CONNECT', '폰 연결 게임', 'TV에 문제를 띄우고 각자 휴대폰으로 답해요')}
    ${hubCard('/live', PAGE_IMG.live.img, 'ONLINE', '온라인 파티룸', '멀리 있는 친구와 링크 하나로 모여요')}
  </div>
  <div class="chips home-chips">${['liar-game', 'balance-game', 'charades', 'chosung-quiz', 'mafia', 'image-game', 'yut-nori'].map(sl => { const g = GAMES.find(x => x.slug === sl); return g ? `<a class="chip" href="/games/${g.slug}">${esc(g.name)}</a>` : ''; }).join('')}<a class="chip" href="/play/ladder">사다리 타기</a><a class="chip" href="/play/penalty">벌칙 룰렛</a></div>
</div></section>

<section class="sec sf-row" data-recent hidden><div class="wrap">
  ${rowHead('최근 본 파티룸')}
  <div class="chips" data-recent-list></div>
</div></section>

<section class="sec sf-row"><div class="wrap">
  ${rowHead('같이 놀 사람, 여기서 찾아요', '파티룸을 같이 빌릴 사람을 모으고, 원하는 조건을 올려 호스트의 제안을 받아요.', '/together')}
  <div class="tg-tiles"><a href="/community/crew"><i>🙌</i><b>파티팀 모집</b><span>파티룸 같이 빌릴 사람 찾기</span></a><a href="/community/meetup"><i>🧩</i><b>모임</b><span>꾸준히 만나는 취미 모임</span></a><a href="/community/wanted"><i>📣</i><b>파티룸 구해요</b><span>조건을 올리면 호스트가 제안</span></a><a href="/invite"><i>💌</i><b>초대장 만들기</b><span>링크로 보내고 참석 받기</span></a></div>
  <div class="row-h row-h2"><div><h3>파티룸 구해요</h3></div><a class="btn btn-o" href="/community/write?board=wanted" data-need-login>구해요 글 올리기</a></div>
  ${wanted.length ? `<div class="want-grid">${wanted.slice(0, 3).map(wantedCard).join('')}</div>` : `<div class="empty sm"><p>아직 올라온 글이 없어요. 날짜와 인원만 적어 두면 호스트가 먼저 제안해요.</p></div>`}
</div></section>

${articles.length ? `<section class="sec sf-row"><div class="wrap">
  ${rowHead('파티 준비, 이것만 알면 돼요', '고르는 법부터 가격, 준비물까지 정리했어요.', '/prep')}
  <div class="chips home-chips top"><a class="chip" href="/invite">초대장 만들기</a><a class="chip" href="/planner#qty">준비물 수량 계산</a><a class="chip" href="/planner#split">N빵 계산기</a><a class="chip" href="/planner#timetable">진행표 만들기</a><a class="chip" href="/magazine">가이드 전체</a></div>
  ${rail(articles.map(journalCard))}
</div></section>` : ''}

<section class="sec sf-row"><div class="wrap">
  <div class="home-cm2">
    <div>
      ${rowHead('커뮤니티에서 지금', '이용 후기와 파티 꿀팁이 올라오는 곳이에요.', '/community')}
      ${hot.length ? `<div class="plist">${hot.map(postRow).join('')}</div>` : `<div class="empty sm"><p>이용 후기와 파티 꿀팁을 가장 먼저 남겨 보세요. 글을 쓰면 점수가 쌓여요.</p><a class="btn btn-o" href="/community">커뮤니티 둘러보기</a></div>`}
    </div>
    <div>
      ${rowHead('이번 주 랭킹', '출석·글·리뷰로 점수가 쌓여요.', '/ranking')}
      ${rank.length ? `<ol class="rank mini">${rank.map((r, i) => { const lv = levelOf(r.exp); return `<li class="${i < 3 ? 'top' : ''}"><span class="rk-n">${medal(i)}</span><span class="rk-a">${esc(r.avatar || '🎉')}</span><span class="rk-u"><b>${esc(r.nickname)}</b><small>${lv.icon} Lv.${lv.lv} ${esc(lv.name)}</small></span><span class="rk-s">${Number(r.score).toLocaleString('ko-KR')}점</span></li>`; }).join('')}</ol>` : `<div class="empty sm"><p>출석만 해도 점수가 쌓여요. 이번 주 첫 순위에 이름을 올려 보세요.</p><a class="btn btn-o" href="/signup">무료 가입하고 100점 받기</a></div>`}
    </div>
  </div>
</div></section>

<section class="sec sf-row"><div class="wrap">
  ${rowHead('어디서, 몇 명이 모이나요?', '지역과 인원으로 바로 찾아보세요.')}
  <div class="chips">${regionsChips(regions, counts, 14).replace(/^<div class="chips">|<\/div>$/g, '')}</div>
  <div class="chips" style="margin-top:10px">${CAPACITIES.map(n => `<a class="chip" href="/capacity/${n}">${n}인 파티룸</a>`).join('')}</div>
</div></section>

${hostCta(settings)}`;

  return html(layout({
    settings, regions, region, site, nav: 'home', extraHead: playHead,
    title: `${settings.site_name} — 파티룸 대여·예약, 오늘 비는 파티룸 특가`,
    alternates: [['ko', `${site}/`], ['en', `${site}/en`], ['x-default', `${site}/`]],
    description: `누구나 무료로 파티룸을 올리고 찾는 오픈 플랫폼. ${totalLive ? `${scopeName} 파티룸 ${totalLive}곳, ` : ''}오늘·내일 비는 파티룸 특가와 타임딜을 지역·인원·예산별로 비교하고, 후기와 파티 꿀팁까지 한곳에서 확인하세요.`,
    keywords: '파티룸, 파티룸 대여, 파티룸 예약, 당일 파티룸, 오늘 파티룸, 파티룸 특가, 생일파티 장소, 브라이덜샤워, 송년회 장소, 모임 공간',
    canonical: `${site}/`,
    jsonld: [orgJsonLd(settings, site), websiteJsonLd(settings, site)],
    body,
  }));
}
