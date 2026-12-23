// 호스트 안내: /host — "파티룸 무료 등록·홍보"를 찾는 사장님이 처음 보는 화면
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc } from '../../lib/util.js';
import { all } from '../../lib/db.js';
import { PAGE_IMG, pageFigure, ogImage } from '../../lib/media.js';

export const HOST_FAQS = [
  { q: '파티룸 등록은 정말 무료인가요?', a: '등록비, 노출비, 예약 수수료 모두 0원입니다. 공간 등록부터 특가, 예약 신청 응대, 통계, AI 연결까지 돈을 내지 않고 쓸 수 있습니다. 요금 정책이 바뀌게 되면 최소 30일 전에 호스트센터와 이메일로 먼저 알립니다.' },
  { q: '등록하는 데 얼마나 걸리나요?', a: '가입 1분, 간편 등록 4단계(기본 정보 → 사진 → 요금·예약 → 소개·검수 요청)로 5분 정도면 됩니다. 소개 글은 입력한 내용으로 초안을 써 드립니다.' },
  { q: '직접 입력하기 어려우면 어떻게 하나요?', a: '입점 신청에 공간 이름, 연락처, 주소만 남기면 운영팀이 확인하고 공간 초안까지 만들어 계정 시작 링크를 보내 드립니다. AI 비서로 신청해도 됩니다.' },
  { q: '어떤 공간을 올릴 수 있나요?', a: '파티룸, 라운지, 단체석이 있는 식당·카페·주점, 루프탑, 스튜디오·촬영 공간, 공유주방, 세미나실, 보드게임·게임 공간처럼 모임에 쓰는 공간이면 됩니다. 실제로 운영 중이어야 하고, 전국 어디서나 등록할 수 있습니다.' },
  { q: '등록하면 언제부터 노출되나요?', a: '검수 요청 후 보통 하루 안에 확인합니다. 승인되면 지역·인원·테마 목록과 검색, 사이트맵에 바로 올라갑니다. 보완이 필요하면 사유와 함께 알려 드립니다.' },
  { q: '다른 예약 플랫폼과 같이 써도 되나요?', a: '같이 쓰는 것을 전제로 만들었습니다. 전화·예약 링크·카카오톡 등 지금 쓰는 채널을 그대로 연결하면 손님이 그 채널로 들어옵니다. 사이트 안의 예약 신청도 함께 받을 수 있습니다.' },
  { q: '오늘 특가·내일 특가는 어떻게 열리나요?', a: '매주 비는 시간을 한 번 정해 두면 그 칸이 내일·오늘이 되는 순간 정해 둔 할인율로 특가가 열립니다. 최저가, 제외 요일, 월 한도를 정할 수 있고, 예약이 차서 예약됨으로 바꾸면 특가도 바로 내려갑니다.' },
  { q: '손님 문의와 예약 신청은 어디서 확인하나요?', a: '호스트센터 응대함에 예약 신청, 문의, 리뷰가 모이고 알림으로도 알려 드립니다. 문의 답변과 리뷰 답글은 공간 화면에 공개되어 다음 손님이 참고합니다.' },
  { q: 'AI 비서로 관리할 수 있나요?', a: '호스트센터 → AI 연결에서 연결 주소를 만들어 Claude·ChatGPT 같은 AI 비서에 넣으면 "내일 저녁 비었어, 20% 특가 열어 줘"처럼 말로 공실 표시, 특가 게시, 예약 신청 답변을 처리할 수 있습니다.' },
];

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, site } = p;
  const name = settings.site_name;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '호스트 안내', href: '/host' }], site);
  const guides = await all(p.db, `SELECT slug, title, summary FROM articles WHERE published = 1 AND category = 'host' ORDER BY id DESC LIMIT 6`);
  const steps = [
    ['기본 정보', '공간 이름, 주소, 최대 인원을 넣어요. "주소 찾기"를 누르면 손님이 찾는 지역(상권)을 자동으로 골라 드려요.'],
    ['사진', '사진을 끌어다 놓거나 휴대폰 앨범에서 여러 장을 한 번에 골라요. 큰 사진은 자동으로 줄여서 올라가요. 3장 이상이면 돼요.'],
    ['요금·예약', '낮·밤 2타임, 하루 1타임, 시간제 중 하나를 고르고 평일·주말 요금만 적어요. 예약은 내 휴대폰으로 받도록 기본 설정돼요.'],
    ['소개·검수 요청', '입력한 내용으로 소개 글 초안을 써 드려요. 고칠 곳만 고치고 검수를 요청하면 끝. 보통 하루 안에 공개돼요.'],
  ];
  const body = `
<section class="hero host-hero"><div class="wrap">${bc.html}
  <p class="hero-k">FOR HOST · 파티룸 무료 등록</p>
  <h1>파티룸 무료 등록,<br><em>4단계 5분</em>이면 끝나요</h1>
  <p class="hero-p">등록비·노출비·예약 수수료 0원. 주소와 사진 3장, 요금만 있으면 됩니다. 소개 글은 입력한 내용으로 초안을 써 드리고, 비는 시간은 전날·당일 특가로 자동 노출돼요.</p>
  <div class="hero-ctl"><a class="btn btn-p btn-lg" href="/host/app#signup">무료로 공간 올리기</a><a class="btn btn-o btn-lg" href="/host/apply">입점 신청만 하기</a></div>
  <p class="hero-live">이미 호스트라면 <a href="/host/app#login">로그인</a> · AI 비서로 신청하려면 <a href="/for-ai">AI 연결 안내</a></p>
  <div class="nums"><div><b>0원</b><span>등록비·수수료</span></div><div><b>5분</b><span>간편 등록 4단계</span></div><div><b>24시간</b><span>검수 완료 기준</span></div></div>
  ${pageFigure(PAGE_IMG.host.img, PAGE_IMG.host.alt, 'tall')}
</div></section>
<section class="sec"><div class="wrap">
  <h2>편한 방법으로 올리세요</h2>
  <div class="ai-who">
    <article><span class="ai-tag">직접 · 5분</span><h3>간편 등록</h3><p>가입하고 4단계만 채우면 돼요. 중간에 멈춰도 저장되니 이어서 하면 됩니다.</p><a href="/host/app#signup">가입하고 시작하기 ›</a></article>
    <article><span class="ai-tag">대행 · 1분</span><h3>입점 신청</h3><p>공간 이름, 연락처, 주소만 남기면 운영팀이 확인하고 공간 초안까지 만들어 계정 시작 링크를 보내 드려요.</p><a href="/host/apply">입점 신청하기 ›</a></article>
    <article><span class="ai-tag">AI 비서</span><h3>말로 신청</h3><p>Claude·ChatGPT에 오늘의파티룸을 연결하고 "우리 파티룸 입점 신청해 줘"라고 말하면 AI가 필요한 걸 묻고 신청해요.</p><a href="/for-ai">AI 연결 안내 ›</a></article>
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <h2>간편 등록 4단계</h2>
  <div class="steps">${steps.map(([t, d], i) => `<div><span>${i + 1}</span><b>${t}</b><p>${d}</p></div>`).join('')}</div>
  <p class="muted">공간 등록 전에 사진 3장 이상, 평일·주말 요금, 예약 받을 연락처만 준비해 두세요.</p>
</div></section>
<section class="sec"><div class="wrap">
  <h2>이런 공간이면 올릴 수 있어요</h2>
  <div class="chips">${['파티룸', '식당·카페 단체석', '주점·바', '라운지', '루프탑', '스튜디오·촬영 공간', '공유주방', '세미나실·워크숍 공간', '보드게임·게임 공간', '키즈파티 공간', '무인 파티룸'].map(t => `<span class="chip">${t}</span>`).join('')}</div>
  <p class="muted">식당·카페·주점은 <a href="/host/dining">매장 등록 안내</a>를 먼저 보세요. 실제로 운영 중인 모임 공간이면 전국 어디서나 등록할 수 있어요. 주소를 넣으면 지역이 자동으로 정리돼요.</p>
</div></section>
<section class="sec"><div class="wrap">
  <h2>타임세일 6종</h2>
  <div class="deal-types">
    <div><span class="badge b-today">당일</span><b>오늘 특가</b><p>오늘 비는 시간대에 자동 적용</p></div>
    <div><span class="badge b-tomorrow">전날</span><b>내일 특가</b><p>내일 비는 시간대에 자동 적용</p></div>
    <div><span class="badge b-time">타임딜</span><b>타임딜</b><p>정한 시간에만 열리는 할인, 카운트다운</p></div>
    <div><span class="badge b-hot">핫딜</span><b>핫딜</b><p>기간·수량을 정해 크게 내리는 특가</p></div>
    <div><span class="badge b-flash">반짝</span><b>반짝딜</b><p>1~3시간, 1~2건 한정 할인</p></div>
    <div><span class="badge b-event">이벤트</span><b>이벤트</b><p>케이크 증정, 시간 연장 같은 혜택</p></div>
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <h2>호스트센터에서 할 수 있는 일</h2>
  <ul class="checks"><li>공간 등록·사진·요일별 요금표·예약 채널 설정</li><li>주간 공실 캘린더와 반복 일정</li><li>자동 특가 규칙: 전날·당일 할인율, 단계 할인, 최저가, 제외 요일, 월 한도</li><li>타임딜·핫딜·반짝딜·이벤트 만들기와 미리보기</li><li>응대함: 예약 신청 수락·거절, 문의 답변, 리뷰 답글</li><li>특가 코드 확인과 사용 처리</li><li>조회·채널 클릭·코드 발급 통계</li><li>‘파티룸 구해요’ 글에 내 공간 제안</li><li>AI 비서 연결: 말로 공실 표시·특가 게시·응대</li></ul>
</div></section>
<section class="sec"><div class="wrap">
  <h2>수수료형 플랫폼과 무엇이 다른가요</h2>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>수수료형 플랫폼</th><th>${esc(settings.site_name)}</th></tr></thead><tbody>
  <tr><td>비용</td><td>예약마다 수수료</td><td>등록·노출·수수료 0원</td></tr>
  <tr><td>할인하면</td><td>할인액과 수수료가 함께 빠짐</td><td>할인 효과가 전부 호스트에게</td></tr>
  <tr><td>예약·결제</td><td>플랫폼 안에서만</td><td>내 채널 그대로, 또는 예약 신청</td></tr>
  <tr><td>손님 연락</td><td>플랫폼을 거쳐서</td><td>호스트가 직접</td></tr>
  </tbody></table></div>
</div></section>

${guides.length ? `<section class="sec"><div class="wrap"><h2>파티룸 운영 가이드</h2><div class="art-list">${guides.map(g => `<a class="art" href="/magazine/${esc(g.slug)}"><b>${esc(g.title)}</b><span>${esc(g.summary)}</span></a>`).join('')}</div><p><a class="btn btn-o" href="/host/guide">가이드 전체 보기</a></p></div></section>` : ''}
<section class="sec"><div class="wrap">${faqHtml(HOST_FAQS)}</div></section>
<section class="sec"><div class="wrap cta-box"><h2>사진 3장과 요금표만 준비하세요</h2><p>가입 1분, 등록 5분. 검수는 보통 하루 안에 끝나요.</p><a class="btn btn-p btn-lg" href="/host/app#signup">무료로 공간 올리기</a> <a class="btn btn-o btn-lg" href="/host/apply">입점 신청만 하기</a> <a class="btn btn-o btn-lg" href="/contact?c=host_space">등록 문의하기</a>${settings.contact_kakao ? ` <a class="btn btn-o btn-lg" href="${esc(settings.contact_kakao)}" target="_blank" rel="noopener">카카오톡 문의</a>` : ''}</div></section>`;
  const howTo = { '@context': 'https://schema.org', '@type': 'HowTo', name: `${name}에 파티룸 무료 등록하는 방법`, description: '가입 후 간편 등록 4단계로 파티룸을 올리고 검수를 요청합니다. 등록비와 수수료는 없습니다.', totalTime: 'PT5M', estimatedCost: { '@type': 'MonetaryAmount', currency: 'KRW', value: 0 }, supply: [{ '@type': 'HowToSupply', name: '공간 사진 3장 이상' }, { '@type': 'HowToSupply', name: '평일·주말 요금표' }, { '@type': 'HowToSupply', name: '예약 받을 연락처' }], step: steps.map(([t, d], i) => ({ '@type': 'HowToStep', position: i + 1, name: t, text: d, url: `${site}/host#step-${i + 1}` })) };
  const service = { '@context': 'https://schema.org', '@type': 'Service', name: `${name} 파티룸 무료 등록`, serviceType: '파티룸·공간대여 등록 및 홍보', provider: { '@type': 'Organization', name, url: site }, areaServed: { '@type': 'Country', name: '대한민국' }, audience: { '@type': 'BusinessAudience', name: '파티룸·모임 공간 운영자' }, offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW', description: '등록비·노출비·예약 수수료 0원' }, potentialAction: { '@type': 'RegisterAction', target: `${site}/host/app#signup` } };
  return html(layout({ settings, regions, region: p.region, site, nav: 'host', canonical: `${site}/host`, og: { image: ogImage(site, PAGE_IMG.host.img) },
    title: `파티룸 무료 등록·홍보 — 수수료 0원, 4단계 5분 | ${name} 호스트`,
    description: `파티룸을 무료로 등록하고 홍보하세요. 등록비·노출비·수수료 0원, 간편 등록 4단계 5분, 소개 글 자동 초안, 전날·당일 특가 자동 노출, 예약 신청 응대와 AI 비서 연결까지 한곳에서.`,
    jsonld: [bc.ld, faqJsonLd(HOST_FAQS), howTo, service], body }));
}
