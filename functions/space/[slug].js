// 공간 상세: /space/{slug}
import { isDining, venueName, VENUES, groupOf, perPerson, diningPrice, diningFacts, diningFaq, PURPOSES, NEEDS } from '../../lib/venues.js';
import { icon, amenIcon, photoList, photoGroups, describe, priceTable, outLinks, linkCards, postCards } from '../../lib/space-view.js';
import { ASSET_V } from '../../lib/asset-version.js';
import { liveSpaces } from '../../lib/page.js';
import { isSampleSpace } from '../../lib/seo.js';
import { pageCtx, LIVE_ANY_SQL as LIVE_SQL, LIVE_PARAMS } from '../../lib/page.js';
import { loadDeals, tick, TYPE_LABEL, TYPE_LONG, slotBasePrice } from '../../lib/deals.js';
import { layout, faqHtml, faqJsonLd, dealCard, cardGrid, sectionTitle, breadcrumbs, badge, priceBlock, countdown, photosOf, amenitiesOf, slotLabel, rail, rowHead, spaceCard } from '../../lib/html.js';
import { one, all, regionUrl, regionPath, run } from '../../lib/db.js';
import { currentHost } from '../../lib/auth.js';
import { html, esc, won, todayStr, nowStr, addDays, dateLabel, parseJSON } from '../../lib/util.js';
import { notFound } from '../[[path]].js';
import { spaceFacts, spaceFaq, priceRange } from '../../lib/seo.js';
import { userChip, renderText } from '../../lib/community.js';
import { getVacancyMap, getAutomationMap, effStatus } from '../../lib/availability.js';

