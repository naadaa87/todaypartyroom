// /host/dining — 식당·카페·주점 사장님 안내
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd, sectionTitle } from '../../lib/html.js';
import { html } from '../../lib/util.js';
import { pageFigure, ogImage } from '../../lib/media.js';
const FAQS = [
  { q: '어떤 매장을 올릴 수 있나요?', a: '단체 손님을 받을 수 있는 식당, 카페, 디저트 가게, 주점, 바라면 됩니다. 룸이나 전체 대관이 없어도 단체석만 있으면 등록할 수 있어요.' },
  { q: '비용이 드나요?', a: '등록비, 노출비, 예약 수수료 모두 0원이에요. 예약금과 결제는 지금 쓰시는 방법 그대로 손님과 직접 정하면 돼요.' },
  { q: '메뉴를 다 올려야 하나요?', a: '아니요. 단체 메뉴나 코스 한두 개의 1인 가격만 있으면 돼요. 정해진 단체 메뉴가 없으면 1인 예산이나 최소 주문 금액만 적어도 괜찮아요.' },
  { q: '단체 문의에 제안을 보내면 손님 연락처를 볼 수 있나요?', a: '손님이 우리 매장을 고르면 예약 신청으로 이름과 연락처가 전달돼요. 그 전에는 날짜, 인원, 요청 사항만 보여요.' },
  { q: '한가한 시간에 할인도 걸 수 있나요?', a: '전체 대관이나 룸 대관 요금을 함께 등록하면 파티룸처럼 오늘 특가와 내일 특가를 걸 수 있어요.' },
];
export async function onRequestGet(context) {
  const p = await pageCtx(context), { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '호스트 안내', href: '/host' }, { name: '식당·카페 등록', href: '/host/dining' }], site);
  const steps = [['업종과 기본 정보', '식당·카페·주점 중 하나를 고르고 이름, 주소, 최대 단체 인원을 적어요.'], ['사진', '단체석이 보이는 사진과 음식 사진을 3장 이상 올려요.'], ['단체 메뉴·예약', '1인 가격, 최소 인원, 영업시간, 룸·대관 여부를 적어요.'], ['소개·검수 요청', '입력한 내용으로 소개 글 초안이 채워져요. 보통 하루 안에 공개돼요.']];
  const body = `<section class="hero host-hero"><div class="wrap">${bc.html}<p class="hero-k">FOR HOST · 식당·카페·주점</p><h1>단체 손님,<br><em>우리 매장</em>으로 모셔 보세요</h1><p class="hero-p">회식, 생일, 동창회 장소를 찾는 손님에게 단체석과 룸, 단체 메뉴를 보여 주세요. 근처에서 들어온 단체 문의에 먼저 제안할 수도 있어요. 등록비와 수수료는 0원이에요.</p>
  <div class="hero-ctl"><a class="btn btn-p btn-lg" href="/host/app#signup">무료로 매장 올리기</a><a class="btn btn-o btn-lg" href="/host/apply?t=dining">입점 신청만 하기</a></div><p class="hero-live">이미 호스트라면 <a href="/host/app#new">매장 추가 등록</a> · 궁금한 점은 <a href="/contact?c=host_space">1:1 문의</a></p>${pageFigure('space-diner', '단체석이 준비된 식당', 'tall')}</div></section>
<section class="sec"><div class="wrap">${sectionTitle('이런 점이 좋아요')}<div class="ag-grid"><div class="ag-card"><h3>단체 예약 신청</h3><ul><li>날짜, 시간, 인원, 1인 예산, 필요한 시설이 한 번에 들어와요.</li><li>가능·어려움을 버튼으로 답해요.</li></ul></div><div class="ag-card"><h3>근처 단체 문의에 제안</h3><ul><li>우리 지역에서 올라온 문의가 응대함에 보여요.</li><li>가격과 자리를 적어 먼저 제안할 수 있어요.</li></ul></div><div class="ag-card"><h3>빈 시간 채우기</h3><ul><li>대관 요금을 함께 올리면 오늘·내일 특가를 걸 수 있어요.</li><li>평일 낮과 이른 저녁에 써 보세요.</li></ul></div></div></div></section>
<section class="sec"><div class="wrap">${sectionTitle('등록은 4단계, 5분이면 돼요')}<div class="steps">${steps.map(([t, d], i) => `<div><span>${i + 1}</span><b>${t}</b><p>${d}</p></div>`).join('')}</div><p class="muted"><a href="/magazine/restaurant-group-booking-for-hosts">단체 손님 받는 매장이 준비할 것</a>도 읽어 보세요.</p></div></section>
<section class="sec"><div class="wrap">${faqHtml(FAQS)}</div></section>`;
  return html(layout({ settings, regions: p.regions, region: p.region, site, nav: 'host', title: `식당·카페·주점 단체 손님 받기 — 무료 등록 | ${settings.site_name}`, description: '단체석이 있는 식당, 카페, 주점을 무료로 올리세요. 1인 단체 메뉴와 최소 인원만 적으면 단체 예약 신청을 받고, 근처 단체 문의에 먼저 제안할 수 있어요. 수수료 0원.', keywords: '식당 단체 예약 받기, 단체 손님 유치, 카페 대관 등록, 매장 무료 홍보, 단체석 홍보, 음식점 무료 등록', canonical: `${site}/host/dining`, og: { image: ogImage(site, 'space-diner') }, jsonld: [bc.ld, faqJsonLd(FAQS)], body }));
}
