// 루트 캐치올: 지역 허브(/seoul/mapo/hongdae), sitemap.xml, 404
import { pageCtx, areaCounts, countInRegion, liveSpaces, LIVE_SQL, LIVE_ANY_SQL, DINING_SQL, LIVE_PARAMS } from '../lib/page.js';
import { loadDeals, tick } from '../lib/deals.js';
import { layout, dealCard, cardGrid, emptyState, sectionTitle, themeChips, hostCta, spaceCard, breadcrumbs, dateTabs, faqHtml, faqJsonLd } from '../lib/html.js';
import { findRegionByPath, descendantAreaIds, regionUrl, regionPath, all } from '../lib/db.js';
import { html, esc, won, parseJSON, todayStr, redirect } from '../lib/util.js';
import { diningCard } from '../lib/venues.js';
import { loadCombos, comboUrl, themeKw, shortRegion, THEME_GUIDES, themeGuideHtml, themeFaq, compareTable, answerBox, answerText, FACILITIES, COMBO_MIN } from '../lib/landing.js';
import { themeImg, ogImage } from '../lib/media.js';
import { onRequestGet as home } from './index.js';
import { listSummary } from '../lib/seo.js';
import { CAPACITIES } from './spaces.js';
import { BOARD_ORDER } from '../lib/community.js';
import { GAMES, TOOLS } from '../lib/play-data.js';
import { AREA_GUIDES, CITY_GUIDES, regionGuided, guideSection, guidedAreaList, guideFaq } from '../lib/area-guides.js';

