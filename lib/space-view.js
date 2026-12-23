// 공간 상세 화면 조각: 사진 구역, 아이콘, 소개 글 정리, 요금표, SNS·후기 링크
import { esc, won, parseJSON } from './util.js';
import { HttpError } from './auth.js';

/* ---------- 아이콘 ---------- */
const P = {
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.4-3.4 2.8-5.2 6-5.2s5.600 1.800 6 5.200M15.500 5.200a3.200 3.200 0 0 1 0 5.700M17.800 14.200c1.900.700 3 2.300 3.200 4.800"/>',
  area: '<path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/>',
  floor: '<path d="m12 4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/>',
  car: '<path d="M4 16v-3.500l2-5.500h12l2 5.500V16zM4 12.500h16M6 16v2.500M18 16v2.500"/><circle cx="7.800" cy="14.300" r=".6"/><circle cx="16.200" cy="14.300" r=".6"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="1.500"/><path d="M8 20.500h8"/>',
  beam: '<rect x="3" y="8" width="18" height="8" rx="2"/><circle cx="15.500" cy="12" r="2.500"/><path d="M6 12h3M6 16v2.500M18 16v2.500"/>',
  pad: '<path d="M7.500 8h9a4.500 4.500 0 0 1 4.300 5.700l-.6 2.300a2.300 2.300 0 0 1-4 .8L14.500 15h-5l-1.700 1.800a2.300 2.300 0 0 1-4-.8l-.6-2.300A4.500 4.500 0 0 1 7.500 8zM8 10.500v3M6.500 12h3M15.500 11h.01M17.500 13h.01"/>',
  pc: '<rect x="3" y="4" width="18" height="11.500" rx="1.500"/><path d="M12 15.500V20M8 20h8"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01"/>',
  cook: '<path d="M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM2.500 12H5M19 12h2.500M8 6.500V4M12 6.500V4M16 6.500V4"/>',
  fridge: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 10h12M9 6v1.500M9 13v3"/>',
  micro: '<rect x="3" y="6" width="18" height="12" rx="1.500"/><path d="M6 9h8v6H6zM17.500 9.500h.01M17.500 12h.01M17.500 14.500h.01"/>',
  wifi: '<path d="M3 9.500a13 13 0 0 1 18 0M6 13a8.500 8.500 0 0 1 12 0M9 16.300a4.200 4.200 0 0 1 6 0M12 19.500h.01"/>',
  snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>',
  roof: '<path d="M12 4v16M4 11a8 7 0 0 1 16 0zM8 20h8"/>',
  stairs: '<path d="M4 20h4v-4h4v-4h4V8h4V4"/>',
  lift: '<rect x="5" y="3" width="14" height="18" rx="1.500"/><path d="m9 10 3-3 3 3M9 14l3 3 3-3"/>',
  paw: '<circle cx="7" cy="10" r="1.700"/><circle cx="12" cy="7" r="1.700"/><circle cx="17" cy="10" r="1.700"/><path d="M12 12c-2.500 0-5 2.500-5 4.700 0 1.600 1.300 2.300 2.600 2.300 1 0 1.500-.5 2.400-.5s1.400.5 2.400.5c1.300 0 2.600-.7 2.600-2.300C17 14.500 14.500 12 12 12z"/>',
  fire: '<path d="M12 3c.5 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.300 1.200-3.600 2.300-4.800.3 1.500 1 2.200 1.700 2.500C10.300 8.500 10.500 5.500 12 3z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l2.500 2.500"/>',
  drop: '<path d="M12 4c3 3.800 5.500 6.600 5.500 10a5.500 5.500 0 0 1-11 0c0-3.400 2.500-6.200 5.500-10z"/>',
  sound: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14.500" r="3.200"/><path d="M12 7h.01"/>',
  cup: '<path d="M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10.500h1.500a2 2 0 0 1 0 4.500H17M9 6V4M13 6V4"/>',
  talk: '<path d="M4 4h16v10H4zM12 14v3M8 20l4-3 4 3"/>',
  smoke: '<path d="M3 16h13v3H3zM19 16v3M21.500 16v3M19 13c0-2-3-2-3-4.500M21.500 13c0-3.500-3-3.500-3-6"/>',
  seat: '<path d="M6 11V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M4 11h16v6H4zM6 17v3M18 17v3"/>',
  cake: '<path d="M4 20v-7h16v7zM4 16.500c2 1.500 3.500-1 5.300 0s3.400 1 5.300 0 3.400-.5 5.400 0M12 13V9M12 6.500V5"/>',
  phone: '<path d="M6.500 3.500h3l1.500 4.500-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2 4.500 1.500v3a2 2 0 0 1-2 2A15.500 15.500 0 0 1 4.500 5.500a2 2 0 0 1 2-2z"/>',
  chat: '<path d="M12 4.500c-4.700 0-8.500 2.900-8.500 6.500 0 2.300 1.500 4.300 3.800 5.500L6.500 20l3.800-2.700c.6.100 1.100.100 1.700.100 4.700 0 8.500-2.900 8.500-6.400S16.700 4.500 12 4.500z"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  pin: '<path d="M12 21c4-4.500 6.500-7.800 6.500-11a6.500 6.500 0 0 0-13 0c0 3.200 2.500 6.500 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
  heart: '<path d="M12 20S4 14.800 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 14.800 12 20 12 20z"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="10" r="1.500"/><path d="m4 17 5-4 3.500 2.500L16 12l5 4.500"/>',
};
export const icon = (k, n = 22) => `<svg class="ic" viewBox="0 0 24 24" width="${n}" height="${n}" aria-hidden="true">${P[k] || P.check}</svg>`;
const AMEN = [[/노래방|마이크/, 'mic'], [/빔/, 'beam'], [/PC/, 'pc'], [/콘솔|게임기/, 'pad'], [/보드게임/, 'dice'], [/TV|모니터/, 'tv'], [/스피커/, 'sound'], [/주방|취사|인덕션/, 'cook'], [/냉장고/, 'fridge'], [/전자레인지/, 'micro'], [/와이파이/, 'wifi'], [/에어컨/, 'snow'], [/루프탑|테라스/, 'roof'], [/복층/, 'stairs'], [/엘리베이터/, 'lift'], [/주차|발레/, 'car'], [/반려/, 'paw'], [/바베큐/, 'fire'], [/무인/, 'key'], [/화장실/, 'drop'], [/카페|콜키지/, 'cup'], [/세미나|강연/, 'talk'], [/흡연/, 'smoke'], [/단체석|룸|대관|좌식|의자/, 'seat'], [/케이크|생일/, 'cake']];
export const amenIcon = (a) => icon((AMEN.find(([re]) => re.test(a)) || [0, 'check'])[1]);

