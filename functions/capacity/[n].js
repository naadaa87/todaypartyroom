// /capacity/{인원} — "10명 파티룸" 같은 인원별 모음
import { pageCtx, liveSpaces } from '../../lib/page.js';
import { layout, breadcrumbs, spaceCard, cardGrid, hostCta, faqHtml, faqJsonLd, dealCard, sectionTitle } from '../../lib/html.js';
import { loadDeals } from '../../lib/deals.js';
import { html, esc, won } from '../../lib/util.js';
import { compareTable, answerBox } from '../../lib/landing.js';
import { CAPACITIES } from '../spaces.js';
import { notFound } from '../[[path]].js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const n = Number(context.params.n);
  if (!CAPACITIES.includes(n)) return notFound(p);
  const { settings, regions, site } = p;
  const list = await liveSpaces(p.db, { people: n, sort: 'popular', limit: 120 });
  const ids = new Set(list.map(s => s.id));
  const deals = (await loadDeals(p.env, settings, { dateFilter: 'upcoming', limit: 60 })).filter(c => ids.has(c.space.id)).slice(0, 8);
  const prices = list.map(s => s.min_price).filter(Boolean);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티룸 찾기', href: '/spaces' }, { name: `${n}명 파티룸`, href: `/capacity/${n}` }], site);
  const faqs = [
    { q: `${n}명이 쓰기 좋은 파티룸은 어떻게 고르나요?`, a: `기준 인원이 ${n}명 이하이고 최대 인원이 ${n}명 이상인 공간을 고르면 돼요. 기준 인원을 넘는 만큼 1인당 추가 요금이 붙는 곳이 많으니, 총액을 인원수로 나눠 비교해 보세요.` },
    { q: `${n}명 파티룸 대여 요금은 얼마쯤인가요?`, a: prices.length ? `지금 등록된 ${list.length}곳의 평일 가장 싼 시간대 기준으로 ${won(Math.min(...prices))}부터 ${won(Math.max(...prices))}까지예요. 금·토 밤이 가장 비싸고 평일 낮이 가장 싸요.` : '아직 등록된 공간이 적어 가격대를 안내하기 어려워요. 요금은 요일·시간대·지역에 따라 달라요.' },
    { q: '기준 인원과 최대 인원은 무엇이 다른가요?', a: '기준 인원은 기본 요금에 포함된 인원이고, 최대 인원은 그 공간에 들어갈 수 있는 한도예요. 기준 인원을 넘으면 추가 요금을 내고, 최대 인원을 넘겨서는 이용할 수 없어요.' },
  ];
  const body = `<section class="sec sec-top"><div class="wrap">
    ${bc.html}
    <h1>${n}명 파티룸 <em>${list.length}곳</em></h1>
    <p class="lead">${n}명이 함께 쓰기 알맞은 파티룸만 모았어요. 기준 인원 ${n}명 이하, 최대 인원 ${n}명 이상인 공간이에요.</p>
    <div class="chips">${CAPACITIES.map(c => `<a class="chip${c === n ? ' on' : ''}" href="/capacity/${c}">${c}명</a>`).join('')}</div>
    ${answerBox(`${n}명이 쓸 수 있는`, list)}
    ${deals.length ? `${sectionTitle('지금 할인 중인 곳')}${cardGrid(deals.map(c => dealCard(c, { regions })))}` : ''}
    ${sectionTitle(`${n}명 파티룸 전체`)}
    ${cardGrid(list.map(s => spaceCard(s, s.min_price)), `<div class="empty"><p>${n}명에 맞는 공간이 아직 없어요. 원하는 조건을 올려 호스트의 제안을 받아 보세요.</p><a class="btn btn-p" href="/community/write?board=wanted" data-need-login>파티룸 구해요 올리기</a></div>`)}
    ${compareTable(`${n}명 파티룸`, list, 20)}
  </div></section>
  <section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>${hostCta(settings)}`;
  return html(layout({
    settings, regions, region: p.region, site, nav: 'spaces',
    title: `${n}명 파티룸 ${list.length}곳 — ${n}인 모임 장소 대여 | ${settings.site_name}`,
    description: `${n}명이 쓰기 좋은 파티룸 ${list.length}곳의 요금·시설·위치를 비교하세요. ${n}인 생일파티, 모임, 회식 장소를 오늘·내일 특가와 함께 찾아볼 수 있어요.`,
    keywords: `${n}명 파티룸, ${n}인 파티룸, ${n}인 모임 장소, ${n}명 생일파티 장소, 파티룸 대여`,
    canonical: `${site}/capacity/${n}`, noindex: list.length < settings.index_min_spaces,
    jsonld: [bc.ld, faqJsonLd(faqs), list.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: `${n}명 파티룸`, itemListElement: list.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/space/${s.slug}`, name: s.name })) } : null],
    body,
  }));
}
