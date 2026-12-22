// /price — 파티룸 대여 가격 통계. 등록된 공간의 요금표를 그때그때 계산해 보여 준다(추정·외부 수치 없음).
import { pageCtx, LIVE_SQL, LIVE_PARAMS } from '../lib/page.js';
import { layout, breadcrumbs, hostCta, faqHtml, faqJsonLd, sectionTitle } from '../lib/html.js';
import { html, esc, won, todayStr } from '../lib/util.js';
import { all, regionPath, regionUrl } from '../lib/db.js';
import { SAMPLE_HOST_ID } from '../lib/seo.js';
import { median } from '../lib/landing.js';

export async function priceStats(db, regions) {
  const rows = await all(db, `SELECT s.id, s.region_id, s.capacity_std, s.capacity_max, sl.name AS slot, sl.kind, sl.start_time, sl.end_time, sl.price_weekday AS wk, sl.price_fri AS fri, sl.price_weekend AS sat, sl.price_sun AS sun, sl.base_people, sl.extra_fee
    FROM slots sl JOIN spaces s ON s.id = sl.space_id WHERE sl.active = 1 AND sl.kind != 'hourly' AND ${LIVE_SQL} AND s.host_id != ${SAMPLE_HOST_ID}`, LIVE_PARAMS());
  const kindOf = (r) => { const h = (t) => Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60; const a = h(r.start_time), b = h(r.end_time), len = b <= a ? b + 24 - a : b - a; return len > 16 ? 'all' : b <= a || a >= 17 ? 'night' : len >= 8 ? 'all' : 'day'; };
  const stat = (list, k) => { const v = list.map(r => r[k]).filter(x => x > 0); return v.length ? { min: Math.min(...v), mid: median(v), max: Math.max(...v), n: v.length } : null; };
  const spaces = new Map(rows.map(r => [r.id, r]));
  const block = (name, list, href) => ({ name, href, n: new Set(list.map(r => r.id)).size, wk: stat(list, 'wk'), fri: stat(list.map(r => ({ v: r.fri || r.wk })), 'v'), sat: stat(list, 'sat') });
  const byKind = [['day', '낮 타임'], ['night', '밤 타임(다음 날 퇴실 포함)'], ['all', '올데이·긴 시간']].map(([k, n]) => block(n, rows.filter(r => kindOf(r) === k))).filter(b => b.n >= 3);
  const city = new Map(); for (const r of rows) { const reg = regions.byId.get(r.region_id); if (!reg) continue; const top = regionPath(regions, reg)[0]; if (!city.has(top.id)) city.set(top.id, []); city.get(top.id).push(r); }
  const byCity = [...city].map(([id, l]) => block(regions.byId.get(id).name, l, regionUrl(regions, regions.byId.get(id)))).filter(b => b.n >= 2).sort((a, b) => b.n - a.n);
  const bySize = [['최대 12명 이하', r => r.capacity_max <= 12], ['최대 13~20명', r => r.capacity_max > 12 && r.capacity_max <= 20], ['최대 21명 이상', r => r.capacity_max > 20]].map(([n, fn]) => block(n, rows.filter(fn))).filter(b => b.n >= 2);
  const extra = [...spaces.values()].map(r => r.extra_fee).filter(x => x > 0);
  return { n: spaces.size, slots: rows.length, all: block('전체', rows), byKind, byCity, bySize, extra: extra.length ? { min: Math.min(...extra), mid: median(extra), max: Math.max(...extra), n: extra.length } : null };
}
export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, regions, site } = p;
  const st = await priceStats(p.db, regions);
  const today = todayStr(), url = `${site}/price`;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티룸 찾기', href: '/spaces' }, { name: '파티룸 가격', href: '/price' }], site);
  const ok = st.n >= 5 && st.all.wk && st.all.sat;
  const day = st.byKind.find(b => b.name.startsWith('낮')), night = st.byKind.find(b => b.name.startsWith('밤'));
  const ans = ok ? `파티룸 한 타임 대여 요금의 중간값은 평일 ${won(st.all.wk.mid)}, 토요일 ${won(st.all.sat.mid)}이에요(오늘의파티룸 등록 ${st.n}곳, 요금표 ${st.slots}개, ${today} 기준). ${day && night && day.wk && night.wk ? `평일 기준 낮 타임은 ${won(day.wk.mid)}, 밤 타임은 ${won(night.wk.mid)}이 중간값이에요. ` : ''}기준 인원을 넘으면 1인당 추가 요금이 붙어요.` : '등록 공간이 늘어나면 가격 통계를 보여 드려요.';
  const cell = (s) => s ? `<b>${won(s.mid)}</b><small>${won(s.min)}~${won(s.max)}</small>` : '-';
  const table = (cap, list, head) => list.length ? `<div class="tbl-scroll"><table class="tbl price-tbl"><caption>${esc(cap)}</caption><thead><tr><th scope="col">${head}</th><th scope="col">공간 수</th><th scope="col">평일(월~목)</th><th scope="col">금요일</th><th scope="col">토요일·공휴일</th></tr></thead><tbody>${list.map(b => `<tr><th scope="row">${b.href ? `<a href="${b.href}">${esc(b.name)}</a>` : esc(b.name)}</th><td>${b.n}곳</td><td>${cell(b.wk)}</td><td>${cell(b.fri)}</td><td>${cell(b.sat)}</td></tr>`).join('')}</tbody></table></div>` : '';
  const faqs = ok ? [
    { q: '파티룸 대여 가격은 보통 얼마인가요?', a: ans },
    { q: '파티룸은 평일과 주말 가격이 얼마나 다른가요?', a: `등록된 요금표의 중간값으로 보면 평일 ${won(st.all.wk.mid)}, 금요일 ${won(st.all.fri.mid)}, 토요일 ${won(st.all.sat.mid)}이에요. 토요일은 평일의 약 ${(st.all.sat.mid / st.all.wk.mid).toFixed(1)}배예요.` },
    ...(st.extra ? [{ q: '파티룸 추가 인원 요금은 얼마인가요?', a: `추가 요금을 받는 ${st.extra.n}곳을 보면 1인당 ${st.extra.min === st.extra.max ? won(st.extra.min) : `${won(st.extra.min)}~${won(st.extra.max)}(중간값 ${won(st.extra.mid)})`}이에요. 기준 인원을 넘는 사람 수만큼 더해서 총액을 계산하세요.` }] : []),
    { q: '파티룸을 싸게 빌리려면 어떻게 하나요?', a: '평일 낮 타임이 가장 부담이 적어요. 날짜가 유연하면 요일을 옮기고, 일정이 임박했다면 비는 시간을 할인해 올린 오늘 특가와 내일 특가를 먼저 확인하세요.' },
  ] : [];
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <h1>파티룸 대여 가격, 실제 요금표로 계산한 중간값</h1>
  <p class="lead">등록된 파티룸의 요금표를 모아 요일·시간대·지역·인원별로 계산했어요. 호스트가 요금을 바꾸면 이 화면도 바로 따라 바뀌어요.</p>
  <div class="answer"><p>${esc(ans)}</p></div>
  ${ok ? `${sectionTitle('시간대별 가격')}${table('한 타임 기본 요금의 중간값과 최저~최고', st.byKind, '시간대')}
  ${sectionTitle('지역별 가격')}${table('시·도별 한 타임 기본 요금', st.byCity, '지역')}
  ${sectionTitle('인원 규모별 가격')}${table('최대 수용 인원별 한 타임 기본 요금', st.bySize, '규모')}
  <div class="ag-card" style="margin-top:18px"><h3>이 숫자를 읽는 법</h3><ul><li>굵은 글씨는 중간값(크기순으로 가운데 있는 값), 작은 글씨는 가장 낮은 요금과 가장 높은 요금이에요.</li><li>낮·밤·올데이처럼 시간대로 파는 요금만 계산했고, 할인 특가와 추가 인원 요금, 보증금은 넣지 않았어요.</li><li>오늘의파티룸에 등록된 ${st.n}곳만의 값이라 전국 전체 시세와는 다를 수 있어요. 곳수가 적은 줄은 참고로만 보세요.</li></ul></div>` : ''}
  <div class="hero-ctl" style="margin-top:18px"><a class="btn btn-p" href="/spaces">조건에 맞는 파티룸 찾기</a><a class="btn btn-o" href="/planner#split">1인당 비용 계산하기</a><a class="btn btn-o" href="/deals/today">오늘 특가</a></div>
  <p class="muted"><a href="/magazine/partyroom-price-guide">가격이 정해지는 원리와 아끼는 법</a> · <a href="/magazine/split-the-bill-partyroom">비용 나누기</a> · <a href="/magazine/partyroom-pricing-strategy">호스트용 요금표 만들기</a></p>
