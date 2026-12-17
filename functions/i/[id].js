// /i/{id} — 초대장 보기(받은 사람) · 관리(만든 사람, ?k=)
import { pageCtx } from '../../lib/page.js';
import { layout } from '../../lib/html.js';
import { html, esc, todayStr, DAY_KO, dayOfWeek } from '../../lib/util.js';
import { one, all, run } from '../../lib/db.js';
import { playHead } from '../../lib/play-ui.js';
import { inviteCover, brandImg, ogImage } from '../../lib/media.js';
import { ASSET_V } from '../../lib/asset-version.js';
import { notFound } from '../[[path]].js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const inv = await one(p.db, `SELECT * FROM invites WHERE id = ? AND status = 'ok'`, [String(context.params.id || '')]);
  if (!inv) return notFound(p);
  const k = p.url.searchParams.get('k') || '', mine = !!k && k === inv.edit_key;
  if (!mine) context.waitUntil?.(run(p.db, 'UPDATE invites SET views = views + 1 WHERE id = ?', [inv.id]));
  const rs = await all(p.db, 'SELECT id, name, status, guests, note FROM invite_rsvps WHERE invite_id = ? ORDER BY id', [inv.id]);
  const yes = rs.filter(r => r.status === 'yes'), maybe = rs.filter(r => r.status === 'maybe'), no = rs.filter(r => r.status === 'no');
  const heads = yes.reduce((a, r) => a + r.guests, 0);
  const cover = inviteCover(inv.cover), url = `${site}/i/${inv.id}`;
  let when = '', dday = '';
  if (inv.date) {
    when = `${Number(inv.date.slice(5, 7))}월 ${Number(inv.date.slice(8, 10))}일 (${DAY_KO[dayOfWeek(inv.date)]})${inv.time ? ` ${inv.time}` : ''}`;
    const diff = Math.round((Date.parse(inv.date + 'T00:00:00Z') - Date.parse(todayStr() + 'T00:00:00Z')) / 86400000);
    dday = diff > 0 ? `D-${diff}` : diff === 0 ? '오늘' : '지난 모임';
  } else if (inv.time) when = inv.time;
  const row = (t, d) => (d ? `<div><dt>${t}</dt><dd>${d}</dd></div>` : '');
  const ST = { yes: '참석', maybe: '미정', no: '불참' };
  const manage = mine ? `<div class="iv-manage"><b>초대장 관리 화면이에요</b><p>이 주소는 만든 사람만 알고 있어야 해요. 손님에게는 아래 초대 링크를 보내 주세요.</p>
    <div class="iv-link"><input readonly value="${esc(url)}" aria-label="초대 링크" onclick="this.select()"><button type="button" class="btn btn-d" data-copy="${esc(url)}">초대 링크 복사</button></div>
    <div class="pl-act"><a class="btn btn-o" href="/invite?id=${esc(inv.id)}&k=${esc(k)}">내용 고치기</a><button type="button" class="btn btn-o" data-iv-del>초대장 지우기</button></div>
    <p class="muted">열어 본 횟수 ${inv.views} · 참석 ${heads}명(답장 ${yes.length}건) · 미정 ${maybe.length} · 불참 ${no.length}</p>
    ${rs.length ? `<table class="pp-t iv-rt"><tbody>${rs.map(r => `<tr><th>${esc(r.name)}</th><td><b class="st-${r.status}">${ST[r.status]}</b>${r.status === 'yes' && r.guests > 1 ? ` ${r.guests}명` : ''}</td><td>${esc(r.note)}</td><td><button type="button" class="link" data-rsvp-del="${r.id}">지우기</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">아직 받은 답장이 없어요.</p>'}</div>` : '';
  const body = `<section class="sec sec-top"><div class="wrap iv-wrap" data-invite="${esc(inv.id)}" data-k="${mine ? esc(k) : ''}" data-date="${esc(inv.date)}" data-time="${esc(inv.time)}" data-title="${esc(inv.title)}" data-place="${esc(inv.place)}">
  ${manage}
  <article class="iv-card iv-full">
    <div class="iv-cover">${brandImg(cover, '', { lazy: false })}${dday ? `<span class="iv-dday">${dday}</span>` : ''}</div>
    <div class="iv-body">
      <p class="iv-k">INVITATION</p>
      <h1 class="iv-t">${esc(inv.title)}</h1>
      ${inv.host_name ? `<p class="iv-from">${esc(inv.host_name)} 드림</p>` : ''}
      <dl class="iv-info">${row('언제', esc(when))}${row('어디서', esc(inv.place) + (inv.place_url ? ` <a href="${esc(inv.place_url)}" target="_blank" rel="nofollow noopener ugc">위치 보기</a>` : ''))}${row('드레스코드', esc(inv.dress))}${row('회비', esc(inv.fee))}${row('가져올 것', esc(inv.bring))}</dl>
      ${inv.message ? `<p class="iv-msg">${esc(inv.message).replace(/\n/g, '<br>')}</p>` : ''}
      <div class="pl-act c"><button type="button" class="btn btn-o" data-iv-share>공유하기</button>${inv.date ? '<button type="button" class="btn btn-o" data-ics>캘린더에 넣기</button>' : ''}</div>
    </div>
    ${inv.rsvp_on ? `<div class="iv-rsvp">
      <h2>참석 여부를 알려 주세요</h2>
      <p class="muted" data-rsvp-state>${yes.length ? `지금까지 ${heads}명이 참석한다고 답했어요.` : '첫 번째로 답장을 남겨 보세요.'}</p>
      ${yes.length ? `<div class="jlist">${yes.map(r => `<span class="uchip">${esc(r.name)}${r.guests > 1 ? `<em>+${r.guests - 1}</em>` : ''}</span>`).join('')}</div>` : ''}
      ${mine ? '' : `<form class="pl-form" data-rsvp-form>
        <div class="iv-st"><button type="button" class="on" data-st="yes">참석</button><button type="button" data-st="maybe">미정</button><button type="button" data-st="no">불참</button></div><input type="hidden" name="status" value="yes">
        <div class="pl-row"><label class="pl-l">이름<input name="name" maxlength="12" required placeholder="예: 지은"></label><label class="pl-l">인원(나 포함)<select name="guests">${[1, 2, 3, 4, 5, 6].map(n => `<option>${n}</option>`).join('')}</select></label></div>
        <label class="pl-l">한마디 <small>선택</small><input name="note" maxlength="80" placeholder="예: 30분쯤 늦어요"></label>
        <p class="msg pl-msg"></p><button class="btn btn-p btn-lg" type="submit">답장 보내기</button>
      </form>`}</div>` : ''}
  </article>
  <div class="iv-foot"><p>${esc(settings.site_name)}에서 만든 초대장이에요.</p><div class="chips"><a class="chip" href="/invite">나도 초대장 만들기</a><a class="chip" href="/planner">준비물·N빵 계산</a><a class="chip" href="/games">파티게임</a><a class="chip" href="/spaces">파티룸 찾기</a></div><button type="button" class="link" data-iv-report>이 초대장 신고</button></div>
</div></section>
<script src="/assets/prep.js?v=${ASSET_V}" defer></script>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'prep', extraHead: playHead, noindex: true,
    title: `${inv.title} — 초대장`, description: `${when ? when + ' · ' : ''}${inv.place ? inv.place + ' · ' : ''}참석 여부를 알려 주세요.`,
    og: { image: ogImage(site, cover) }, body,
  }));
}
