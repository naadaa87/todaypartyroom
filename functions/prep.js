// /prep — 파티 준비 모음: 플래너, 초대장, 가이드, 당일 놀거리
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd, rail } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { all } from '../lib/db.js';
import { playHead, guideLinks } from '../lib/play-ui.js';
import { PAGE_IMG, ogImage, brandImg, articleImg } from '../lib/media.js';

export const hubCard = (href, img, k, t, d) => `<a class="hub-card" href="${href}"><div class="hub-pic">${brandImg(img, '', { size: 's' })}</div><span class="eyebrow">${k}</span><b>${t}</b><p>${d}</p></a>`;

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const arts = await all(p.db, `SELECT slug, title, summary, category FROM articles WHERE published = 1 AND category != 'host' ORDER BY id DESC LIMIT 8`);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티 준비', href: '/prep' }], site);
  const faqs = [
    { q: '파티 준비는 무엇부터 해야 하나요?', a: '날짜와 인원을 먼저 정하고 장소를 예약하세요. 장소가 정해지면 초대장으로 참석 여부를 받고, 사흘 전에 인원을 확정한 뒤 음식과 준비물을 챙기면 돼요.' },
    { q: '준비할 시간이 이틀밖에 없어요.', a: '오늘·내일 특가에서 비어 있는 파티룸을 먼저 잡으세요. 음식은 배달로, 꾸미기는 풍선과 가랜드만, 놀거리는 이 사이트의 파티게임으로 해결하면 이틀이면 충분해요.' },
    { q: '총무를 처음 맡았어요. 어떤 도구를 쓰면 되나요?', a: '초대장으로 인원을 받고, 파티 플래너의 수량 계산기로 장을 보고, N빵 계산기로 정산 문구를 만들어 단톡방에 올리면 돼요. 모두 무료이고 가입이 필요 없어요.' },
  ];
  const steps = [['D-14', '날짜·인원·장소', '인원에 맞는 공간을 예약해요. 기준 인원과 추가 요금, 이용 규칙을 확인해요.', '/spaces', '파티룸 찾기'], ['D-10', '초대장 보내기', '날짜·장소·회비를 한 장에 담아 보내고 참석 여부를 받아요.', '/invite', '초대장 만들기'], ['D-3', '인원 확정·장보기', '인원이 정해지면 음식과 식기 수량을 뽑아요.', '/planner#qty', '수량 계산기'], ['D-1', '진행표·역할', '시간표를 만들고 음식 주문, 사진, 뒷정리 담당을 나눠요.', '/planner#timetable', '진행표 만들기'], ['D-day', '놀고, 나누고, 정리', '게임과 도구로 놀고, 끝나면 1인당 비용을 정산해요.', '/games', '파티게임 보기']];
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">PARTY PREP</p>
  <h1>파티 준비 <em>초대부터 정산까지</em></h1>
  <p class="lead">총무가 할 일을 순서대로 모았어요. 초대장으로 인원을 받고, 준비물 수량과 진행표를 만들고, 끝나면 N빵까지. 모두 무료예요.</p>
  <div class="hub-grid">
    ${hubCard('/planner', PAGE_IMG.planner.img, 'PLANNER', '파티 플래너', '준비물 수량, 체크리스트, N빵 계산기, 진행표')}
    ${hubCard('/invite', PAGE_IMG.invite.img, 'INVITATION', '초대장 만들기', '링크로 보내고 참석 여부까지 받아요')}
    ${hubCard('/magazine', 'guide-choose', 'GUIDE', '파티 가이드', '고르는 법, 가격, 모임별 준비 요령')}
    ${hubCard('/games', PAGE_IMG.games.img, 'PARTY DAY', '파티게임·놀이터', '당일에 바로 꺼내 쓰는 게임과 도구')}
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <h2 class="pl-h2">준비는 이 순서로</h2>
  <ol class="prep-steps">${steps.map(([d, t, desc, href, label]) => `<li><span>${d}</span><b>${t}</b><p>${desc}</p><a href="${href}">${label} ›</a></li>`).join('')}</ol>
</div></section>
${arts.length ? `<section class="sec sf-row"><div class="wrap"><div class="row-h"><div><h2>읽어 두면 좋은 가이드</h2><p>모임 종류별 준비 요령을 정리했어요.</p></div><a class="btn btn-o" href="/magazine">전체 보기</a></div>
  ${rail(arts.map(a => `<a class="jr-card" href="/magazine/${esc(a.slug)}"><div class="jr-pic">${brandImg(articleImg(a.slug, a.category), '', { size: 's' })}</div><b class="jr-t">${esc(a.title)}</b><p>${esc(a.summary)}</p></a>`))}
</div></section>` : ''}
<section class="sec"><div class="wrap narrow">${faqHtml(faqs)}</div></section>
${guideLinks(['treasurer-guide', 'party-food-quantity-guide', 'invitation-wording-examples', 'cake-size-by-people', 'partyroom-decoration-basics', 'partyroom-checkout-cleaning'], '준비할 때 읽어 두면 좋은 글')}
<section class="sec"><div class="wrap"><div class="pl-band"><div><b>장소부터 정해 볼까요?</b><p>지역·인원·예산으로 고르고, 오늘·내일 비는 곳은 할인가로.</p></div><div class="pl-band-a"><a class="btn btn-d" href="/spaces">파티룸 찾기</a><a class="btn btn-o" href="/deals/today">오늘 특가</a></div></div></div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'prep', extraHead: playHead,
    title: `파티 준비 — 초대장·준비물·N빵·진행표 한곳에서 | ${settings.site_name}`,
    description: '파티 준비를 순서대로. 무료 초대장으로 참석 여부를 받고, 준비물 수량 계산기와 체크리스트로 장을 보고, 진행표와 N빵 계산기로 당일과 정산까지 끝내세요.',
    keywords: '파티 준비, 파티 준비물, 모임 준비, 총무, 생일파티 준비, 송년회 준비, 초대장, N빵 계산기, 파티 체크리스트',
    canonical: `${site}/prep`, og: { image: ogImage(site, PAGE_IMG.prep.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'HowTo', name: '파티 준비 순서', step: steps.map(([d, t, desc], i) => ({ '@type': 'HowToStep', position: i + 1, name: `${d} ${t}`, text: desc })) }],
    body,
  }));
}
