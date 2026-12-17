// /invite — 초대장 만들기(고치기)
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { one } from '../lib/db.js';
import { playHead } from '../lib/play-ui.js';
import { INVITE_COVERS, brandSrc, PAGE_IMG, ogImage } from '../lib/media.js';
import { ASSET_V } from '../lib/asset-version.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const q = p.url.searchParams;
  let ed = null;
  if (q.get('id') && q.get('k')) ed = await one(p.db, `SELECT * FROM invites WHERE id = ? AND edit_key = ? AND status = 'ok'`, [q.get('id'), q.get('k')]);
  const v = (k) => esc(ed ? ed[k] || '' : '');
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티 준비', href: '/prep' }, { name: '초대장 만들기', href: '/invite' }], site);
  const faqs = [
    { q: '초대장은 무료인가요?', a: '무료예요. 가입 없이 만들 수 있고, 만든 초대장은 링크로 카카오톡이나 문자에 붙여 보내면 돼요.' },
    { q: '참석 여부는 어떻게 받나요?', a: '초대받은 사람이 링크를 열어 이름과 참석·불참·미정을 누르면 돼요. 만든 사람은 관리 화면에서 누가 오는지, 몇 명인지 한눈에 볼 수 있어요.' },
    { q: '초대장을 나중에 고칠 수 있나요?', a: '만들고 나면 나오는 관리 주소로 들어가면 내용을 고치거나 지울 수 있어요. 관리 주소는 만든 기기에 저장되고, 따로 적어 두면 다른 기기에서도 열 수 있어요.' },
    { q: '초대장은 검색에 나오나요?', a: '나오지 않아요. 초대장은 검색 엔진이 수집하지 않도록 막아 두었고, 링크를 받은 사람만 볼 수 있어요.' },
    { q: '모임 장소가 아직 없으면요?', a: '오늘·내일 비어 있는 파티룸을 지역과 인원으로 먼저 찾아보세요. 장소를 정한 뒤 초대장의 장소 칸에 공간 이름과 주소 링크를 넣으면 돼요.' },
  ];
  const cur = ed ? ed.cover : (INVITE_COVERS.some(c => c[0] === q.get('c')) ? q.get('c') : INVITE_COVERS[0][0]);
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">INVITATION</p>
  <h1>${ed ? '초대장 고치기' : '초대장 만들기 <em>링크 하나로 보내고, 참석까지 받아요</em>'}</h1>
  <p class="lead">표지를 고르고 날짜와 장소만 적으면 끝. 카카오톡으로 보내면 받은 사람이 참석 여부를 눌러 답해요. 가입은 필요 없어요.</p>
  <div class="iv-my" data-my-invites hidden><b>내가 만든 초대장</b><div class="chips" data-list></div></div>
  <div class="iv-make">
    <form class="pl-form" data-invite-form data-id="${ed ? esc(ed.id) : ''}" data-k="${ed ? esc(ed.edit_key) : ''}">
      <p class="pl-l">표지</p>
      <div class="iv-covers">${INVITE_COVERS.map(([k, n, img]) => `<label><input type="radio" name="cover" value="${k}" data-img="${brandSrc(img)}" ${k === cur ? 'checked' : ''}><span><img src="${brandSrc(img, 's')}" alt="" loading="lazy" width="160" height="200"><b>${esc(n)}</b></span></label>`).join('')}</div>
      <label class="pl-l">제목<input name="title" maxlength="40" required placeholder="예: 지은이 서른 번째 생일" value="${v('title')}"></label>
      <div class="pl-row"><label class="pl-l">날짜<input type="date" name="date" value="${v('date')}"></label><label class="pl-l">시간<input type="time" name="time" value="${v('time')}"></label></div>
      <label class="pl-l">장소<input name="place" maxlength="60" placeholder="예: 홍대입구역 3번 출구 근처 파티룸" value="${v('place')}"></label>
      <label class="pl-l">장소 링크 <small>지도나 공간 안내 주소(선택)</small><input name="place_url" type="url" maxlength="300" placeholder="https://" value="${v('place_url')}"></label>
      <label class="pl-l">초대하는 말<textarea name="message" rows="4" maxlength="600" placeholder="예: 올해도 다 같이 모여요. 저녁은 준비해 둘게요!">${v('message')}</textarea></label>
      <div class="pl-row"><label class="pl-l">보내는 사람<input name="host_name" maxlength="20" placeholder="예: 민수" value="${v('host_name')}"></label><label class="pl-l">드레스코드 <small>선택</small><input name="dress" maxlength="60" placeholder="예: 빨간색 하나" value="${v('dress')}"></label></div>
      <div class="pl-row"><label class="pl-l">회비 <small>선택</small><input name="fee" maxlength="60" placeholder="예: 1인 2만 원" value="${v('fee')}"></label><label class="pl-l">가져올 것 <small>선택</small><input name="bring" maxlength="100" placeholder="예: 만 원 이하 선물 하나" value="${v('bring')}"></label></div>
      <label class="pl-ck"><input type="checkbox" name="rsvp_on" ${!ed || ed.rsvp_on ? 'checked' : ''}> 참석 여부 답장 받기</label>
      <p class="msg pl-msg"></p>
      <button class="btn btn-p btn-lg" type="submit">${ed ? '고친 내용 저장' : '초대장 만들기'}</button>
      <p class="pl-hint">다른 사람을 사칭하거나 광고·불쾌한 내용을 담은 초대장은 숨김 처리될 수 있어요.</p>
    </form>
    <aside class="iv-side"><p class="pl-k">미리 보기</p><div class="iv-card" data-iv-preview></div></aside>
  </div>