/* ---------- 사진 ---------- */
export const PHOTO_CATS = { r: '공간', g: '놀거리', k: '주방', o: '야외·테라스', p: '포토존', e: '편의·입구' };
const clean = (u) => String(u || '').replace('#keep', '');
export function photoList(s, photos) {
  const m = parseJSON(s.photo_meta_json, {}) || {};
  return photos.map((u, i) => { const x = Array.isArray(m[u]) ? m[u] : []; return { i, u, c: PHOTO_CATS[x[0]] ? x[0] : '', t: String(x[1] || ''), r: Number(x[2]) > 0.2 && Number(x[2]) < 5 ? Number(x[2]) : 0 }; });
}
export function normalizePhotoMeta(v) {
  const out = {};
  for (const [u, x] of Object.entries(v && typeof v === 'object' ? v : {}).slice(0, 40)) {
    if (!Array.isArray(x) || String(u).length > 500) continue;
    const c = PHOTO_CATS[x[0]] ? x[0] : '', t = String(x[1] || '').replace(/[<>]/g, '').trim().slice(0, 40), r = Number(x[2]) || 0;
    if (c || t || r) out[clean(u)] = [c, t, Math.round(r * 100) / 100];
  }
  return out;
}
/** 구역별로 묶는다. 구역이 없는 사진은 '더 많은 사진'으로 */
export function photoGroups(list) {
  const g = Object.keys(PHOTO_CATS).map(k => [k, PHOTO_CATS[k], list.filter(p => p.c === k)]).filter(x => x[2].length);
  const rest = list.filter(p => !p.c);
  if (rest.length) g.push(['', g.length ? '더 많은 사진' : '전체', rest]);
  return g;
}

