// /login · /signup — 이메일, 구글, 카카오
import { pageCtx } from '../lib/page.js';
import { layout } from '../lib/html.js';
import { html, esc, redirect } from '../lib/util.js';
import { currentUser } from '../lib/members.js';

export const safeNext = (v) => (typeof v === 'string' && /^\/(?!\/)[^\s]*$/.test(v) && !v.startsWith('/api/') ? v : '/me');

export async function authPage(context, mode) {
  const p = await pageCtx(context);
  const next = safeNext(p.url.searchParams.get('next'));
  if (await currentUser(context)) return redirect(next);
  const { env, settings, site } = p;
  const errMsg = { denied: '로그인을 취소했어요.', state: '로그인 시간이 지났어요. 다시 시도해 주세요.', fail: '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.', off: '이 로그인 방법은 아직 준비 중이에요.', suspended: '이용이 정지된 계정이에요. 고객센터로 문의해 주세요.' }[p.url.searchParams.get('e') || ''] || '';
  const q = `?next=${encodeURIComponent(next)}`;
  const social = `${env.KAKAO_REST_KEY ? `<a class="btn btn-kakao btn-lg" href="/auth/kakao${q}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7-.2.7-.7 2.6-.8 3-.1.5.2.5.4.4.2-.1 2.8-1.9 3.9-2.7.6.1 1.2.1 1.8.1 5.5 0 10-3.6 10-8S17.5 3 12 3z"/></svg>카카오로 ${mode === 'signup' ? '시작하기' : '로그인'}</a>` : ''}
    ${env.GOOGLE_CLIENT_ID ? `<a class="btn btn-google btn-lg" href="/auth/google${q}"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.500-4.800 7.200l7.600 5.900c4.400-4.100 7-10.100 7-17.600z"/><path fill="#FBBC05" d="M10.500 28.700c-.5-1.500-.8-3-.8-4.700s.3-3.200.8-4.700l-7.900-6.100C1 16.500 0 20.100 0 24s1 7.500 2.600 10.800l7.900-6.100z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.600-5.900c-2.100 1.400-4.900 2.300-8.300 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.100C6.500 42.600 14.600 48 24 48z"/></svg>구글로 ${mode === 'signup' ? '시작하기' : '로그인'}</a>` : ''}`;
  const hasSocial = !!(env.KAKAO_REST_KEY || env.GOOGLE_CLIENT_ID);
  const body = `<section class="sec sec-top"><div class="wrap auth-wrap">
    <h1>${mode === 'signup' ? '회원가입' : '로그인'}</h1>
    <p class="lead">${mode === 'signup' ? '가입하면 찜, 리뷰, 커뮤니티, 예약 신청 내역을 한곳에서 볼 수 있어요. 가입 축하 100점도 드려요.' : '찜한 공간과 예약 신청, 활동 점수를 이어서 확인하세요.'}</p>
    ${errMsg ? `<div class="notice">${esc(errMsg)}</div>` : ''}
    ${hasSocial ? `<div class="social">${social}</div><div class="or"><span>또는 이메일로</span></div>` : ''}
    <form class="form" data-auth-form="${mode}" data-next="${esc(next)}">
      <label>이메일<input type="email" name="email" autocomplete="email" required placeholder="you@example.com"></label>
      <label>비밀번호<input type="password" name="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" required minlength="8" placeholder="${mode === 'signup' ? '영문과 숫자를 섞어 8자 이상' : '비밀번호'}"></label>
      ${mode === 'signup' ? `<label>닉네임 <span class="muted">(비워 두면 자동으로 정해요)</span><input name="nickname" maxlength="12" placeholder="한글·영문·숫자 2~12자"></label>
      <label class="inline"><input type="checkbox" name="agree" value="1" required> <span><a href="/terms" target="_blank">이용약관</a>과 <a href="/privacy" target="_blank">개인정보 처리방침</a>에 동의합니다 (필수)</span></label>
      <label class="inline"><input type="checkbox" name="marketing" value="1"> <span>특가·이벤트 소식을 받아 볼게요 (선택)</span></label>` : ''}
      <p class="msg"></p>
      <button class="btn btn-p btn-lg" type="submit">${mode === 'signup' ? '가입하기' : '로그인'}</button>
    </form>
    <p class="auth-alt">${mode === 'signup' ? `이미 회원이신가요? <a href="/login${q}">로그인</a>` : `처음이신가요? <a href="/signup${q}">회원가입</a> · 비밀번호를 잊었다면 <a href="/help">고객센터</a>로 알려 주세요.`}</p>
    <p class="auth-alt">파티룸을 운영하시나요? <a href="/host">호스트로 시작하기</a></p>
  </div></section>`;
  return html(layout({ settings, regions: p.regions, region: p.region, site, nav: 'me', title: `${mode === 'signup' ? '회원가입' : '로그인'} — ${settings.site_name}`, description: `${settings.site_name} ${mode === 'signup' ? '회원가입' : '로그인'}`, noindex: true, body }));
}
export const onRequestGet = (context) => authPage(context, 'login');