export async function onRequestGet(context) {
  const parts = (context.params.path || []).filter(Boolean);
  if (!parts.length) return home(context);
  const first = parts[0] || '';
  if (parts.length === 1 && /^sitemap(-[a-z]+)?\.xml$/.test(first)) return sitemap(context, first);
  // 정적 파일이면 Pages 자산으로 넘김
  if (/\.[a-z0-9]{2,5}$/i.test(parts[parts.length - 1] || '')) {
    const r = await context.next();
    if (r.status !== 404) return r;
  }
  const p = await pageCtx(context);
  // 색인 알림(IndexNow) 소유 확인 파일: /{key}.txt
  if (parts.length === 1 && p.settings.indexnow_key && first === `${p.settings.indexnow_key}.txt`) return new Response(p.settings.indexnow_key, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  // 지역 + 모임: /seoul/birthday, /seoul/seodaemun/sinchon/game
  const lastTheme = parts.length >= 2 && parts.length <= 4 ? p.themes.find(t => t.slug === parts[parts.length - 1]) : null;
  if (lastTheme) { const r = findRegionByPath(p.regions, parts.slice(0, -1)); if (r) return regionTheme(p, r, lastTheme); }
  const region = findRegionByPath(p.regions, parts);
  if (!region || parts.length > 3) return notFound(p);
  return regionHub(p, region);
}

export function notFound(p) {
  const body = `<section class="sec"><div class="wrap"><div class="empty"><h1>페이지를 찾을 수 없어요</h1><p>주소가 바뀌었거나 종료된 페이지입니다.</p><div class="hero-ctl"><a class="btn btn-p" href="/spaces">파티룸 찾기</a><a class="btn btn-o" href="/deals/today">오늘 특가 보기</a><a class="btn btn-o" href="/community">커뮤니티</a></div></div></div></section>`;
  return html(layout({ settings: p.settings, regions: p.regions, region: p.region, site: p.site, title: '페이지를 찾을 수 없어요 — ' + p.settings.site_name, noindex: true, body }), 404);
}

/** 지역 + 모임 화면. 등록 공간이 충분한 조합만 열고, 아니면 지역 화면으로 보낸다. */
async function regionTheme(p, region, theme) {
  const { settings, regions, site } = p;
  const base = regionUrl(regions, region);
  const [combos, spaces, deals] = await Promise.all([
    loadCombos(p.db, regions),
    liveSpaces(p.db, { areaIds: descendantAreaIds(regions, region), themeId: theme.id, sort: 'popular', limit: 100 }),
    loadDeals(p.env, settings, { areaIds: descendantAreaIds(regions, region), themeId: theme.id, dateFilter: 'upcoming', limit: 8 }),
  ]);
  if (!combos.some(c => c.region.id === region.id && c.themeId === theme.id)) return redirect(base);
  const kw = themeKw(theme), path = regionPath(regions, region);
  const rn = shortRegion(region), label = `${rn} ${kw}`, url = comboUrl(regions, region, theme);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, ...path.map(r => ({ name: r.name, href: regionUrl(regions, r) })), { name: kw, href: url }], site);
  const guide = region.level === 'area' ? AREA_GUIDES[region.slug] : null;
  const areaN = new Map(); for (const s of spaces) if (s.region_name) areaN.set(s.region_name, (areaN.get(s.region_name) || 0) + 1);
  const areas = [...areaN].sort((a, b) => b[1] - a[1]);
  const big = [...spaces].sort((a, b) => b.capacity_max - a.capacity_max).slice(0, 3);
  const faqs = [
    { q: `${label} 장소로 쓸 파티룸은 어디에 있나요?`, a: `${areas.length > 1 ? `${areas.slice(0, 8).map(([n, c]) => `${n} ${c}곳`).join(', ')}이 있어요. ` : ''}${spaces.slice(0, 5).map(s => s.name).join(', ')}${spaces.length > 5 ? ' 등' : ''} ${spaces.length}곳을 비교할 수 있어요.` },
    { q: `${label} 파티룸 요금은 얼마인가요?`, a: answerText(label, spaces) },
    { q: `${rn}에서 인원이 많은 ${kw} 모임은 어디가 좋나요?`, a: `최대 인원으로 보면 ${big.map(s => `${s.name}(최대 ${s.capacity_max}명)`).join(', ')} 순으로 넓어요. 최대 인원은 들어갈 수 있는 한도이니, 앉을 자리 수는 호스트에게 한 번 더 확인하세요.` },
    ...themeFaq(theme),
  ];
  const sameRegion = combos.filter(c => c.region.id === region.id && c.themeId !== theme.id);
  const sameTheme = combos.filter(c => c.themeId === theme.id && c.region.id !== region.id);
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <h1>${esc(label)} 파티룸 <em>${spaces.length}곳</em></h1>
  <p class="lead">${esc((THEME_GUIDES[theme.slug] || {}).desc || theme.description || '')}</p>
  ${answerBox(label, spaces)}
  <div class="chips"><a class="chip" href="${base}">${esc(region.name)} 전체</a>${sameRegion.map(c => { const t = p.themes.find(x => x.id === c.themeId); return `<a class="chip" href="${comboUrl(regions, region, t)}">${esc(themeKw(t))}<b>${c.n}</b></a>`; }).join('')}</div>
  ${deals.length ? `${sectionTitle('지금 할인 중인 곳')}${cardGrid(deals.map(c => dealCard(c, { regions })))}` : ''}
  ${sectionTitle(`${esc(label)} 파티룸 전체`)}
  ${cardGrid(spaces.map(s => spaceCard(s, s.min_price)), '')}
  ${compareTable(`${label} 파티룸`, spaces, 20)}
</div></section>
${themeGuideHtml(theme, label)}
${guide ? guideSection(region, guide) : ''}
${sameTheme.length ? `<section class="sec"><div class="wrap">${sectionTitle(`다른 지역의 ${esc(kw)} 파티룸`)}<div class="chips">${sameTheme.map(c => `<a class="chip" href="${comboUrl(regions, c.region, theme)}">${esc(c.region.name)}<b>${c.n}</b></a>`).join('')}<a class="chip" href="/theme/${theme.slug}">전국</a></div></div></section>` : ''}
<section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>
${hostCta(settings)}`;
  const pr = spaces.map(s => s.min_price).filter(Boolean);
  return html(layout({
    settings, regions, region, site, nav: 'regions',
    title: `${label} 파티룸 ${spaces.length}곳 — 요금·인원 비교 | ${settings.site_name}`,
    description: `${label} 장소로 쓰기 좋은 파티룸 ${spaces.length}곳을 비교하세요. ${pr.length ? `평일 ${won(Math.min(...pr))}부터, ` : ''}최대 ${big[0].capacity_max}명까지. ${areas.length > 1 ? `${areas.slice(0, 4).map(a => a[0]).join('·')} 등 동네별 ` : ''}요금표와 고르는 기준, 준비물까지 정리했어요.`,
    keywords: `${label} 파티룸, ${label} 장소, ${rn} 파티룸, ${kw} 파티룸, ${rn} ${kw} 장소 추천, ${rn} 모임 장소`,
    canonical: `${site}${url}`, og: { image: ogImage(site, themeImg(theme.slug)) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'ItemList', name: `${label} 파티룸`, numberOfItems: spaces.length, itemListElement: spaces.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/space/${s.slug}`, name: s.name })) }],
    body, extraHead: `<meta name="tpr-region" content="${region.id}">`,
  }));
}