/** 규칙·환불: 줄마다 목록으로 */
const ruleHtml = (t) => `<ul class="rl">${String(t).split('\n').map(x => x.replace(/^[\s·•\-*※]+/, '').trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, site } = p;
  const slug = decodeURIComponent(context.params.slug || '');
  const s = await one(p.db, `SELECT s.*, r.name AS region_name FROM spaces s LEFT JOIN regions r ON r.id = s.region_id WHERE s.slug = ?`, [slug]);
  if (!s) return notFound(p);
  const today = todayStr();
  const live = s.status === 'approved';
  let preview = false;
  if (!live) {
    const host = await currentHost(context);
    if (!host || host.id !== s.host_id) return notFound(p);
    preview = true;
  }
  await tick(p.env);
  context.waitUntil?.(run(p.db, 'UPDATE spaces SET views = views + 1 WHERE id = ?', [s.id]));
  const region = s.region_id ? regions.byId.get(s.region_id) : null;
  const [slots, deals, themes, hostRow, otherSpaces, vac] = await Promise.all([
    all(p.db, 'SELECT * FROM slots WHERE space_id = ? AND active = 1 ORDER BY sort, id', [s.id]),
    live ? loadDeals(p.env, settings, { spaceIds: [s.id], dateFilter: 'all', includeScheduled: true }) : [],
    all(p.db, 'SELECT t.* FROM themes t JOIN space_themes st ON st.theme_id = t.id WHERE st.space_id = ? ORDER BY t.sort', [s.id]),
    one(p.db, 'SELECT id, name FROM hosts WHERE id = ?', [s.host_id]),
    all(p.db, `SELECT s.*, r.name AS region_name FROM spaces s LEFT JOIN regions r ON r.id = s.region_id WHERE s.host_id = ? AND s.id != ? AND ${LIVE_SQL} LIMIT 6`, [s.host_id, s.id, ...LIVE_PARAMS()]),
    getVacancyMap(p.db, [s.id], today, addDays(today, 1)),
  ]);
  const nearby = region ? (await loadDeals(p.env, settings, { areaIds: [region.id], dateFilter: 'upcoming', limit: 7 })).filter(c => c.space.id !== s.id).slice(0, 6) : [];
  const photos = photosOf(s).map(x => String(x).replace('#keep', ''));
  const [reviews, rstat, inquiries, wishN, rdist, stories, around] = await Promise.all([
    all(p.db, `SELECT rv.id, rv.rating, rv.body, rv.photos_json, rv.link_url, rv.reply, rv.created_at, u.nickname, u.avatar, u.exp FROM reviews rv LEFT JOIN users u ON u.id = rv.user_id WHERE rv.space_id = ? AND rv.status = 'visible' ORDER BY rv.id DESC LIMIT 30`, [s.id]),
    one(p.db, `SELECT COUNT(*) AS n, ROUND(AVG(rating), 1) AS avg FROM reviews WHERE space_id = ? AND status = 'visible' AND rating > 0`, [s.id]),
    all(p.db, `SELECT q.id, q.body, q.secret, q.answer, q.answered_at, q.created_at, q.user_id, u.nickname, u.avatar, u.exp FROM inquiries q JOIN users u ON u.id = q.user_id WHERE q.space_id = ? AND q.status = 'ok' ORDER BY q.id DESC LIMIT 20`, [s.id]),
    one(p.db, 'SELECT COUNT(*) AS n FROM wishlist WHERE space_id = ?', [s.id]),
    all(p.db, `SELECT rating, COUNT(*) AS n FROM reviews WHERE space_id = ? AND status = 'visible' AND rating > 0 GROUP BY rating`, [s.id]),
    all(p.db, `SELECT id, title, body, created_at FROM posts WHERE space_id = ? AND status = 'ok' ORDER BY id DESC LIMIT 4`, [s.id]),
    region ? liveSpaces(p.db, { areaIds: (region.level === 'area' && regions.byId.get(region.parent_id)?.children?.length ? regions.byId.get(region.parent_id).children.map(x => x.id) : [region.id]), dining: isDining(s.venue_type), limit: 9 }) : [],
  ]);
  const dayPriced = slots.some(sl => (sl.price_fri && sl.price_fri !== sl.price_weekday) || (sl.price_sun && sl.price_sun !== sl.price_weekend));
  const selected = p.url.searchParams.get('deal');
  const path = region ? regionPath(regions, region) : [];
  const bc = breadcrumbs([{ name: '홈', href: '/' }, ...path.map(r => ({ name: r.name, href: regionUrl(regions, r) })), { name: s.name, href: `/space/${s.slug}` }], site);

  // 오늘·내일 슬롯 칩
  const targetByKey = new Map();
  for (const c of deals) for (const t of c.targets) if (c.type !== 'EVENT') targetByKey.set(t.key, { c, t });
  const autoRow = (await getAutomationMap(p.db, [s.id])).get(s.id);
  const pattern = autoRow ? autoRow.pattern : {};
  const chips = [];
  for (const d of [today, addDays(today, 1)]) {
    for (const sl of slots) {
      const key = `${s.id}|${sl.id}|${d}`;
      const hit = targetByKey.get(key);
      // 이미 시작한 오늘 시간대는 보여 주지 않는다 (시간제는 끝나는 시각 기준)
      const cut = sl.kind === 'hourly' && sl.end_time > sl.start_time ? sl.end_time : sl.start_time;
      if (!hit && d === today && cut <= nowStr().slice(11, 16)) continue;
      const st = effStatus(vac, pattern, s.id, sl.id, d).status;
      const base = slotBasePrice(sl, d, settings.holidays);
      if (hit) chips.push(`<a class="slot on" href="${hit.c.virtual ? `?deal=${esc(hit.c.id)}#deals` : `/space/${esc(s.slug)}/deal/${esc(hit.c.id)}`}"><b>${esc(dateLabel(d))} ${esc(sl.name)}</b><span>${won(hit.t.price)} <em>${hit.t.rate}%</em></span></a>`);
      else if (st === 'booked') chips.push(`<span class="slot off"><b>${esc(dateLabel(d))} ${esc(sl.name)}</b><span>예약 마감</span></span>`);
      else if (st === 'closed') chips.push(`<span class="slot off"><b>${esc(dateLabel(d))} ${esc(sl.name)}</b><span>휴무</span></span>`);
      else chips.push(`<span class="slot${st === 'vacant' ? ' vac' : ''}"><b>${esc(dateLabel(d))} ${esc(sl.name)}</b><span>${won(base)}${st === 'vacant' ? ' · 비어 있음' : ' · 문의'}</span></a>`.replace('</a>', '</span>'));
    }
  }
  // 딜 블록
  const dealBlocks = deals.map(c => {
    const t = c.next;
    const isSel = selected && selected === c.id;
    return `<div class="deal-box${isSel ? ' sel' : ''}" id="deal-${esc(c.id)}" data-deal="${esc(c.id)}">
      <div class="deal-h">${badge(c.type)}<b>${esc(c.title || TYPE_LONG[c.type])}</b>${countdown(c.endsAt, c.scheduled, t.startsAt)}</div>
      <ul class="deal-targets">${c.targets.map(tt => `<li><span>${slotLabel(tt)}</span>${c.type === 'EVENT' ? `<span class="p-now">${won(tt.base)}</span>` : `<span class="p-base">${won(tt.base)}</span><span class="p-now">${won(tt.price)}</span><span class="p-rate">${tt.rate}%</span>`}</li>`).join('')}</ul>
      ${c.benefit ? `<p class="deal-benefit">혜택: ${esc(c.benefit)}</p>` : ''}
      <div class="deal-f">${c.remaining != null ? `<span class="qty${c.remaining <= 1 ? ' low' : ''}">${c.remaining}개 남음</span>` : '<span class="qty">수량 제한 없음</span>'}${c.scheduled ? '' : `<button type="button" class="btn btn-p" data-claim="${esc(c.id)}" data-link="${esc(c.dealLink || '')}">${c.type === 'EVENT' ? '이 이벤트로 예약' : '이 특가로 예약'}</button>`}</div>
    </div>`;
  }).join('');

  const amen = amenitiesOf(s);
  const dining = isDining(s.venue_type), kind = venueName(s.venue_type), g = groupOf(s);
  const facts = dining ? diningFacts(s, slots, amen) : spaceFacts(s, slots, amen);
  const faqs = dining ? diningFaq(s, slots, amen) : spaceFaq(s, slots, amen, rstat);
  const stars = (n) => '★'.repeat(Math.max(0, Math.min(5, n))) + '☆'.repeat(5 - Math.max(0, Math.min(5, n)));
  const bookingBtn = (() => {
    if (s.booking_type === 'tel' && s.booking_tel) return `<a class="btn btn-p btn-lg" href="tel:${esc(s.booking_tel)}" data-channel="tel" data-space="${s.id}">전화로 예약하기</a>`;
    if (s.booking_type === 'kakao' && s.booking_kakao) return `<a class="btn btn-p btn-lg" href="${esc(s.booking_kakao)}" target="_blank" rel="noopener" data-channel="kakao" data-space="${s.id}">카카오톡으로 예약하기</a>`;
    if (s.booking_url) return `<a class="btn btn-p btn-lg" href="${esc(s.booking_url)}" target="_blank" rel="noopener" data-channel="link" data-space="${s.id}">${/naver/.test(s.booking_url) ? '네이버 예약으로 이동' : '예약 페이지로 이동'}</a>`;
    if (s.booking_tel) return `<a class="btn btn-p btn-lg" href="tel:${esc(s.booking_tel)}" data-channel="tel" data-space="${s.id}">전화로 예약하기</a>`;
    return `<button type="button" class="btn btn-p btn-lg" data-open-subscribe>예약 채널 준비 중 · 알림 받기</button>`;
  })();
  const subBtns = [s.booking_tel && s.booking_type !== 'tel' ? `<a class="btn-ic" href="tel:${esc(s.booking_tel)}" data-channel="tel" data-space="${s.id}" aria-label="전화">${icon('phone', 20)}</a>` : '', s.booking_kakao && s.booking_type !== 'kakao' ? `<a class="btn-ic" href="${esc(s.booking_kakao)}" target="_blank" rel="noopener" data-channel="kakao" data-space="${s.id}" aria-label="카카오톡">${icon('chat', 20)}</a>` : ''].join('');

  const bestDeal = (() => { let b = null; for (const c of deals) { if (c.type === 'EVENT' || c.scheduled) continue; const t = c.next; if (!b || t.price < b.t.price) b = { c, t }; } return b; })();
  const minBase = (() => { const pr = priceRange(slots); return pr ? pr[0] : 0; })();
  const realPhotos = photos.filter(x => x && !x.endsWith('placeholder.svg')).map(x => x.startsWith('http') ? x : site + x);
  const plist = photoList(s, photos), groups = photoGroups(plist), realN = realPhotos.length;
  const alt = (ph) => `${s.name} ${ph.t || `${region ? region.name + ' ' : ''}${kind} 사진 ${ph.i + 1}`}`;
  const jsonld = {
    '@context': 'https://schema.org', '@type': (VENUES[s.venue_type] || VENUES.partyroom).ld, servesCuisine: dining && g.cuisine ? g.cuisine : undefined, acceptsReservations: dining ? true : undefined,
    hasMenu: dining && g.courses.length ? { '@type': 'Menu', name: '단체 메뉴', hasMenuSection: { '@type': 'MenuSection', name: '단체 메뉴', hasMenuItem: g.courses.map(c => ({ '@type': 'MenuItem', name: c.name, description: c.desc || undefined, offers: { '@type': 'Offer', price: String(c.price), priceCurrency: 'KRW' } })) } } : undefined, '@id': `${site}/space/${s.slug}#place`, name: s.name, url: `${site}/space/${s.slug}`, image: plist.filter(x => x.t).length ? plist.slice(0, 12).map(x => ({ '@type': 'ImageObject', url: x.u.startsWith('http') ? x.u : site + x.u, name: alt(x), caption: alt(x) })) : realPhotos.slice(0, 10), sameAs: outLinks(s).sameAs.length ? outLinks(s).sameAs : undefined,
    description: s.intro || undefined,
    address: s.address ? { '@type': 'PostalAddress', streetAddress: s.address, addressRegion: path[0]?.name, addressLocality: path[1]?.name, addressCountry: 'KR' } : undefined,
    geo: s.lat && s.lng ? { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng } : undefined,
    maximumAttendeeCapacity: s.capacity_max,
    priceRange: (() => { const pr = priceRange(slots); return pr ? `${won(pr[0])} ~ ${won(pr[1])}` : undefined; })(),
    amenityFeature: amen.slice(0, 20).map(a => ({ '@type': 'LocationFeatureSpecification', name: a, value: true })),
    aggregateRating: rstat && rstat.n ? { '@type': 'AggregateRating', ratingValue: String(rstat.avg), reviewCount: rstat.n, bestRating: '5', worstRating: '1' } : undefined,
    review: reviews.slice(0, 5).map(r => ({ '@type': 'Review', reviewRating: { '@type': 'Rating', ratingValue: String(r.rating), bestRating: '5' }, author: { '@type': 'Person', name: r.nickname || '게스트' }, reviewBody: r.body.slice(0, 300), datePublished: String(r.created_at).slice(0, 10) })),
    telephone: s.booking_tel || undefined,
    makesOffer: [...slots.filter(sl => sl.price_weekday).map(sl => ({ '@type': 'Offer', name: `${sl.name} (${sl.start_time}~${sl.end_time}) 평일`, price: String(sl.price_weekday), priceCurrency: 'KRW', url: `${site}/space/${s.slug}` })), ...deals.filter(c => c.type !== 'EVENT').flatMap(c => c.targets.map(t => ({ '@type': 'Offer', name: `${t.slot.name} (${t.slot.start_time}~${t.slot.end_time}) ${TYPE_LONG[c.type]}`, price: String(t.price), priceCurrency: 'KRW', priceSpecification: { '@type': 'PriceSpecification', price: String(t.base), priceCurrency: 'KRW', name: '정가' }, availability: 'https://schema.org/LimitedAvailability', validFrom: t.startsAt + ':00+09:00', validThrough: t.endsAt + ':00+09:00', url: c.virtual ? `${site}/space/${s.slug}?deal=${c.id}` : `${site}/space/${s.slug}/deal/${c.id}` })))],
  };

  /* ---------- 화면 조각 ---------- */
  const D = describe(s.description), out = outLinks(s);
  const longDesc = (s.description || '').length > 520 || D.n > 2;
  const rvPhotos = reviews.map(r => parseJSON(r.photos_json, []).filter(u => /^\/img\//.test(u)));
  const near = around.filter(x => x.id !== s.id).slice(0, 8);
  const park = String(s.parking || '').trim();
  const parkShort = !park ? '' : /(안 돼|안돼|불가|없어|어려)/.test(park.split(/[.·]/)[0]) ? '건물 주차 불가' : /무료/.test(park) ? '무료 주차' : /확인/.test(park) ? '예약할 때 확인' : '주차 안내 있음';
  const priceLabel = dining ? diningPrice(s) : minBase ? `${won(minBase)}~` : '요금 문의';
  const tiles = [
    ['users', `${s.capacity_std}~${s.capacity_max}명`, dining ? '단체 인원' : `기준 ${s.capacity_std}명`],
    s.area_m2 ? ['area', `약 ${Math.round(s.area_m2 / 3.3)}평`, `${s.area_m2}㎡`] : null,
    s.floor_info ? ['floor', String(s.floor_info).split(/\s*·\s*/)[0], String(s.floor_info).split(/\s*·\s*/).slice(1).join(' · ') || '층'] : null,
    dining && g.hours ? ['clock', g.hours.split(/[(,]/)[0].trim(), g.closed || '영업시간'] : slots.length ? ['clock', `시간대 ${slots.length}가지`, [...new Set(slots.map(x => x.name.split('(')[0].trim()))].slice(0, 3).join('·')] : null,
    parkShort ? ['car', parkShort, '아래 위치 안내 참고'] : null,
  ].filter(Boolean);
  const pic = (ph, attrs = '') => `<a class="ph" href="${esc(ph.u)}" data-pv="${ph.i}" ${ph.r ? `style="--r:${ph.r}"` : ''}><img src="${esc(ph.u)}" alt="${esc(alt(ph))}" ${attrs || 'loading="lazy"'} decoding="async" onerror="this.closest('.ph').remove()"></a>`;
  const tabs = [realN > 1 ? ['photos', '사진'] : null, ['about', '소개'], dining && !slots.length ? ['menu', '단체 메뉴'] : ['price', '요금'], ['reviews', '후기·SNS'], ['place', '위치'], ['qna', '문의']].filter(Boolean);
  const totalRv = rstat.n || 0;

  const body = `
${preview ? `<div class="notice">호스트 미리보기 — 이 공간은 아직 공개 전입니다. 검수가 끝나면 이 화면 그대로 공개돼요.</div>` : ''}
<div class="sp-top">
<div class="wrap sp-title">
  ${bc.html}
  <div class="sp-tt"><div>
  <h1>${esc(s.name)}</h1>
  <p class="sp-meta">${region ? `<a href="${regionUrl(regions, region)}">${esc(region.name)}</a> · ` : ''}${s.venue_type === 'partyroom' ? '' : dining ? `<a href="/dining/${s.venue_type}">${esc(kind)}</a> · ` : `${esc(kind)} · `}최대 ${s.capacity_max}명${rstat.n ? ` · <a href="#reviews">★ ${rstat.avg} (${rstat.n})</a>` : ''}${wishN.n ? ` · 찜 ${wishN.n}` : ''}</p>
  </div>
  <div class="sp-acts"><button type="button" class="sp-act wish-btn" data-wish="${s.id}" aria-pressed="false">♡ 찜</button><button type="button" class="sp-act" data-cmp-add="${s.id}">비교 담기</button><button type="button" class="sp-act" data-share="${site}/space/${esc(s.slug)}">공유</button><button type="button" class="sp-act" data-open-subscribe data-region="${region ? region.id : ''}">비는 날 알림</button></div>
  </div>
</div>
<section class="gallery n${Math.min(plist.length, 5)}" data-gallery aria-label="대표 사진"><div class="gal-track">${plist.map((ph, i) => `<a class="ph" href="${esc(ph.u)}" data-pv="${i}"><img src="${esc(ph.u)}" alt="${esc(alt(ph))}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} width="800" height="600" onerror="this.closest('.ph').remove()"></a>`).join('')}</div><span class="gal-n">1/${plist.length}</span>${realN > 1 ? `<button type="button" class="gal-all" data-pv="0">${icon('photo', 18)} 사진 ${realN}장 보기</button>` : ''}</section>
${groups.length > 1 ? `<div class="wrap"><div class="gal-cats" aria-label="사진 구역">${groups.map(([k, n, l]) => `<button type="button" data-pv="${l[0].i}" data-pv-cat="${k}"><img src="${esc(l[0].u)}" alt="" loading="lazy" onerror="this.remove()"><span>${esc(n)} <em>${l.length}</em></span></button>`).join('')}</div></div>` : ''}
</div>
<nav class="sp-tabs" data-sp-tabs aria-label="상세 메뉴"><div class="wrap">${tabs.map(([k, n], i) => `<a href="#${k}"${i ? '' : ' class="on"'}>${n}${k === 'reviews' && totalRv ? ` <em>${totalRv}</em>` : ''}</a>`).join('')}</div></nav>
<div class="wrap sp-layout"><div class="sp-main">
<section class="sec sp-head"><div class="wrap">
  <ul class="sp-tiles">${tiles.map(([k, b, t]) => `<li>${icon(k, 24)}<b>${esc(b)}</b><span>${esc(t)}</span></li>`).join('')}</ul>
  ${s.intro ? `<p class="lead">${esc(s.intro)}</p>` : ''}
  ${themes.length ? `<div class="chips sm">${themes.map(t => `<a class="chip" href="/theme/${esc(t.slug)}">${esc(t.icon || '')} ${esc(t.name)}</a>`).join('')}</div>` : ''}
</div></section>

${realN > 1 ? `<section class="sec" id="photos"><div class="wrap">
  ${sectionTitle('사진으로 둘러보기')}
  <div class="pgs">${[...groups].sort((a, b) => (a[2].length === 1) - (b[2].length === 1)).map(([k, n, l]) => `<div class="pg${l.length === 1 ? ' one' : ''}">${groups.length > 1 ? `<h3>${esc(n)} <em>${l.length}</em></h3>` : ''}<div class="pg-row">${l.map(ph => `<figure${ph.r && ph.r < 1.1 ? ' class="pt"' : ''} ${ph.r ? `style="--r:${ph.r}"` : 'data-fit'}>${pic(ph)}${ph.t ? `<figcaption>${esc(ph.t)}</figcaption>` : ''}</figure>`).join('')}</div></div>`).join('')}</div>
</div></section>` : ''}

<section class="sec" id="about"><div class="wrap">
  ${sectionTitle('공간 소개')}
  ${s.description ? `<div class="ds${longDesc ? ' cut' : ''}" data-ds><div class="prose">${D.lead}</div>${D.n ? `<div class="ds-grid">${D.cards}</div>` : ''}</div>${longDesc ? '<button type="button" class="btn btn-o ds-more" data-ds-more>소개 더 보기</button>' : ''}` : ''}
  <div class="glance"><h3>한눈에 보기</h3><dl>${facts.filter(([k]) => k !== '시설').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
</div></section>
${amen.length ? `<section class="sec" id="amen"><div class="wrap">${sectionTitle(`편의시설 <small>${amen.length}가지</small>`)}<ul class="am-grid">${amen.map(a => `<li>${amenIcon(a)}<span>${esc(a)}</span></li>`).join('')}</ul></div></section>` : ''}

${dining ? `<section class="sec" id="menu"><div class="wrap">${sectionTitle('단체 메뉴')}
  ${g.courses.length ? `<div class="menu-list">${g.courses.map(c => `<div><b>${esc(c.name)}</b><em>1인 ${won(c.price)}</em>${c.desc ? `<p>${esc(c.desc)}</p>` : ''}</div>`).join('')}</div>` : `<p>${g.per_person ? `1인 예산은 ${won(g.per_person)} 정도예요. ` : ''}단체 메뉴 구성은 예약 신청에 남기면 매장이 안내해요.</p>`}
  <p class="muted">${[g.min_people ? `${g.min_people}명부터 단체 예약` : '', g.min_spend ? `최소 주문 ${won(g.min_spend)}` : '', g.deposit ? `예약금 ${esc(g.deposit)}` : ''].filter(Boolean).join(' · ')}</p></div></section>` : ''}
${dining && !slots.length ? '' : `<section class="sec" id="price"><div class="wrap">
  ${sectionTitle('요금')}
  ${slots.length ? `${priceTable(slots, dayPriced)}
  <ul class="pt-notes">${dayPriced ? '<li>공휴일은 토요일 요금, 공휴일 전날은 금요일 요금(일요일이면 토요일 요금) 기준이에요.</li>' : ''}${s.deposit_text ? `<li>${esc(s.deposit_text)}</li>` : ''}<li>정확한 금액은 예약 화면에서 한 번 더 확인해 주세요.</li></ul>
  <div class="percap" data-percap><label>우리 인원 <input type="number" min="1" max="${s.capacity_max}" value="${Math.min(s.capacity_max, Math.max(s.capacity_std, 6))}" data-percap-n aria-label="인원">명이면</label><div data-percap-out></div><a class="link" href="/tools#split">음식값까지 넣어 계산하기 ›</a></div>
  <h3 class="sub-h">오늘 · 내일</h3><div class="slots">${chips.join('')}</div>` : '<p class="muted">요금 정보가 아직 없습니다.</p>'}
  ${deals.length ? '' : `<p class="muted al-line">지금 열린 특가는 없어요. 알림을 걸어 두면 특가가 열릴 때 알려 드려요. <button type="button" class="link" data-open-subscribe data-region="${region ? region.id : ''}">알림 받기</button></p>`}
</div></section>
${deals.length ? `<section class="sec" id="deals"><div class="wrap">${sectionTitle(`진행 중인 특가 <small>${deals.length}건</small>`)}<div class="deal-list">${dealBlocks}</div></div></section>` : ''}`}

<section class="sec" id="reviews"><div class="wrap">
  ${sectionTitle('후기 · SNS')}
  ${out.links.length ? `<div class="ol-grid">${linkCards(out.links)}</div>` : ''}
  ${out.posts.length ? `<h3 class="sub-h">영상과 게시물</h3><div class="pc-rail">${postCards(out.posts)}</div>` : ''}
  <h3 class="sub-h">오늘의파티룸 후기 ${totalRv ? `<em>${totalRv}</em>` : ''}</h3>
  ${totalRv ? `<div class="rv-sum"><div><b>${rstat.avg}</b><span class="rv-st" aria-hidden="true">${stars(Math.round(rstat.avg))}</span><small>후기 ${totalRv}개</small></div><ul>${[5, 4, 3, 2, 1].map(n => { const c = (rdist.find(x => x.rating === n) || {}).n || 0; return `<li><span>${n}점</span><i><u style="width:${Math.round(c / totalRv * 100)}%"></u></i><span>${c}</span></li>`; }).join('')}</ul></div>` : ''}
  ${rvPhotos.flat().length ? `<div class="rv-strip" data-pv-set>${rvPhotos.flat().slice(0, 20).map(u => `<a href="${esc(u)}" data-pv-one><img src="${esc(u)}" alt="${esc(s.name)} 방문자 사진" loading="lazy"></a>`).join('')}</div>` : ''}
  ${reviews.length ? `<div class="rv-list">${reviews.map((r, i) => `<article class="rv"><div class="prow-m"><span class="rv-st" aria-label="별점 ${r.rating}점">${stars(r.rating)}</span>${r.nickname ? userChip(r) : '<span>게스트</span>'}<span>${esc(String(r.created_at).slice(0, 10))}</span><button type="button" class="link" data-flag="review" data-id="${r.id}">신고</button></div><p>${renderText(r.body)}</p>${rvPhotos[i].length ? `<div class="rv-pics" data-pv-set>${rvPhotos[i].map(u => `<a href="${esc(u)}" data-pv-one><img src="${esc(u)}" alt="${esc(s.name)} 방문자 사진" loading="lazy"></a>`).join('')}</div>` : ''}${/^https?:\/\//.test(r.link_url || '') ? `<a class="rv-link" href="${esc(r.link_url)}" target="_blank" rel="nofollow ugc noopener">블로그·SNS에 올린 후기 보기 ↗</a>` : ''}${r.reply ? `<div class="reply"><b>호스트 답글</b> ${renderText(r.reply)}</div>` : ''}</article>`).join('')}</div>` : `<div class="rv-none"><b>아직 남겨진 후기가 없어요</b><p>다녀오셨다면 첫 후기를 남겨 주세요. 사진이나 블로그·인스타그램 후기 주소도 함께 올릴 수 있어요.</p></div>`}
  ${stories.length ? `<h3 class="sub-h">커뮤니티 이야기</h3><div class="st-list">${stories.map(x => `<a href="/community/post/${x.id}"><b>${esc(x.title)}</b><span>${esc(String(x.body).replace(/\s+/g, ' ').slice(0, 90))}</span></a>`).join('')}</div>` : ''}
  <details class="wr"><summary class="btn btn-o">후기 쓰기 <span class="mini">50점 적립</span></summary>
  <form class="form rv-form" data-review-form="${s.id}"><div class="star-pick" role="radiogroup" aria-label="별점">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="rating" id="st${n}" value="${n}"><label for="st${n}" title="${n}점">★</label>`).join('')}</div>
    <textarea name="body" rows="4" maxlength="1500" placeholder="공간 상태, 시설, 호스트 응대 등 다음 분께 도움이 될 이야기를 20자 이상 적어 주세요."></textarea>
    <div class="rv-up"><label class="btn btn-o">사진 넣기 <input type="file" accept="image/*" multiple data-rv-files hidden></label><span class="mini">최대 5장 · 얼굴이 나온 사진은 함께한 분의 동의를 받아 주세요</span><div data-rv-prev></div></div>
    <label>내 블로그·인스타그램·유튜브 후기 주소 <span class="mini">선택</span><input name="link_url" type="url" maxlength="400" placeholder="https://"></label>
    <p class="msg"></p><button class="btn btn-p" type="submit">후기 남기기</button></form></details>
</div></section>

<section class="sec" id="request"><div class="wrap">
  ${sectionTitle(dining ? '단체 예약 신청' : '예약 신청')}
  <p class="muted">날짜와 인원을 보내면 호스트가 가능 여부를 확인해 답해요. 신청만으로 예약이 확정되지는 않고, 결제는 호스트가 안내하는 방법으로 해요.</p>
  <form class="form req-form" data-req-form="${s.id}">
    <div class="row"><label>이용 날짜<input type="date" name="date" min="${today}" max="${addDays(today, 180)}" required></label>${dining ? `<label>도착 시간<input type="time" name="time" step="1800" required></label>` : `<label>시간대<select name="slot_id"><option value="">호스트와 협의</option>${slots.map(sl => `<option value="${sl.id}">${esc(sl.name)} ${esc(sl.start_time)}~${esc(sl.end_time)}</option>`).join('')}</select></label>`}</div>
    ${s.venue_type === 'partyroom' ? '' : `<div class="row"><label>모임 종류<select name="purpose"><option value="">선택</option>${PURPOSES.map(x => `<option>${esc(x)}</option>`).join('')}</select></label><label>${dining ? '1인 예산' : '전체 예산'}<input name="budget" inputmode="numeric" placeholder="${dining ? '예: 3만원' : '예: 70만원'}"></label></div>`}
    ${dining ? `${g.courses.length ? `<label>메뉴<select name="menu"><option value="">매장과 협의</option>${g.courses.map(c => `<option>${esc(c.name)}</option>`).join('')}</select></label>` : ''}<div class="fl"><span class="lb">필요한 것 <span class="mini">선택</span></span><div class="toggle-chips">${NEEDS.filter(x => x === '유아 의자' || x === '주차' || amen.some(a => a.startsWith(x.slice(0, 2)))).map(x => `<label><input type="checkbox" name="needs" value="${esc(x)}">${esc(x)}</label>`).join('')}</div></div>` : ''}
    <div class="row"><label>인원<input type="number" name="people" min="1" max="${Math.max(s.capacity_max, 1)}" value="${s.capacity_std}" required></label><label>예약자 이름<input name="name" maxlength="20" required autocomplete="name"></label></div>
    <label>휴대폰 번호<input name="phone" inputmode="numeric" required placeholder="01012345678" autocomplete="tel"></label>
    <label>호스트에게 남길 말(선택)<textarea name="message" rows="2" maxlength="500" placeholder="${dining ? '알레르기, 채식, 아이 동반 여부 등을 적어 주세요' : '모임 종류, 궁금한 점 등을 적어 주세요'}"></textarea></label>
    <label class="inline"><input type="checkbox" name="agree" value="1" required> <span>예약 확인을 위해 이름·연락처를 이 공간의 호스트에게 전달하는 데 동의합니다.</span></label>
    <p class="msg"></p><button class="btn btn-p" type="submit" data-kpi="예약 신청">예약 신청 보내기</button>
  </form>
</div></section>

<section class="sec" id="place"><div class="wrap">${sectionTitle('위치')}
  <div class="pl-card"><div class="pl-a">${icon('pin', 24)}<div><b>${esc(s.address || '주소는 예약 후 안내')}</b>${region ? `<span>${path.map(r => esc(r.name)).join(' · ')}</span>` : ''}</div></div>
  ${s.transport ? `<dl><dt>오시는 길</dt><dd>${esc(s.transport)}</dd></dl>` : ''}${park ? `<dl><dt>주차</dt><dd>${esc(park)}</dd></dl>` : ''}
  ${s.address ? `<div class="row-act"><a class="btn btn-p" href="https://map.naver.com/p/search/${encodeURIComponent(s.address)}" target="_blank" rel="noopener">네이버 지도</a><a class="btn btn-o" href="https://map.kakao.com/?q=${encodeURIComponent(s.address)}" target="_blank" rel="noopener">카카오맵</a><button type="button" class="btn btn-o" data-copy="${esc(s.address)}">주소 복사</button></div>` : ''}</div>
</div></section>
${(s.rules || s.refund_policy) ? `<section class="sec" id="rules"><div class="wrap">${sectionTitle('이용 규칙 · 환불')}<div class="fold">${s.rules ? `<details open><summary>이용 규칙</summary><div class="prose">${ruleHtml(s.rules)}</div></details>` : ''}${s.refund_policy ? `<details><summary>환불 규정</summary><div class="prose">${ruleHtml(s.refund_policy)}</div></details>` : ''}</div></div></section>` : ''}
<section class="sec" id="qna"><div class="wrap">
  ${sectionTitle(`문의 <small>${inquiries.length}건</small>`)}
  ${inquiries.length ? `<div class="iq-list">${inquiries.map(q => `<div class="iq" data-owner="${q.user_id}"><div class="prow-m">${userChip(q)}<span>${esc(String(q.created_at).slice(0, 10))}</span>${q.secret ? '<span class="tag">비공개</span>' : ''}</div><p class="iq-q"><b>Q.</b> ${q.secret ? '<span class="muted">작성자와 호스트만 볼 수 있는 문의예요.</span>' : renderText(q.body)}</p>${q.answer ? `<p class="iq-a"><b>A.</b> ${q.secret ? '<span class="muted">답변이 등록됐어요.</span>' : renderText(q.answer)}</p>` : '<p class="muted">호스트 답변을 기다리고 있어요.</p>'}</div>`).join('')}</div>` : ''}
  <form class="form iq-form" data-inquiry-form="${s.id}"><textarea name="body" rows="3" maxlength="800" placeholder="주차, 인원, 반입 가능한 음식 등 궁금한 점을 남기면 호스트가 답해요."></textarea><div class="iq-act"><label class="inline"><input type="checkbox" name="secret" value="1"> <span>호스트만 보게 하기</span></label><button class="btn btn-o" type="submit">문의 남기기</button></div><p class="msg"></p></form>
</div></section>
<section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>
<section class="sec" id="host"><div class="wrap">${sectionTitle('호스트')}<p><b>${esc(hostRow ? hostRow.name : '')}</b> · 공간 정보와 요금은 호스트가 직접 올렸고, 예약·환불 책임은 호스트에게 있어요. <button type="button" class="link" data-flag="space" data-id="${s.id}">사실과 다른 정보 신고</button></p>${otherSpaces.length ? `<div class="chips">${otherSpaces.map(o => `<a class="chip" href="/space/${esc(o.slug)}">${esc(o.name)}</a>`).join('')}</div>` : ''}<p><a class="link" href="/community/write?board=review&space=${s.id}" data-need-login>이 공간 이야기를 커뮤니티에 쓰기 ›</a></p></div></section>
</div>
<aside class="sp-aside" aria-label="예약">
  <div class="bk-card">
    ${bestDeal ? `<div class="bk-p">${badge(bestDeal.c.type)}<s>${won(bestDeal.t.base)}</s><b><em>${bestDeal.t.rate}%</em> ${won(bestDeal.t.price)}</b><span>${slotLabel(bestDeal.t)} · ${countdown(bestDeal.c.endsAt, bestDeal.c.scheduled, bestDeal.t.startsAt)}</span></div>` : `<div class="bk-p"><span class="bk-k">요금</span><b>${dining ? esc(diningPrice(s)) : minBase ? `${won(minBase)}~` : '요금 문의'}</b><span>${s.capacity_std}~${s.capacity_max}명 · ${dining ? '단체 메뉴와 룸은 아래에서 확인' : '시간대별 요금은 요금표 참고'}</span></div>`}
    ${slots.length ? `<div class="bk-slots">${chips.slice(0, 6).join('')}</div>` : ''}
    ${bookingBtn}
    <a class="btn btn-o btn-lg" href="#request">예약 신청하기</a>
    ${subBtns ? `<div class="bk-sub">${subBtns}</div>` : ''}
    <p class="bk-note">예약 신청은 무료예요. 호스트가 확인한 뒤 결제 방법을 안내해요.</p>
  </div>
  <div class="bk-host"><span class="bk-av" aria-hidden="true">${esc((hostRow ? hostRow.name : '호').slice(0, 1))}</span><span><small>호스트</small><b>${esc(hostRow ? hostRow.name : '')}</b></span><a href="#qna">문의</a></div>
</aside>
</div>
${nearby.length ? `<section class="sec sf-row"><div class="wrap">${rowHead(`${esc(region.name)}의 다른 특가`, '근처에서 지금 할인 중인 공간이에요.', regionUrl(regions, region))}${rail(nearby.map(c => dealCard(c, { regions })))}</div></section>` : ''}
${near.length ? `<section class="sec sf-row"><div class="wrap">${rowHead('가까운 다른 공간', '같은 동네에서 함께 비교해 보세요.', regionUrl(regions, region))}${rail(near.map(x => spaceCard(x, x.min_price)))}</div></section>` : ''}
<div class="bookbar"><div class="wrap bookbar-in"><div class="bb-info"><b>${esc(s.name)}</b><span>${deals.length ? `${deals.length}개 특가 진행 중` : esc(priceLabel)}</span></div>${subBtns}<a class="btn btn-o btn-lg bb-req" href="#request">예약 신청</a>${bookingBtn}</div></div>
<script type="application/json" id="space-data">${JSON.stringify({ id: s.id, slug: s.slug, name: s.name, booking: { type: s.booking_type, url: s.booking_url, tel: s.booking_tel, kakao: s.booking_kakao }, dealLink: s.deal_link, photos: plist.map(x => [x.u, x.c, x.t]), cats: groups.map(([k, n]) => [k, n]), region: region ? region.id : null, slots: slots.map(sl => ({ name: sl.name, wk: sl.price_weekday, we: sl.price_weekend, base: sl.base_people, extra: sl.extra_fee || 0 })) }).replace(/</g, '\\u003c')}</script>`;

  const dealSummary = deals.length ? `${TYPE_LONG[deals[0].type]} ${won(deals[0].minPrice)} 등 ${deals.length}개 특가 진행 중` : '비는 날 할인 알림 가능';
  return html(layout({
    settings, regions, region: p.region, site, bodyClass: 'has-bookbar',
    title: `${s.name} — ${region ? region.name + ' ' : ''}${dining ? `${kind} 단체 예약` : `${s.venue_type === 'lounge' ? '세미나·행사 대관' : '파티룸'} 요금·예약`} | ${s.capacity_std}~${s.capacity_max}명 | ${settings.site_name}`,
    keywords: dining ? `${s.name}, ${region ? `${region.name} 단체 ${kind}, ${region.name} 회식, ${region.name} 룸 식당, ` : ''}${g.cuisine}, 단체 예약` : s.venue_type === 'lounge' ? `${s.name}, ${region ? `${region.name} 세미나실 대관, ${region.name} 강의실 대여, ${region.name} 행사장 대관, ${region.name} 라운지 대관, ` : ''}세미나 장소, 워크숍 장소` : `${s.name}, ${region ? region.name + ' 파티룸, ' : ''}파티룸 대여, ${s.capacity_max}명 파티룸, ${amen.slice(0, 5).join(', ')}`,
    description: dining ? `${region ? region.name + ' ' : ''}${s.name} 단체 예약. ${[g.cuisine, `${g.min_people || s.capacity_std}~${s.capacity_max}명`, diningPrice(s)].filter(Boolean).join(', ')}. 단체 메뉴, 룸·대관, 예약 조건을 확인하고 바로 신청하세요.` : `${region ? region.name + ' ' : ''}${s.name}. ${slots.map(sl => `${sl.name} ${won(sl.price_weekday)}~`).join(', ')}. ${dealSummary}. 편의시설·요금·위치 안내.`,
    extraHead: `<link rel="stylesheet" href="/assets/space.css?v=${ASSET_V}"><script src="/assets/space.js?v=${ASSET_V}" defer></script>`,
    canonical: `${site}/space/${s.slug}`, noindex: preview || isSampleSpace(s),
    og: { image: realPhotos[0] || `${site}/assets/og-default.png`, alt: `${s.name} 사진` },
    jsonld: [bc.ld, jsonld, faqJsonLd(faqs)], body,
  }));
}