/* ---------- 소개 글 ---------- */
const lines = (b) => esc(b).replace(/\n/g, '<br>');
export function describe(text) {
  const lead = [], cards = []; let cur = null;
  for (const b of String(text || '').replace(/\r/g, '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean)) {
    const m = b.match(/^[■●◆▶◼▪]\s*([^\n]+)\n?([\s\S]*)$/);
    if (!m) { (cur ? cur.body : lead).push(b); if (cur) cur = null; continue; }
    cur = { h: m[1].trim(), body: m[2].trim() ? [m[2].trim()] : [] }; cards.push(cur);
    if (m[2].trim()) cur = null;
  }
  const item = (t) => {
    const out = []; let ul = [];
    const flush = () => { if (ul.length) { out.push(`<ul>${ul.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); ul = []; } };
    for (const l of t.split('\n').map(x => x.trim()).filter(Boolean)) { const li = l.match(/^[-·•*]\s*(.+)$/); if (li) ul.push(li[1]); else { flush(); out.push(`<p>${esc(l)}</p>`); } }
    flush(); return out.join('');
  };
  return { lead: lead.map(x => `<p>${lines(x)}</p>`).join(''), cards: cards.map(c => `<div class="ds-card"><h3>${esc(c.h)}</h3>${c.body.map(item).join('')}</div>`).join(''), n: cards.length };
}

/* ---------- 요금표: PC는 표, 휴대폰은 시간대별 묶음 ---------- */
export function priceTable(slots, dayPriced) {
  const cols = dayPriced ? [['월~목', s => s.price_weekday], ['금', s => s.price_fri || s.price_weekday], ['토·공휴일', s => s.price_weekend], ['일', s => s.price_sun || s.price_weekend]] : [['평일', s => s.price_weekday], ['주말·공휴일', s => s.price_weekend]];
  const all = slots.flatMap(s => cols.map(c => c[1](s))).filter(Boolean), min = Math.min(...all), many = new Set(all).size > 1;
  return `<table class="ptb c${cols.length}"><thead><tr><th scope="col">시간</th>${cols.map(c => `<th scope="col">${c[0]}</th>`).join('')}</tr></thead><tbody>${slots.map(s => `<tr><th scope="row"><b>${esc(s.name)}</b><span>${esc(s.start_time)}~${esc(s.end_time)}${s.kind === 'hourly' ? ' · 시간당' : ''}</span><small>기준 ${s.base_people}명${s.extra_fee ? ` · 추가 1인 ${won(s.extra_fee)}` : ''}</small></th>${cols.map(c => { const v = c[1](s); return `<td data-l="${c[0]}"${many && v === min ? ' class="min"' : ''}>${v ? won(v) : '-'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ---------- SNS·후기 링크 ---------- */
const NET = {
  instagram: ['인스타그램', /(^|\.)instagram\.com$/], youtube: ['유튜브', /(^|\.)(youtube\.com|youtu\.be)$/], blog: ['블로그', null],
  tiktok: ['틱톡', /(^|\.)tiktok\.com$/], naver_place: ['네이버 플레이스', /(^|\.)(naver\.com|naver\.me)$/], kakao_map: ['카카오맵', /(^|\.)(map\.kakao\.com|place\.map\.kakao\.com|kko\.to|kko\.kakao\.com)$/], homepage: ['홈페이지', null],
};
export const LINK_KEYS = Object.keys(NET);
const urlOf = (v) => { try { const u = new URL(String(v || '').trim()); return u.protocol === 'https:' || u.protocol === 'http:' ? u : null; } catch { return null; } };
export function checkUrl(v, label = '링크') { if (!String(v || '').trim()) return ''; const u = urlOf(v); if (!u || u.href.length > 500) throw new HttpError(`${label} 주소를 확인해 주세요. https:// 로 시작해야 해요.`); return u.href; }
export function normalizeLinks(v = {}) {
  const out = {};
  for (const k of LINK_KEYS) {
    let x = String(v[k] || '').trim(); if (!x) continue;
    if (k === 'instagram' && /^@?[A-Za-z0-9._]{2,30}$/.test(x)) x = `https://www.instagram.com/${x.replace('@', '')}/`;
    const u = checkUrl(x, NET[k][0]);
    if (NET[k][1] && !NET[k][1].test(new URL(u).hostname)) throw new HttpError(`${NET[k][0]} 주소가 맞는지 확인해 주세요.`);
    out[k] = u;
  }
  const posts = (Array.isArray(v.posts) ? v.posts : []).filter(p => p && String(p.url || '').trim()).slice(0, 12).map(p => ({ url: checkUrl(p.url, '게시물'), title: String(p.title || '').replace(/[<>]/g, '').trim().slice(0, 60) }));
  if (posts.length) out.posts = posts;
  return out;
}
/** 게시물 주소를 종류별로: 인스타그램·유튜브는 화면 안에서 보여 준다 */
export function postOf(url) {
  const u = urlOf(url); if (!u) return null; const h = u.hostname.replace(/^www\.|^m\./, '');
  let m;
  if (/(^|\.)instagram\.com$/.test(h) && (m = u.pathname.match(/\/(p|reel|tv)\/([\w-]+)/))) return { k: 'instagram', id: m[2], t: m[1], name: '인스타그램' };
  if ((/(^|\.)youtube\.com$/.test(h) && (m = u.searchParams.get('v') ? [0, u.searchParams.get('v')] : u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,20})/))) || (h === 'youtu.be' && (m = u.pathname.match(/^\/([\w-]{6,20})/)))) { if (/^[\w-]{6,20}$/.test(m[1])) return { k: 'youtube', id: m[1], short: /shorts/.test(u.pathname), name: '유튜브' }; }
  return { k: /blog\.naver|tistory|brunch|velog/.test(h) ? 'blog' : 'link', name: /blog\.naver/.test(h) ? '네이버 블로그' : /tistory/.test(h) ? '티스토리' : /brunch/.test(h) ? '브런치' : h };
}
/** 상세 화면에 보여 줄 바깥 링크. 네이버 플레이스 번호를 알면 방문자·블로그 리뷰로 바로 연결 */
export function outLinks(s) {
  const L = parseJSON(s.links_json, {}) || {}, out = [];
  const nv = L.naver_place || (/(map\.naver\.com|naver\.me)/.test(s.booking_url || '') ? s.booking_url : '');
  const id = (nv.match(/place\/(\d{5,15})/) || [])[1];
  if (id) {
    const b = `https://map.naver.com/p/entry/place/${id}?placePath=`;
    out.push(['naver', '네이버 방문자 리뷰', '영수증·예약 인증 후기', `${b}%2Freview%2Fvisitor`], ['naver', '네이버 블로그 리뷰', '사진이 많은 이용 후기', `${b}%2Freview%2Fugc`], ['naver', '방문자 사진', '다녀간 분들이 찍은 사진', `${b}%2Fphoto`]);
  } else if (nv) out.push(['naver', '네이버 플레이스', '방문자·블로그 후기 보기', nv]);
  const SUB = { instagram: '최근 사진과 소식', youtube: '영상으로 둘러보기', blog: '공간 이야기와 후기', tiktok: '짧은 영상', kakao_map: '후기와 길찾기', homepage: '자세한 안내' };
  for (const k of LINK_KEYS) if (k !== 'naver_place' && L[k]) { const h = k === 'instagram' ? (L[k].match(/instagram\.com\/([\w.]+)/) || [])[1] : ''; out.push([k, NET[k][0], h ? `@${h}` : SUB[k], L[k]]); }
  return { links: out, posts: (L.posts || []).map(p => ({ ...p, ...postOf(p.url) })).filter(p => p.k), sameAs: LINK_KEYS.map(k => L[k]).filter(Boolean) };
}
const LOGO = {
  naver: '<b class="lg nv">N</b>', instagram: '<b class="lg"><svg viewBox="0 0 24 24" width="20" height="20"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.700"/><path d="M16.500 7.500h.01"/></svg></b>',
  youtube: '<b class="lg"><svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="6" width="18" height="12" rx="4"/><path d="m10.500 9.500 4 2.500-4 2.500z"/></svg></b>', kakao_map: '<b class="lg">K</b>', tiktok: '<b class="lg">T</b>', blog: '<b class="lg">B</b>', homepage: '<b class="lg">H</b>',
};
export const linkCards = (links) => links.map(([k, t, d, u]) => `<a class="ol-card" href="${esc(u)}" target="_blank" rel="noopener" data-out="${k}">${LOGO[k] || LOGO.homepage}<span><b>${esc(t)}</b><small>${esc(d)}</small></span><i aria-hidden="true">↗</i></a>`).join('');
export const postCards = (posts) => posts.map(p => p.k === 'youtube'
  ? `<div class="pc-yt${p.short ? ' sh' : ''}"><button type="button" data-yt="${esc(p.id)}" aria-label="${esc(p.title || '유튜브 영상')} 재생"><img src="https://i.ytimg.com/vi/${esc(p.id)}/hqdefault.jpg" alt="${esc(p.title || '유튜브 영상')}" loading="lazy"><i aria-hidden="true"></i></button><p>${esc(p.title || '유튜브 영상')}</p></div>`
  : p.k === 'instagram' ? `<div class="pc-ig"><iframe src="https://www.instagram.com/${p.t === 'reel' ? 'reel' : 'p'}/${esc(p.id)}/embed/" title="${esc(p.title || '인스타그램 게시물')}" loading="lazy" scrolling="no"></iframe>${p.title ? `<p>${esc(p.title)}</p>` : ''}</div>`
  : `<a class="pc-link" href="${esc(p.url)}" target="_blank" rel="noopener nofollow"><small>${esc(p.name)}</small><b>${esc(p.title || '이용 후기 보기')}</b><span>글 보러 가기 ↗</span></a>`).join('');

export const VIEW_ALTERS = [
  "ALTER TABLE spaces ADD COLUMN photo_meta_json TEXT DEFAULT ''",
  "ALTER TABLE spaces ADD COLUMN links_json TEXT DEFAULT ''",
  "ALTER TABLE reviews ADD COLUMN link_url TEXT DEFAULT ''",
];