async function regionHub(p, region) {
  const { settings, regions, themes, site } = p;
  await tick(p.env);
  const d = p.url.searchParams.get('d') || 'today';
  const areaIds = descendantAreaIds(regions, region);
  const path = regionPath(regions, region);
  const url = regionUrl(regions, region);
  const [dining, counts, combosAll, today, tomorrow, week, spaces] = await Promise.all([
    liveSpaces(p.db, { dining: true, areaIds, sort: 'popular', limit: 12 }),
    areaCounts(p.db), loadCombos(p.db, regions),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'today', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'] }),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'tomorrow', types: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH'] }),
    loadDeals(p.env, settings, { areaIds, dateFilter: 'upcoming', includeScheduled: true }),
    liveSpaces(p.db, { areaIds, limit: 100 }),
  ]);
  const live = countInRegion(regions, region, counts);
  const combos = combosAll.filter(c => c.region.id === region.id);
  const list = d === 'tomorrow' ? tomorrow : d === 'week' ? week : today;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, ...path.map(r => ({ name: r.name, href: regionUrl(regions, r) }))], site);
  const prices = spaces.map(s => s.min_price).filter(Boolean);
  const minP = prices.length ? Math.min(...prices) : 0, maxP = prices.length ? Math.max(...prices) : 0;
  const children = (region.children || []).filter(r => true);
  const siblings = region.parent_id ? (regions.byId.get(region.parent_id).children || []).filter(r => r.id !== region.id) : [];
  const customFaq = parseJSON(region.faq_json, []);
  const guide = region.level === 'area' ? AREA_GUIDES[region.slug] : null;
  const cityIntro = !region.parent_id ? CITY_GUIDES[region.slug] : '';
  const guided = regionGuided(regions, region);
  const label = region.level === 'area' || !region.parent_id ? region.name : `${path[0].name} ${shortRegion(region)}`;
  const faqs = [
    ...customFaq,
    ...guideFaq(region.name, guide),
    { q: `${region.name} 파티룸, 오늘 바로 예약할 수 있나요?`, a: today.length ? `네. 지금 기준 ${region.name}에서 오늘 비어 있는 파티룸은 ${today.length}곳이며, 당일 할인가로 예약할 수 있습니다. 예약은 각 공간이 정한 채널(예약 링크·전화·카카오톡)이나 예약 신청으로 연결됩니다.` : live ? `지금은 오늘 비어 있는 곳이 없고, 내일 비는 곳은 ${tomorrow.length}곳입니다. 빈방 알림을 걸어 두면 특가가 열릴 때 알려 드립니다.` : `${region.name}에는 아직 등록된 공간이 없어요. '파티룸 구해요' 게시판에 날짜·인원·예산을 올리면 호스트가 직접 제안할 수 있고, 가까운 지역의 오늘 특가도 함께 볼 수 있어요.` },
    ...(prices.length ? [{ q: `${region.name} 파티룸 가격은 보통 얼마인가요?`, a: `등록된 ${spaces.length}곳의 평일 최저 요금 기준 ${won(minP)}부터 ${won(maxP)}까지입니다. 주말·공휴일은 요금이 다르며, 비는 날에는 정가 대비 할인가가 표시됩니다.` }] : []),
    { q: '당일예약할인과 전날예약할인은 무엇인가요?', a: '호스트가 비어 있다고 표시한 시간대가 당일(오늘) 또는 전날(내일)이 되면 호스트가 미리 정한 할인율이 자동으로 적용되는 특가입니다. 종료 시각과 남은 수량이 함께 표시됩니다.' },
  ];
  // 등록 공간이 적어도 지역 안내가 있으면 색인 (안내 없는 빈 지역만 noindex)
  const noindex = live < settings.index_min_spaces && !guided;
  const lead = guide ? guide.intro : cityIntro || region.description || (live ? `${region.name} 파티룸 ${live}곳 중 오늘 ${today.length}곳, 내일 ${tomorrow.length}곳이 비어 있어요. 정가 대비 할인가, 인원·시간대별로 바로 비교하고 예약하세요.` : `${region.name}의 동네별 특징과 교통을 비교하고, 가까운 지역의 파티룸과 오늘 특가를 함께 보세요.`);
  const childChips = children.length ? `<div class="chips">${children.map(c => `<a class="chip" href="${regionUrl(regions, regions.byId.get(c.id))}">${esc(c.name)}${countInRegion(regions, regions.byId.get(c.id), counts) ? `<b>${countInRegion(regions, regions.byId.get(c.id), counts)}</b>` : ''}</a>`).join('')}</div>` : '';
  const dealBlock = `${dateTabs(d, url)}
  <div class="filters" data-filter-bar>
    <select data-f="cap"><option value="">인원</option><option value="4">4명 이상</option><option value="8">8명 이상</option><option value="12">12명 이상</option><option value="20">20명 이상</option></select>
    <select data-f="type"><option value="">딜 유형</option><option value="today">당일</option><option value="tomorrow">전날</option><option value="time">타임딜</option><option value="hot">핫딜</option><option value="flash">반짝</option><option value="event">이벤트</option></select>
    <select data-f="sort"><option value="">종료 임박순</option><option value="rate">할인율순</option><option value="price">낮은 가격순</option></select>
  </div>
  ${cardGrid(list.map(c => dealCard(c, { regions })), emptyState(d === 'today' ? (tomorrow.length ? `오늘은 비는 곳이 없어요. 내일 비는 곳 ${tomorrow.length}곳이 있어요.` : `${region.name}에 오늘 비는 곳이 없어요.`) : d === 'tomorrow' ? '내일 비는 곳이 아직 없어요.' : '이번 주 예정된 특가가 아직 없어요.', d === 'today' && tomorrow.length ? '내일 비는 곳 보기' : '', `${url}?d=tomorrow`))}`;
  const noSpace = `<div class="ag-empty"><p><b>${esc(region.name)}에는 아직 등록된 파티룸이 없어요.</b> 날짜·인원·예산을 올려 두면 호스트가 직접 제안할 수 있어요.</p><div class="hero-ctl"><a class="btn btn-p" href="/community/wanted">파티룸 구해요에 올리기</a><a class="btn btn-o" href="/deals/today">전국 오늘 특가</a><a class="btn btn-o" href="/host">이 동네 파티룸 등록하기</a></div></div>`;
  const h1 = today.length ? `${esc(label)} 파티룸 오늘 비는 곳 <em>${today.length}곳</em>` : live ? `${esc(label)} 파티룸 <em>${live}곳</em> 모아보기` : `${esc(label)} 파티룸`;
  const body = `
<section class="sec sec-top"><div class="wrap">
  ${bc.html}
  <h1>${h1}</h1>
  <p class="lead">${esc(lead)}</p>
  ${answerBox(label, spaces)}
  ${childChips}
  ${live ? dealBlock : noSpace}
</div></section>
${live ? `<section class="sec"><div class="wrap">
  ${sectionTitle(`${esc(region.name)} 전체 파티룸 <small>${spaces.length}곳</small>`)}
  ${cardGrid(spaces.map(s => spaceCard(s, s.min_price)), '')}
  ${compareTable(`${label} 파티룸`, spaces, 20)}
