// /partners — 제휴·협찬·광고·협업·취재 제안
import { pageCtx, areaCounts } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { one } from '../lib/db.js';
import { PARTNER_KINDS } from '../lib/agent.js';
import { copyBox } from './for-ai.js';
import { PAGE_IMG, pageFigure, ogImage } from '../lib/media.js';

const KIND_TEXT = {
  sponsorship: '파티 용품, 음료·간식, 뷰티·라이프 브랜드의 샘플링과 경품. 파티룸 이벤트 특가에 혜택으로 붙일 수 있습니다.',
  partnership: '할인 혜택 교환, 공동 프로모션, 서비스 연동. 케이터링·꽃·사진·이벤트 대행처럼 파티 준비와 이어지는 서비스를 환영합니다.',
  advertising: '특가 목록, 가이드 글, 커뮤니티에 브랜드를 소개합니다. 손님이 파티를 계획하는 시점에 닿습니다.',
  collaboration: '공동 콘텐츠, 시즌 기획전, 오프라인 이벤트. 호스트와 함께 하는 프로젝트도 연결해 드립니다.',
  press: '파티룸 시장, 공실 특가, 오픈 플랫폼 운영에 관한 취재와 자료 요청.',
  other: '개발·데이터 연동, 지자체·기관 협력 등 위에 없는 제안.',
};

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const counts = await areaCounts(p.db);
  const spaces = [...counts.values()].reduce((a, b) => a + b, 0);
  const c = await one(p.db, `SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM hosts WHERE status = 'active') AS hosts`);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '제휴·협찬', href: '/partners' }], site);
  const prompt = `오늘의파티룸(${site})에 제휴를 제안하고 싶어. 제안 종류, 제목, 내용, 예산, 기간을 물어보고 정리해서 보여 준 다음 보내 줘.`;
  const faqs = [
    { q: '회신은 언제 오나요?', a: '영업일 기준 2일 안에 적어 주신 이메일로 답합니다. 일정이 급하면 제안 내용에 희망 일정을 함께 적어 주세요.' },
    { q: '작은 브랜드나 개인도 제안할 수 있나요?', a: '물론입니다. 규모보다 파티를 준비하는 손님과 공간을 운영하는 호스트에게 실제로 도움이 되는지를 먼저 봅니다.' },
    { q: 'AI 비서로 제안을 보내도 되나요?', a: '됩니다. 오늘의파티룸 MCP 서버의 submit_partnership_inquiry 도구나 공개 API로 보내면 이 화면과 같은 창구로 접수됩니다.' },
  ];
  const body = `
<section class="ai-hero ai-hero-s"><div class="wrap narrow">${bc.html}
  <p class="ai-k">PARTNERS · 제휴·협찬</p>
  <h1>파티를 준비하는 순간에<br><em>함께할 브랜드</em>를 찾습니다</h1>
  <p class="ai-lead">${esc(settings.site_name)}은 파티룸을 찾는 손님과 공간을 운영하는 호스트가 함께 모이는 오픈 플랫폼입니다. 협찬, 제휴, 광고, 공동 기획, 취재 모두 이 화면이나 AI 비서로 제안해 주세요.</p>
  <ul class="ai-facts"><li><b>${spaces}곳</b><span>공개된 파티룸</span></li><li><b>${c.hosts}</b><span>활동 호스트</span></li><li><b>${c.users}</b><span>회원</span></li><li><b>2일</b><span>회신까지(영업일)</span></li></ul>
  ${pageFigure(PAGE_IMG.partners.img, PAGE_IMG.partners.alt)}
</div></section>

<section class="sec"><div class="wrap">
  <div class="ai-who ai-kinds">${Object.entries(PARTNER_KINDS).map(([k, v]) => `<article><span class="ai-tag">${esc(v)}</span><p>${esc(KIND_TEXT[k])}</p></article>`).join('')}</div>
</div></section>

<section class="sec"><div class="wrap narrow">
  <div class="ai-split">
  <form class="form ai-form" data-api-form="/api/v1/partnerships" data-done="ptn" toolname="submit_partnership_inquiry" tooldescription="오늘의파티룸에 제휴·협찬·광고·협업·취재 제안을 보냅니다.">
    <h2>제안서</h2>
    <label>제안 종류 *<select name="kind" required>${Object.entries(PARTNER_KINDS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
    <div class="row"><label>회사·브랜드 *<input name="org_name" required maxlength="60"></label><label>담당자 *<input name="contact_name" required maxlength="30" autocomplete="name"></label></div>
    <div class="row"><label>이메일 *<input name="email" type="email" required autocomplete="email"></label><label>연락처<input name="phone" type="tel" inputmode="numeric" autocomplete="tel"></label></div>
    <label>제목 *<input name="title" required maxlength="80" placeholder="예: 생일파티 손님 대상 케이크 할인 제휴"></label>
    <label>내용 *<textarea name="message" rows="6" required minlength="10" maxlength="3000" placeholder="누구에게, 무엇을, 어떤 방식으로 제안하는지 적어 주세요."></textarea></label>
    <div class="row"><label>예산<input name="budget" maxlength="60" placeholder="예: 월 100만 원, 제품 협찬"></label><label>희망 기간<input name="period" maxlength="60" placeholder="예: 3월 한 달"></label></div>
    <label>참고 주소<input name="url" type="url" placeholder="회사 소개, 제안서 링크"></label>
    <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label class="inline"><input type="checkbox" name="consent" value="1" required> <span>제안 검토와 회신을 위해 위 정보를 수집·이용하는 데 동의합니다. (<a href="/privacy" target="_blank">개인정보처리방침</a>)</span></label>
    <p class="msg"></p><button class="btn btn-p btn-lg" type="submit">제안 보내기</button>
  </form>
  <aside class="ai-side">
    <div class="ai-card"><h3>AI 비서로 제안하기</h3><p>AI 비서에 오늘의파티룸을 연결해 두었다면 이렇게 말해 보세요.</p>${copyBox(prompt, '문장 복사')}<p class="mini"><a href="/for-ai#connect">연결 방법 보기 ›</a></p></div>
    ${settings.contact_email ? `<div class="ai-card"><h3>이메일로 보내기</h3><p>제안서 파일이 있다면 이메일도 좋습니다.</p><p><a href="mailto:${esc(settings.contact_email)}">${esc(settings.contact_email)}</a></p></div>` : ''}
  </aside>
  </div>
  ${faqHtml(faqs)}
</div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site,
    title: `제휴·협찬·광고 제안 | ${settings.site_name}`,
    description: `${settings.site_name}과 함께할 브랜드를 찾습니다. 파티 용품 협찬, 할인 제휴, 광고, 공동 기획, 취재 제안을 이 화면이나 AI 비서로 보내 주세요. 영업일 2일 안에 회신합니다.`,
    canonical: `${site}/partners`, og: { image: ogImage(site, PAGE_IMG.partners.img) }, bodyClass: 'pg-ai',
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'ContactPage', name: '제휴·협찬 제안', url: `${site}/partners`, potentialAction: { '@type': 'CommunicateAction', name: '제휴·협찬 제안', target: { '@type': 'EntryPoint', urlTemplate: `${site}/api/v1/partnerships`, httpMethod: 'POST', contentType: 'application/json' } } }],
    body,
  }));
}
