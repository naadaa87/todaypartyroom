// /dining, /dining/{restaurant|cafe|pub} — 단체 모임 식당·카페
import { liveSpaces } from './page.js';
import { layout, breadcrumbs, cardGrid, faqHtml, faqJsonLd, sectionTitle } from './html.js';
import { html, esc, todayStr, addDays, toInt } from './util.js';
import { descendantAreaIds, regionPath } from './db.js';
import { VENUES, DINING, NEEDS, PURPOSES, diningCard } from './venues.js';
import { pageFigure, ogImage } from './media.js';

const T = {
  all: { h1: '단체 모임 식당·카페', kw: '단체 모임 식당·카페', lead: '회식, 생일, 동창회, 돌잔치까지. 단체석과 룸, 전체 대관이 되는 식당·카페·주점을 1인 가격과 최소 인원으로 비교하세요.', img: 'space-diner' },
  restaurant: { h1: '단체석 있는 식당', kw: '단체 식당', lead: '회식과 가족 모임에 맞는 단체석·룸 식당이에요. 코스와 단체 메뉴의 1인 가격, 최소 인원을 먼저 확인하세요.', img: 'space-diner' },
  cafe: { h1: '대관·단체석 카페', kw: '카페 대관', lead: '생일 모임, 스터디, 브런치 모임을 할 수 있는 카페예요. 전체 대관과 구역 대관, 케이크 반입 여부를 비교하세요.', img: 'idea-brunch' },
  pub: { h1: '단체 주점·바', kw: '단체 술집', lead: '회식 2차, 동호회 뒤풀이에 맞는 주점과 바예요. 룸, 콜키지, 안주 세트와 최소 주문 금액을 확인하세요.', img: 'space-skewer' },
};
const TIPS = {
  고르기: ['최대 인원이 아니라 한자리에 붙여 앉을 수 있는 인원을 물어보세요.', '1인 메뉴 가격에 음료와 주류가 들어 있는지 확인하세요.', '최소 주문 금액이나 대관료가 따로 있는지 총액으로 비교하세요.', '조용히 이야기할 모임이면 룸이나 구역 대관을 고르세요.'],
  예약하기: ['20명이 넘으면 1~2주 전, 연말과 가정의 달은 3주 전이 안전해요.', '인원은 이틀 전에 최종 확정하고, 줄어들면 바로 알리세요.', '채식, 알레르기, 아이 메뉴는 예약할 때 적어 주세요.', '예약금과 취소 기준은 문자로 남겨 두세요.'],
  당일: ['총무가 10분 먼저 도착해 자리와 메뉴 순서를 확인하세요.', '케이크와 마이크는 언제 꺼낼지 직원에게 미리 말하세요.', '추가 주문은 한 사람이 모아서 하면 계산이 쉬워요.', '영수증과 세금계산서는 결제 전에 요청하세요.'],
};
const FAQS = [
  { q: '식당 단체 예약은 며칠 전에 해야 하나요?', a: '10명 안팎이면 3~5일 전, 20명이 넘으면 1~2주 전이 무난해요. 12월과 5월, 금요일 저녁은 먼저 차니 더 일찍 잡으세요.' },
  { q: '파티룸과 식당 중 어디가 나은가요?', a: '음식 준비와 뒷정리를 맡기고 싶으면 식당, 시간을 길게 쓰거나 노래·게임까지 하고 싶으면 파티룸이 맞아요. 식당에서 먹고 파티룸으로 옮기는 방법도 많이 써요.' },
  { q: '카페를 통째로 빌리면 비용은 어떻게 되나요?', a: '시간당 대관료를 받는 곳과 최소 주문 금액을 채우면 되는 곳이 있어요. 매장 화면에서 방식을 확인하고, 한 번에 문의로 여러 곳의 조건을 받아 비교해 보세요.' },
  { q: '한 번에 문의하면 연락처가 여러 매장에 전달되나요?', a: '아니요. 매장에는 날짜, 인원, 요청 사항만 보이고 이름과 연락처는 보이지 않아요. 받은 제안 중 한 곳을 고르면 그곳에만 연락처를 전달해요.' },
  { q: '예약 수수료가 있나요?', a: '손님과 매장 모두 수수료가 없어요. 결제와 예약금은 매장과 직접 정하면 돼요.' },
];