</div></section>
<section class="sec"><div class="wrap">${faqHtml(faqs)}</div></section>${hostCta(settings)}`;
  return html(layout({
    settings, regions, region: p.region, site, nav: 'spaces',
    title: `파티룸 가격 — 요일·시간대·지역별 대여 요금 통계 | ${settings.site_name}`,
    description: ok ? `파티룸 대여 가격 중간값: 평일 ${won(st.all.wk.mid)}, 토요일 ${won(st.all.sat.mid)}. 등록된 ${st.n}곳의 실제 요금표로 낮·밤 타임, 지역, 인원별 가격을 비교했어요.` : '등록된 파티룸의 실제 요금표로 계산한 가격 통계.',
    keywords: '파티룸 가격, 파티룸 대여 가격, 파티룸 비용, 파티룸 대여료, 파티룸 평균 가격, 파티룸 주말 가격, 파티룸 올나잇 가격, 서울 파티룸 가격',
    canonical: url, noindex: !ok,
    jsonld: [bc.ld, faqJsonLd(faqs), ok && { '@context': 'https://schema.org', '@type': 'Dataset', name: '파티룸 대여 가격 통계', description: `오늘의파티룸에 등록된 파티룸 ${st.n}곳의 요금표 ${st.slots}개로 계산한 요일·시간대·지역·인원별 한 타임 대여 요금(최저, 중간값, 최고).`, url, inLanguage: 'ko-KR', isAccessibleForFree: true, dateModified: today, temporalCoverage: today, spatialCoverage: { '@type': 'Place', name: '대한민국' }, creator: { '@id': `${site}/#org`, '@type': 'Organization', name: settings.site_name, url: site }, variableMeasured: ['평일 요금', '금요일 요금', '토요일 요금'] }],
    body,
  }));
}
