// 호스트 안내: /host
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc } from '../../lib/util.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '호스트 안내', href: '/host' }], site);
  const faqs = [
    { q: '정말 무료인가요? 나중에 유료로 바뀌나요?', a: '등록비, 노출비, 예약 수수료 모두 0원입니다. 공간 등록부터 특가, 예약 신청 응대, 통계까지 모든 기능을 돈을 내지 않고 쓸 수 있습니다. 요금 정책이 바뀌게 되면 최소 30일 전에 호스트센터와 이메일로 먼저 알립니다.' },
    { q: '누가 등록할 수 있나요?', a: '파티룸이나 모임 공간을 실제로 운영하는 분이면 누구나 등록할 수 있습니다. 운영팀이 공간 정보와 사진, 연락처를 확인한 뒤 공개하며, 사실과 다른 정보가 확인되면 비공개로 돌립니다.' },
    { q: '등록하면 언제부터 노출되나요?', a: '검수 신청 후 영업일 기준 24시간 안에 확인합니다. 승인되면 따로 할 일 없이 지역·인원·테마 목록과 검색, 사이트맵에 바로 올라갑니다. 보완이 필요하면 사유와 함께 알려 드립니다.' },
    { q: '다른 예약 플랫폼과 같이 써도 되나요?', a: '같이 쓰는 것을 전제로 만들었습니다. 예약 링크·전화·카카오톡 등 지금 쓰는 채널을 그대로 연결하면 손님이 그 채널로 들어옵니다. 채널이 없어도 사이트 안에서 예약 신청을 받아 수락·거절할 수 있습니다.' },
    { q: '오늘 특가·내일 특가는 어떻게 열리나요?', a: '비는 시간대를 표시해 두면 그 날짜가 내일·오늘이 되는 순간 정해 둔 할인율로 특가가 열립니다. 최저가, 제외 요일, 월 한도를 정할 수 있어서 필요한 만큼만 할인됩니다. 예약이 차면 예약됨으로 바꾸면 특가도 바로 내려갑니다.' },
    { q: '손님 문의와 리뷰는 어디서 확인하나요?', a: '호스트센터 응대함에 예약 신청, 문의, 리뷰가 모입니다. 답변을 남기면 손님에게 알림이 가고, 문의와 리뷰 답글은 공간 화면에 공개되어 다음 손님이 참고합니다.' },
  ];
  const body = `
<section class="hero host-hero"><div class="wrap">${bc.html}
  <p class="hero-k">호스트 안내</p>
  <h1>내 파티룸, <em>무료</em>로 올리고<br>빈 시간은 특가로 채우세요</h1>
  <p class="hero-p">등록비·노출비·수수료가 없습니다. 공간을 올리면 검수 후 바로 노출되고, 손님 응대와 타임세일까지 호스트센터 한곳에서 끝납니다.</p>
  <div class="hero-ctl"><a class="btn btn-p btn-lg" href="/host/app#signup">무료로 공간 올리기</a><a class="btn btn-o btn-lg" href="/host/app#login">호스트 로그인</a></div>
  <p class="hero-live">계정 없이 먼저 <a href="/host/apply">입점 신청</a>만 해도 됩니다. AI 비서로 신청하려면 <a href="/for-ai">AI 연결 안내</a>를 보세요.<br>이미 회원이라면 <a href="/me" data-host-link>지금 계정으로 바로 시작</a>할 수 있어요.</p>
  <div class="nums"><div><b>0원</b><span>등록비·수수료</span></div><div><b>10분</b><span>등록에 걸리는 시간</span></div><div><b>24시간</b><span>검수 완료 기준</span></div></div>
</div></section>
<section class="sec"><div class="wrap">
  <h2>등록부터 노출까지</h2>
  <div class="steps"><div><span>1</span><b>공간 등록</b><p>사진, 요금표, 편의시설, 예약 채널을 순서대로 입력합니다. 중간 저장이 되니 나눠서 채워도 됩니다.</p></div><div><span>2</span><b>검수 신청</b><p>운영팀이 정보와 사진을 확인합니다. 보완할 점이 있으면 사유를 적어 돌려드립니다.</p></div><div><span>3</span><b>자동 노출</b><p>승인되면 지역·인원·테마 목록과 검색 결과에 바로 올라가고 검색엔진에도 알립니다.</p></div><div><span>4</span><b>응대와 특가</b><p>예약 신청과 문의에 답하고, 빈 시간은 오늘·내일 특가로 내보냅니다.</p></div></div>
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
  <ul class="checks"><li>공간 등록·사진·요일별 요금표·예약 채널 설정</li><li>주간 공실 캘린더와 반복 일정</li><li>자동 특가 규칙: 전날·당일 할인율, 단계 할인, 최저가, 제외 요일, 월 한도</li><li>타임딜·핫딜·반짝딜·이벤트 만들기와 미리보기</li><li>응대함: 예약 신청 수락·거절, 문의 답변, 리뷰 답글</li><li>특가 코드 확인과 사용 처리</li><li>조회·채널 클릭·코드 발급 통계</li><li>‘파티룸 구해요’ 글에 내 공간 제안</li></ul>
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
<section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>
<section class="sec"><div class="wrap cta-box"><h2>사진 5장과 요금표만 준비하세요</h2><p>등록은 10분이면 끝나고, 검수는 영업일 기준 24시간 안에 마칩니다.</p><a class="btn btn-p btn-lg" href="/host/app#signup">무료로 공간 올리기</a> <a class="btn btn-o btn-lg" href="/magazine/partyroom-host-start-guide">등록 가이드 읽기</a>${settings.contact_kakao ? ` <a class="btn btn-o btn-lg" href="${esc(settings.contact_kakao)}" target="_blank" rel="noopener">카카오톡 상담</a>` : ''}</div></section>`;
  return html(layout({ settings, regions, region: p.region, site, nav: 'host', title: `파티룸 무료 등록·홍보 — 수수료 0원 | ${settings.site_name} 호스트`, description: '파티룸을 무료로 등록하고 홍보하세요. 등록비·노출비·수수료 0원, 검수 후 자동 노출, 오늘·내일 특가와 타임딜, 예약 신청·문의 응대까지 호스트센터에서 한 번에.', keywords: '파티룸 등록, 파티룸 홍보, 파티룸 호스트, 파티룸 공실, 파티룸 창업, 파티룸 마케팅, 무료 입점', canonical: `${site}/host`, jsonld: [bc.ld, faqJsonLd(faqs)], body }));
}
