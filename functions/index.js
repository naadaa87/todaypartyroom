// 홈
import { pageCtx, areaCounts, countInRegion, liveSpaces } from '../lib/page.js';
import { loadDeals, tick } from '../lib/deals.js';
import { layout, dealCard, cardGrid, emptyState, sectionTitle, themeChips, hostCta, regionsChips, orgJsonLd, websiteJsonLd, spaceCard } from '../lib/html.js';
import { descendantAreaIds, regionUrl, all } from '../lib/db.js';
import { html, esc, todayStr, addDays } from '../lib/util.js';
import { listPosts, hotPosts, postRow } from '../lib/community.js';
import { ranking, levelOf } from '../lib/members.js';
import { CAPACITIES } from './spaces.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, themes, region, site } = p;
  await tick(p.env);
  const counts = await areaCounts(p.db);
  const areaIds = region ? descendantAreaIds(regions, region) : null;
  const [today, tomorrow, special] = await Promise.all([
    loadDeals(p.env, settings, { areaIds, dateFilter: 'today', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'], limit: 12 }),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'tomorrow', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'], limit: 12 }),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'upcoming', types: ['TIME', 'HOT', 'FLASH'], includeScheduled: true, limit: 8 }),
  ]);
  const totalLive = [...counts.values()].reduce((a, b) => a + b, 0);
  const scopeName = region ? region.name : '전국';
  const scopeUrl = region ? regionUrl(regions, region) : '/deals/today';
  const recent = await liveSpaces(p.db, { areaIds, limit: 8 });
  const [articles, wanted, hot, rank, stat] = await Promise.all([
    all(p.db, 'SELECT slug, title, summary, category FROM articles WHERE published = 1 ORDER BY id LIMIT 6'),
    listPosts(p.db, { board: 'wanted', size: 4 }).then(r => r.rows),
    hotPosts(p.db, 5, 30),
    ranking(p.db, 'week', 5),
    all(p.db, `SELECT (SELECT COUNT(*) FROM users WHERE status = 'active') AS users, (SELECT COUNT(*) FROM posts WHERE status = 'ok') AS posts`).then(r => r[0] || {}),
  ]);
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || `<b>${i + 1}</b>`;

  const body = `
<section class="hero"><div class="wrap">
  <p class="hero-k">무료 오픈 플랫폼 · 등록비·수수료 0원</p>
  <h1>누구나 올리고, 누구나 찾는<br><em>파티룸</em>의 모든 것</h1>
  <p class="hero-p">호스트가 직접 올린 공간과 오늘·내일 특가를 한곳에서 비교하세요. 가입도, 등록도, 예약 신청도 모두 무료예요.</p>
  <form class="hero-search" action="/spaces" method="get" role="search">
    <input type="search" name="q" placeholder="지역, 공간 이름, 모임 종류로 찾기" aria-label="파티룸 검색" maxlength="40">
    <select name="people" aria-label="인원"><option value="">인원</option>${CAPACITIES.map(n => `<option value="${n}">${n}명</option>`).join('')}</select>
    <button class="btn btn-p" type="submit">찾기</button>
  </form>
  <div class="hero-ctl">
    <button type="button" class="btn btn-o" data-open-region>📍 ${esc(scopeName)} <small>변경</small></button>
    <a class="btn btn-o" href="${scopeUrl}">오늘 특가</a>
    <a class="btn btn-o" href="/deals/tomorrow">내일 특가</a>
    <a class="btn btn-o" href="/community/wanted">파티룸 구해요</a>
  </div>
  ${totalLive ? `<p class="hero-live">${esc(scopeName)} 파티룸 <b>${totalLive}곳</b> · 오늘 특가 <b>${today.length}건</b> · 내일 특가 <b>${tomorrow.length}건</b></p>` : `<p class="hero-live">${esc(scopeName)} 파티룸을 차례로 등록하고 있어요. 호스트라면 지금 무료로 올려 보세요.</p>`}
</div></section>

<section class="sec"><div class="wrap">
  <div class="quick">
    <a href="/deals/today"><i>⚡</i><b>오늘 특가</b><span>오늘 비는 곳 할인</span></a>
    <a href="/deals/tomorrow"><i>🌙</i><b>내일 특가</b><span>전날 예약 할인</span></a>
    <a href="/spaces"><i>🔎</i><b>조건 검색</b><span>인원·예산·시설</span></a>
    <a href="/community/wanted"><i>🙋</i><b>구해요</b><span>호스트가 제안</span></a>
    <a href="/tools"><i>🧮</i><b>파티 도구</b><span>1인 비용·체크리스트</span></a>
    <a href="/ranking"><i>🏆</i><b>랭킹</b><span>등급·뱃지</span></a>
  </div>
</div></section>

<section class="sec"><div class="wrap">
  ${sectionTitle(`오늘 특가 <small>${esc(scopeName)}</small>`, '전체 보기', region ? `${scopeUrl}` : '/deals/today')}
  ${cardGrid(today.map(c => dealCard(c, { regions })), emptyState(tomorrow.length ? `오늘은 비는 곳이 없어요. 내일 특가 ${tomorrow.length}건이 열려 있어요.` : '오늘은 열린 특가가 없어요. 빈방 알림을 걸어 두면 특가가 열릴 때 알려 드려요.', tomorrow.length ? '내일 특가 보기' : '', tomorrow.length ? (region ? `${scopeUrl}?d=tomorrow` : '/deals/tomorrow') : ''))}
</div></section>

${tomorrow.length ? `<section class="sec"><div class="wrap">
  ${sectionTitle('내일 특가', '전체 보기', region ? `${scopeUrl}?d=tomorrow` : '/deals/tomorrow')}
  ${cardGrid(tomorrow.map(c => dealCard(c, { regions })))}
