// /glossary — 파티룸 용어 사전
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, hostCta } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { GLOSSARY } from '../lib/glossary.js';
import { PAGE_IMG, ogImage } from '../lib/media.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const url = `${site}/glossary`;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '가이드', href: '/magazine' }, { name: '파티룸 용어 사전', href: '/glossary' }], site);
  const body = `<section class="sec sec-top"><div class="wrap narrow">
    ${bc.html}
    <h1>파티룸 용어 사전</h1>
    <p class="lead">기준 인원, 타임, 올나잇, 보증금, 당일예약할인처럼 파티룸을 빌릴 때 자주 보는 말 ${GLOSSARY.length}가지를 쉬운 말로 풀었어요.</p>
    <nav class="gl-index" aria-label="용어 목록">${GLOSSARY.map(g => `<a href="#${g.id}">${esc(g.t)}</a>`).join('')}</nav>
    <div class="gl-list">${GLOSSARY.map(g => `<section class="gl-term" id="${g.id}"><h2>${esc(g.t)}${g.alt ? `<small>${esc(g.alt)}</small>` : ''}</h2><p>${esc(g.d)}</p>${g.see.length ? `<p class="gl-see">${g.see.map(([l, h]) => `<a href="${esc(h)}">${esc(l)} →</a>`).join(' · ')}</p>` : ''}</section>`).join('')}</div>
    <p class="muted" style="margin-top:20px">더 궁금한 점은 <a href="/qna">파티룸 질문 모음</a>과 <a href="/faq">자주 묻는 질문</a>에서 찾아보세요.</p>
  </div></section>${hostCta(settings)}`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'magazine',
    title: `파티룸 용어 사전 — 기준 인원·타임·올나잇·보증금 뜻 | ${settings.site_name}`,
    description: `파티룸 기준 인원과 최대 인원, 낮·밤 타임, 올나잇, 보증금, 무인 파티룸, 당일예약할인 등 파티룸 예약에 나오는 용어 ${GLOSSARY.length}가지의 뜻을 쉽게 정리했어요.`,
    canonical: url, og: { image: ogImage(site, PAGE_IMG.glossary.img) },
    jsonld: [bc.ld, { '@context': 'https://schema.org', '@type': 'DefinedTermSet', '@id': `${url}#terms`, name: '파티룸 용어 사전', url, inLanguage: 'ko-KR', hasDefinedTerm: GLOSSARY.map(g => ({ '@type': 'DefinedTerm', '@id': `${url}#${g.id}`, name: g.t, alternateName: g.alt ? g.alt.split(', ') : undefined, description: g.d, url: `${url}#${g.id}`, inDefinedTermSet: `${url}#terms` })) }],
    body,
  }));
}
