// 딜 허브: /deals/today, /deals/tomorrow, /deals/time, /deals/hot, /deals/flash
import { pageCtx, areaCounts } from '../../lib/page.js';
import { loadDeals, tick, TYPE_LONG } from '../../lib/deals.js';
import { layout, dealCard, cardGrid, emptyState, sectionTitle, hostCta, breadcrumbs, regionsChips, faqHtml, faqJsonLd } from '../../lib/html.js';
import { descendantAreaIds, regionUrl } from '../../lib/db.js';
import { html, esc } from '../../lib/util.js';
import { notFound } from '../[[path]].js';
import { josa } from '../../lib/seo.js';

const HUBS = {
  today: { title: '오늘 특가 파티룸', desc: '오늘 비어 있어 값이 내려간 파티룸만 모았어요. 종료 시각과 남은 수량을 그대로 보여 드려요.', meta: '오늘 비어 있어 할인 중인 파티룸 모음. 당일 예약 할인가와 정가, 종료 시각, 남은 수량을 지역·인원별로 비교하고 호스트에게 바로 예약하세요.', opts: { dateFilter: 'today', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'] } },
  tomorrow: { title: '내일 특가 파티룸', desc: '내일 비어 있는 파티룸을 전날 할인가로 모았어요. 하루 먼저 움직이면 선택지가 넓어요.', meta: '내일 비어 있는 파티룸을 전날 예약 할인가로 모았어요. 정가와 할인율, 이용 시간, 인원을 비교해 하루 먼저 부담 없이 예약하세요.', opts: { dateFilter: 'tomorrow', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'] } },
  time: { title: '타임딜', desc: '정해진 시간에만 열리는 파티룸 할인이에요. 카운트다운이 끝나면 닫혀요.', meta: '파티룸 타임딜은 호스트가 정한 시간에만 열리는 할인이에요. 열리는 시각과 끝나는 시각, 할인가를 확인하고 카운트다운이 끝나기 전에 예약하세요.', opts: { dateFilter: 'upcoming', types: ['TIME'], includeScheduled: true } },
  hot: { title: '핫딜', desc: '호스트가 기간과 수량을 정해 크게 내린 파티룸 특가 모음이에요.', meta: '파티룸 핫딜·타임딜·반짝딜을 한곳에서 비교하세요. 기간과 수량이 정해진 특가의 할인율, 이용 날짜, 인원 조건을 그대로 보여 드려요.', opts: { dateFilter: 'upcoming', types: ['HOT', 'TIME', 'FLASH'], includeScheduled: true } },
  flash: { title: '반짝딜', desc: '몇 시간만 열리는 소량 한정 할인이에요. 빈방 알림을 걸어 두면 먼저 알 수 있어요.', meta: '파티룸 반짝딜은 몇 시간만 열리는 소량 한정 할인이에요. 남은 수량과 마감 시각을 확인하고, 빈방 알림으로 새 반짝딜을 먼저 받아 보세요.', opts: { dateFilter: 'upcoming', types: ['FLASH'], includeScheduled: true } },
};

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const type = context.params.type;
  const hub = HUBS[type];
  if (!hub) return notFound(p);
  await tick(p.env);
  const { settings, regions, region, site } = p;
  const areaIds = region ? descendantAreaIds(regions, region) : null;
  const [list, nationwide, counts] = await Promise.all([
    loadDeals(p.env, settings, { ...hub.opts, areaIds }),
    region ? loadDeals(p.env, settings, { ...hub.opts, limit: 12 }) : Promise.resolve([]),
    areaCounts(p.db),
  ]);
  const scope = region ? region.name : '전국';
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: hub.title, href: `/deals/${type}` }], site);
  const faqs = type === 'today' || type === 'tomorrow' ? [
    { q: `${type === 'today' ? '오늘' : '내일'} 비는 파티룸은 어떻게 모으나요?`, a: `호스트가 비어 있다고 표시한 시간대 중 ${type === 'today' ? '오늘' : '내일'} 시작하는 슬롯만 모았습니다. 지역을 선택하면 가까운 곳만 볼 수 있고, 각 카드의 종료 시각이 지나면 자동으로 사라집니다.` },
    { q: '할인가는 어떻게 적용받나요?', a: '카드에서 "예약하기"를 누르면 호스트가 정한 예약 채널로 이동합니다. 특가 전용 예약 링크가 있으면 할인 상품으로 바로 연결되고, 없으면 특가 코드가 발급됩니다. 전화나 카카오톡으로 예약할 때 코드를 말씀하시면 됩니다.' },
  ] : [
    { q: `파티룸 ${hub.title}${josa(hub.title, '은', '는')} 무엇인가요?`, a: hub.desc + ' 호스트가 직접 할인율과 조건을 정하고, 시간이 끝나거나 수량이 다 차면 자동으로 사라져요.' },
    { q: '타임딜, 핫딜, 반짝딜은 어떻게 다른가요?', a: '타임딜은 정해진 시각에 열렸다 닫히는 할인, 핫딜은 며칠 동안 수량을 정해 크게 내린 할인, 반짝딜은 몇 시간만 열리는 소량 할인이에요. 이와 별도로 오늘 비는 곳은 당일 할인, 내일 비는 곳은 전날 할인으로 모아 보여 드려요.' },
    { q: '특가로 예약했는데 할인이 안 되면 어떻게 하나요?', a: '특가 코드와 함께 고객센터 신고 양식으로 알려 주세요. 호스트에게 확인해 처리하고, 반복되는 공간은 특가 기능을 제한해요.' },
  ];
  const how = `<section class="sec"><div class="wrap">${sectionTitle('파티룸 특가, 이렇게 잡으세요')}<div class="ag-grid"><div class="ag-card"><h3>예약하는 순서</h3><ol><li>지역과 인원으로 목록을 좁혀요.</li><li>이용 시간과 기준 인원이 우리 모임에 맞는지 확인해요.</li><li>「이 특가로 예약」을 눌러 코드를 받거나 할인 상품으로 이동해요.</li><li>호스트에게 코드를 알려 주고 할인가를 확정해요.</li></ol></div><div class="ag-card"><h3>확인할 것</h3><ul><li>정가와 같은 시간대인지, 이용 시간이 짧아지지 않았는지</li><li>기준 인원을 넘을 때 추가 요금</li><li>당일 예약은 취소·환불이 어려운 경우가 많아요</li></ul></div><div class="ag-card"><h3>특가가 잘 나오는 때</h3><ul><li>평일 낮과 일요일 밤처럼 예약이 적은 시간</li><li>예약이 취소돼 갑자기 빈 주말</li><li>빈방 알림을 켜 두면 새 특가가 열릴 때 마이 화면에서 볼 수 있어요</li></ul></div></div><p class="muted ag-more"><a href="/magazine/same-day-partyroom-booking">당일 파티룸 예약 순서</a> · <a href="/price">파티룸 가격 통계</a> · <a href="/magazine/partyroom-price-guide">가격이 정해지는 원리</a></p></div></section>`;
  const body = `
<section class="sec sec-top"><div class="wrap">
  ${bc.html}
  <h1>${esc(hub.title)} <em>${list.length}곳</em> <small>${esc(scope)}</small></h1>
  <p class="lead">${esc(hub.desc)}</p>
  <div class="tabs">${Object.entries(HUBS).map(([k, v]) => `<a class="tab${k === type ? ' on' : ''}" href="/deals/${k}">${v.title.replace(' 파티룸', '')}</a>`).join('')}<a class="tab" href="/events">이벤트</a></div>
  <div class="filters" data-filter-bar>
    <select data-f="cap"><option value="">인원</option><option value="4">4명 이상</option><option value="8">8명 이상</option><option value="12">12명 이상</option><option value="20">20명 이상</option></select>
    <select data-f="sort"><option value="">종료 임박순</option><option value="rate">할인율순</option><option value="price">낮은 가격순</option></select>
    ${region ? `<a class="chip" href="/deals/${type}" data-clear-region>전국 보기</a>` : ''}
  </div>
  ${cardGrid(list.map(c => dealCard(c, { regions })), emptyState(`${scope}에 지금 열린 ${hub.title.replace(' 파티룸', '')}${josa(hub.title.replace(' 파티룸', ''), '이', '가')} 없어요.`, type === 'today' ? '내일 특가 보기' : '오늘 특가 보기', type === 'today' ? '/deals/tomorrow' : '/deals/today'))}
</div></section>
${region && nationwide.length ? `<section class="sec"><div class="wrap">${sectionTitle('다른 지역의 ' + esc(hub.title.replace(' 파티룸', '')))}${cardGrid(nationwide.map(c => dealCard(c, { regions })))}</div></section>` : ''}
<section class="sec"><div class="wrap">${sectionTitle('지역별로 보기')}${regionsChips(regions, counts, 16)}</div></section>
${how}
${faqs.length ? `<section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>` : ''}
${hostCta(settings)}`;
  return html(layout({
    settings, regions, region, site, nav: 'deals',
    title: `${hub.title} ${list.length}곳 | ${type === 'today' ? '당일 예약 할인' : type === 'tomorrow' ? '전날 예약 할인' : '파티룸 특가'} — ${settings.site_name}`,
    description: hub.meta || hub.desc, canonical: `${site}/deals/${type}`,
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'ItemList', name: hub.title, itemListElement: list.slice(0, 30).map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/space/${c.space.slug}`, name: c.space.name })) }], body,
  }));
}
