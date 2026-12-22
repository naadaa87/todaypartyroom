// 1:1 문의 화면 (/contact, /contact/t/:token)
import { esc } from './util.js';
import { CATS, ST_NAME } from './support.js';

const STC = { new: 'warn', answered: 'ok', closed: '' };
const groups = () => { const g = new Map(); for (const [k, grp, n] of CATS) { if (!g.has(grp)) g.set(grp, []); g.get(grp).push([k, n]); } return g; };

export function contactBody({ settings, pre = {}, host = null, user = null, mine = [], bc = '' }) {
  const logged = host || user;
  const email = (host && host.email) || (user && user.email) || '';
  const sel = CATS.some(c => c[0] === pre.c) ? pre.c : (host ? 'host_space' : '');
  const opts = [...groups()].map(([grp, list]) => `<optgroup label="${esc(grp)}">${list.map(([k, n]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('');
  return `<section class="sec sec-top"><div class="wrap narrow">${bc}
  <h1>1:1 문의</h1>
  <p class="lead">파티룸 등록, 예약, 특가, 계정까지 궁금한 점을 남겨 주세요. 운영팀이 확인하고 보통 하루 안에 답변드려요.</p>
  ${mine.length ? `<div class="sup-box"><h2>내 문의 <span class="mini">${mine.length}</span></h2><div class="sup-list">${mine.map(t => `<a href="/contact/t/${esc(t.token)}"><span class="sup-st ${STC[t.status] || ''}">${esc(ST_NAME[t.status] || '')}</span><b>${esc(t.subject || t.category_name)}</b>${t.unread ? '<em>새 답변</em>' : ''}<small>${esc(t.code)} · ${esc(String(t.updated_at).slice(0, 10))}</small></a>`).join('')}</div>${host ? '<p class="mini">호스트센터의 <a href="/host/app#support">운영팀 문의</a>에서도 볼 수 있어요.</p>' : ''}</div>` : ''}
  <div class="sup-quick"><a href="/host/guide"><b>호스트라면</b><span>등록 방법과 운영 가이드</span></a><a href="/faq"><b>자주 묻는 질문</b><span>예약·특가·환불 답 모음</span></a><a href="/help#report"><b>신고하기</b><span>특가 미이행·잘못된 정보</span></a></div>
  <div class="sup-box" id="ask"><h2>문의 남기기</h2>
  <form class="form" data-support-form novalidate>
    <label>문의 유형<select name="category" required><option value=""${sel ? '' : ' selected'} disabled>골라 주세요</option>${opts}</select></label>
    <div class="row2"><label><span class="lb">이름 <span class="mini">선택</span></span><input name="name" maxlength="40" autocomplete="name" value="${esc((host && host.name) || (user && user.nickname) || '')}"></label>
    <label><span class="lb">휴대폰 <span class="mini">선택 · 답변 소식을 문자로 받아요</span></span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01012345678" value="${esc((host && host.phone) || '')}"></label></div>
    <label><span class="lb">이메일 <span class="mini">답변 확인용</span></span><input name="email" type="email" required autocomplete="email" value="${esc(email)}"></label>
    <label><span class="lb">관련 공간·특가 <span class="mini">선택</span></span><input name="space" maxlength="120" placeholder="예: 홍대 ○○파티룸 / 특가 코드 TD-1030-7K2P" value="${esc(pre.s || '')}"></label>
    <label>내용<textarea name="body" rows="7" required minlength="5" placeholder="어떤 상황인지 적어 주시면 더 빨리 도와드릴 수 있어요. 예: 사진을 올리면 '실패'가 떠요. 아이폰으로 찍은 사진이에요."></textarea></label>
    <input name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
    ${logged ? '' : `<label class="inline agree"><input type="checkbox" name="agree" value="1" required> <span>개인정보 수집·이용에 동의합니다 <span class="mini">(이메일·문의 내용, 선택한 경우 이름·휴대폰 / 문의 답변에 사용 / 문의가 끝난 뒤 1년 보관)</span></span></label>`}
    <p class="msg" data-support-msg></p>
    <button type="submit" class="btn btn-p btn-lg">문의 보내기</button>
  </form></div>
  <div class="sup-box" id="find"><h2>내 문의 확인하기</h2><p class="muted">문의를 보낼 때 받은 문의번호와 이메일을 넣으면 답변을 볼 수 있어요.</p>
  <form class="form sup-find" data-support-lookup><input name="code" required placeholder="문의번호 (예: QAB12CD3)" autocapitalize="characters"><input name="email" type="email" required placeholder="이메일" value="${esc(email)}"><button class="btn btn-o" type="submit">확인</button><p class="msg" data-support-msg></p></form></div>
  ${settings.contact_kakao ? `<p class="muted">급한 일은 <a href="${esc(settings.contact_kakao)}" target="_blank" rel="noopener">카카오톡 채널</a>로도 알려 주세요.</p>` : ''}
  </div></section>`;
}

export function ticketBody(t) {
  return `<section class="sec sec-top"><div class="wrap narrow">
  <p class="mini"><a href="/contact">1:1 문의</a></p>
  <h1>${esc(t.subject || t.category_name)}</h1>
  <p><span class="sup-st ${STC[t.status] || ''}">${esc(t.status_name)}</span> <span class="mini">문의번호 <b>${esc(t.code)}</b> · ${esc(t.category_name)}${t.space ? ` · ${esc(t.space)}` : ''} · ${esc(t.created_at)}</span></p>
  <div class="sup-thread">${t.messages.map(m => `<div class="sup-msg ${m.author === 'admin' ? 'op' : 'me'}"><small>${m.author === 'admin' ? '오늘의파티룸 운영팀' : '나'} · ${esc(m.created_at)}</small><p>${esc(m.body)}</p></div>`).join('')}</div>
  ${t.status === 'new' ? '<p class="muted">운영팀이 확인하고 있어요. 보통 하루 안에 답변드려요. 이 화면 주소를 저장해 두시면 언제든 다시 볼 수 있어요.</p>' : ''}
  <div class="sup-box"><h2>${t.status === 'closed' ? '다시 문의하기' : '이어서 묻기'}</h2>
  <form class="form" data-support-reply="${esc(t.token)}"><textarea name="body" rows="4" required placeholder="${t.status === 'closed' ? '남기시면 이 문의가 다시 열려요.' : '더 궁금한 점이나 추가 정보를 적어 주세요.'}"></textarea><p class="msg" data-support-msg></p>
  <div class="sup-act"><button type="submit" class="btn btn-p">보내기</button>${t.status !== 'closed' ? `<button type="button" class="btn btn-o" data-support-close="${esc(t.token)}">해결됐어요, 문의 종료</button>` : ''}</div></form></div>
  <p class="mini">이 화면은 문의하신 분만 볼 수 있는 개인 링크예요. 다른 사람과 공유하지 마세요.</p>
  </div></section>`;
}