</div></section>` : ''}

${special.length ? `<section class="sec"><div class="wrap">
  ${sectionTitle('타임딜 · 핫딜 · 반짝딜', '전체 보기', '/deals/hot')}
  ${cardGrid(special.map(c => dealCard(c, { regions })))}
</div></section>` : ''}

<section class="sec" data-recent hidden><div class="wrap">
  ${sectionTitle('최근 본 파티룸')}
  <div class="chips" data-recent-list></div>
</div></section>

${recent.length ? `<section class="sec"><div class="wrap">
  ${sectionTitle(`${esc(scopeName)} 파티룸`, '전체 보기', '/spaces')}
  ${cardGrid(recent.map(s => spaceCard(s, s.min_price)))}
</div></section>` : ''}

<section class="sec"><div class="wrap">
  ${sectionTitle('인원으로 찾기')}
  <div class="chips">${CAPACITIES.map(n => `<a class="chip" href="/capacity/${n}">${n}인 파티룸</a>`).join('')}</div>
  ${sectionTitle('모임 종류로 찾기')}
  ${themeChips(themes)}
  ${sectionTitle('지역으로 찾기')}
  ${regionsChips(regions, counts, 14)}
</div></section>

<section class="sec sec-tint"><div class="wrap">
  <div class="home-cm">
    <div>
      ${sectionTitle('파티룸 구해요', '글 올리기', '/community/write?board=wanted')}
      ${wanted.length ? `<div class="plist">${wanted.map(postRow).join('')}</div>` : `<div class="empty sm"><p>날짜·인원·예산만 올려 두면 조건이 맞는 호스트가 먼저 제안해요.</p><a class="btn btn-p" href="/community/write?board=wanted" data-need-login>구해요 글 올리기</a></div>`}
    </div>
    <div>
      ${sectionTitle('커뮤니티 인기 글', '커뮤니티', '/community')}
      ${hot.length ? `<div class="plist">${hot.map(postRow).join('')}</div>` : `<div class="empty sm"><p>이용 후기와 파티 꿀팁을 가장 먼저 남겨 보세요. 글을 쓰면 점수가 쌓여요.</p><a class="btn btn-o" href="/community">커뮤니티 둘러보기</a></div>`}
    </div>
    <div>
      ${sectionTitle('이번 주 랭킹', '전체 랭킹', '/ranking')}
      ${rank.length ? `<ol class="rank mini">${rank.map((r, i) => { const lv = levelOf(r.exp); return `<li class="${i < 3 ? 'top' : ''}"><span class="rk-n">${medal(i)}</span><span class="rk-a">${esc(r.avatar || '🎉')}</span><span class="rk-u"><b>${esc(r.nickname)}</b><small>${lv.icon} Lv.${lv.lv} ${esc(lv.name)}</small></span><span class="rk-s">${Number(r.score).toLocaleString('ko-KR')}점</span></li>`; }).join('')}</ol>` : `<div class="empty sm"><p>출석만 해도 점수가 쌓여요. 이번 주 첫 순위에 이름을 올려 보세요.</p><a class="btn btn-o" href="/signup">무료 가입하고 100점 받기</a></div>`}
    </div>
  </div>
</div></section>

<section class="sec"><div class="wrap">
  ${sectionTitle('이렇게 이용해요')}
  <div class="steps3">
    <div><b>1. 찾기</b><p>지역·인원·예산으로 공간을 고르고, 오늘·내일 특가로 값을 비교해요.</p></div>
    <div><b>2. 물어보기</b><p>공간 화면에서 문의를 남기거나 예약 신청을 보내면 호스트가 직접 답해요.</p></div>
    <div><b>3. 예약하기</b><p>결제는 호스트가 안내하는 채널에서 해요. 플랫폼 수수료는 붙지 않아요.</p></div>
    <div><b>4. 남기기</b><p>다녀온 뒤 리뷰를 남기면 점수와 뱃지가 쌓이고 다음 사람에게 도움이 돼요.</p></div>
  </div>
</div></section>

${articles.length ? `<section class="sec"><div class="wrap">
  ${sectionTitle('파티룸 가이드', '더 보기', '/magazine')}
  <div class="art-list">${articles.map(a => `<a class="art" href="/magazine/${esc(a.slug)}"><b>${esc(a.title)}</b><span>${esc(a.summary)}</span></a>`).join('')}</div>
</div></section>` : ''}

${hostCta(settings)}`;

  return html(layout({
    settings, regions, region, site, nav: 'home',
    title: `${settings.site_name} — ${settings.site_tagline}`,
    description: `누구나 무료로 파티룸을 올리고 찾는 오픈 플랫폼. ${totalLive ? `${scopeName} 파티룸 ${totalLive}곳, ` : ''}오늘·내일 비는 파티룸 특가와 타임딜을 지역·인원·예산별로 비교하고, 후기와 파티 꿀팁까지 한곳에서 확인하세요.`,
    keywords: '파티룸, 파티룸 대여, 파티룸 예약, 당일 파티룸, 오늘 파티룸, 파티룸 특가, 생일파티 장소, 브라이덜샤워, 송년회 장소, 모임 공간',
    canonical: `${site}/`,
    jsonld: [orgJsonLd(settings, site), websiteJsonLd(settings, site)],
    body,
  }));
}
