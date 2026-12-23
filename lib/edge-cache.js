// 공개 화면 엣지 캐시 — 로그인·지역 선택이 없는 방문(검색봇 포함)에 화면을 빠르게 돌려준다.
// 신선 구간 안이면 그대로, 지났으면 먼저 돌려주고 뒤에서 새로 만든다. 로그인·호스트·관리자 쿠키가 있으면 쓰지 않는다.
import { ASSET_V } from './asset-version.js';

const PERSONAL = /(?:^|;\s*)tpr_(?:host|admin|user|u|guest|region)=/;
// 새로고침 주기(초): [신선, 오래된 것도 허용]
const STATIC_RE = /^\/(?:faq|qna|glossary|en|about|help|terms|privacy|for-ai|areas|prep|planner|partners|games(?:\/[^/]+)?|play(?:\/[^/]+)?|magazine(?:\/[^/]+)?|host|host\/guide|host\/dining|host\/apply)$/;
const LIVE_RE = /^\/(?:|spaces|ranking|together|price|events|dining(?:\/(?:restaurant|cafe|pub))?|deals\/[a-z]+|theme\/[^/]+|with\/[^/]+|capacity\/\d+|space\/[^/]+|(?:seoul|gyeonggi|incheon|busan|daegu|daejeon|gwangju|ulsan|sejong|gangwon|chungbuk|chungnam|jeonbuk|jeonnam|gyeongbuk|gyeongnam|jeju)(?:\/[^/]+){0,3})$/;

export function cachePlan(request, url) {
  if (request.method !== 'GET' || url.search || typeof caches === 'undefined' || !caches.default) return null;
  if (PERSONAL.test(request.headers.get('cookie') || '')) return null;
  if ((request.headers.get('accept') || '').startsWith('text/markdown')) return null;
  const p = url.pathname.length > 1 ? url.pathname.replace(/\/$/, '') : '/';
  if (/\.[a-z0-9]{2,5}$/i.test(p)) return null;
  if (STATIC_RE.test(p)) return { fresh: 600, stale: 6 * 3600 };
  if (LIVE_RE.test(p)) return { fresh: 60, stale: 600 };
  return null;
}
const keyOf = (url) => new Request(`${url.origin}${url.pathname}?__v=${ASSET_V}`);

export async function readEdge(url, plan) {
  try {
    const hit = await caches.default.match(keyOf(url));
    if (!hit) return null;
    const age = (Date.now() - Number(hit.headers.get('x-made-at') || 0)) / 1000;
    if (age > plan.stale) return null;
    return { res: hit, stale: age > plan.fresh };
  } catch { return null; }
}
export function outEdge(res, state) {
  const h = new Headers(res.headers);
  h.set('cache-control', h.get('x-origin-cc') || 'no-store');
  h.delete('x-origin-cc'); h.delete('x-made-at'); h.delete('age');
  h.set('x-edge', state);
  return new Response(res.body, { status: res.status, headers: h });
}
export async function writeEdge(url, plan, res) {
  try {
    if (res.status !== 200 || res.headers.has('set-cookie') || !(res.headers.get('content-type') || '').includes('text/html')) return;
    const h = new Headers(res.headers);
    h.set('x-origin-cc', h.get('cache-control') || 'no-store');
    h.set('cache-control', `public, max-age=${plan.stale}`);
    h.set('x-made-at', String(Date.now()));
    await caches.default.put(keyOf(url), new Response(res.body, { status: 200, headers: h }));
  } catch (e) { console.error('edge', e); }
}
