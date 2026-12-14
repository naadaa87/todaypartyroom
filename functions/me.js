// /me — 마이: 등급·점수·출석·뱃지, 찜, 예약 신청, 특가 코드, 내 글, 알림
import { pageCtx, liveSpaces } from '../lib/page.js';
import { layout, sectionTitle, spaceCard, cardGrid } from '../lib/html.js';
import { currentGuest } from '../lib/auth.js';
import { all } from '../lib/db.js';
import { html, esc, won, dateLabel, todayStr } from '../lib/util.js';
import { currentUser, levelOf, BADGES, POINT_RULES } from '../lib/members.js';
import { BOARDS, timeAgo } from '../lib/community.js';

const REQ_ST = { new: '확인 중', accepted: '가능', declined: '어려움', done: '완료' };
export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const [u, g] = await Promise.all([currentUser(context), currentGuest(context)]);
  const phone = (u && u.phone) || (g && g.phone) || '';
  const claims = (u || phone) ? await all(p.db, `SELECT c.*, s.name AS space_name, s.slug, s.booking_tel, s.booking_kakao, s.booking_url, sl.name AS slot_name FROM claims c JOIN spaces s ON s.id = c.space_id LEFT JOIN slots sl ON sl.id = c.slot_id
    WHERE ${u ? '(c.user_id = ? OR c.phone = ?)' : 'c.phone = ?'} ORDER BY c.issued_at DESC LIMIT 30`, u ? [u.id, phone || '-'] : [phone]) : [];
  const claimHtml = claims.length ? `<div class="claim-list">${claims.map(c => `<div class="claim ${c.status}"><div class="claim-code">${esc(c.code)}</div><div class="claim-b"><b><a href="/space/${esc(c.slug)}">${esc(c.space_name)}</a></b><span>${c.date ? esc(dateLabel(c.date)) : ''} ${esc(c.slot_name || '')} · ${won(c.price)} <s>${won(c.base_price)}</s></span><span class="muted">${c.status === 'used' ? '사용 완료' : c.status === 'expired' ? '만료' : `${esc((c.expires_at || '').slice(5, 16).replace('T', ' '))}까지 유효`}</span></div></div>`).join('')}</div>` : '<p class="muted">받은 특가 코드가 없어요. <a href="/deals/today">오늘 특가 보러 가기</a></p>';
  let body;
  if (!u) {
    body = `<section class="sec sec-top"><div class="wrap narrow"><h1>마이</h1>
      <div class="empty"><p>로그인하면 찜한 공간, 예약 신청, 활동 점수와 등급을 한곳에서 볼 수 있어요.</p><a class="btn btn-p" href="/login?next=/me">로그인</a><a class="btn btn-o" href="/signup?next=/me">회원가입</a></div>
      ${g ? `${sectionTitle('받은 특가 코드')}${claimHtml}` : ''}
      <div class="row-act"><button type="button" class="btn btn-o" data-open-subscribe>빈방 알림 받기</button></div>
    </div></section>`;
  } else {
    const lv = levelOf(u.exp);
    const [badges, wishIds, reqs, posts, logs, notis, subs] = await Promise.all([
      all(p.db, 'SELECT badge FROM user_badges WHERE user_id = ?', [u.id]),
      all(p.db, 'SELECT space_id FROM wishlist WHERE user_id = ? ORDER BY created_at DESC LIMIT 30', [u.id]),
      all(p.db, `SELECT b.*, s.name AS space_name, s.slug, s.booking_tel, s.booking_kakao, s.booking_url FROM booking_requests b JOIN spaces s ON s.id = b.space_id WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 20`, [u.id]),
      all(p.db, `SELECT id, board, title, comments_n, likes, created_at FROM posts WHERE user_id = ? AND status = 'ok' ORDER BY id DESC LIMIT 10`, [u.id]),
      all(p.db, 'SELECT action, points, created_at FROM points_log WHERE user_id = ? ORDER BY id DESC LIMIT 12', [u.id]),
      all(p.db, 'SELECT body, link, read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 10', [u.id]),
      phone ? all(p.db, `SELECT * FROM alert_subs WHERE contact = ? AND active = 1 ORDER BY created_at DESC`, [phone]) : [],
    ]);
    const wishes = wishIds.length ? await liveSpaces(p.db, { ids: wishIds.map(w => w.space_id), limit: 30 }) : [];
    const got = new Set(badges.map(b => b.badge));
    const attended = u.last_attend === todayStr();
    body = `<section class="sec sec-top"><div class="wrap">
      ${p.url.searchParams.get('welcome') ? '<div class="notice ok">가입을 환영해요! 가입 축하 100점을 드렸어요. 닉네임은 아래 「내 정보」에서 바꿀 수 있어요.</div>' : ''}
      <div class="me-card">
        <div class="me-av">${esc(u.avatar || '🎉')}</div>
        <div class="me-i"><h1>${esc(u.nickname)}</h1><p>${lv.icon} Lv.${lv.lv} ${esc(lv.name)} · 누적 ${u.exp.toLocaleString('ko-KR')}점</p>
          <div class="bar"><i style="width:${lv.pct}%"></i></div><small>${lv.next ? `다음 등급 「${esc(lv.next.name)}」까지 ${lv.toNext.toLocaleString('ko-KR')}점` : '가장 높은 등급이에요'}</small></div>
        <div class="me-att"><button type="button" class="btn ${attended ? 'btn-o' : 'btn-p'}" data-attend ${attended ? 'disabled' : ''}>${attended ? '오늘 출석 완료' : '출석 체크 +10'}</button><small>연속 ${u.streak || 0}일째</small></div>
      </div>
      <nav class="me-nav"><a href="#wish">찜 ${wishes.length}</a><a href="#req">예약 신청 ${reqs.length}</a><a href="#claims">특가 코드 ${claims.length}</a><a href="#posts">내 글 ${posts.length}</a><a href="#badges">뱃지 ${got.size}</a><a href="#profile">내 정보</a></nav>
      ${notis.length ? `${sectionTitle('알림')}<ul class="noti">${notis.map(n => `<li class="${n.read ? '' : 'new'}">${n.link ? `<a href="${esc(n.link)}">${esc(n.body)}</a>` : esc(n.body)}<span>${timeAgo(n.created_at)}</span></li>`).join('')}</ul>` : ''}
      <div id="wish">${sectionTitle('찜한 공간')}${cardGrid(wishes.map(s => spaceCard(s, s.min_price)), '<p class="muted">마음에 드는 공간의 하트를 눌러 모아 보세요. <a href="/spaces">파티룸 찾기</a></p>')}</div>
      <div id="req">${sectionTitle('예약 신청')}${reqs.length ? `<div class="req-list">${reqs.map(r => `<div class="req ${r.status}"><div><b><a href="/space/${esc(r.slug)}">${esc(r.space_name)}</a></b><span class="pill st-${r.status}">${REQ_ST[r.status] || r.status}</span></div><p>${esc(dateLabel(r.date))} · ${esc(r.slot_name || '')} · ${r.people}명</p>${r.host_reply ? `<p class="reply"><b>호스트 답변</b> ${esc(r.host_reply)}</p>` : '<p class="muted">호스트가 확인하면 여기에 답이 보여요.</p>'}${r.status === 'accepted' ? `<p class="row-act">${r.booking_url ? `<a class="btn btn-p btn-s" href="${esc(r.booking_url)}" target="_blank" rel="noopener">예약하러 가기</a>` : ''}${r.booking_tel ? `<a class="btn btn-o btn-s" href="tel:${esc(r.booking_tel)}">전화</a>` : ''}${r.booking_kakao ? `<a class="btn btn-o btn-s" href="${esc(r.booking_kakao)}" target="_blank" rel="noopener">카카오톡</a>` : ''}</p>` : ''}</div>`).join('')}</div>` : '<p class="muted">공간 화면의 「예약 신청」으로 날짜와 인원을 보내면 호스트가 확인해 답해요.</p>'}</div>
      <div id="claims">${sectionTitle('받은 특가 코드')}${claimHtml}</div>
      <div id="posts">${sectionTitle('내가 쓴 글', '글쓰기', '/community/write')}${posts.length ? `<ul class="my-posts">${posts.map(x => `<li><a href="/community/post/${x.id}"><span class="tag">${esc((BOARDS[x.board] || {}).name || '')}</span>${esc(x.title)}</a><span>댓글 ${x.comments_n} · 공감 ${x.likes}</span></li>`).join('')}</ul>` : '<p class="muted">아직 쓴 글이 없어요. 후기나 꿀팁을 남기면 점수가 쌓여요.</p>'}</div>
      <div id="badges">${sectionTitle('뱃지', '받는 법', '/ranking')}<div class="bd-row">${Object.entries(BADGES).map(([k, [icon, name, how]]) => `<div class="bdg ${got.has(k) ? 'on' : 'off'}"><i>${icon}</i><b>${esc(name)}</b><span>${esc(how)}</span></div>`).join('')}</div></div>
      ${sectionTitle('최근 점수')}${logs.length ? `<ul class="plog">${logs.map(l => `<li><span>${esc((POINT_RULES[l.action] || [])[2] || l.action)}</span><b>${l.points >= 0 ? '+' : ''}${l.points}</b><small>${timeAgo(l.created_at)}</small></li>`).join('')}</ul>` : '<p class="muted">아직 기록이 없어요.</p>'}
      ${sectionTitle('빈방 알림')}${subs.length ? `<ul class="sub-list">${subs.map(s => `<li><span>${esc(s.channel)} · 지역 ${JSON.parse(s.regions_json || '[]').length}곳 · ${s.size ? s.size + '명 이상' : '인원 무관'}</span><button type="button" class="link" data-unsub="${s.id}">해지</button></li>`).join('')}</ul>` : '<p class="muted">원하는 지역에 빈 방이 나오면 알려드려요.</p>'}<div class="row-act"><button type="button" class="btn btn-o" data-open-subscribe>알림 추가</button></div>
      <div id="profile">${sectionTitle('내 정보')}
        <form class="form" data-profile-form><div class="row"><label>닉네임<input name="nickname" maxlength="12" value="${esc(u.nickname)}"></label><label>휴대폰(예약 신청 때 자동 입력)<input name="phone" inputmode="numeric" value="${esc(u.phone || '')}" placeholder="01012345678"></label></div>
        <label>아이콘<div class="av-pick">${['🎉', '🎈', '🥳', '🎂', '🍰', '🍕', '🍻', '🎤', '🎲', '🎮', '🌙', '⭐', '🐶', '🐱', '🦊', '🐻', '🐰', '🌷', '🍀', '🔥'].map(a => `<label><input type="radio" name="avatar" value="${a}" ${u.avatar === a ? 'checked' : ''}><span>${a}</span></label>`).join('')}</div></label>
        <label>한 줄 소개<input name="bio" maxlength="100" value="${esc(u.bio || '')}"></label>
        ${u.provider === 'local' ? '<label>새 비밀번호(바꿀 때만)<input type="password" name="password" autocomplete="new-password" placeholder="영문과 숫자를 섞어 8자 이상"></label>' : `<p class="muted">${u.provider === 'kakao' ? '카카오' : '구글'} 계정으로 로그인 중이에요.</p>`}
        <p class="msg"></p><div class="row-act"><button class="btn btn-p" type="submit">저장</button><button type="button" class="btn btn-o" data-host-link>호스트센터 가기</button><a class="btn btn-o" href="/logout">로그아웃</a></div></form>
      </div>
    </div></section>`;
  }
  return html(layout({ settings, regions: p.regions, region: p.region, site, nav: 'me', title: `마이 — ${settings.site_name}`, description: '찜, 예약 신청, 특가 코드, 활동 점수', noindex: true, body }));
}
