// /ranking — 활동 랭킹(주간·월간·누적), 인기 파티룸, 등급·점수·뱃지 안내
import { pageCtx, LIVE_SQL, LIVE_PARAMS } from '../lib/page.js';
import { layout, breadcrumbs, sectionTitle } from '../lib/html.js';
import { all } from '../lib/db.js';
import { html, esc } from '../lib/util.js';
import { ranking, levelOf, LEVELS, POINT_RULES, BADGES } from '../lib/members.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const period = ['week', 'month', 'all'].includes(p.url.searchParams.get('p')) ? p.url.searchParams.get('p') : 'week';
  const [rows, spaces] = await Promise.all([
    ranking(p.db, period, 50),
    all(p.db, `SELECT s.id, s.name, s.slug, s.views, r.name AS region_name,
      (SELECT COUNT(*) FROM wishlist w WHERE w.space_id = s.id) AS wishes,
      (SELECT COUNT(*) FROM reviews rv WHERE rv.space_id = s.id AND rv.status = 'visible') AS review_n,
      (SELECT ROUND(AVG(rating), 1) FROM reviews rv WHERE rv.space_id = s.id AND rv.status = 'visible' AND rv.rating > 0) AS rating
      FROM spaces s LEFT JOIN regions r ON r.id = s.region_id WHERE ${LIVE_SQL} ORDER BY (s.views + wishes * 20 + review_n * 30) DESC LIMIT 10`, LIVE_PARAMS()),
  ]);
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || `<b>${i + 1}</b>`;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '랭킹', href: '/ranking' }], site);
  const body = `<section class="sec sec-top"><div class="wrap">
    ${bc.html}
    <h1>랭킹</h1>
    <p class="lead">글을 쓰고, 리뷰를 남기고, 출석할수록 점수가 쌓여요. 점수는 등급과 랭킹에 쓰이는 활동 기록이에요.</p>
    <div class="rk-grid">
      <div>
        ${sectionTitle('활동 랭킹')}
        <div class="tabs"><a class="tab${period === 'week' ? ' on' : ''}" href="/ranking">이번 주</a><a class="tab${period === 'month' ? ' on' : ''}" href="/ranking?p=month">이번 달</a><a class="tab${period === 'all' ? ' on' : ''}" href="/ranking?p=all">누적</a></div>
        ${rows.length ? `<ol class="rank">${rows.map((r, i) => { const lv = levelOf(r.exp); return `<li class="${i < 3 ? 'top' : ''}" data-uid="${r.id}"><span class="rk-n">${medal(i)}</span><span class="rk-a">${esc(r.avatar || '🎉')}</span><span class="rk-u"><b>${esc(r.nickname)}</b><small>${lv.icon} Lv.${lv.lv} ${esc(lv.name)}</small></span><span class="rk-s">${Number(r.score).toLocaleString('ko-KR')}점</span></li>`; }).join('')}</ol>` : '<div class="empty"><p>아직 순위가 없어요. 출석 체크부터 시작해 보세요.</p><a class="btn btn-p" href="/me" data-need-login>출석하러 가기</a></div>'}
      </div>
      <div>
        ${sectionTitle('인기 파티룸')}
        ${spaces.length ? `<ol class="rank sp">${spaces.map((s, i) => `<li><span class="rk-n">${medal(i)}</span><a class="rk-u" href="/space/${esc(s.slug)}"><b>${esc(s.name)}</b><small>${esc(s.region_name || '')} · 조회 ${s.views}${s.wishes ? ` · 찜 ${s.wishes}` : ''}${s.review_n ? ` · ★${s.rating} (${s.review_n})` : ''}</small></a></li>`).join('')}</ol>` : '<p class="muted">등록된 공간이 늘어나면 순위가 보여요.</p>'}
      </div>
    </div>
  </div></section>
  <section class="sec"><div class="wrap">
    ${sectionTitle('등급')}
    <div class="lv-row">${LEVELS.map(l => `<div class="lv"><i>${l.icon}</i><b>Lv.${l.lv} ${esc(l.name)}</b><span>${l.min.toLocaleString('ko-KR')}점부터</span></div>`).join('')}</div>
    ${sectionTitle('점수 쌓는 법')}
    <table class="tbl"><thead><tr><th>활동</th><th>점수</th><th>하루 한도</th></tr></thead><tbody>${Object.entries(POINT_RULES).filter(([k]) => k !== 'admin').map(([, [pt, cap, label]]) => `<tr><td>${esc(label)}</td><td>+${pt}</td><td>${cap ? `${cap}회` : '-'}</td></tr>`).join('')}</tbody></table>
    <p class="muted">점수는 활동을 기록하는 숫자예요. 현금이나 할인으로 바꿀 수 없고, 도배나 부정 활동으로 쌓은 점수는 회수될 수 있어요.</p>
    ${sectionTitle('뱃지')}
    <div class="bd-row">${Object.entries(BADGES).map(([, [icon, name, how]]) => `<div class="bdg"><i>${icon}</i><b>${esc(name)}</b><span>${esc(how)}</span></div>`).join('')}</div>
  </div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'ranking',
    title: `랭킹 — 활동 점수·등급·뱃지와 인기 파티룸 | ${settings.site_name}`,
    description: '이번 주 활동 랭킹과 인기 파티룸 순위, 등급별 기준과 점수 쌓는 법, 받을 수 있는 뱃지를 확인하세요.',
    canonical: `${site}/ranking`, noindex: period !== 'week', jsonld: [bc.ld], body,
  }));
}
