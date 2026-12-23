// 업종(파티룸·라운지·식당·카페·주점)과 식음료 매장의 단체 예약 정보
import { josa } from './seo.js';
import { esc, won, toWon, toInt, clamp, parseJSON } from './util.js';

export const VENUES = {
  partyroom: { name: '파티룸', ld: ['LocalBusiness', 'EventVenue'] },
  lounge: { name: '라운지·세미나 공간', ld: ['LocalBusiness', 'EventVenue'] },
  restaurant: { name: '식당', ld: 'Restaurant', dining: true, icon: '🍽️', img: 'space-diner' },
  cafe: { name: '카페', ld: 'CafeOrCoffeeShop', dining: true, icon: '☕', img: 'idea-brunch' },
  pub: { name: '주점·바', ld: 'BarOrPub', dining: true, icon: '🍻', img: 'space-skewer' },
};
export const DINING = ['restaurant', 'cafe', 'pub'];
export const isDining = (t) => DINING.includes(t);
export const venueName = (t) => (VENUES[t] || VENUES.partyroom).name;
export const venueType = (v) => (VENUES[v] ? v : 'partyroom');

/** 매장 등록 화면에서 고르는 단체 시설 */
export const DINING_AMENITIES = ['단체석', '룸(프라이빗)', '전체 대관', '좌식', '테라스', '루프탑', '빔프로젝터', '대형 모니터', '마이크·스피커', '노래방', '주차', '발레파킹', '콜키지', '케이크 반입', '생일 장식 가능', '유아 의자', '반려동물 동반', '바베큐', '엘리베이터', '와이파이', '세금계산서'];
export const PRIVATE = { none: '대관 없음', partial: '일부 구역·룸 대관', full: '전체 대관 가능' };
export const DRINK = { sell: '주류 판매', corkage: '주류 판매·콜키지 가능', none: '주류 없음' };

