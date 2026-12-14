// /tools — 파티 도구: 인당 비용 계산기, 파티 준비 체크리스트
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd, hostCta } from '../lib/html.js';
import { html, esc } from '../lib/util.js';

const LISTS = {
  birthday: ['생일파티', ['날짜·인원 확정하고 파티룸 예약', '케이크 주문(픽업 시간 확인)', '풍선·가랜드·초 준비', '깜짝 등장 동선과 불 끄는 사람 정하기', '음식·음료 주문(도착 시간은 입실 20분 뒤로)', '사진 찍어 줄 사람 정하기', '선물·편지 챙기기', '블루투스 스피커·플레이리스트', '퇴실 30분 전 정리 시작']],
  bridal: ['브라이덜샤워', ['낮 시간대 채광 좋은 공간 예약', '드레스코드 공지', '꽃·풍선·레터링 소품', '케이크·핑거푸드 주문', '삼각대·리모컨', '신부 몰래 준비물 반입 시간 확인', '영상 편지·롤링페이퍼', '소품 반납·쓰레기 정리 담당 정하기']],
  yearend: ['송년회·회식', ['참석 인원 조사(±2명 여유)', '기준 인원·추가 요금 확인하고 예약', '회비 걷는 방법 정하기', '음식·주류 주문', '프로그램: 올해의 순간, 선물 교환', '마이크·빔프로젝터 연결 확인', '귀가 교통편·막차 시간 공유', '분리수거·퇴실 정리 담당']],
  kids: ['키즈파티', ['좌식·유모차·엘리베이터 확인', '아이 수에 맞는 간식·음료', '알레르기 있는 아이 확인', '놀이 2~3가지와 작은 선물', '물티슈·여벌 옷·돗자리', '보호자 연락처 모으기', '낮 시간대 2~3시간으로 짧게', '깨지는 소품 치워 두기']],
  basic: ['일반 모임', ['날짜·인원 확정', '파티룸 예약과 이용 규칙 확인', '음식·음료 준비', '게임·음악 준비', '회비 정산 방법', '찾아오는 길 공유', '퇴실 전 정리']],
};
export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티 도구', href: '/tools' }], site);
  const faqs = [
    { q: '파티룸 비용은 보통 어떻게 나누나요?', a: '대여료와 추가 인원 요금, 음식값을 모두 더해 인원수로 나누는 방식이 가장 많아요. 보증금은 퇴실 뒤 돌려받는 돈이라 한 사람이 내고 나중에 돌려받거나, 계산에서 빼고 따로 정산해요.' },
    { q: '추가 인원 요금은 어떻게 계산하나요?', a: '전체 인원에서 기준 인원을 뺀 수에 1인당 추가 요금을 곱해요. 예를 들어 기준 4명·추가 1인 1만원인 공간을 7명이 쓰면 3만원이 더해져요.' },
    { q: '파티 준비는 언제부터 하면 되나요?', a: '주말 저녁처럼 인기 있는 시간은 2~3주 전에 예약하는 편이 안전하고, 음식과 소품은 일주일 전부터 준비하면 넉넉해요. 날짜가 급하면 오늘·내일 특가에서 비어 있는 곳을 먼저 찾아보세요.' },
  ];
  const body = `<section class="sec sec-top"><div class="wrap">
    ${bc.html}
    <h1>파티 도구</h1>
    <p class="lead">파티룸 비용을 인원수대로 나누고, 준비물을 빠뜨리지 않게 챙기세요. 입력한 내용은 이 기기에만 저장돼요.</p>
    <div class="tool-grid">
      <div class="panel-g" id="split"><h2>인당 비용 계산기</h2>
        <form class="form" data-split>
          <div class="row"><label>대여료(원)<input type="number" name="rent" min="0" step="1000" placeholder="150000"></label><label>전체 인원<input type="number" name="people" min="1" value="6"></label></div>
          <div class="row"><label>기준 인원<input type="number" name="base" min="1" value="4"></label><label>추가 1인 요금(원)<input type="number" name="extra" min="0" step="1000" value="10000"></label></div>
          <div class="row"><label>음식·음료·소품(원)<input type="number" name="food" min="0" step="1000" placeholder="80000"></label><label>보증금(원, 나중에 환급)<input type="number" name="deposit" min="0" step="10000" placeholder="0"></label></div>
          <label>올림 단위<select name="round"><option value="100">100원</option><option value="1000" selected>1,000원</option><option value="5000">5,000원</option></select></label>
        </form>
        <div class="split-out" data-split-out></div>
        <button type="button" class="btn btn-o" data-split-copy>정산 문구 복사</button>
      </div>
      <div class="panel-g" id="checklist"><h2>파티 준비 체크리스트</h2>
        <div class="chips" data-cl-tabs>${Object.entries(LISTS).map(([k, [n]], i) => `<button type="button" class="chip${i === 0 ? ' on' : ''}" data-cl="${k}">${esc(n)}</button>`).join('')}</div>
        ${Object.entries(LISTS).map(([k, [n, items]], i) => `<ul class="cl" data-cl-list="${k}" ${i ? 'hidden' : ''}>${items.map((t, j) => `<li><label><input type="checkbox" data-ck="${k}-${j}"> <span>${esc(t)}</span></label></li>`).join('')}</ul>`).join('')}
        <p class="muted" data-cl-prog></p><button type="button" class="link" data-cl-reset>체크 모두 지우기</button>
      </div>
    </div>
    <div class="chips"><a class="chip" href="/spaces">조건으로 파티룸 찾기</a><a class="chip" href="/deals/today">오늘 특가</a><a class="chip" href="/community/tip">파티 꿀팁 게시판</a><a class="chip" href="/magazine">가이드 글</a></div>
  </div></section>
  <section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>${hostCta(settings)}
  <script>
  (function(){
    var f=document.querySelector('[data-split]'),out=document.querySelector('[data-split-out]'),won=function(n){return Math.round(n).toLocaleString('ko-KR')+'원'},text='';
    function calc(){var v=function(k){return Math.max(0,Number(f[k].value)||0)},n=Math.max(1,v('people')),ex=Math.max(0,n-v('base'))*v('extra'),total=v('rent')+ex+v('food'),r=Number(f.round.value)||1000,each=Math.ceil(total/n/r)*r;
      out.innerHTML='<div class="so-main"><span>1인당</span><b>'+won(each)+'</b></div><ul><li>대여료 '+won(v('rent'))+'</li><li>추가 인원 '+Math.max(0,n-v('base'))+'명 × '+won(v('extra'))+' = '+won(ex)+'</li><li>음식·기타 '+won(v('food'))+'</li><li>합계 '+won(total)+' ÷ '+n+'명</li>'+(v('deposit')?'<li>보증금 '+won(v('deposit'))+'은 퇴실 뒤 돌려받아요 (1인 '+won(Math.ceil(v('deposit')/n/r)*r)+'씩 맡겼다 돌려주거나 한 명이 대신 내요)</li>':'')+'</ul>';
      text='파티룸 정산\\n합계 '+won(total)+' / '+n+'명\\n1인당 '+won(each)+(v('deposit')?'\\n(보증금 '+won(v('deposit'))+' 별도, 퇴실 후 환급)':'');
      try{localStorage.setItem('tpr_split',JSON.stringify({rent:f.rent.value,people:f.people.value,base:f.base.value,extra:f.extra.value,food:f.food.value,deposit:f.deposit.value,round:f.round.value}))}catch(e){}}
    try{var s=JSON.parse(localStorage.getItem('tpr_split')||'null');if(s)Object.keys(s).forEach(function(k){if(f[k]&&s[k]!=='')f[k].value=s[k]})}catch(e){}
    var q=new URLSearchParams(location.search);['rent','people','base','extra'].forEach(function(k){if(q.get(k))f[k].value=q.get(k)});
    f.addEventListener('input',calc);calc();
    document.querySelector('[data-split-copy]').addEventListener('click',function(){navigator.clipboard&&navigator.clipboard.writeText(text).then(function(){alertToast('정산 문구를 복사했어요.')})});
    function alertToast(m){var t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.remove()},2200)}
    var ck={};try{ck=JSON.parse(localStorage.getItem('tpr_cl')||'{}')}catch(e){}
    function prog(){var l=document.querySelector('[data-cl-list]:not([hidden])'),a=l.querySelectorAll('input'),d=l.querySelectorAll('input:checked');document.querySelector('[data-cl-prog]').textContent=d.length+' / '+a.length+' 완료'}
    document.querySelectorAll('[data-ck]').forEach(function(i){i.checked=!!ck[i.dataset.ck];i.addEventListener('change',function(){ck[i.dataset.ck]=i.checked;try{localStorage.setItem('tpr_cl',JSON.stringify(ck))}catch(e){}prog()})});
    document.querySelectorAll('[data-cl]').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('[data-cl]').forEach(function(x){x.classList.toggle('on',x===b)});document.querySelectorAll('[data-cl-list]').forEach(function(l){l.hidden=l.dataset.clList!==b.dataset.cl});prog()})});
    document.querySelector('[data-cl-reset]').addEventListener('click',function(){ck={};try{localStorage.removeItem('tpr_cl')}catch(e){}document.querySelectorAll('[data-ck]').forEach(function(i){i.checked=false});prog()});prog();
  })();
  </script>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'tools',
    title: `파티룸 인당 비용 계산기 · 파티 준비 체크리스트 | ${settings.site_name}`,
    description: '파티룸 대여료와 추가 인원 요금, 음식값을 넣으면 1인당 낼 금액을 바로 계산해요. 생일파티·브라이덜샤워·송년회·키즈파티 준비 체크리스트도 함께 쓰세요.',
    keywords: '파티룸 비용 계산, 파티룸 N빵, 인당 비용 계산기, 파티 준비물, 생일파티 체크리스트, 브라이덜샤워 준비물',
    canonical: `${site}/tools`,
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'WebApplication', name: '파티룸 인당 비용 계산기', url: `${site}/tools`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } }],
    body,
  }));
}
