// /host/guide — 파티룸 사장님용 운영 가이드 모음(등록·홍보·공실·가격·사진·응대·창업·무인 운영·AI)
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc, parseJSON } from '../../lib/util.js';
import { all } from '../../lib/db.js';
import { PAGE_IMG, pageFigure, ogImage, articleImg, brandImg } from '../../lib/media.js';

const GROUPS = [
  ['시작하기', ['partyroom-host-start-guide', 'partyroom-free-listing', 'partyroom-startup-checklist']],
  ['손님을 모으는 법', ['partyroom-promotion-guide', 'partyroom-photo-tips', 'naver-kakao-map-listing-for-partyroom']],
  ['매출 올리기', ['partyroom-pricing-strategy', 'partyroom-vacancy-analysis', 'fill-empty-slots-with-deals']],
  ['운영 손 덜기', ['partyroom-inquiry-response', 'unmanned-partyroom-operation', 'partyroom-ai-assistant-for-hosts']],
];

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, site } = p;
  const rows = await all(p.db, `SELECT slug, title, summary, faq_json FROM articles WHERE published = 1 AND category = 'host' ORDER BY id`);
  const by = new Map(rows.map(r => [r.slug, r]));
  const used = new Set();
  const groups = GROUPS.map(([t, slugs]) => [t, slugs.map(s => by.get(s)).filter(Boolean)]).filter(([, a]) => a.length);
  groups.forEach(([, a]) => a.forEach(x => used.add(x.slug)));
  const rest = rows.filter(r => !used.has(r.slug));
  if (rest.length) groups.push(['더 읽기', rest]);
  // 글마다 첫 번째 질문을 모아 이 화면의 자주 묻는 질문으로
  const faqs = rows.map(r => parseJSON(r.faq_json, [])[0]).filter(Boolean).slice(0, 8);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '호스트 안내', href: '/host' }, { name: '운영 가이드', href: '/host/guide' }], site);
  const body = `
<section class="ai-hero ai-hero-s"><div class="wrap">${bc.html}
  <p class="ai-k">HOST GUIDE · 파티룸 운영</p>
  <h1>파티룸 사장님을 위한<br><em>운영 가이드</em></h1>
  <p class="ai-lead">무료 등록부터 홍보, 가격 정하기, 공실 줄이기, 문의 응대, 무인 운영, AI 비서 활용까지. 바로 써먹을 수 있는 것만 정리했어요.</p>
  <div class="ai-cta"><a class="btn btn-p btn-lg" href="/host/app#signup">무료로 공간 올리기</a><a class="btn btn-o btn-lg" href="/host/apply">입점 신청만 하기</a></div>
  ${pageFigure(PAGE_IMG.hostGuide.img, PAGE_IMG.hostGuide.alt, 'tall')}
</div></section>
${groups.map(([t, a]) => `<section class="sec"><div class="wrap"><h2 class="ai-h">${esc(t)}</h2><div class="art-list">${a.map(g => `<a class="art has-pic" href="/magazine/${esc(g.slug)}"><span class="art-pic">${brandImg(articleImg(g.slug, 'host'), '', { size: 's' })}</span><b>${esc(g.title)}</b><span>${esc(g.summary)}</span></a>`).join('')}</div></div></section>`).join('')}
<section class="sec ai-band"><div class="wrap">
  <h2 class="ai-h">등록 전 체크리스트</h2>
  <ul class="checks"><li>공간 이름과 도로명 주소</li><li>최대 인원, 기본 요금에 포함된 인원, 추가 1인 요금</li><li>사진 3장 이상(전체·세팅·좌석·시설·주방·화장실·입구)</li><li>평일·주말 요금과 시간대(낮·밤 2타임, 하루 1타임, 시간제 중 하나)</li><li>예약 받을 휴대폰 번호 또는 예약 링크</li><li>이용 규칙과 환불 규정(기본 문구 제공)</li></ul>
</div></section>
${faqs.length ? `<section class="sec"><div class="wrap narrow">${faqHtml(faqs)}</div></section>` : ''}`;
  const list = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '파티룸 운영 가이드', url: `${site}/host/guide`, about: '파티룸 무료 등록, 홍보, 가격, 공실, 응대, 창업, 무인 운영', mainEntity: { '@type': 'ItemList', itemListElement: rows.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/magazine/${r.slug}`, name: r.title })) } };
  return html(layout({ settings, regions, region: p.region, site, nav: 'host', canonical: `${site}/host/guide`, og: { image: ogImage(site, PAGE_IMG.hostGuide.img) }, bodyClass: 'pg-ai',
    title: `파티룸 운영 가이드 — 등록·홍보·가격·공실·무인 운영 | ${settings.site_name}`,
    description: '파티룸 사장님을 위한 운영 가이드. 무료 등록 방법, 홍보 순서, 요금표 만들기, 공실 줄이는 법, 사진 잘 찍는 법, 문의 응대, 창업 전 체크리스트, 무인 운영, AI 비서 활용까지 정리했어요.',
    jsonld: [bc.ld, list, faqs.length ? faqJsonLd(faqs) : null], body }));
}