</div></section>` : ''}
${guide ? guideSection(region, guide) : guidedAreaList(regions, region, counts)}
${combos.length ? `<section class="sec"><div class="wrap">${sectionTitle(`${esc(region.name)}에서 모임별로 찾기`)}<div class="chips">${combos.map(c => { const t = themes.find(x => x.id === c.themeId); return `<a class="chip" href="${comboUrl(regions, region, t)}">${esc(shortRegion(region))} ${esc(themeKw(t))} 파티룸<b>${c.n}</b></a>`; }).join('')}</div></div></section>` : ''}
<section class="sec"><div class="wrap">${sectionTitle(`${esc(region.name)} 단체 모임 식당·카페`)}${dining.length ? cardGrid(dining.map(x => diningCard(x)), '') : ''}<p class="muted">식당·카페·주점에서 모이고 싶다면 <a href="/dining#ask">한 번에 문의</a>를 남겨 보세요. ${esc(region.name)} 근처에서 자리가 되는 곳이 먼저 제안해요.</p></div></section>
<section class="sec"><div class="wrap">${sectionTitle('용도별로 찾기')}${themeChips(themes, `/theme/`)}${sectionTitle('시설로 찾기')}<div class="chips">${FACILITIES.map(f => `<a class="chip" href="/with/${f.slug}">${esc(f.name)}</a>`).join('')}</div>${sectionTitle('인원으로 찾기')}<div class="chips">${CAPACITIES.map(n => `<a class="chip" href="/capacity/${n}">${n}인 파티룸</a>`).join('')}</div></div></section>
${siblings.length ? `<section class="sec"><div class="wrap">${sectionTitle('주변 지역')}<div class="chips">${siblings.slice(0, 10).map(c => `<a class="chip" href="${regionUrl(regions, regions.byId.get(c.id))}">${esc(c.name)}${countInRegion(regions, regions.byId.get(c.id), counts) ? `<b>${countInRegion(regions, regions.byId.get(c.id), counts)}</b>` : ''}</a>`).join('')}</div><p class="muted"><a href="/areas">전국 지역별 파티룸 안내 보기 →</a></p></div></section>` : ''}
<section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>
${hostCta(settings)}`;

  const title = today.length ? `${label} 파티룸 오늘 비는 곳 ${today.length}곳 | 당일·전날 할인 — ${settings.site_name}` : live ? `${label} 파티룸 ${live}곳 모아보기 | 가격·인원 비교 — ${settings.site_name}` : guide ? `${label} 파티룸 찾기 — 교통·분위기·모임별 안내 | ${settings.site_name}` : `${label} 파티룸 — 동네별 특징·교통 비교 | ${settings.site_name}`;
  const description = today.length ? `${label} 파티룸 ${live}곳 중 오늘 ${today.length}곳, 내일 ${tomorrow.length}곳이 비어 있어요. 정가 대비 할인가, 인원·시간대별로 바로 비교하고 예약하세요.` : live ? `${label} 파티룸 ${live}곳의 요금·인원·시간대를 한눈에 비교하세요. ${guide ? guide.one + '. ' : ''}비는 날 할인 알림도 받을 수 있어요.` : guide ? `${label} 파티룸 안내: ${guide.one}. ${guide.go[0]}. ${guide.good.slice(0, 3).join('·')}에 잘 맞는 동네예요. 고를 때 확인할 것과 자주 묻는 질문까지.` : `${label} 파티룸을 동네별로 비교하세요. 각 동네의 분위기와 가는 길, 잘 맞는 모임을 정리했어요.`;
  return html(layout({
    settings, regions, region, site, nav: 'regions', title, description, canonical: `${site}${url}`, noindex,
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${region.name} 파티룸`, url: `${site}${url}`, description, inLanguage: 'ko-KR', about: { '@type': 'Place', name: region.name, address: { '@type': 'PostalAddress', addressCountry: 'KR', addressRegion: path[0].name } }, isPartOf: { '@type': 'WebSite', name: settings.site_name, url: site } }, spaces.length && { '@context': 'https://schema.org', '@type': 'ItemList', name: `${region.name} 파티룸`, itemListElement: spaces.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/space/${s.slug}`, name: s.name })) }],
    body: body, extraHead: `<meta name="tpr-region" content="${region.id}">`,
  }));
}

