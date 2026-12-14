// 소셜 로그인: /auth/google · /auth/google/callback · /auth/kakao · /auth/kakao/callback
// 필요한 환경 변수: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, KAKAO_REST_KEY, (선택) KAKAO_CLIENT_SECRET
import { signSession, readSession } from '../../lib/auth.js';
import { one, run, insertId, getSettings } from '../../lib/db.js';
import { cookies, setCookie, clearCookie, redirect } from '../../lib/util.js';
import { userCookies, withCookies, freeNickname, award, checkBadges } from '../../lib/members.js';
import { canonicalSite } from '../../lib/seo.js';
import { bump } from '../../lib/kpi.js';
import { safeNext } from '../login.js';

const STATE_COOKIE = 'tpr_oauth';
const PROVIDERS = {
  google: {
    on: (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    authUrl: (env, cb, state) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: cb, response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' })}`,
    async profile(env, cb, code) {
      const t = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: cb, grant_type: 'authorization_code' }) }).then(r => r.json());
      if (!t.access_token) throw new Error('google token');
      const u = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } }).then(r => r.json());
      if (!u.sub) throw new Error('google profile');
      return { id: String(u.sub), email: u.email_verified ? String(u.email || '').toLowerCase() : '', name: u.given_name || u.name || '' };
    },
  },
  kakao: {
    on: (env) => !!env.KAKAO_REST_KEY,
    authUrl: (env, cb, state) => `https://kauth.kakao.com/oauth/authorize?${new URLSearchParams({ client_id: env.KAKAO_REST_KEY, redirect_uri: cb, response_type: 'code', state })}`,
    async profile(env, cb, code) {
      const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: env.KAKAO_REST_KEY, redirect_uri: cb, code });
      if (env.KAKAO_CLIENT_SECRET) body.set('client_secret', env.KAKAO_CLIENT_SECRET);
      const t = await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' }, body }).then(r => r.json());
      if (!t.access_token) throw new Error('kakao token');
      const u = await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: `Bearer ${t.access_token}` } }).then(r => r.json());
      if (!u.id) throw new Error('kakao profile');
      const a = u.kakao_account || {};
      return { id: String(u.id), email: a.email && a.is_email_valid && a.is_email_verified ? String(a.email).toLowerCase() : '', name: (a.profile && a.profile.nickname) || (u.properties && u.properties.nickname) || '' };
    },
  },
};

export async function onRequestGet(context) {
  const { env, request } = context;
  const parts = (context.params.path || []).filter(Boolean);
  const prov = PROVIDERS[parts[0]];
  const url = new URL(request.url);
  if (!prov || parts.length > 2 || (parts[1] && parts[1] !== 'callback')) return redirect('/login');
  if (!prov.on(env)) return redirect('/login?e=off');
  const site = await canonicalSite(env, request, await getSettings(env.DB));
  const cb = `${site}/auth/${parts[0]}/callback`;

  if (!parts[1]) {
    const state = crypto.randomUUID().replace(/-/g, '');
    const cookie = setCookie(STATE_COOKIE, await signSession(env, { t: 'oauth', s: state, next: safeNext(url.searchParams.get('next')) }, 1), { maxAge: 600 });
    return new Response(null, { status: 302, headers: { location: prov.authUrl(env, cb, state), 'set-cookie': cookie } });
  }

  // callback
  const fail = (e) => new Response(null, { status: 302, headers: { location: `/login?e=${e}`, 'set-cookie': clearCookie(STATE_COOKIE) } });
  if (url.searchParams.get('error')) return fail('denied');
  const st = await readSession(env, cookies(request)[STATE_COOKIE]);
  if (!st || st.t !== 'oauth' || st.s !== url.searchParams.get('state') || !url.searchParams.get('code')) return fail('state');
  let prof;
  try { prof = await prov.profile(env, cb, url.searchParams.get('code')); } catch (e) { console.error('oauth', e); return fail('fail'); }

  const db = env.DB; const provider = parts[0];
  let user = await one(db, 'SELECT * FROM users WHERE provider = ? AND provider_id = ?', [provider, prof.id]);
  if (!user && prof.email) {
    // 같은 이메일로 먼저 만든 계정이 있으면 그 계정으로 잇습니다. 이메일 확인을 거치지 않은 비밀번호는 지웁니다.
    const same = await one(db, 'SELECT * FROM users WHERE email = ?', [prof.email]);
    if (same) { await run(db, `UPDATE users SET provider = ?, provider_id = ?, password_hash = '' WHERE id = ?`, [provider, prof.id, same.id]); user = same; }
  }
  let isNew = false;
  if (!user) {
    const nick = await freeNickname(db, prof.name);
    const id = await insertId(db, `INSERT INTO users (email, nickname, provider, provider_id, last_login_at) VALUES (?,?,?,?,datetime('now'))`, [prof.email || null, nick, provider, prof.id]);
    await award(db, id, 'signup', 'signup'); await checkBadges(db, id); await bump(db, 'signup', provider);
    user = { id, status: 'active' }; isNew = true;
  }
  if (user.status !== 'active') return fail('suspended');
  if (!isNew) await run(db, `UPDATE users SET last_login_at = datetime('now') WHERE id = ?`, [user.id]);
  const headers = withCookies([...(await userCookies(env, user.id)), clearCookie(STATE_COOKIE)], { location: isNew ? `/me?welcome=1` : st.next || '/me' });
  return new Response(null, { status: 302, headers });
}