export const VENUE_ALTERS = [
  `ALTER TABLE spaces ADD COLUMN venue_type TEXT DEFAULT 'partyroom'`,
  `ALTER TABLE spaces ADD COLUMN group_json TEXT DEFAULT '{}'`,
  `ALTER TABLE booking_requests ADD COLUMN detail_json TEXT DEFAULT '{}'`,
];
export const GROUP_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS group_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL, user_id INTEGER,
    region_id INTEGER, date TEXT NOT NULL, time TEXT DEFAULT '', people INTEGER NOT NULL,
    types_json TEXT DEFAULT '[]', needs_json TEXT DEFAULT '[]', purpose TEXT DEFAULT '', budget INTEGER DEFAULT 0,
    message TEXT DEFAULT '', name TEXT NOT NULL, phone TEXT NOT NULL,
    status TEXT DEFAULT 'open', picked_offer INTEGER, ip_hash TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_greq_status ON group_requests(status, date)`,
  `CREATE TABLE IF NOT EXISTS group_offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL, space_id INTEGER NOT NULL,
    price TEXT DEFAULT '', message TEXT NOT NULL, status TEXT DEFAULT 'sent', created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(request_id, space_id))`,
];

const t = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
/** 호스트가 보낸 단체 정보 정리 */
export function normalizeGroup(g = {}) {
  const courses = (Array.isArray(g.courses) ? g.courses : []).map(c => ({ name: t(c.name, 40), price: toWon(c.price, 0), desc: t(c.desc, 160) })).filter(c => c.name && c.price > 0).slice(0, 10);
  const o = {
    cuisine: t(g.cuisine, 40), menu: t(g.menu, 160), hours: t(g.hours, 120), closed: t(g.closed, 60),
    seats: clamp(toInt(g.seats, 0), 0, 1000), rooms: t(g.rooms, 120),
    min_people: clamp(toInt(g.min_people, 0), 0, 500), min_spend: Math.max(0, toWon(g.min_spend, 0)), per_person: Math.max(0, toWon(g.per_person, 0)),
    private: PRIVATE[g.private] ? g.private : 'none', private_text: t(g.private_text, 160),
    drink: DRINK[g.drink] ? g.drink : '', corkage: t(g.corkage, 80), lead: t(g.lead, 60), deposit: t(g.deposit, 120), courses,
  };
  return o;
}
export const groupOf = (s) => ({ courses: [], ...parseJSON(s.group_json, {}) });
/** 1인 최저 금액 */
export function perPerson(g) { const v = [...(g.courses || []).map(c => c.price), g.per_person].filter(x => x > 0); return v.length ? Math.min(...v) : 0; }
export function groupIssues(s) {
  const g = groupOf(s), out = [];
  if (!g.courses.length && !g.per_person && !g.min_spend) out.push('단체 메뉴(1인 가격)나 1인 예산, 최소 주문 금액 중 하나는 적어 주세요.');
  if (!g.min_people) out.push('단체 예약을 몇 명부터 받는지 적어 주세요.');
  if (!g.hours) out.push('영업시간을 적어 주세요.');
  return out;
}
export function diningPrice(s) {
  const g = groupOf(s), p = perPerson(g);
  return p ? `1인 ${won(p)}~` : g.min_spend ? `최소 주문 ${won(g.min_spend)}` : '단체 요금 문의';
}
export function diningFacts(s, slots, amenities) {
  const g = groupOf(s);
  return [
    ['업종', [venueName(s.venue_type), g.cuisine].filter(Boolean).join(' · ')],
    ['위치', [s.region_name, s.address].filter(Boolean).join(' · ')],
    ['단체 인원', `${g.min_people || s.capacity_std}명부터 최대 ${s.capacity_max}명${g.seats ? ` · 전체 ${g.seats}석` : ''}`],
    ['1인 가격', perPerson(g) ? `${won(perPerson(g))}부터` : ''],
    ['최소 주문', g.min_spend ? won(g.min_spend) : ''],
    ['룸·대관', [PRIVATE[g.private], g.rooms, g.private_text].filter(Boolean).join(' · ')],
    ['대관 요금', slots.length ? slots.map(x => `${x.name}(${x.start_time}~${x.end_time}) 평일 ${won(x.price_weekday)}`).join(', ') : ''],
    ['대표 메뉴', g.menu], ['영업시간', [g.hours, g.closed ? `휴무 ${g.closed}` : ''].filter(Boolean).join(' · ')],
    ['주류', [DRINK[g.drink], g.corkage].filter(Boolean).join(' · ')], ['예약 기한', g.lead], ['예약금', g.deposit],
    ['시설', amenities.slice(0, 10).join(', ')],
  ].filter(([, v]) => v);
}
export function diningFaq(s, slots, amenities) {
  const g = groupOf(s), n = s.name, has = (k) => amenities.includes(k), out = [];
  out.push({ q: `${n} 단체 예약은 몇 명부터 되나요?`, a: `${g.min_people || s.capacity_std}명부터 최대 ${s.capacity_max}명까지 받아요.${g.lead ? ` 예약은 ${g.lead}까지 해 주세요.` : ''}` });
  if (g.courses.length || g.per_person) out.push({ q: `${n} 단체 메뉴는 얼마인가요?`, a: g.courses.length ? `${g.courses.map(c => `${c.name} 1인 ${won(c.price)}`).join(', ')}이에요.${g.min_spend ? ` 최소 주문 금액은 ${won(g.min_spend)}이에요.` : ''}` : `1인 ${won(g.per_person)} 정도예요.` });
  if (g.private !== 'none') out.push({ q: '룸이나 전체 대관이 되나요?', a: `네. ${g.private === 'full' ? '매장 전체를 빌릴 수 있어요.' : '룸이나 일부 구역을 따로 쓸 수 있어요.'} ${[g.rooms, g.private_text].filter(Boolean).join('. ')}`.trim() });
  if (has('케이크 반입') || has('생일 장식 가능')) out.push({ q: '생일 케이크나 장식을 가져가도 되나요?', a: [has('케이크 반입') ? '케이크를 가져와도 돼요.' : '', has('생일 장식 가능') ? '간단한 생일 장식도 할 수 있어요. 벽에 붙이는 장식은 미리 물어봐 주세요.' : ''].filter(Boolean).join(' ') });
  if (s.parking) out.push({ q: '주차할 수 있나요?', a: s.parking });
  out.push({ q: '단체 예약은 어떻게 하나요?', a: '이 화면의 단체 예약 신청에 날짜, 시간, 인원을 적어 보내면 매장이 가능 여부와 준비 사항을 답해 드려요. 예약금은 매장이 안내하는 방법으로 내면 돼요.' });
  return out;
}
/** 검수 전 소개 글 초안 */
export function diningDraft(s, region, amenities) {
  const g = groupOf(s), v = venueName(s.venue_type), p = perPerson(g), where = region ? `${region.gu ? region.gu + ' ' : ''}${region.name}` : '';
  return {
    intro: [region ? region.name : '', g.cuisine || v, `단체 ${g.min_people || 8}~${s.capacity_max}명`, p ? `1인 ${won(p)}부터` : ''].filter(Boolean).join(' · ').slice(0, 120),
    description: [
      `${s.name}${josa(s.name, '은', '는')} ${where ? where + '에 있는 ' : ''}${g.cuisine ? g.cuisine + ' ' : ''}${v}이에요. ${g.min_people || 8}명부터 최대 ${s.capacity_max}명까지 단체 예약을 받아 회식, 생일, 동창회, 모임 식사에 잘 맞아요.`,
      g.courses.length ? `단체 메뉴는 ${g.courses.length}가지예요. ${g.courses.map(c => `${c.name}(1인 ${won(c.price)})`).join(', ')}.${g.menu ? ` 대표 메뉴: ${g.menu}` : ''}` : g.menu ? `대표 메뉴: ${g.menu}` : '',
      g.private !== 'none' ? `${g.private === 'full' ? '매장 전체를 빌려 우리끼리 모일 수 있어요.' : '룸이나 일부 구역을 따로 쓸 수 있어요.'}${g.rooms ? ` 룸 안내: ${g.rooms}` : ''}` : g.rooms,
      amenities.length ? `준비된 시설: ${amenities.slice(0, 8).join(', ')}` : '',
      '날짜와 인원을 남겨 주시면 가능한 자리와 메뉴를 안내해 드려요. 알레르기나 채식처럼 미리 알아야 할 점도 함께 적어 주세요.',
    ].filter(Boolean).join('\n\n'),
  };
}

export const PURPOSES = ['회식', '생일파티', '동창회·동호회', '돌잔치·가족 모임', '송년회·신년회', '세미나·행사 뒤풀이', '기타'];
export const NEEDS = ['룸(프라이빗)', '전체 대관', '빔프로젝터', '마이크', '주차', '케이크 반입', '유아 의자', '콜키지', '반려동물 동반'];
/** 단체 예약 신청에 붙는 추가 항목 */
export function requestDetail(b) {
  const d = {
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time || '') ? b.time : '', purpose: t(b.purpose, 30), budget: Math.max(0, toWon(b.budget, 0)),
    menu: t(b.menu, 60), needs: (Array.isArray(b.needs) ? b.needs : b.needs ? [b.needs] : []).map(x => t(x, 20)).filter(Boolean).slice(0, 9),
  };
  return Object.fromEntries(Object.entries(d).filter(([, v]) => (Array.isArray(v) ? v.length : v)));
}

/** 매장 카드 */
export function diningCard(s, wish = '') {
  const g = groupOf(s), photo = String(parseJSON(s.photos_json, [])[0] || '/assets/placeholder.svg').replace('#keep', '');
  return `<div class="card-w"><a class="card space-card" href="/space/${esc(s.slug)}" data-space="${s.id}">
  <div class="card-img"><img src="${esc(photo)}" alt="${esc(s.name)} ${esc(venueName(s.venue_type))} 단체석" loading="lazy" width="600" height="400"><div class="badges"><span class="badge">${esc(g.cuisine || venueName(s.venue_type))}</span></div></div>
  <div class="card-b"><div class="card-t">${esc(s.name)}</div><div class="card-s">${esc(s.region_name || '')} · 단체 ${g.min_people || s.capacity_std}~${s.capacity_max}명${g.private === 'full' ? ' · 전체 대관' : g.private === 'partial' ? ' · 룸' : ''}</div><div class="price"><span class="p-now">${esc(diningPrice(s))}</span></div></div></a>${wish}</div>`;
}
