// /spaces — 조건으로 파티룸 찾기 (지역·인원·예산·모임·시설·검색어)
import { pageCtx, liveSpaces } from '../lib/page.js';
import { layout, breadcrumbs, spaceCard, cardGrid, hostCta, faqHtml, faqJsonLd } from '../lib/html.js';
import { descendantAreaIds, regionUrl } from '../lib/db.js';
import { html, esc, toInt } from '../lib/util.js';
import { diningCard } from '../lib/venues.js';
import { answerBox, FACILITIES } from '../lib/landing.js';
import { bump } from '../lib/kpi.js';

export const CAPACITIES = [4, 6, 8, 10, 12, 15, 20, 30];
export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, themes, site } = p;
  const sp = p.url.searchParams;
  const q = (sp.get('q') || '').trim().slice(0, 40);
  const regionId = toInt(sp.get('region')), people = toInt(sp.get('people')), budget = toInt(sp.get('budget'));
  const theme = themes.find(t => t.slug === sp.get('theme')) || null;
  const amenity = settings.amenities.includes(sp.get('amenity')) ? sp.get('amenity') : '';
  const sort = ['new', 'price', 'cap', 'popular', 'rating'].includes(sp.get('sort')) ? sp.get('sort') : 'popular';
  const region = regionId ? regions.byId.get(regionId) : null;
  const filtered = !!(q || region || people || budget || theme || amenity);
  const list = await liveSpaces(p.db, { areaIds: region ? descendantAreaIds(regions, region) : null, themeId: theme ? theme.id : null, people, maxPrice: budget, amenity, q, sort, limit: 120 });
  const dining = q ? await liveSpaces(p.db, { dining: true, q, areaIds: region ? descendantAreaIds(regions, region) : null, people, limit: 12 }) : [];
  if (q && context.waitUntil) context.waitUntil(Promise.all([bump(p.db, 'search'), bump(p.db, 'q', q.toLowerCase())]));
  const areas = regions.rows.filter(r => r.level !== 'area' ? r.level === 'district' : true);
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const regionOpts = regions.roots.map(c => `<optgroup label="${esc(c.name)}">${opt(c.id, `${c.name} 전체`, regionId)}${(c.children || []).flatMap(d => [opt(d.id, d.name, regionId), ...(d.children || []).map(a => opt(a.id, `· ${a.name}`, regionId))]).join('')}</optgroup>`).join('');
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티룸 찾기', href: '/spaces' }], site);
  const faqs = [
    { q: '원하는 조건의 파티룸은 어떻게 찾나요?', a: '지역, 인원, 예산(평일 최저 요금 기준), 모임 종류, 필요한 시설을 고르면 조건에 맞는 공간만 보여요. 마음에 드는 공간은 찜해 두고 비교할 수 있어요.' },
    { q: '조건에 맞는 곳이 없으면 어떻게 하나요?', a: '커뮤니티의 「파티룸 구해요」에 날짜·인원·예산을 올려 보세요. 조건을 본 호스트가 댓글로 공간을 제안해요.' },
    { q: '표시된 요금은 최종 금액인가요?', a: '카드에 보이는 금액은 평일 가장 싼 시간대의 정가예요. 요일·시간대·인원에 따라 달라지고, 비는 날에는 오늘·내일 특가로 더 싸게 나올 수 있어요.' },
  ];
  const body = `<section class="sec sec-top"><div class="wrap">
    ${bc.html}
    <h1>파티룸 찾기 <em>${list.length}곳</em></h1>
    <p class="lead">지역, 인원, 예산, 모임 종류로 좁혀 보세요. 호스트가 직접 올리고 검수를 거친 공간만 보여요.</p>
    <form class="finder" method="get" action="/spaces">
      <input type="search" name="q" value="${esc(q)}" placeholder="공간 이름, 동네, 시설로 검색" aria-label="검색어">
      <select name="region" aria-label="지역"><option value="">지역 전체</option>${regionOpts}</select>
      <select name="people" aria-label="인원"><option value="">인원</option>${CAPACITIES.map(n => opt(n, `${n}명`, people)).join('')}</select>
      <select name="budget" aria-label="예산"><option value="">예산(평일 최저)</option>${[50000, 80000, 100000, 150000, 200000, 300000].map(n => opt(n, `${n / 10000}만원 이하`, budget)).join('')}</select>
      <select name="theme" aria-label="모임 종류"><option value="">모임 종류</option>${themes.map(t => opt(t.slug, t.name, theme ? theme.slug : '')).join('')}</select>
      <select name="amenity" aria-label="시설"><option value="">필요한 시설</option>${settings.amenities.map(a => opt(a, a, amenity)).join('')}</select>
      <select name="sort" aria-label="정렬">${[['popular', '많이 본 순'], ['rating', '별점 높은 순'], ['price', '낮은 가격순'], ['cap', '넓은 순'], ['new', '최근 등록순']].map(([v, l]) => opt(v, l, sort)).join('')}</select>
      <button class="btn btn-p" type="submit">찾기</button>${filtered ? '<a class="btn btn-o" href="/spaces">조건 지우기</a>' : ''}
    </form>
    <div class="chips">${CAPACITIES.map(n => `<a class="chip" href="/capacity/${n}">${n}명 파티룸</a>`).join('')}</div>
    <div class="chips">${FACILITIES.map(f => `<a class="chip" href="/with/${f.slug}">${esc(f.name)}</a>`).join('')}<a class="chip" href="/price">파티룸 가격 통계</a></div>
    ${!filtered ? answerBox('전국', list) : ''}
    ${cardGrid(list.map(s => spaceCard(s, s.min_price)), `<div class="empty"><p>조건에 맞는 공간이 아직 없어요. 조건을 조금 넓히거나, 원하는 조건을 올려 호스트의 제안을 받아 보세요.</p><a class="btn btn-p" href="/community/write?board=wanted" data-need-login>파티룸 구해요 올리기</a><a class="btn btn-o" href="/spaces">전체 보기</a></div>`)}
    ${dining.length ? `<div class="sec-h"><h2>단체 모임 식당·카페 <em>${dining.length}곳</em></h2></div>${cardGrid(dining.map(s => diningCard(s)), '')}` : ''}
    <div class="cmp-bar" data-cmp-bar hidden><span data-cmp-n></span><a class="btn btn-p btn-s" data-cmp-go href="/compare">비교하기</a><button type="button" class="link" data-cmp-clear>비우기</button></div>
  </div></section>
  <section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>
  ${hostCta(settings)}`;
  return html(layout({
    settings, regions, region: p.region, site, nav: 'spaces',
    title: q ? `"${q}" 파티룸 검색 결과 — ${settings.site_name}` : `파티룸 찾기 — 지역·인원·예산별 파티룸 대여 비교 | ${settings.site_name}`,
    description: `전국 파티룸 ${list.length}곳을 지역·인원·예산·모임 종류로 찾아 비교하세요. 생일파티, 브라이덜샤워, 송년회, 워크숍 장소를 요금과 시설까지 한눈에.`,
    canonical: `${site}/spaces`, noindex: filtered,
    jsonld: [bc.ld, faqJsonLd(faqs), !filtered && list.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: '파티룸 목록', numberOfItems: list.length, itemListElement: list.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/space/${s.slug}`, name: s.name })) } : null],
    body,
  }));
}
