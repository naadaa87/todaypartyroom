// /en — English guide for visitors: what a Korean party room is and how to find one here
import { pageCtx, areaCounts, countInRegion } from '../lib/page.js';
import { layout, breadcrumbs } from '../lib/html.js';
import { regionUrl } from '../lib/db.js';
import { html, esc } from '../lib/util.js';
import { PAGE_IMG, ogImage, brandImg } from '../lib/media.js';

const AREAS = [
  ['hongdae', 'Hongdae', 'Hongik Univ. Station (Line 2, Airport Railroad, Gyeongui–Jungang Line). Students, live music and nightlife. The busiest party-room area in Seoul.'],
  ['sinchon', 'Sinchon', 'Sinchon Station (Line 2). University town next to Hongdae, popular for club and birthday gatherings.'],
  ['gangnam-station', 'Gangnam Station', 'Gangnam Station (Line 2, Shinbundang Line). Easy to reach from southern Seoul and Pangyo; office parties and birthdays.'],
  ['seongsu', 'Seongsu', 'Seongsu and Ttukseom stations (Line 2), Seoul Forest Station (Suin–Bundang Line). Converted factories, cafés and photo-friendly spaces.'],
  ['itaewon', 'Itaewon', 'Itaewon and Noksapyeong stations (Line 6). International neighbourhood, good for gatherings with friends from abroad.'],
  ['myeongdong', 'Myeongdong', 'Myeongdong Station (Line 4), Euljiro 1-ga Station (Line 2). Shopping street with many hotels nearby.'],
  ['kondae', 'Konkuk Univ.', 'Konkuk Univ. Station (Lines 2 and 7). Lively food streets and late-night gatherings.'],
  ['seomyeon', 'Seomyeon, Busan', 'Seomyeon Station (Busan Lines 1 and 2). Busan’s main downtown.'],
  ['haeundae-beach', 'Haeundae, Busan', 'Haeundae Station (Busan Line 2). Beach and ocean-view spaces.'],
];

const FAQ = [
  ['What is a party room in Korea?', 'A party room (파티룸) is a private indoor space you rent by the time slot for your group only. It is not a restaurant: you bring food or order delivery. Most party rooms are not licensed for overnight stays, so there are usually no beds.'],
  ['How much does a party room cost?', 'Prices are set by each host and change by day, time slot and group size. Each space page shows the host’s current weekday and weekend prices, and same-day or next-day discounts when a slot is still empty.'],
  ['How do I book?', 'Partyroom.life is a free listing platform. Open a space page and use the host’s booking link, phone or KakaoTalk, or send a booking request. Payment is made through the host’s channel, not on this site.'],
  ['Do hosts speak English?', 'Many hosts communicate mainly in Korean. Short, simple messages with the date, time slot and number of people work best, and a translation app helps. Ask the host before booking if you need English support.'],
  ['What rules should I know?', 'Check the base and maximum number of people, quiet hours (often after 10 p.m.), whether cooking or candles are allowed, and the deposit. Leave the room as you found it and sort your rubbish before check-out.'],
  ['Is it free to list my party room?', 'Yes. Hosts can list a space, show empty time slots and post discounts for free, with no commission.'],
];

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site, regions } = p;
  const counts = await areaCounts(p.db);
  const bySlug = new Map(regions.rows.map(r => [r.slug, regions.byId.get(r.id)]));
  const bc = breadcrumbs([{ name: 'Home', href: '/' }, { name: 'English guide', href: '/en' }], site);
  const body = `<section class="sec sec-top"><div class="wrap narrow">
    ${bc.html}
    <h1>Party rooms in Korea: find a private space by the hour</h1>
    <p class="lead">Partyroom.life (오늘의파티룸) is a free platform where Korean party-room hosts list their spaces and post same-day and next-day discounts for empty time slots. Use it to compare party rooms in Seoul, Gyeonggi, Incheon, Busan and other cities for birthdays, bridal showers, year-end parties and get-togethers.</p>
    <figure class="art-cover">${brandImg(PAGE_IMG.en.img, PAGE_IMG.en.alt, { lazy: false })}</figure>
    <h2>How it works</h2>
    <ol>
      <li><b>Search</b>: open <a href="/spaces">Find a party room</a> (Korean) and filter by area, number of people and budget. Today’s and tomorrow’s discounts are on <a href="/deals/today">Today’s deals</a> and <a href="/deals/tomorrow">Tomorrow’s deals</a>.</li>
      <li><b>Check the details</b>: each space page lists the address, base and maximum capacity, amenities, rules and prices.</li>
      <li><b>Contact the host</b>: book through the host’s link, phone or KakaoTalk, or send a booking request. The host confirms and tells you how to pay.</li>
    </ol>
    <h2>Popular party-room areas</h2>
    <div class="ag-list">${AREAS.map(([slug, name, d]) => { const r = bySlug.get(slug); if (!r) return ''; const n = countInRegion(regions, r, counts); return `<a class="ag-item" href="${regionUrl(regions, r)}" hreflang="ko"><b>${esc(name)}</b>${n ? `<em>${n} listed</em>` : ''}<span>${esc(d)}</span><small>Area page in Korean</small></a>`; }).join('')}</div>
    <p class="muted">See all areas on the <a href="/areas" hreflang="ko">area guide</a> (Korean).</p>
    <h2>Useful Korean words</h2>
    <ul>
      <li><b>파티룸</b> (party room) · <b>기준 인원</b> (base number of people included in the price) · <b>최대 인원</b> (maximum people)</li>
      <li><b>낮 타임 / 밤 타임</b> (day slot / night slot) · <b>올나잇</b> (all-night slot, not an overnight stay)</li>
      <li><b>보증금</b> (deposit, returned after check-out) · <b>입실 / 퇴실</b> (check-in / check-out)</li>
      <li><b>당일예약할인 / 전날예약할인</b> (same-day / next-day discount)</li>
    </ul>
    <p>More terms are in the <a href="/glossary" hreflang="ko">party-room glossary</a> (Korean).</p>
    <section class="faq"><h2>Frequently asked questions</h2>${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
    <h2>For hosts</h2>
    <p>Run a party room in Korea? Listing is free with no commission. Start on the <a href="/host" hreflang="ko">host page</a> (Korean), or connect an AI assistant through our <a href="/for-ai">MCP server and public API</a>.</p>
  </div></section>`;
  return html(layout({
    settings, regions, region: p.region, site, lang: 'en',
    title: 'Party Rooms in Korea — Rent by the Hour | Partyroom.life',
    description: 'Find party rooms in Seoul, Busan and other Korean cities. Compare prices, capacity and same-day discounts, then contact hosts directly. Free to use.',
    canonical: `${site}/en`, og: { image: ogImage(site, PAGE_IMG.en.img), alt: PAGE_IMG.en.alt },
    alternates: [['ko', `${site}/`], ['en', `${site}/en`], ['x-default', `${site}/`]],
    keywords: 'party room Korea, party room Seoul, private party space Seoul, rent party room Hongdae, party venue Busan, birthday party venue Seoul',
    jsonld: [bc.ld,
      { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Party rooms in Korea', url: `${site}/en`, inLanguage: 'en', isPartOf: { '@type': 'WebSite', name: 'Partyroom.life', alternateName: settings.site_name, url: site } },
      { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: 'en', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
    body,
  }));
}
