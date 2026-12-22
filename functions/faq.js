// /faq — 자주 묻는 질문 모음
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqJsonLd, hostCta } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { SITE_FAQ } from '../lib/content-faq.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '자주 묻는 질문', href: '/faq' }], site);
  const flat = SITE_FAQ.flatMap(c => c.items);
  const body = `<section class="sec sec-top"><div class="wrap narrow">
    ${bc.html}
    <h1>자주 묻는 질문</h1>
    <p class="lead">파티룸을 찾을 때, 예약할 때, 공간을 올릴 때 많이 묻는 내용을 모았어요.</p>
    <div class="chips">${SITE_FAQ.map((c, i) => `<a class="chip" href="#faq-${i}">${esc(c.cat)}</a>`).join('')}</div>
    ${SITE_FAQ.map((c, i) => `<section class="faq" id="faq-${i}"><h2>${esc(c.cat)}</h2>${c.items.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>`).join('')}
    <p class="muted">찾는 답이 없나요? <a href="/community/qna">질문·답변 게시판</a>에 올리거나 <a href="/contact">1:1 문의</a>로 알려 주세요.</p>
  </div></section>${hostCta(settings)}`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site,
    title: `자주 묻는 질문 — 파티룸 예약·특가·호스트 등록 | ${settings.site_name}`,
    description: '파티룸 요금과 인원, 오늘·내일 특가, 예약 신청, 보증금, 회원 등급과 점수, 호스트 무료 등록까지 자주 묻는 질문과 답을 모았어요.',
    canonical: `${site}/faq`, jsonld: [bc.ld, faqJsonLd(flat)], body,
  }));
}
