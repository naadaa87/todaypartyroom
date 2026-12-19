// /qna — 파티룸 질문 모음: 가이드 글·파티게임에 달린 질문과 답을 한곳에 (AEO)
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqJsonLd, hostCta } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { ARTICLES } from '../lib/content-articles.js';
import { GAMES } from '../lib/play-data.js';
import { PAGE_IMG, ogImage } from '../lib/media.js';

const CATS = [
  ['find', '파티룸 고르기·예약', a => a.category === 'guide' || a.category === 'region'],
  ['tip', '파티 준비·이용 팁', a => a.category === 'tip'],
  ['host', '파티룸 운영(호스트)', a => a.category === 'host'],
];

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '가이드', href: '/magazine' }, { name: '파티룸 질문 모음', href: '/qna' }], site);
  const groups = CATS.map(([id, name, f]) => ({ id, name, items: ARTICLES.filter(f).flatMap(a => (a.faq || []).map(q => ({ ...q, src: a.title, href: `/magazine/${a.slug}` }))) }));
  groups.push({ id: 'games', name: '파티게임', items: GAMES.flatMap(g => (g.faq || []).map(([q, a]) => ({ q, a, src: `${g.name} 하는 법`, href: `/games/${g.slug}` }))) });
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const body = `<section class="sec sec-top"><div class="wrap narrow">
    ${bc.html}
    <h1>파티룸 질문 모음</h1>
    <p class="lead">파티룸 가격과 인원, 예약 시기, 음식·케이크 준비, 소음과 퇴실, 파티게임 규칙, 호스트 운영까지 가이드에 나온 질문 ${total}개와 답을 한곳에 모았어요. 답 아래 링크에서 자세한 설명을 볼 수 있어요.</p>
    <div class="chips">${groups.map(g => `<a class="chip" href="#${g.id}">${esc(g.name)} <b>${g.items.length}</b></a>`).join('')}</div>
    ${groups.map(g => `<section class="faq qa-cat" id="${g.id}"><h2>${esc(g.name)}</h2>${g.items.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p><p class="qa-src">자세히: <a href="${f.href}">${esc(f.src)}</a></p></details>`).join('')}</section>`).join('')}
    <p class="muted" style="margin-top:20px">용어가 헷갈리면 <a href="/glossary">파티룸 용어 사전</a>을, 서비스 이용 방법은 <a href="/faq">자주 묻는 질문</a>을 보세요. 직접 묻고 싶다면 <a href="/community/qna">질문·답변 게시판</a>에 올려 주세요.</p>
  </div></section>${hostCta(settings)}`;
  const flat = groups.filter(g => g.id !== 'games').flatMap(g => g.items);
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'magazine',
    title: `파티룸 질문 모음 ${total}가지 — 가격·인원·준비·게임·운영 | ${settings.site_name}`,
    description: `파티룸 가격, 기준 인원, 예약 시기, 음식 양, 케이크 크기, 소음, 퇴실 정리, 파티게임 규칙, 호스트 운영까지 자주 나오는 질문 ${total}가지와 답을 정리했어요.`,
    canonical: `${site}/qna`, og: { image: ogImage(site, PAGE_IMG.qna.img) },
    jsonld: [bc.ld, faqJsonLd(flat)], body,
  }));
}
