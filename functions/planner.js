// /planner — 파티 플래너: 준비물 수량, 체크리스트, N빵 계산, 진행표
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { playHead, guideLinks } from '../lib/play-ui.js';
import { PAGE_IMG, ogImage } from '../lib/media.js';
import { ASSET_V } from '../lib/asset-version.js';

const LISTS = {
  birthday: ['생일파티', ['날짜·인원 확정하고 파티룸 예약', '케이크 주문(픽업 시간 확인)', '풍선·가랜드·초 준비', '깜짝 등장 동선과 불 끄는 사람 정하기', '음식·음료 주문(도착 시간은 입실 20분 뒤로)', '사진 찍어 줄 사람 정하기', '선물·편지 챙기기', '블루투스 스피커·플레이리스트', '퇴실 30분 전 정리 시작']],
  bridal: ['브라이덜샤워', ['낮 시간대 채광 좋은 공간 예약', '드레스코드 공지', '꽃·풍선·레터링 소품', '케이크·핑거푸드 주문', '삼각대·리모컨', '신부 몰래 준비물 반입 시간 확인', '영상 편지·롤링페이퍼', '소품 반납·쓰레기 정리 담당 정하기']],
  yearend: ['송년회·회식', ['참석 인원 조사(±2명 여유)', '기준 인원·추가 요금 확인하고 예약', '회비 걷는 방법 정하기', '음식·주류 주문', '프로그램: 올해의 순간, 선물 교환', '마이크·빔프로젝터 연결 확인', '귀가 교통편·막차 시간 공유', '분리수거·퇴실 정리 담당']],
  kids: ['키즈파티', ['좌식·유모차·엘리베이터 확인', '아이 수에 맞는 간식·음료', '알레르기 있는 아이 확인', '놀이 2~3가지와 작은 선물', '물티슈·여벌 옷·돗자리', '보호자 연락처 모으기', '낮 시간대 2~3시간으로 짧게', '깨지는 소품 치워 두기']],
  basic: ['일반 모임', ['날짜·인원 확정', '파티룸 예약과 이용 규칙 확인', '음식·음료 준비', '게임·음악 준비', '회비 정산 방법', '찾아오는 길 공유', '퇴실 전 정리']],
};
LISTS.workshop = ['워크숍·스터디', ['참석 인원과 좌석 배치(ㄷ자·모둠) 확인', '빔프로젝터·화이트보드·연결 케이블 확인', '와이파이 이름과 비밀번호 공유', '자료 인쇄 또는 공유 링크 준비', '쉬는 시간 간식과 음료', '아이스브레이킹 한 가지 준비', '쓰레기 정리·퇴실 담당 정하기']];
LISTS.housewarming = ['홈파티·집들이', ['초대 인원과 시간 정하기', '못 먹는 음식 미리 묻기', '메인 음식 한 가지와 배달 음식 정하기', '여분 의자·방석·슬리퍼', '컵에 이름표 붙이기', '음악과 게임 한두 가지', '이웃에 소리가 가지 않게 끝나는 시간 정하기', '남은 음식 담아 줄 용기']];

