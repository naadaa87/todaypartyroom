// /with/{시설} — "노래방 있는 파티룸"처럼 시설로 찾는 모음
import { pageCtx, liveSpaces } from '../../lib/page.js';
import { layout, breadcrumbs, spaceCard, cardGrid, hostCta, faqHtml, faqJsonLd, sectionTitle } from '../../lib/html.js';
import { html, esc, won } from '../../lib/util.js';
import { FACILITIES, facilityOf, compareTable, answerBox } from '../../lib/landing.js';
import { pageFigure, ogImage } from '../../lib/media.js';
import { notFound } from '../[[path]].js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const f = facilityOf(context.params.slug);
  if (!f) return notFound(p);
  const { settings, regions, site } = p;
  const list = await liveSpaces(p.db, { amenity: f.am, minCap: f.cap, sort: 'popular', limit: 120 });
  const url = `${site}/with/${f.slug}`;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티룸 찾기', href: '/spaces' }, { name: f.name, href: `/with/${f.slug}` }], site);
  const areas = [...new Set(list.map(s => s.region_name).filter(Boolean))];
  const pr = list.map(s => s.min_price).filter(Boolean);
  const faqs = [
    ...(list.length ? [{ q: `${f.name}은 어디에 있나요?`, a: `지금 ${areas.slice(0, 10).join(', ')}${areas.length > 10 ? ' 등' : ''}에 ${list.length}곳이 있어요. ${list.slice(0, 5).map(s => s.name).join(', ')} 등에서 요금과 빈 시간을 확인할 수 있어요.` }] : []),
    ...f.faq.map(([q, a]) => ({ q, a })),
  ];
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <h1>${esc(f.name)} <em>${list.length}곳</em></h1>
  <p class="lead">${esc(f.lead)}</p>
  <div class="chips">${FACILITIES.map(x => `<a class="chip${x === f ? ' on' : ''}" href="/with/${x.slug}">${esc(x.short)}</a>`).join('')}</div>
  ${answerBox(f.ans || f.short + (f.slug === 'pet' ? '' : ' 이용 가능한'), list)}
  ${sectionTitle(`${esc(f.name)} 전체`)}
  ${cardGrid(list.map(s => spaceCard(s, s.min_price)), '<div class="empty"><p>아직 등록된 공간이 없어요.</p><a class="btn btn-p" href="/spaces">파티룸 전체 보기</a></div>')}
  ${compareTable(f.name, list, 20)}
</div></section>
<section class="sec"><div class="wrap">${sectionTitle('예약 전에 확인하세요')}<ul class="tip-list">${f.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="muted"><a href="${f.link[0]}">${esc(f.link[1])} →</a></p></div></section>
<section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>
${hostCta(settings)}`;
  return html(layout({
    settings, regions, region: p.region, site, nav: 'spaces',
    title: `${f.name} ${list.length}곳 — 요금·인원 비교 | ${settings.site_name}`,
    description: `${f.name} ${list.length}곳을 요금과 인원, 동네별로 비교하세요. ${pr.length ? `평일 ${won(Math.min(...pr))}부터. ` : ''}${f.tips[0]}`,
    keywords: `${f.name}, ${f.short} 파티룸, 파티룸 ${f.short}, 서울 ${f.short} 파티룸, 파티룸 대여, 파티룸 추천`,
    canonical: url, noindex: list.length < 3, og: { image: ogImage(site, f.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), list.length && { '@context': 'https://schema.org', '@type': 'ItemList', name: f.name, numberOfItems: list.length, itemListElement: list.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/space/${s.slug}`, name: s.name })) }],
    body,
  }));
}
