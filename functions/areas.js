// /areas — 전국 지역별 파티룸 안내 (시·도 → 동네)
import { pageCtx, areaCounts, countInRegion } from '../lib/page.js';
import { layout, breadcrumbs, hostCta } from '../lib/html.js';
import { regionUrl } from '../lib/db.js';
import { html, esc } from '../lib/util.js';
import { AREA_GUIDES, CITY_GUIDES } from '../lib/area-guides.js';
import { PAGE_IMG, ogImage } from '../lib/media.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site, regions } = p;
  const counts = await areaCounts(p.db);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '지역별 파티룸', href: '/areas' }], site);
  const cities = regions.rows.filter(r => !r.parent_id).map(r => regions.byId.get(r.id));
  const areasOf = (city) => { const out = []; const walk = r => { if (r.level === 'area') out.push(r); (r.children || []).forEach(c => walk(regions.byId.get(c.id) || c)); }; walk(city); return out; };
  let total = 0;
  const blocks = cities.map(c => {
    const areas = areasOf(c).filter(a => AREA_GUIDES[a.slug]);
    if (!areas.length) return '';
    total += areas.length;
    return `<section class="ag-city" id="${esc(c.slug)}">
      <div class="sec-h"><h2><a href="${regionUrl(regions, c)}">${esc(c.name)} 파티룸</a> <small>${areas.length}개 동네</small></h2></div>
      ${CITY_GUIDES[c.slug] ? `<p>${esc(CITY_GUIDES[c.slug])}</p>` : ''}
      <div class="ag-list">${areas.map(a => { const g = AREA_GUIDES[a.slug]; const n = countInRegion(regions, a, counts); return `<a class="ag-item" href="${regionUrl(regions, a)}"><b>${esc(a.name)} 파티룸</b>${n ? `<em>등록 ${n}곳</em>` : ''}<span>${esc(g.one)}</span><small>${esc(g.go[0])}</small></a>`; }).join('')}</div>
    </section>`;
  }).join('');
  const body = `<section class="sec sec-top"><div class="wrap">
    ${bc.html}
    <h1>지역별 파티룸 안내</h1>
    <p class="lead">서울·경기·인천과 부산·대구·대전·광주의 파티룸 동네 ${total}곳을 정리했어요. 동네마다 가는 길, 분위기, 잘 맞는 모임, 고를 때 확인할 것을 비교해 보고 오늘 비는 파티룸을 찾아보세요.</p>
    <div class="chips">${cities.filter(c => areasOf(c).some(a => AREA_GUIDES[a.slug])).map(c => `<a class="chip" href="#${esc(c.slug)}">${esc(c.name)}</a>`).join('')}</div>
    ${blocks}
    <p class="muted" style="margin-top:24px">찾는 동네가 없나요? <a href="/spaces">파티룸 찾기</a>에서 주소로 검색하거나, <a href="/community/wanted">파티룸 구해요</a>에 원하는 동네와 날짜를 올려 보세요.</p>
  </div></section>${hostCta(settings)}`;
  const items = cities.flatMap(c => areasOf(c).filter(a => AREA_GUIDES[a.slug]));
  return html(layout({
    settings, regions, region: p.region, site, nav: 'regions',
    title: `지역별 파티룸 안내 — 홍대·강남·건대·성수·부산 서면 등 ${total}곳 | ${settings.site_name}`,
    description: `홍대, 신촌, 강남역, 건대, 성수, 잠실, 수원, 분당, 부평, 부산 서면, 대구 동성로 등 전국 파티룸 동네 ${total}곳의 교통, 분위기, 잘 맞는 모임과 고르는 요령을 비교하세요.`,
    canonical: `${site}/areas`, og: { image: ogImage(site, PAGE_IMG.areas.img) },
    jsonld: [bc.ld, { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '지역별 파티룸 안내', url: `${site}/areas`, inLanguage: 'ko-KR', mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: `${a.name} 파티룸`, url: `${site}${regionUrl(regions, a)}` })) } }],
    body,
  }));
}