// 진행표 틀: [비중, 순서 이름, 한 줄 안내, 바로 가기]
const TT = {
  birthday: [[2, '음식 세팅·주인공 맞이', '주인공이 20분쯤 늦게 오게 하면 깜짝 등장이 돼요.'], [4, '식사와 수다', '음식은 입실 20분 뒤에 도착하게 주문해요.'], [3, '가벼운 게임', '밸런스 게임이나 이미지 게임으로 분위기를 풀어요.', '/games/balance-game'], [2, '케이크·선물·롤링페이퍼', '불 끄는 사람과 사진 찍는 사람을 미리 정해요.'], [3, '팀 게임', '몸으로 말해요는 사진이 가장 잘 나오는 게임이에요.', '/games/charades'], [2, '단체 사진·자유 시간', '정리 전에 단체 사진부터 찍어요.']],
  yearend: [[1, '도착·건배', '건배사는 돌림판으로 뽑아도 재미있어요.', '/play/toast'], [4, '식사', '회비는 식사 전에 걷어 두면 편해요.'], [2, '다 같이 하는 게임', '가위바위보 왕이나 OX 퀴즈는 스무 명도 한 번에 해요.', '/games/ox-quiz'], [3, '우리끼리 시상식', '상 이름을 미리 정하고 투표로 뽑아요.', '/games/awards'], [2, '선물 교환', '마니또를 뽑아 선물을 나눠요.', '/games/manito'], [2, '한 해 돌아보기·단체 사진', '한 사람씩 올해의 한 장면을 말해요.']],
  bridal: [[2, '세팅·드레스코드 사진', '신부가 오기 전에 소품과 풍선을 먼저 달아요.'], [3, '신부 등장·촬영', '창가 자연광이 좋은 시간대에 찍어요.'], [3, '식사와 케이크', '핑거푸드 위주로 준비하면 옷이 덜 더러워져요.'], [3, '토크 카드·영상 편지', '오래 본 친구들의 이야기를 꺼내요.', '/games/talk-cards'], [2, '자유 촬영', '소품을 반납하기 전에 한 번 더 찍어요.']],
  kids: [[2, '몸 풀기 놀이', '그대로 멈춰라로 시작하면 금방 친해져요.', '/games/freeze-dance'], [3, '간식과 식사', '알레르기가 있는 아이를 먼저 확인해요.'], [2, '보물찾기', '아이 눈높이에 쪽지를 숨겨요.', '/games/treasure-hunt'], [2, '케이크와 선물', '촛불은 어른이 붙이고 바로 치워요.'], [2, '자유 놀이', '보호자가 돌아가며 지켜봐요.']],
  workshop: [[2, '체크인·서로 알기', '공통점 찾기로 3분 만에 말문을 터요.', '/games/common-ground'], [4, '첫 번째 시간', '목표와 끝나는 시간을 먼저 말해요.'], [1, '쉬는 시간', '간식과 음료를 이때 꺼내요.'], [4, '두 번째 시간', '모둠별로 나눠 정리하고 발표해요.'], [2, '팀 게임', '스피드 퀴즈로 마무리하면 분위기가 살아요.', '/games/speed-quiz'], [1, '마무리 한마디', '한 사람씩 오늘 얻은 것을 말해요.']],
  basic: [[2, '도착·인사', '처음 보는 사람이 있으면 질문 카드로 시작해요.', '/games/first-meet-cards'], [4, '식사', '음식은 입실 20분 뒤에 도착하게 주문해요.'], [3, '게임', '라이어 게임이나 초성 퀴즈가 무난해요.', '/games/liar-game'], [3, '자유 시간', '음악을 틀고 편하게 이야기해요.']],
};
const TT_NAMES = { birthday: '생일파티', yearend: '송년회·회식', bridal: '브라이덜샤워', kids: '키즈파티', workshop: '워크숍·스터디', basic: '일반 모임' };

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티 준비', href: '/prep' }, { name: '파티 플래너', href: '/planner' }], site);
  const faqs = [
    { q: '파티 음식은 몇 인분을 준비해야 하나요?', a: '배달 음식 기준으로 피자 라지 한 판에 세 명, 치킨은 다른 음식과 함께일 때 세 명에 한 마리로 잡으면 모자라지 않아요. 음료는 한 사람에 물 한 병과 컵으로 두세 잔을 생각하면 돼요. 네 시간이 넘는 모임은 음료만 1.5배로 늘리세요.' },
    { q: '케이크는 몇 호를 사야 하나요?', a: '한 조각씩 맛보는 기준으로 1호(지름 15cm)는 두 명에서 네 명, 2호(18cm)는 네 명에서 여섯 명, 3호(21cm)는 여섯 명에서 열 명이 먹기 좋아요. 열 명이 넘으면 3호 두 개나 컵케이크가 나누기 편해요.' },
    { q: '파티룸 비용은 보통 어떻게 나누나요?', a: '대여료와 추가 인원 요금, 음식값을 모두 더해 인원수로 나누는 방식이 가장 많아요. 보증금은 퇴실 뒤 돌려받는 돈이라 한 사람이 내고 나중에 돌려받거나, 계산에서 빼고 따로 정산해요.' },
    { q: '추가 인원 요금은 어떻게 계산하나요?', a: '전체 인원에서 기준 인원을 뺀 수에 1인당 추가 요금을 곱해요. 기준 4명, 추가 1인 1만 원인 공간을 7명이 쓰면 3만 원이 더해져요.' },
    { q: '파티 준비는 언제부터 하면 되나요?', a: '주말 저녁처럼 인기 있는 시간은 2~3주 전에 예약하는 편이 안전하고, 음식과 소품은 일주일 전부터 준비하면 넉넉해요. 날짜가 급하면 오늘·내일 특가에서 비어 있는 곳을 먼저 찾아보세요.' },
    { q: '세 시간 모임은 어떻게 나눠 쓰면 좋나요?', a: '세팅 15분, 식사 50분, 게임 두 가지에 60분, 케이크와 사진 30분, 정리 20분 정도가 무난해요. 아래 진행표에서 모임 종류와 시작 시간을 넣으면 시간표를 만들어 드려요.' },
  ];
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">PARTY PLANNER</p>
  <h1>파티 플래너 <em>준비물·N빵·진행표</em></h1>
  <p class="lead">인원만 넣으면 음식과 식기 수량이 나오고, 1인당 비용과 시간표까지 한 화면에서 정리돼요. 입력한 내용은 이 기기에만 저장돼요.</p>
  <nav class="pp-nav"><a href="#qty">준비물 수량</a><a href="#checklist">체크리스트</a><a href="#split">N빵 계산기</a><a href="#timetable">진행표</a></nav>

  <div class="pl-box pp-sec" id="qty"><p class="pl-box-t">준비물 수량 계산기</p>
    <form class="pl-row pl-form" data-qty onsubmit="return false"><label class="pl-l">인원<input type="number" name="people" min="2" max="60" value="8" inputmode="numeric"></label><label class="pl-l">모임 시간<select name="hours"><option value="2">2시간</option><option value="3" selected>3시간</option><option value="4">4시간</option><option value="6">6시간 이상</option></select></label><label class="pl-l">모임 종류<select name="kind"><option value="basic">일반 모임</option><option value="birthday">생일파티</option><option value="yearend">송년회·회식</option><option value="bridal">브라이덜샤워</option><option value="kids">키즈파티</option></select></label></form>
    <div class="pp-out" data-qty-out></div>
    <p class="pl-hint">넉넉하게 잡은 어림 기준이에요. 술을 마시는 모임, 식사 시간이 아닌 모임이면 음식 양을 줄이세요.</p>
    <div class="pl-act"><button type="button" class="btn btn-o" data-qty-copy>장보기 목록 복사</button></div>
  </div>

  <div class="pl-box pp-sec" id="checklist"><p class="pl-box-t">파티 준비 체크리스트</p>
    <div class="chips" data-cl-tabs>${Object.entries(LISTS).map(([k, [n]], i) => `<button type="button" class="chip${i === 0 ? ' on' : ''}" data-cl="${k}">${esc(n)}</button>`).join('')}</div>
    ${Object.entries(LISTS).map(([k, [n, items]], i) => `<ul class="cl" data-cl-list="${k}" ${i ? 'hidden' : ''}>${items.map((t, j) => `<li><label><input type="checkbox" data-ck="${k}-${j}"> <span>${esc(t)}</span></label></li>`).join('')}</ul>`).join('')}
    <p class="muted" data-cl-prog></p><button type="button" class="link" data-cl-reset>체크 모두 지우기</button>
  </div>

  <div class="pl-box pp-sec" id="split"><p class="pl-box-t">N빵 계산기</p>
    <form class="form pl-form" data-split onsubmit="return false">
      <div class="row"><label>대여료(원)<input type="number" name="rent" min="0" step="1000" placeholder="150000" inputmode="numeric"></label><label>전체 인원<input type="number" name="people" min="1" value="6" inputmode="numeric"></label></div>
      <div class="row"><label>기준 인원<input type="number" name="base" min="1" value="4" inputmode="numeric"></label><label>추가 1인 요금(원)<input type="number" name="extra" min="0" step="1000" value="10000" inputmode="numeric"></label></div>
      <div class="row"><label>음식·음료·소품(원)<input type="number" name="food" min="0" step="1000" placeholder="80000" inputmode="numeric"></label><label>보증금(원, 나중에 환급)<input type="number" name="deposit" min="0" step="10000" placeholder="0" inputmode="numeric"></label></div>
      <label>올림 단위<select name="round"><option value="100">100원</option><option value="1000" selected>1,000원</option><option value="5000">5,000원</option></select></label>
    </form>
    <div class="split-out" data-split-out></div>
    <div class="pl-act"><button type="button" class="btn btn-o" data-split-copy>정산 문구 복사</button></div>
  </div>

  <div class="pl-box pp-sec" id="timetable"><p class="pl-box-t">모임 진행표</p>
    <form class="pl-row pl-form" data-tt onsubmit="return false"><label class="pl-l">모임 종류<select name="kind">${Object.entries(TT_NAMES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label><label class="pl-l">시작 시간<input type="time" name="start" value="18:00"></label><label class="pl-l">이용 시간<select name="hours"><option value="2">2시간</option><option value="3" selected>3시간</option><option value="4">4시간</option><option value="5">5시간</option><option value="6">6시간</option></select></label></form>
    <div class="pp-out" data-tt-out></div>
    <div class="pl-act"><button type="button" class="btn btn-o" data-tt-copy>진행표 복사</button><button type="button" class="btn btn-o" data-tt-print>인쇄</button></div>
    <script type="application/json" data-tt-data>${JSON.stringify(TT).replace(/</g, '\\u003c')}</script>
  </div>

  <div class="chips"><a class="chip" href="/invite">초대장 만들기</a><a class="chip" href="/games">파티게임</a><a class="chip" href="/play">놀이터 도구</a><a class="chip" href="/magazine">파티 가이드</a><a class="chip" href="/spaces">파티룸 찾기</a></div>
</div></section>
<section class="sec"><div class="wrap narrow">
  <h2 class="pl-h2">총무가 먼저 정할 세 가지</h2>
  <div class="prose"><p><b>인원을 언제까지 확정할지</b> 정하세요. 파티룸은 기준 인원을 넘으면 추가 요금이 붙어서, 사흘 전까지 인원을 확정해 두어야 예약 인원과 음식 양을 맞출 수 있어요. <a href="/invite">초대장</a>으로 참석 여부를 받으면 단톡방에서 세는 것보다 정확해요.</p>
  <p><b>돈을 어떻게 걷을지</b> 정하세요. 대여료는 예약한 사람이 먼저 내고, 음식값은 당일 영수증을 모아 한 번에 정산하는 방식이 가장 덜 헷갈려요. 보증금은 돌려받는 돈이니 계산에서 빼 두세요.</p>
  <p><b>누가 무엇을 맡을지</b> 나누세요. 음식 주문, 케이크 찾기, 사진, 뒷정리 네 가지만 나눠도 총무 혼자 뛰어다니는 일이 줄어요. 뒷정리 당번은 <a href="/play/ladder">사다리 타기</a>로 뽑으면 군말이 없어요.</p></div>
  ${faqHtml(faqs)}
</div></section>
${guideLinks(['party-food-quantity-guide', 'party-timetable-3hours', 'split-the-bill-partyroom', 'party-dday-checklist'])}
<script src="/assets/prep.js?v=${ASSET_V}" defer></script>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'prep', extraHead: playHead,
    title: `파티 플래너 — 준비물 수량·N빵 계산기·체크리스트·진행표 | ${settings.site_name}`,
    description: '인원만 넣으면 파티 음식·음료·식기 수량이 나오는 준비물 계산기, 파티룸 1인당 비용 N빵 계산기, 모임별 준비 체크리스트, 시간표를 만들어 주는 진행표까지 무료로 써요.',
    keywords: '파티 준비물, 파티 음식 양, 케이크 호수 인원, N빵 계산기, 더치페이 계산기, 파티 체크리스트, 모임 진행표, 총무 준비',
    canonical: `${site}/planner`, og: { image: ogImage(site, PAGE_IMG.planner.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'WebApplication', name: `파티 플래너 — ${settings.site_name}`, url: `${site}/planner`, applicationCategory: 'LifestyleApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } }],
    body,
  }));
}