/** 한 번에 문의 폼 */
export function groupForm({ regions, region, types = ['restaurant', 'cafe', 'pub'] }) {
  const today = todayStr();
  const opts = regions.roots.map(si => `<optgroup label="${esc(si.name)}"><option value="${si.id}">${esc(si.name)} 전체</option>${si.children.map(gu => `<option value="${gu.id}"${region && (region.id === gu.id || region.parent_id === gu.id) ? ' selected' : ''}>${esc(si.name)} ${esc(gu.name)}</option>`).join('')}</optgroup>`).join('');
  const chips = (name, items, on) => `<div class="toggle-chips">${items.map(([v, l]) => `<label><input type="checkbox" name="${name}" value="${esc(v)}"${on.includes(v) ? ' checked' : ''}>${esc(l)}</label>`).join('')}</div>`;
  return `<form class="form grp-form" data-group-form novalidate>
    <div class="fl"><span class="lb">어떤 장소를 찾으세요? <span class="mini">여러 개 고를 수 있어요</span></span>${chips('types', Object.entries(VENUES).map(([k, v]) => [k, v.name]), types)}</div>
    <div class="row"><label>지역<select name="region_id" required><option value="">골라 주세요</option>${opts}</select></label><label>인원<input type="number" name="people" min="2" max="500" inputmode="numeric" required placeholder="예: 15"></label></div>
    <div class="row"><label>날짜<input type="date" name="date" min="${today}" max="${addDays(today, 180)}" required></label><label>시작 시간<input type="time" name="time" step="1800"></label></div>
    <div class="row"><label>모임 종류<select name="purpose"><option value="">선택</option>${PURPOSES.map(x => `<option>${esc(x)}</option>`).join('')}</select></label><label>1인 예산<input name="budget" inputmode="numeric" placeholder="예: 3만원"></label></div>
    <div class="fl"><span class="lb">필요한 것 <span class="mini">선택</span></span>${chips('needs', NEEDS.map(x => [x, x]), [])}</div>
    <label>더 전할 말<textarea name="message" rows="3" maxlength="500" placeholder="예: 부모님이 계셔서 의자 자리가 좋아요. 케이크를 가져가려고 해요."></textarea></label>
    <div class="row"><label>이름<input name="name" maxlength="20" autocomplete="name" required></label><label>휴대폰<input name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01012345678" required></label></div>
    <input name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
    <label class="inline"><input type="checkbox" name="agree" value="1" required> <span>개인정보 수집·이용에 동의합니다. <span class="mini">이름·휴대폰은 내가 고른 매장에만 전달되고, 모임 날짜가 지난 뒤 3개월 안에 지워요.</span></span></label>
    <p class="msg"></p><button class="btn btn-p btn-lg" type="submit">한 번에 문의하기</button></form>`;
}

export async function diningPage(p, type) {
  const { settings, regions, site, region } = p, c = T[type || 'all'];
  const people = Math.max(0, Math.min(500, toInt(p.url.searchParams.get('people'), 0)));
  const list = await liveSpaces(p.db, { dining: true, venue: type || undefined, areaIds: region ? descendantAreaIds(regions, region) : null, people: people || undefined, sort: 'popular', limit: 120 });
  const total = region || people ? (await liveSpaces(p.db, { dining: true, venue: type || undefined, limit: 120 })).length : list.length;
  const path = type ? `/dining/${type}` : '/dining';
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '단체 모임 식당·카페', href: '/dining' }, ...(type ? [{ name: c.h1, href: path }] : [])], site);
  const q = (n) => `${path}${n ? `?people=${n}` : ''}`;
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <h1>${esc(c.h1)}${list.length ? ` <em>${list.length}곳</em>` : ''}</h1><p class="lead">${esc(c.lead)}</p>
  <div class="hero-ctl"><a class="btn btn-p" href="#ask">한 번에 문의하기</a><a class="btn btn-o" href="/host/dining">우리 매장 무료로 올리기</a></div>
  <div class="chips" style="margin-top:16px"><a class="chip${type ? '' : ' on'}" href="/dining">전체</a>${DINING.map(k => `<a class="chip${type === k ? ' on' : ''}" href="/dining/${k}">${esc(VENUES[k].name)}</a>`).join('')}<button type="button" class="chip" data-open-region>${region ? esc(regionPath(regions, region).map(r => r.name).join(' ')) : '지역 선택'}</button></div>
  <div class="chips sm"><a class="chip${people ? '' : ' on'}" href="${q(0)}">인원 전체</a>${[8, 10, 15, 20, 30, 50].map(n => `<a class="chip${people === n ? ' on' : ''}" rel="nofollow" href="${q(n)}">${n}명</a>`).join('')}</div>
  ${list.length ? cardGrid(list.map(s => diningCard(s)), '') : `<div class="ag-empty"><p><b>${total ? '이 조건에 맞는 매장이 아직 없어요.' : '지금 첫 매장들을 모으고 있어요.'}</b> 아래에서 한 번에 문의를 남기면 같은 지역의 매장과 파티룸 호스트가 가능한 자리와 가격을 보내 드려요.</p><div class="hero-ctl"><a class="btn btn-p" href="#ask">한 번에 문의하기</a><a class="btn btn-o" href="/with/large">대형 파티룸 보기</a></div></div>`}
