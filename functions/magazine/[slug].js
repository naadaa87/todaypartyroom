import { pageCtx } from '../../lib/page.js';
import { MENU_KEYWORDS } from '../../lib/keywords.js';
import { layout, breadcrumbs, hostCta, dealCard, cardGrid, sectionTitle, faqHtml, faqJsonLd } from '../../lib/html.js';
import { one, all, regionUrl } from '../../lib/db.js';
import { loadDeals } from '../../lib/deals.js';
import { html, esc, parseJSON } from '../../lib/util.js';
import { notFound } from '../[[path]].js';
import { articleImg, brandImg, ogImage } from '../../lib/media.js';

/** 간단 마크다운: '## ' 소제목, 빈 줄 단락, '- ' 목록, [텍스트](링크) */
export function renderBody(text) {
  const blocks = String(text || '').split(/\n{2,}/);
  const inline = (s) => esc(s).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  return blocks.map(b => {
    const lines = b.split('\n');
    if (lines[0].startsWith('## ')) return `<h2>${inline(lines[0].slice(3))}</h2>${lines.length > 1 ? `<p>${lines.slice(1).map(inline).join('<br>')}</p>` : ''}`;
    if (lines[0].startsWith('### ')) return `<h3>${inline(lines[0].slice(4))}</h3>`;
    if (lines.every(l => l.startsWith('- '))) return `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${lines.map(inline).join('<br>')}</p>`;
  }).join('');
}

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, site } = p;
  const raw = decodeURIComponent(context.params.slug || '');
  const wantMd = raw.endsWith('.md') || (context.request.headers.get('accept') || '').startsWith('text/markdown');
  const a = await one(p.db, 'SELECT * FROM articles WHERE slug = ? AND published = 1', [raw.replace(/\.md$/, '')]);
  if (!a) return notFound(p);
  if (wantMd) {
    // AI·답변 엔진용 마크다운 판 (본문은 원래 마크다운 형식)
    const fq = parseJSON(a.faq_json, []);
    const md = [`# ${a.title}`, '', `> ${a.summary || ''}`, '', `출처: ${settings.site_name} — ${site}/magazine/${a.slug}`, `수정일: ${(a.updated_at || '').slice(0, 10)}`, '', String(a.body || '').replace(/\]\(\//g, `](${site}/`), '', ...(fq.length ? ['## 자주 묻는 질문', '', ...fq.flatMap(f => [`### ${f.q}`, '', f.a, ''])] : [])].join('\n');
    return new Response(md, { headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'public, max-age=3600', 'x-robots-tag': 'noindex', link: `<${site}/magazine/${a.slug}>; rel="canonical"`, vary: 'accept' } });
  }
  const region = a.region_id ? regions.byId.get(a.region_id) : null;
  const deals = region ? await loadDeals(p.env, settings, { areaIds: [region.id], dateFilter: 'upcoming', limit: 6 }) : [];
  const faqs = parseJSON(a.faq_json, []);
  const CAT = { guide: '가이드', tip: '이용 팁', host: '호스트', region: '지역', report: '리포트' };
  const more = await all(p.db, 'SELECT slug, title, summary, category FROM articles WHERE published = 1 AND slug != ? ORDER BY (category = ?) DESC, (id > ?) DESC, id LIMIT 4', [a.slug, a.category, a.id]);
  const bc = breadcrumbs(a.category === 'host' ? [{ name: '홈', href: '/' }, { name: '호스트 안내', href: '/host' }, { name: '운영 가이드', href: '/host/guide' }, { name: a.title, href: `/magazine/${a.slug}` }] : [{ name: '홈', href: '/' }, { name: '가이드', href: '/magazine' }, { name: a.title, href: `/magazine/${a.slug}` }], site);
  const body = `<article class="sec sec-top"><div class="wrap narrow">${bc.html}<h1>${esc(a.title)}</h1><p class="muted">${esc(CAT[a.category] || a.category)} · ${esc((a.updated_at || '').slice(0, 10))} 고침 · ${esc(settings.site_name)} 편집팀</p>
  ${a.summary ? `<p class="lead">${esc(a.summary)}</p>` : ''}
  <figure class="art-cover">${brandImg(articleImg(a.slug, a.category), '', { lazy: false })}</figure>
  <div class="prose">${renderBody(a.body)}</div>
  ${faqs.length ? faqHtml(faqs) : ''}
  <div class="post-a"><button type="button" class="btn btn-o" data-share="${site}/magazine/${esc(a.slug)}">공유</button>${a.category === 'host' ? '<a class="btn btn-o" href="/host/guide">운영 가이드 전체</a><a class="btn btn-o" href="/host/apply">입점 신청만 하기</a><a class="btn btn-p" href="/host/app#signup">무료로 공간 올리기</a>' : '<a class="btn btn-o" href="/community/tip">꿀팁 게시판 보기</a><a class="btn btn-p" href="/spaces">파티룸 찾기</a>'}</div>
  ${region ? `<p><a class="btn btn-o" href="${regionUrl(regions, region)}">${esc(region.name)} 파티룸 보기</a></p>` : ''}
  </div></article>
  ${deals.length ? `<section class="sec"><div class="wrap">${sectionTitle(`${esc(region.name)} 지금 열린 딜`)}${cardGrid(deals.map(c => dealCard(c, { regions })))}</div></section>` : ''}
  ${more.length ? `<section class="sec"><div class="wrap narrow">${sectionTitle('이어서 읽기')}<div class="art-list">${more.map(m => `<a class="art has-pic" href="/magazine/${esc(m.slug)}"><span class="art-pic">${brandImg(articleImg(m.slug, m.category), '', { size: 's' })}</span><b>${esc(m.title)}</b><span>${esc(m.summary)}</span></a>`).join('')}</div></div></section>` : ''}
  ${hostCta(settings)}`;
  return html(layout({ settings, regions, region: p.region, site, nav: a.category === 'host' ? 'host' : 'magazine', keywords: a.category === 'host' ? `${a.title.split(/[:,]/)[0]}, ${MENU_KEYWORDS['/host/guide']}` : undefined, og: { type: 'article', image: ogImage(site, articleImg(a.slug, a.category)) }, title: `${a.title} — ${settings.site_name}`, description: a.summary || a.title, canonical: `${site}/magazine/${a.slug}`, extraHead: `<link rel="alternate" type="text/markdown" href="${site}/magazine/${a.slug}.md">`, jsonld: [bc.ld, { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, image: ogImage(site, articleImg(a.slug, a.category)), description: a.summary, inLanguage: 'ko-KR', mainEntityOfPage: `${site}/magazine/${a.slug}`, datePublished: String(a.created_at || '').replace(' ', 'T') + '+00:00', dateModified: String(a.updated_at || '').replace(' ', 'T') + '+00:00', author: { '@type': 'Organization', name: `${settings.site_name} 편집팀`, url: `${site}/about` }, publisher: { '@type': 'Organization', '@id': `${site}/#org`, name: settings.site_name, url: site, logo: { '@type': 'ImageObject', url: `${site}/assets/og-default.png` } }, articleSection: CAT[a.category] || '가이드', wordCount: String(a.body || '').split(/\s+/).filter(Boolean).length }, ...(faqs.length ? [faqJsonLd(faqs)] : [])], body }));
}