</div></section>
${ed ? '' : `<section class="sec"><div class="wrap narrow">
  <h2 class="pl-h2">초대장에 꼭 넣을 것</h2>
  <div class="prose"><p>받는 사람이 답장하기 전에 궁금해하는 것은 정해져 있어요. <b>언제</b>(날짜와 시작·끝 시간), <b>어디서</b>(역에서 걸리는 시간과 주차), <b>얼마</b>(회비와 내는 방법), <b>무엇을</b>(드레스코드나 가져올 것) 네 가지예요. 이 네 가지가 초대장에 다 있으면 단톡방에서 같은 질문에 여러 번 답할 일이 없어요.</p>
  <p>답장 마감일도 함께 적어 두세요. 파티룸은 기준 인원을 넘으면 추가 요금이 붙는 곳이 많아서, 모임 사흘 전까지 인원을 확정해야 예약 인원을 바꾸거나 음식 양을 맞추기 쉬워요. 인원이 정해지면 <a href="/planner#qty">준비물 수량 계산기</a>와 <a href="/planner#split">N빵 계산기</a>로 이어 가면 돼요.</p></div>
  ${faqHtml(faqs)}
</div></section>
<section class="sec"><div class="wrap"><div class="pl-band"><div><b>모임 장소가 아직 없나요?</b><p>오늘·내일 비어 있는 파티룸을 할인가로 찾아보세요.</p></div><div class="pl-band-a"><a class="btn btn-d" href="/spaces">파티룸 찾기</a><a class="btn btn-o" href="/planner">파티 플래너</a></div></div></div></section>`}
<script src="/assets/prep.js?v=${ASSET_V}" defer></script>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'prep', extraHead: playHead, noindex: !!ed,
    title: `초대장 만들기 — 링크로 보내고 참석 여부까지 받는 무료 모바일 초대장 | ${settings.site_name}`,
    description: '생일파티, 송년회, 브라이덜샤워, 돌잔치, 집들이 초대장을 무료로 만들어 링크로 보내세요. 받은 사람이 참석·불참을 눌러 답하고, 인원을 한눈에 확인할 수 있어요. 가입 없이 1분.',
    keywords: '초대장 만들기, 모바일 초대장, 생일 초대장, 파티 초대장, 송년회 초대장, 돌잔치 초대장, 무료 초대장, 참석 여부 받기',
    canonical: `${site}/invite`, og: { image: ogImage(site, PAGE_IMG.invite.img) },
    jsonld: ed ? [] : [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'WebApplication', name: `초대장 만들기 — ${settings.site_name}`, url: `${site}/invite`, applicationCategory: 'LifestyleApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } }],
    body,
  }));
}