async function sitemap(context, name) {
  const p = await pageCtx(context);
  const { site, regions } = p;
  const xmlHead = `<?xml version="1.0" encoding="UTF-8"?>`;
  const xml = (body) => new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=600' } });
  const today = todayStr();
  if (name === 'sitemap.xml') {
    const names = ['regions', 'spaces', 'themes', 'deals', 'magazine', 'community', 'play', 'pages'];
    const [sp, ar] = await Promise.all([all(p.db, 'SELECT MAX(updated_at) AS u FROM spaces'), all(p.db, 'SELECT MAX(updated_at) AS u FROM articles WHERE published = 1')]);
    const day = (r) => String((r[0] && r[0].u) || today).slice(0, 10);
    const mod = { spaces: day(sp), regions: day(sp), themes: day(sp), magazine: day(ar), deals: today, community: today };
    return xml(`${xmlHead}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${names.map(n => `<sitemap><loc>${site}/sitemap-${n}.xml</loc>${mod[n] ? `<lastmod>${mod[n]}</lastmod>` : ''}</sitemap>`).join('')}</sitemapindex>`);
  }
  let urls = [];
  const counts = await areaCounts(p.db);
  if (name === 'sitemap-regions.xml') {
    urls = regions.rows.filter(r => r.indexable !== 0 && (countInRegion(regions, regions.byId.get(r.id), counts) >= p.settings.index_min_spaces || regionGuided(regions, regions.byId.get(r.id)))).map(r => ({ loc: site + regionUrl(regions, regions.byId.get(r.id)), freq: 'hourly', pri: r.level === 'area' ? '0.9' : '0.7' }));
    urls.push(...(await loadCombos(p.db, regions)).map(c => ({ loc: site + comboUrl(regions, c.region, p.themes.find(t => t.id === c.themeId)), freq: 'daily', pri: '0.7' })));
    urls.unshift({ loc: site + '/', freq: 'hourly', pri: '1.0' });
  } else if (name === 'sitemap-spaces.xml') {
    const rows = await all(p.db, `SELECT slug, name, photos_json, updated_at FROM spaces s WHERE ${LIVE_ANY_SQL} AND s.host_id != 9001`, LIVE_PARAMS());
    urls = rows.map(r => ({ loc: `${site}/space/${r.slug}`, lastmod: (r.updated_at || '').slice(0, 10), freq: 'daily', pri: '0.8', imgs: parseJSON(r.photos_json, []).map(x => String(x).replace('#keep', '')).filter(x => x && !x.endsWith('.svg')).slice(0, 10).map(x => x.startsWith('http') ? x : site + x) }));
  } else if (name === 'sitemap-themes.xml') {
    urls = p.themes.map(t => ({ loc: `${site}/theme/${t.slug}`, freq: 'daily', pri: '0.6' }));
    urls.push(...FACILITIES.map(f => ({ loc: `${site}/with/${f.slug}`, freq: 'daily', pri: '0.7', am: f.am })).filter(u => u.am || !u.loc.endsWith('/large')));
    if ((await liveSpaces(p.db, { minCap: 20, limit: 5 })).length >= 3) urls.push({ loc: `${site}/with/large`, freq: 'daily', pri: '0.8' });
    const amN = await all(p.db, `SELECT amenities_json FROM spaces s WHERE ${LIVE_SQL}`, LIVE_PARAMS());
    urls = urls.filter(u => !u.am || amN.filter(r => parseJSON(r.amenities_json, []).includes(u.am)).length >= 3);
  } else if (name === 'sitemap-deals.xml') {
    urls = ['today', 'tomorrow', 'time', 'hot', 'flash'].map(t => ({ loc: `${site}/deals/${t}`, freq: 'hourly', pri: '0.8' }));
    urls.push({ loc: `${site}/events`, freq: 'daily', pri: '0.6' });
    const rows = await all(p.db, `SELECT d.id, s.slug FROM deals d JOIN spaces s ON s.id = d.space_id WHERE d.status != 'ENDED' AND d.origin = 'MANUAL' AND s.host_id != 9001`);
    urls.push(...rows.map(r => ({ loc: `${site}/space/${r.slug}/deal/${r.id}`, freq: 'hourly', pri: '0.5' })));
  } else if (name === 'sitemap-magazine.xml') {
    const rows = await all(p.db, `SELECT slug, updated_at FROM articles WHERE published = 1`);
    urls = [{ loc: `${site}/magazine`, freq: 'weekly', pri: '0.6' }, ...rows.map(r => ({ loc: `${site}/magazine/${r.slug}`, lastmod: (r.updated_at || '').slice(0, 10), freq: 'monthly', pri: '0.7' }))];
  } else if (name === 'sitemap-community.xml') {
    const rows = await all(p.db, `SELECT id, updated_at, created_at FROM posts WHERE status = 'ok' ORDER BY id DESC LIMIT 5000`);
    // 글이 없는 게시판은 페이지에 noindex 가 붙으므로 사이트맵에서도 뺀다 (제출한 주소에 noindex 가 섞이지 않게)
    const boardCounts = new Map((await all(p.db, `SELECT board, COUNT(*) AS n FROM posts WHERE status = 'ok' GROUP BY board`)).map(r => [r.board, r.n]));
    urls = [{ loc: `${site}/community`, freq: 'hourly', pri: '0.7' }, ...BOARD_ORDER.filter(b => boardCounts.get(b) > 0).map(b => ({ loc: `${site}/community/${b}`, freq: 'hourly', pri: '0.6' })), ...rows.map(r => ({ loc: `${site}/community/post/${r.id}`, lastmod: String(r.updated_at || r.created_at || '').slice(0, 10), freq: 'weekly', pri: '0.5' }))];
  } else if (name === 'sitemap-play.xml') {
    urls = [['/games', 'weekly', '0.8'], ['/play', 'weekly', '0.8'], ['/room', 'monthly', '0.7'], ['/live', 'monthly', '0.7'], ['/prep', 'weekly', '0.7'], ['/planner', 'monthly', '0.7'], ['/invite', 'monthly', '0.7'], ['/together', 'daily', '0.7']].map(([u, freq, pri]) => ({ loc: site + u, freq, pri }));
    urls.push(...GAMES.map(g => ({ loc: `${site}/games/${g.slug}`, freq: 'monthly', pri: '0.7' })), ...TOOLS.map(t => ({ loc: `${site}/play/${t.slug}`, freq: 'monthly', pri: '0.6' })));
  } else if (name === 'sitemap-pages.xml') {
    urls = [['/spaces', 'daily', '0.9'], ['/price', 'daily', '0.8'], ['/dining', 'daily', '0.8'], ['/host/dining', 'monthly', '0.6'], ['/areas', 'weekly', '0.8'], ['/qna', 'weekly', '0.7'], ['/glossary', 'monthly', '0.6'], ['/en', 'monthly', '0.6'], ['/ranking', 'daily', '0.5'], ['/faq', 'monthly', '0.6'], ['/about', 'monthly', '0.5'], ['/host', 'monthly', '0.7'], ['/host/apply', 'monthly', '0.7'], ['/host/guide', 'weekly', '0.7'], ['/partners', 'monthly', '0.5'], ['/for-ai', 'weekly', '0.6'], ['/help', 'monthly', '0.3'], ['/contact', 'monthly', '0.3']].map(([u, freq, pri]) => ({ loc: site + u, freq, pri }));
    // 공간이 기준보다 적은 인원별 페이지는 noindex 이므로 사이트맵에서 뺀다
    const capOk = await Promise.all(CAPACITIES.map(async n => (await liveSpaces(p.db, { people: n, sort: 'popular', limit: 120 })).length >= p.settings.index_min_spaces));
    const vt = await all(p.db, `SELECT DISTINCT s.venue_type AS v FROM spaces s WHERE ${DINING_SQL}`, LIVE_PARAMS());
    urls.push(...vt.map(x => ({ loc: `${site}/dining/${x.v}`, freq: 'daily', pri: '0.7' })));
    urls.push(...CAPACITIES.filter((n, i) => capOk[i]).map(n => ({ loc: `${site}/capacity/${n}`, freq: 'daily', pri: '0.7' })));
  } else return new Response('not found', { status: 404 });
  return xml(`${xmlHead}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${urls.some(u => u.imgs && u.imgs.length) ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : ''}>${urls.map(u => `<url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.freq}</changefreq><priority>${u.pri}</priority>${(u.imgs || []).map(i => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join('')}</url>`).join('')}</urlset>`);
}


/** 사이트맵에 있는 모든 주소 (IndexNow 전체 알림용, 내부 호출) */
export async function allSitemapUrls(context, site) {
  const names = ['regions', 'spaces', 'themes', 'deals', 'magazine', 'community', 'play', 'pages'];
  const out = [];
  for (const n of names) {
    const ctx = { ...context, request: new Request(`${site}/sitemap-${n}.xml`) };
    const res = await sitemap(ctx, `sitemap-${n}.xml`);
    const xml = await res.text();
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) out.push(m[1]);
  }
  return [...new Set(out)];
}
