// 공개 REST API v1 — AI 비서·에이전트·외부 서비스용 (인증 없이 조회, 신청은 동의 필수)
// 문서: /openapi.json, 안내: /for-ai
import { getSettings } from '../../../lib/db.js';
import { canonicalSite, indexNowStatus } from '../../../lib/seo.js';
import { HttpError } from '../../../lib/auth.js';
import { readBody } from '../../../lib/util.js';
import { bump } from '../../../lib/kpi.js';
import { platformInfo, onboardingGuide, searchSpaces, spaceDetail, listDeals, regionList, themeList, guideList, submitApplication, applicationStatus, submitPartnership, submitBookingRequest, agentLinks, rateLimit, clientIp, agentKind, AGENT_VERSION } from '../../../lib/agent.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, accept, user-agent, x-agent-name', 'access-control-max-age': '86400' };
const out = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra } });
const q = (url) => Object.fromEntries(url.searchParams.entries());
const source = (request) => (request.headers.get('x-agent-name') || request.headers.get('user-agent') || '').match(/claude|chatgpt|openai|gpt|gemini|perplexity|copilot|agent/i) ? 'agent' : 'api';

const R = {
  'GET ': async (c) => out({ ok: true, name: c.settings.site_name, version: AGENT_VERSION, docs: `${c.site}/openapi.json`, guide: `${c.site}/for-ai`, endpoints: {
    platform: 'GET /api/v1/platform', spaces: 'GET /api/v1/spaces?q=&region=&people=&max_price=&theme=&amenity=&sort=&limit=', space: 'GET /api/v1/spaces/{slug}',
    deals: 'GET /api/v1/deals?day=today|tomorrow|week&region=&people=&max_price=', regions: 'GET /api/v1/regions', themes: 'GET /api/v1/themes', guides: 'GET /api/v1/guides',
    host_onboarding: 'GET /api/v1/host-onboarding', applications: 'POST /api/v1/applications', application_status: 'GET /api/v1/applications/{id}?last4=', partnerships: 'POST /api/v1/partnerships', booking_requests: 'POST /api/v1/booking-requests',
  }, links: agentLinks(c.site) }, 200, { 'cache-control': 'public, max-age=3600' }),
  'GET index-status': async (c) => out({ ok: true, indexnow: await indexNowStatus(c.db) }, 200, { 'cache-control': 'no-store' }),
  'GET platform': async (c) => out({ ok: true, ...(await platformInfo(c.db, c.site, c.settings)) }, 200, { 'cache-control': 'public, max-age=600' }),
  'GET host-onboarding': async (c) => out({ ok: true, ...onboardingGuide(c.site, c.settings) }, 200, { 'cache-control': 'public, max-age=3600' }),
  'GET spaces': async (c) => out({ ok: true, ...(await searchSpaces(c.db, c.site, q(c.url))) }, 200, { 'cache-control': 'public, max-age=120' }),
  'GET spaces/:id': async (c, id) => { const d = await spaceDetail(c.env, c.site, c.settings, id); if (!d) throw new HttpError('공개된 공간을 찾지 못했습니다.', 404); return out({ ok: true, space: d }, 200, { 'cache-control': 'public, max-age=60' }); },
  'GET deals': async (c) => out({ ok: true, ...(await listDeals(c.env, c.site, c.settings, q(c.url))) }, 200, { 'cache-control': 'public, max-age=60' }),
  'GET regions': async (c) => out({ ok: true, regions: await regionList(c.db, c.site) }, 200, { 'cache-control': 'public, max-age=3600' }),
  'GET themes': async (c) => out({ ok: true, themes: await themeList(c.db, c.site) }, 200, { 'cache-control': 'public, max-age=3600' }),
  'GET guides': async (c) => out({ ok: true, guides: await guideList(c.db, c.site) }, 200, { 'cache-control': 'public, max-age=3600' }),
  'GET applications/:id': async (c, id) => out({ ok: true, application: await applicationStatus(c.db, c.site, id, c.url.searchParams.get('last4')) }, 200, { 'cache-control': 'no-store' }),
  'POST applications': async (c, _, b) => out({ ok: true, application: await submitApplication(c.env, c.request, b, b.source === 'web' ? 'web' : source(c.request)) }, 201),
  'POST partnerships': async (c, _, b) => out({ ok: true, inquiry: await submitPartnership(c.env, c.request, b, b.source === 'web' ? 'web' : source(c.request)) }, 201),
  'POST booking-requests': async (c, _, b) => out({ ok: true, request: await submitBookingRequest(c.env, c.request, b, source(c.request)) }, 201),
};

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const url = new URL(request.url);
  const parts = (context.params.path || []).filter(Boolean);
  const m = request.method === 'HEAD' ? 'GET' : request.method;
  const key = `${m} ${parts.join('/')}`;
  const keyId = parts.length === 2 ? `${m} ${parts[0]}/:id` : '';
  const fn = R[key] || (keyId && R[keyId]);
  try {
    if (!fn) throw new HttpError(R[`GET ${parts.join('/')}`] || R[`POST ${parts.join('/')}`] ? '이 주소는 다른 방식(GET/POST)으로 호출해야 합니다.' : '없는 API 주소입니다. 목록은 /api/v1 을 보세요.', R[`GET ${parts.join('/')}`] || R[`POST ${parts.join('/')}`] ? 405 : 404);
    await rateLimit(env.DB, `api:${clientIp(request)}`, m === 'GET' ? 120 : 30, 60);
    const settings = await getSettings(env.DB);
    if (settings.agent_api_open === '0' && m === 'POST') throw new HttpError('지금은 외부 신청 접수를 잠시 멈췄습니다. 화면에서 신청해 주세요.', 503);
    const c = { env, request, url, db: env.DB, settings, site: canonicalSite(env, request, settings) };
    const body = m === 'POST' ? await readBody(request) : {};
    const res = await fn(c, parts[1], body);
    context.waitUntil?.(Promise.all([bump(env.DB, 'api_call', `${m} ${keyId ? keyId.slice(m.length + 1) : parts.join('/') || '/'}`), bump(env.DB, 'agent_ua', agentKind(request))]));
    return res;
  } catch (e) {
    if (e instanceof HttpError) return out({ ok: false, error: e.message }, e.status, e.status === 429 ? { 'retry-after': '60' } : {});
    console.error('api v1', e);
    return out({ ok: false, error: '서버 오류가 났습니다. 잠시 뒤 다시 시도해 주세요.' }, 500);
  }
}
