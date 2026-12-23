// /host/apply — 계정 없이 입점 신청 (사람·AI 비서 모두 같은 접수 창구)
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc } from '../../lib/util.js';
import { WANTS } from '../../lib/agent.js';
import { copyBox } from '../for-ai.js';
import { PAGE_IMG, pageFigure, ogImage } from '../../lib/media.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '호스트 안내', href: '/host' }, { name: '입점 신청', href: '/host/apply' }], site);
  const prompt = `오늘의파티룸(${site})에 우리 파티룸 입점 신청해 줘. 필요한 정보는 하나씩 물어봐 주고, 보내기 전에 신청서 내용을 보여 줘.`;
  const dn = p.url.searchParams.get('t') === 'dining';
  const amen = (settings.amenities && settings.amenities.length ? settings.amenities : ['빔프로젝터', '노래방', '주방', '보드게임', '파티용품', '포토존', '주차', '와이파이']).slice(0, 16);
  const faqs = [
    { q: '입점 신청과 직접 가입은 뭐가 다른가요?', a: '입점 신청은 계정 없이 공간 정보만 보내는 방법입니다. 운영팀이 내용을 확인해 공간 초안까지 만들어 두고 계정 시작 링크를 보내 드립니다. 직접 가입은 호스트센터에서 바로 계정을 만들고 사진·요금을 직접 넣는 방법입니다.' },
    { q: '신청하면 언제 연락이 오나요?', a: '영업일 기준 24시간 안에 확인합니다. 확인이 끝나면 적어 주신 이메일과 휴대폰으로 계정 시작 링크를 보냅니다. 링크는 14일 동안 쓸 수 있습니다.' },
    { q: 'AI 비서로 신청해도 되나요?', a: '됩니다. Claude나 ChatGPT 같은 AI 비서에 오늘의파티룸 MCP 서버를 연결하고 "입점 신청해 줘"라고 하면 같은 창구로 접수됩니다.' },
  ];
  const body = `
<section class="ai-hero ai-hero-s"><div class="wrap narrow">${bc.html}
  <p class="ai-k">FOR HOST · 입점 신청</p>
  <h1>계정 없이,<br><em>3분이면</em> 입점 신청 끝</h1>
  <p class="ai-lead">공간 이름과 연락처, 위치만 있으면 됩니다. 운영팀이 확인하고 공간 초안까지 만들어 계정 시작 링크를 보내 드려요. 등록비·노출비·수수료는 0원입니다.</p>
  <ol class="ai-flow"><li><b>신청</b><span>지금 이 화면 또는 AI 비서</span></li><li><b>운영팀 확인</b><span>영업일 24시간 이내</span></li><li><b>계정 시작</b><span>링크에서 비밀번호 설정</span></li><li><b>공개</b><span>사진·요금 확인 후</span></li></ol>
  ${pageFigure(PAGE_IMG.hostApply.img, PAGE_IMG.hostApply.alt, 'tall')}
</div></section>

<section class="sec"><div class="wrap narrow">
  <div class="ai-split">
  <form class="form ai-form" data-api-form="/api/v1/applications" data-done="app" toolname="apply_space_listing" tooldescription="오늘의파티룸에 파티룸 입점 신청서를 보냅니다. 계정·비밀번호는 만들지 않습니다.">
    <h2>입점 신청서</h2>
    <label>공간 이름 *<input name="space_name" required maxlength="60" placeholder="예: 홍대 루프탑 파티룸" toolparamdescription="공간 이름"></label>
    <div class="row"><label>담당자 이름 *<input name="contact_name" required maxlength="30" autocomplete="name"></label><label>휴대폰 *<input name="phone" type="tel" inputmode="numeric" required placeholder="01012345678" autocomplete="tel"></label></div>
    <label>이메일 *<input name="email" type="email" required autocomplete="email" placeholder="계정 시작 링크를 받을 주소"></label>
    <label>공간 주소 *<input name="address" required maxlength="160" placeholder="도로명 주소"></label>
    <div class="row"><label>기준 인원<input name="capacity_std" type="number" min="1" max="500" inputmode="numeric"></label><label>최대 인원<input name="capacity_max" type="number" min="1" max="1000" inputmode="numeric"></label></div>
    <div class="row"><label>평일 최저 요금(원)<input name="price_from" inputmode="numeric" placeholder="예: 80000"></label><label>공간 유형<select name="space_type"><option value="파티룸">파티룸</option><option value="식당"${dn ? ' selected' : ''}>식당(단체석)</option><option value="카페">카페(대관·단체석)</option><option value="주점·바">주점·바</option><option value="라운지">라운지</option><option value="스튜디오">스튜디오</option><option value="루프탑">루프탑</option><option value="공유주방">공유주방</option><option value="연습실·세미나실">연습실·세미나실</option><option value="기타">기타</option></select></label></div>
    <label>지금 쓰는 예약 링크<input name="booking_url" type="url" placeholder="네이버 예약, 스페이스클라우드, 자체 사이트 등"></label>
    <div class="row"><label>지도 장소 주소<input name="place_url" type="url" placeholder="네이버 지도·카카오맵"></label><label>인스타그램·블로그<input name="sns_url" type="url"></label></div>
    <label>편의시설<div class="toggle-chips">${amen.map(a => `<label><input type="checkbox" name="amenities" value="${esc(a)}">${esc(a)}</label>`).join('')}</div></label>
    <label>사진 주소 <span class="mini">공개된 사진 주소를 줄마다 하나씩. 없으면 가입 뒤 올려도 됩니다.</span><textarea name="photo_urls" rows="2" data-list placeholder="https://..."></textarea></label>
    <label>공간 소개<textarea name="description" rows="4" maxlength="2000" placeholder="분위기, 잘 맞는 모임, 이용 규칙, 자랑할 점"></textarea></label>
    <label>원하는 것<div class="toggle-chips">${WANTS.map(w => `<label><input type="checkbox" name="wants" value="${esc(w)}" ${w === '공간 등록' ? 'checked' : ''}>${esc(w)}</label>`).join('')}</div></label>
    <label>운영팀에 남길 말<textarea name="memo" rows="2" maxlength="500"></textarea></label>
    <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label class="inline"><input type="checkbox" name="consent" value="1" required> <span>입점 검토와 회신 연락을 위해 위 정보를 수집·이용하는 데 동의합니다. (<a href="/privacy" target="_blank">개인정보처리방침</a>)</span></label>
    <p class="msg"></p><button class="btn btn-p btn-lg" type="submit">입점 신청 보내기</button>
  </form>
  <aside class="ai-side">
    <div class="ai-card"><h3>AI 비서로 신청하기</h3><p>Claude·ChatGPT에 오늘의파티룸을 연결해 두었다면 이렇게 말하면 됩니다.</p>${copyBox(prompt, '문장 복사')}<p class="mini"><a href="/for-ai#connect">연결 방법 보기 ›</a></p></div>
    <div class="ai-card"><h3>신청 상태 확인</h3><form class="form" data-status-form><div class="row"><label>신청 번호<input name="id" inputmode="numeric" required></label><label>휴대폰 뒤 4자리<input name="last4" inputmode="numeric" maxlength="4" required></label></div><button class="btn btn-o" type="submit">확인</button><p class="msg"></p></form></div>
    <div class="ai-card"><h3>바로 가입하고 싶다면</h3><p>계정을 먼저 만들고 사진·요금을 직접 넣을 수도 있어요.</p><a class="btn btn-o" href="/host/app#signup">호스트센터 가입</a></div>
    <div class="ai-card"><h3>궁금한 점이 있다면</h3><p>등록 절차, 검수, 사진 준비 등 무엇이든 남겨 주세요. 보통 하루 안에 답변드려요.</p><a class="btn btn-o" href="/contact?c=host_space">1:1 문의하기</a></div>
  </aside>
  </div>
  ${faqHtml(faqs)}
</div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site,
    title: `파티룸 무료 입점 신청 — 계정 없이 3분 | ${settings.site_name}`,
    description: `${settings.site_name}에 파티룸을 무료로 올리세요. 계정 없이 입점 신청하면 운영팀이 확인하고 공간 초안까지 만들어 계정 시작 링크를 보내 드립니다. AI 비서로도 신청할 수 있습니다.`,
    canonical: `${site}/host/apply`, og: { image: ogImage(site, PAGE_IMG.hostApply.img) }, bodyClass: 'pg-ai',
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'WebPage', name: '파티룸 입점 신청', url: `${site}/host/apply`, potentialAction: { '@type': 'RegisterAction', name: '파티룸 입점 신청', target: { '@type': 'EntryPoint', urlTemplate: `${site}/api/v1/applications`, httpMethod: 'POST', contentType: 'application/json' } } }],
    body,
  }));
}