</div></section>
<section class="sec" id="ask"><div class="wrap"><div class="grp-ask"><div><h2>한 번 적으면, 맞는 곳이 먼저 제안해요</h2><p>매장마다 전화하지 않아도 돼요. 날짜와 인원만 적어 두면 같은 지역에서 자리가 되는 곳이 가격과 조건을 보내요.</p>
  <ol class="grp-steps"><li><b>조건 적기</b><span>지역·날짜·인원·예산</span></li><li><b>제안 받기</b><span>내 문의 화면에 제안이 쌓여요</span></li><li><b>한 곳 고르기</b><span>고른 곳에만 연락처를 전달해요</span></li></ol>${pageFigure(c.img, `${c.h1} 이용 모습`, 'tall')}</div>
  ${groupForm({ regions, region, types: type ? [type] : ['restaurant', 'cafe', 'pub'] })}</div></div></section>
<section class="sec"><div class="wrap">${sectionTitle('단체 예약, 이것만 확인하세요')}<div class="ag-grid">${Object.entries(TIPS).map(([k, v]) => `<div class="ag-card"><h3>${k === '당일' ? '모임 당일' : k}</h3><ul>${v.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
  <p class="muted ag-more"><a href="/magazine/group-dining-reservation-guide">식당 단체 예약 가이드</a> · <a href="/magazine/cafe-rental-guide">카페 대관 가이드</a> · <a href="/planner#split">1인 비용 계산기</a> · <a href="/with/bbq">바베큐 되는 파티룸</a></p></div></section>
<section class="sec"><div class="wrap">${faqHtml(FAQS)}</div></section>
<section class="sec"><div class="wrap"><div class="sup-cta"><div><b>식당·카페·주점을 운영하시나요?</b><span>단체 메뉴와 최소 인원만 적으면 등록 끝. 등록비와 수수료가 없어요.</span></div><a class="btn btn-p" href="/host/dining">매장 등록 안내</a></div></div></section>`;
  return html(layout({
    settings, regions, region, site, nav: 'dining',
    title: type ? `${c.h1}${total ? ` ${total}곳` : ''} — 1인 가격·최소 인원 비교 | ${settings.site_name}` : `단체 모임 식당·카페 — 회식·생일 단체석과 룸, 대관 비교 | ${settings.site_name}`,
    description: type ? `${c.lead} 조건을 한 번 적으면 맞는 매장이 제안을 보내요.` : '단체석과 룸, 전체 대관이 되는 식당·카페·주점을 1인 가격과 최소 인원으로 비교하세요. 조건을 한 번 적으면 맞는 매장이 먼저 제안하고, 연락처는 고른 곳에만 전달돼요.',
    keywords: '단체 식당, 단체석 식당, 회식 장소, 룸 식당, 카페 대관, 단체 카페, 단체 술집, 생일파티 식당, 돌잔치 식당, 동창회 장소, 단체 예약',
    canonical: `${site}${path}`, noindex: !!type && !total, og: { image: ogImage(site, c.img) },
    jsonld: [bc.ld, faqJsonLd(FAQS), list.length && { '@context': 'https://schema.org', '@type': 'ItemList', name: c.h1, numberOfItems: list.length, itemListElement: list.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/space/${s.slug}`, name: s.name })) }], body,
  }));
}
