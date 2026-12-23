// /dining/r/:token — 내 단체 문의와 받은 제안 (본인만 보는 링크, 검색 비노출)
import { pageCtx } from '../../../lib/page.js';
import { layout } from '../../../lib/html.js';
import { html, esc, won, redirect, parseJSON } from '../../../lib/util.js';
import { one, all } from '../../../lib/db.js';
import { pubRequest } from '../../../lib/group.js';
import { venueName } from '../../../lib/venues.js';
const ST = { open: ['제안 받는 중', 'warn'], picked: ['장소를 골랐어요', 'ok'], closed: ['마감', ''] };
export async function onRequestGet(context) {
  const p = await pageCtx(context), token = String(context.params.token || '');
  const r = /^[a-f0-9]{36}$/.test(token) ? await one(p.db, 'SELECT * FROM group_requests WHERE token = ?', [token]) : null;
  if (!r) return redirect('/dining');
  const offers = await all(p.db, `SELECT o.*, s.name, s.slug, s.venue_type, s.capacity_max, s.photos_json, rg.name AS region_name FROM group_offers o JOIN spaces s ON s.id = o.space_id LEFT JOIN regions rg ON rg.id = s.region_id WHERE o.request_id = ? AND s.status = 'approved' ORDER BY (o.id = ?) DESC, o.id`, [r.id, r.picked_offer || 0]);
  const q = pubRequest(p.regions, r), [sl, sc] = ST[r.status] || ST.closed;
  const rows = [['지역', q.region], ['일시', `${q.date} ${q.time || '시간 협의'}`], ['인원', `${q.people}명`], ['장소', q.types.join(', ')], ['모임', q.purpose], ['1인 예산', q.budget ? won(q.budget) : ''], ['필요한 것', q.needs.join(', ')], ['전할 말', q.message]].filter(x => x[1]);
  const body = `<section class="sec sec-top"><div class="wrap narrow"><p class="mini"><a href="/dining">단체 모임 식당·카페</a></p><h1>내 단체 문의</h1><p><span class="sup-st ${sc}">${sl}</span> <span class="mini">이 주소를 저장해 두면 언제든 다시 볼 수 있어요. 다른 사람과 공유하지 마세요.</span></p>
  <div class="glance"><h2>보낸 조건</h2><dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
  <h2 class="grp-h">받은 제안 <em>${offers.length}</em></h2>
  ${offers.length ? offers.map(o => `<div class="grp-offer${o.id === r.picked_offer ? ' on' : ''}"><a class="go-pic" href="/space/${esc(o.slug)}" target="_blank"><img src="${esc(String(parseJSON(o.photos_json, [])[0] || '/assets/placeholder.svg').replace('#keep', ''))}" alt="${esc(o.name)}" loading="lazy" width="160" height="120"></a><div><b><a href="/space/${esc(o.slug)}" target="_blank">${esc(o.name)}</a></b><span class="mini">${esc(o.region_name || '')} · ${esc(venueName(o.venue_type))} · 최대 ${o.capacity_max}명</span>${o.price ? `<p class="go-price">${esc(o.price)}</p>` : ''}<p>${esc(o.message).replace(/\n/g, '<br>')}</p>${r.status === 'open' ? `<button type="button" class="btn btn-p" data-group-pick="${o.id}" data-token="${esc(token)}" data-name="${esc(o.name)}">이곳으로 정하기</button>` : o.id === r.picked_offer ? '<p class="muted">연락처를 전달했어요. 매장이 곧 연락드려요.</p>' : ''}</div></div>`).join('') : `<p class="muted">${r.status === 'open' ? '아직 도착한 제안이 없어요. 조건에 맞는 곳이 확인하면 여기에 쌓여요. 급하다면 <a href="/dining">매장 목록</a>이나 <a href="/with/large">대형 파티룸</a>에서 바로 신청해 보세요.' : '제안 없이 마감됐어요.'}</p>`}
  ${r.status === 'open' ? `<p style="margin-top:18px"><button type="button" class="btn btn-o" data-group-close data-token="${esc(token)}">장소를 정했어요, 문의 마감</button></p>` : ''}</div></section>`;
  return html(layout({ settings: p.settings, regions: p.regions, region: p.region, site: p.site, title: `내 단체 문의 — ${p.settings.site_name}`, noindex: true, body }), 200, { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' });
}
