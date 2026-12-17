import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, hostCta } from '../../lib/html.js';
import { all } from '../../lib/db.js';
import { html, esc } from '../../lib/util.js';
import { articleImg, brandImg, ogImage, PAGE_IMG } from '../../lib/media.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, site } = p;
  const CAT = { guide: '가이드', tip: '이용 팁', host: '호스트', region: '지역', report: '리포트' };
  const cat = CAT[p.url.searchParams.get('c')] ? p.url.searchParams.get('c') : '';
  const rows = await all(p.db, `SELECT slug, title, summary, category, updated_at FROM articles WHERE published = 1 ${cat ? 'AND category = ?' : ''} ORDER BY id DESC LIMIT 200`, cat ? [cat] : []);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '가이드', href: '/magazine' }], site);
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}<h1>파티룸 가이드</h1><p class="lead">파티룸 고르는 법과 가격, 모임별 준비 요령, 이용 팁, 호스트 운영 노하우를 정리했어요. 지금 ${rows.length}편이 있어요.</p>
  <div class="tabs"><a class="tab${cat ? '' : ' on'}" href="/magazine">전체</a>${Object.entries(CAT).filter(([k]) => k !== 'report' && k !== 'region').map(([k, v]) => `<a class="tab${cat === k ? ' on' : ''}" href="/magazine?c=${k}">${v}</a>`).join('')}</div>
  ${rows.length ? `<div class="art-list">${rows.map(a => `<a class="art has-pic" href="/magazine/${esc(a.slug)}"><span class="art-pic">${brandImg(articleImg(a.slug, a.category), '', { size: 's' })}</span><small>${esc(CAT[a.category] || a.category)}</small><b>${esc(a.title)}</b><span>${esc(a.summary)}</span></a>`).join('')}</div>` : '<p class="muted">이 분류에는 아직 글이 없어요.</p>'}
  </div></section>${hostCta(settings)}`;
  return html(layout({ settings, regions, region: p.region, site, nav: 'magazine', title: `파티룸 가이드 — 고르는 법·가격·이용 팁 | ${settings.site_name}`, description: '파티룸 고르는 법, 대여 가격, 생일파티·브라이덜샤워·송년회 준비, 보증금과 이용 규칙, 호스트 운영 노하우까지 정리한 가이드 모음.', canonical: `${site}/magazine`, og: { image: ogImage(site, PAGE_IMG.magazine.img) }, noindex: !!cat, jsonld: [bc.ld, { '@context': 'https://schema.org', '@type': 'ItemList', name: '파티룸 가이드', itemListElement: rows.slice(0, 50).map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/magazine/${a.slug}`, name: a.title })) }], body }));
}
