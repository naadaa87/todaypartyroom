// /compare?ids=1,2,3 — 공간 나란히 비교
import { pageCtx, liveSpaces } from '../lib/page.js';
import { layout } from '../lib/html.js';
import { all } from '../lib/db.js';
import { html, esc, won, parseJSON, toInt } from '../lib/util.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const ids = [...new Set((p.url.searchParams.get('ids') || '').split(',').map(x => toInt(x)).filter(Boolean))].slice(0, 4);
  const spaces = ids.length ? await liveSpaces(p.db, { ids, limit: 4 }) : [];
  spaces.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const slots = spaces.length ? await all(p.db, `SELECT * FROM slots WHERE active = 1 AND space_id IN (${spaces.map(() => '?').join(',')}) ORDER BY sort, id`, spaces.map(s => s.id)) : [];
  const am = new Map(spaces.map(s => [s.id, parseJSON(s.amenities_json, [])]));
  const allAm = [...new Set(spaces.flatMap(s => am.get(s.id)))];
  const row = (label, fn) => `<tr><th>${label}</th>${spaces.map(s => `<td>${fn(s)}</td>`).join('')}</tr>`;
  const body = `<section class="sec sec-top"><div class="wrap">
    <h1>공간 비교</h1>
    ${spaces.length < 2 ? `<div class="empty"><p>비교할 공간을 2곳 이상 담아 주세요. 공간 카드의 하트로 찜한 뒤 「파티룸 찾기」 아래 비교 버튼을 누르면 돼요.</p><a class="btn btn-p" href="/spaces">파티룸 찾기</a></div>` : `
    <div class="tbl-scroll"><table class="tbl cmp"><thead><tr><th></th>${spaces.map(s => `<th><a href="/space/${esc(s.slug)}"><img src="${esc(String(parseJSON(s.photos_json, ['/assets/placeholder.svg'])[0] || '/assets/placeholder.svg').replace('#keep', ''))}" alt="" width="160" height="120" loading="lazy"><b>${esc(s.name)}</b></a></th>`).join('')}</tr></thead><tbody>
      ${row('지역', s => esc(s.region_name || '-'))}
      ${row('인원', s => `기준 ${s.capacity_std}명 · 최대 ${s.capacity_max}명`)}
      ${row('요금(평일 / 주말)', s => slots.filter(sl => sl.space_id === s.id).map(sl => `${esc(sl.name)} ${won(sl.price_weekday)} / ${won(sl.price_weekend)}`).join('<br>') || '-')}
      ${row('추가 인원', s => { const sl = slots.find(x => x.space_id === s.id); return sl && sl.extra_fee ? `1인 ${won(sl.extra_fee)}` : '-'; })}
      ${row('면적', s => s.area_m2 ? `${s.area_m2}㎡ (약 ${Math.round(s.area_m2 / 3.3)}평)` : '-')}
      ${row('별점', s => s.review_n ? `★ ${s.rating} (${s.review_n})` : '아직 없음')}
      ${allAm.map(a => row(esc(a), s => am.get(s.id).includes(a) ? '<span class="yes">있음</span>' : '<span class="no">-</span>')).join('')}
      ${row('주차', s => esc(s.parking || '-'))}
      ${row('예약', s => [s.booking_url ? '예약 링크' : '', s.booking_tel ? '전화' : '', s.booking_kakao ? '카카오톡' : ''].filter(Boolean).join(' · ') || '예약 신청')}
      ${row('', s => `<a class="btn btn-p btn-s" href="/space/${esc(s.slug)}">자세히 보기</a>`)}
    </tbody></table></div>`}
  </div></section>`;
  return html(layout({ settings, regions: p.regions, region: p.region, site, nav: 'spaces', title: `공간 비교 — ${settings.site_name}`, description: '찜한 파티룸의 요금·인원·시설을 나란히 비교하세요.', noindex: true, body }));
}
