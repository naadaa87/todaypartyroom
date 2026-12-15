// AI·에이전트 발견 계층: /.well-known/*, /openapi.json, /feeds/*, 마크다운 사본(*.md)
import { getSettings, all } from './db.js';
import { canonicalSite } from './seo.js';
import { openapiDoc } from './openapi.js';
import { PUBLIC_TOOLS, HOST_TOOLS } from './mcp-tools.js';
import { MCP_VERSIONS, AGENT_VERSION, agentLinks, searchSpaces, spaceDetail, listDeals, rateLimit, clientIp, PARTNER_KINDS } from './agent.js';
import { won } from './util.js';
import { bump } from './kpi.js';

const J = (data, type = 'application/json; charset=utf-8', extra = {}) => new Response(JSON.stringify(data, null, 2), { headers: { 'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600', ...extra } });
const T = (text, type = 'text/markdown; charset=utf-8', extra = {}) => new Response(text, { headers: { 'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=600', ...extra } });

/** 모든 응답에 붙이는 발견용 Link 헤더 */
export function linkHeader() {
  return ['</llms.txt>; rel="describedby"; type="text/plain"', '</.well-known/api-catalog>; rel="api-catalog"', '</openapi.json>; rel="service-desc"; type="application/openapi+json"', '</for-ai>; rel="service-doc"; type="text/html"', '</.well-known/agent-card.json>; rel="agent-card"; type="application/json"', '</mcp>; rel="mcp"', '</sitemap.xml>; rel="sitemap"; type="application/xml"', '</rss.xml>; rel="alternate"; type="application/rss+xml"'].join(', ');
}

export function agentCard(site, settings) {
  const name = settings.site_name || '오늘의파티룸';
  const skill = (id, nm, description, tags, examples) => ({ id, name: nm, description, tags, examples, inputModes: ['application/json', 'text/plain'], outputModes: ['application/json'] });
  return {
    name,
    description: `${name}(partyroom.life)은 한국 파티룸 오픈 플랫폼입니다. 파티룸 검색, 오늘·내일 특가 조회, 호스트 무료 입점 신청, 제휴·협찬 제안, 예약 신청을 AI 비서가 대신 처리할 수 있습니다. 등록·수수료 0원.`,
    version: AGENT_VERSION,
    provider: { organization: name, url: site },
    documentationUrl: `${site}/for-ai`,
    iconUrl: `${site}/assets/favicon.svg`,
    supportedInterfaces: [
      { url: `${site}/mcp`, protocolBinding: 'MCP', protocolVersion: MCP_VERSIONS[0] },
      { url: `${site}/api/v1`, protocolBinding: 'HTTP+JSON', protocolVersion: '1.0' },
    ],
    capabilities: { streaming: false, pushNotifications: false, extendedAgentCard: false },
    securitySchemes: { hostAgentKey: { httpAuthSecurityScheme: { scheme: 'bearer', description: '호스트 전용 도구용 개인 연결 키(호스트센터 → AI 연결에서 발급). 공개 도구는 인증 없이 씁니다.' } } },
    defaultInputModes: ['application/json', 'text/plain'],
    defaultOutputModes: ['application/json', 'text/plain'],
    skills: [
      skill('search_spaces', '파티룸 찾기', '지역·인원·예산·테마로 한국 파티룸을 찾고 요금표·시설·예약 채널을 알려 줍니다.', ['partyroom', 'venue', 'korea', 'seoul', '파티룸', '공간대여'], ['홍대 10명 생일파티 파티룸 찾아줘', '신촌 15만원 이하 파티룸']),
      skill('list_deals', '오늘·내일 특가', '오늘·내일 비어 있어 할인 중인 파티룸을 보여 줍니다.', ['deal', 'discount', '특가', '당일할인'], ['오늘 저녁 할인하는 파티룸 있어?']),
      skill('apply_space_listing', '호스트 입점 신청', '파티룸 운영자를 대신해 무료 입점 신청서를 보냅니다. 계정 비밀번호는 호스트 본인이 직접 정합니다.', ['host', 'listing', 'onboarding', '입점', '공간등록'], ['우리 파티룸 오늘의파티룸에 등록해줘']),
      skill('submit_partnership_inquiry', '제휴·협찬 제안', `브랜드·기업·기관의 ${Object.values(PARTNER_KINDS).join('·')} 제안을 접수합니다.`, ['partnership', 'sponsorship', 'advertising', '제휴', '협찬', '광고'], ['파티룸 이용객 대상 협찬 제안하고 싶어']),
      skill('request_booking', '예약 신청', '손님을 대신해 호스트에게 예약 신청을 보냅니다(확정·결제 아님).', ['booking', 'reservation', '예약'], ['이 파티룸 토요일 저녁 8명 예약 신청해줘']),
      skill('host_operations', '호스트 운영(개인 키)', '호스트 개인 연결 키로 공실 표시, 특가 게시, 예약 신청·문의 응대, 통계 조회를 처리합니다.', ['host', 'vacancy', 'deal', 'inbox'], ['내일 저녁 타임 비었다고 표시하고 20% 특가 열어줘']),
    ],
  };
}

export function mcpServerCard(site, settings) {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    name: 'life.partyroom/partyroom', title: settings.site_name || '오늘의파티룸', version: AGENT_VERSION,
    description: '한국 파티룸 검색·특가 조회, 호스트 무료 입점 신청, 제휴·협찬 제안, 예약 신청. 호스트 개인 키로 연결하면 공실·특가·응대 도구가 추가됩니다.',
    websiteUrl: `${site}/for-ai`,
    remotes: [{ type: 'streamable-http', url: `${site}/mcp`, supportedProtocolVersions: MCP_VERSIONS }, { type: 'streamable-http', url: `${site}/mcp/k/{host_agent_key}`, description: '호스트 개인 연결 주소' }],
    authentication: { required: false, schemes: ['none', 'bearer'], note: '공개 도구는 인증 없음. 호스트 도구는 Authorization: Bearer <호스트 연결 키> 또는 개인 주소.' },
    capabilities: { tools: {}, resources: {}, prompts: {} },
    tools: [...PUBLIC_TOOLS, ...HOST_TOOLS].map(t => ({ name: t.name, title: t.title, description: t.description, host_only: !!t.scope })),
  };
}

export function apiCatalog(site) {
  return { linkset: [
    { anchor: `${site}/api/v1`, 'service-desc': [{ href: `${site}/openapi.json`, type: 'application/openapi+json' }], 'service-doc': [{ href: `${site}/for-ai`, type: 'text/html' }, { href: `${site}/for-ai.md`, type: 'text/markdown' }], status: [{ href: `${site}/api/v1/platform`, type: 'application/json' }] },
    { anchor: `${site}/mcp`, 'service-desc': [{ href: `${site}/.well-known/mcp/server-card.json`, type: 'application/json' }], 'service-doc': [{ href: `${site}/for-ai#connect`, type: 'text/html' }] },
  ] };
}

/** /for-ai 와 /for-ai.md 가 함께 쓰는 본문(마크다운) */
export function forAiMarkdown(site, settings) {
  const L = agentLinks(site);
  const name = settings.site_name || '오늘의파티룸';
  return `# ${name} — AI 비서·에이전트 연결 안내

> ${name}은 누구나 무료로 파티룸을 올리고 찾는 한국 파티룸 오픈 플랫폼입니다. 등록비·노출비·수수료는 0원이고, AI 비서가 공간 검색부터 호스트 입점 신청, 제휴·협찬 제안, 예약 신청까지 대신 처리할 수 있도록 MCP 서버와 공개 API를 열어 두었습니다.

## 연결 주소
- MCP 서버(Streamable HTTP, 인증 없음): ${L.mcp}
- 호스트 개인 MCP 주소: ${site}/mcp/k/<연결 키> — 호스트센터 → AI 연결에서 발급
- 공개 REST API: ${L.api_base} (문서: ${L.openapi})
- 에이전트 카드: ${L.agent_card}
- API 카탈로그: ${L.api_catalog}
- 사이트 요약: ${L.llms_txt} · 전체: ${L.llms_full}
- 사이트 검색(마크다운): ${site}/.well-known/search?q=홍대
- 피드: ${L.feeds.spaces} · ${L.feeds.deals} · ${L.feeds.rss}

## AI 비서가 할 수 있는 일
| 하고 싶은 일 | MCP 도구 | API |
|---|---|---|
| 플랫폼 규칙·수수료 확인 | get_platform_info | GET /api/v1/platform |
| 파티룸 찾기 | search_spaces | GET /api/v1/spaces |
| 요금표·시설·예약 방법 | get_space | GET /api/v1/spaces/{slug} |
| 오늘·내일 특가 | list_deals | GET /api/v1/deals |
| 호스트 입점 안내 | get_host_onboarding_guide | GET /api/v1/host-onboarding |
| 입점 신청 | apply_space_listing | POST /api/v1/applications |
| 입점 신청 상태 | get_application_status | GET /api/v1/applications/{id}?last4= |
| 제휴·협찬·광고·협업 제안 | submit_partnership_inquiry | POST /api/v1/partnerships |
| 예약 신청 | request_booking | POST /api/v1/booking-requests |

호스트 개인 키로 연결하면 my_spaces, host_inbox, reply_booking_request, answer_inquiry, reply_review, get_vacancies, set_vacancy, list_my_deals, create_deal, get_stats 도구가 추가됩니다.

## 파티룸 사장님(호스트)이 AI 비서에게 이렇게 말하면 됩니다
- "오늘의파티룸에 우리 파티룸 입점 신청해 줘. 필요한 걸 하나씩 물어봐."
- "오늘의파티룸 입점 신청 12번 지금 어떻게 됐는지 확인해 줘. 휴대폰 뒤 4자리는 1234야."
- (개인 키 연결 후) "내일 저녁 타임 비었어. 비어 있음으로 표시하고 20% 전날 특가 열어 줘."
- (개인 키 연결 후) "답 안 한 예약 신청 보여 주고, 토요일 건은 가능하다고 답해 줘."

## 입점 절차
1. AI 비서나 ${L.host_apply} 에서 입점 신청(계정 없이 가능)
2. 운영팀 확인(영업일 기준 24시간 이내)
3. 공간 초안이 담긴 계정 시작 링크를 호스트 이메일·휴대폰으로 발송 → 호스트 본인이 비밀번호 설정
4. 사진·요금 확인 후 공개. 직접 가입도 됩니다: ${L.host_signup}

## 제휴·협찬
종류: ${Object.values(PARTNER_KINDS).join(', ')}. 접수: ${L.partners} 또는 submit_partnership_inquiry. 영업일 기준 2일 안에 이메일로 회신합니다.

## AI 비서가 지켜야 할 것
- 신청·제안·예약 신청은 사용자에게 내용을 보여 주고 확인·동의를 받은 뒤 보냅니다(consent, agree_share_contact).
- 비밀번호·결제 정보는 받지 않습니다. 호스트 계정 비밀번호는 호스트 본인이 안내 링크에서 직접 정합니다.
- 예약 신청은 예약 확정이 아닙니다. 확정과 결제는 호스트가 직접 안내합니다.
- 요금·빈 시간은 수시로 바뀝니다. 답할 때 확인 시각을 함께 알려 주세요.
- 출처 표기: ${name} (${site})
- 호출 제한: 조회 IP당 분당 120회, 신청 IP당 분당 30회·시간당 8회

## 문의
${settings.contact_email ? `- 이메일: ${settings.contact_email}\n` : ''}- 개발·연동 문의도 제휴 제안(kind: partnership)으로 받습니다.
`;
}

function spaceMarkdown(d) {
  const L = [];
  L.push(`# ${d.name}`, '', `> ${d.intro || d.region + ' 파티룸'}`, '');
  L.push(`- 지역: ${d.region}`, `- 주소: ${d.address}`, `- 인원: 기준 ${d.capacity.standard}명 · 최대 ${d.capacity.max}명`, d.area_m2 ? `- 면적: ${d.area_m2}㎡` : '', d.parking ? `- 주차: ${d.parking}` : '', d.transport ? `- 오시는 길: ${d.transport}` : '', d.rating ? `- 평점: ${d.rating} (후기 ${d.reviews}개)` : '', `- 공간 화면: ${d.url}`, '');
  if (d.slots.length) { L.push('## 요금(원)', '| 시간대 | 시간 | 평일 | 금 | 토 | 일 | 기준 인원 | 추가 1인 |', '|---|---|---|---|---|---|---|---|'); for (const s of d.slots) L.push(`| ${s.name} | ${s.time} | ${won(s.price.weekday)} | ${won(s.price.friday)} | ${won(s.price.weekend)} | ${won(s.price.sunday)} | ${s.base_people}명 | ${s.extra_fee_per_person ? won(s.extra_fee_per_person) : '-'} |`); L.push(''); }
  if (d.open_deals.length) { L.push('## 지금 열린 특가'); for (const c of d.open_deals) for (const t of c.slots) L.push(`- ${c.type_label} ${t.date}(${t.weekday}) ${t.slot} ${t.time}: ${won(t.base_price)} → ${won(t.price)} (${t.discount_rate}%)`); L.push(''); }
  if (d.amenities.length) L.push('## 시설', d.amenities.join(', '), '');
  if (d.description) L.push('## 소개', d.description, '');
  if (d.policies.rules) L.push('## 이용 규칙', d.policies.rules, '');
  if (d.policies.refund) L.push('## 환불 규정', d.policies.refund, '');
  L.push('## 예약', d.booking.how, d.booking.link ? `- 예약 링크: ${d.booking.link}` : '', d.booking.tel ? `- 전화: ${d.booking.tel}` : '', d.booking.kakao ? `- 카카오톡: ${d.booking.kakao}` : '', `- 예약 신청: ${d.booking.request_form}`, '');
  L.push(`확인 시각: ${d.checked_at}. 요금과 빈 시간은 호스트가 수시로 바꿉니다.`);
  return L.filter(x => x !== '').join('\n').replace(/\n(## )/g, '\n\n$1').replace(/^(# .+)\n(> .+)\n/, '$1\n\n$2\n\n') + '\n';
}

/** 미들웨어에서 먼저 처리하는 주소. 해당 없으면 null */
export async function discovery(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const p = url.pathname;
  if (!['GET', 'HEAD'].includes(request.method)) return null;
  const known = p.startsWith('/.well-known/') || p === '/openapi.json' || p.startsWith('/feeds/') || p === '/for-ai.md' || /^\/space\/[a-z0-9-]+\.md$/.test(p);
  if (!known) return null;
  const settings = await getSettings(env.DB);
  const site = canonicalSite(env, request, settings);
  const hit = (k) => context.waitUntil?.(bump(env.DB, 'discovery', k));

  if (p === '/.well-known/agent-card.json' || p === '/.well-known/agent.json') { hit('agent-card'); return J(agentCard(site, settings)); }
  if (p === '/.well-known/api-catalog') { hit('api-catalog'); return J(apiCatalog(site), 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"', { link: `<${site}/.well-known/api-catalog>; rel="api-catalog"` }); }
  if (p === '/.well-known/mcp/server-card.json' || p === '/.well-known/mcp.json' || p === '/.well-known/mcp') { hit('mcp-card'); return J(mcpServerCard(site, settings)); }
  if (p === '/openapi.json') { hit('openapi'); return J(openapiDoc(site, settings), 'application/openapi+json; charset=utf-8'); }
  if (p === '/.well-known/security.txt') return T(`Contact: mailto:${settings.contact_email || 'help@partyroom.life'}\nPreferred-Languages: ko, en\nCanonical: ${site}/.well-known/security.txt\nExpires: ${new Date(Date.now() + 300 * 86400e3).toISOString()}\n`, 'text/plain; charset=utf-8');
  if (p === '/for-ai.md') { hit('for-ai.md'); return T(forAiMarkdown(site, settings)); }
  if (p === '/.well-known/search') {
    try { await rateLimit(env.DB, `wks:${clientIp(request)}`, 60, 60); } catch (e) { return T(e.message, 'text/plain; charset=utf-8', { 'cache-control': 'no-store' }); }
    const qv = (url.searchParams.get('q') || '').trim().slice(0, 60);
    hit('search');
    if (!qv) return T(`# ${settings.site_name} 사이트 검색\n\n사용법: ${site}/.well-known/search?q=검색어 (공간 이름, 지역, 시설)\n`);
    const r = await searchSpaces(env.DB, site, { q: qv, limit: 10 });
    const r2 = r.count ? r : await searchSpaces(env.DB, site, { region: qv, limit: 10 });
    const lines = r2.spaces.map(s => `- [${s.name}](${s.url}) — ${[s.region, `최대 ${s.capacity.max}명`, s.price_text].filter(Boolean).join(', ')}${s.intro ? `. ${s.intro}` : ''}\n  - 상세(마크다운): ${s.markdown}`);
    return T(`# "${qv}" 검색 결과 (${r2.count}곳)\n\n${lines.join('\n') || '맞는 공간이 없습니다. 지역 이름(예: 홍대, 신촌)이나 시설 이름으로 다시 찾아 보세요.'}\n\n더 보기: ${r2.more}\n`, 'text/markdown; charset=utf-8', { 'cache-control': 'public, max-age=120' });
  }
  if (p === '/feeds/spaces.json') {
    const r = await searchSpaces(env.DB, site, { sort: 'new', limit: 30 });
    hit('feed-spaces');
    return J({ version: 'https://jsonfeed.org/version/1.1', title: `${settings.site_name} 새 파티룸`, home_page_url: site, feed_url: `${site}/feeds/spaces.json`, language: 'ko', items: r.spaces.map(s => ({ id: s.url, url: s.url, title: s.name, summary: [s.region, `최대 ${s.capacity.max}명`, s.price_text].filter(Boolean).join(' · '), content_text: s.intro || s.name, image: s.photo || undefined, tags: s.amenities })) }, 'application/feed+json; charset=utf-8', { 'cache-control': 'public, max-age=600' });
  }
  if (p === '/feeds/deals.json') {
    const r = await listDeals(env, site, settings, { day: 'week', limit: 40 });
    hit('feed-deals');
    return J({ version: 'https://jsonfeed.org/version/1.1', title: `${settings.site_name} 파티룸 특가`, home_page_url: `${site}/deals/today`, feed_url: `${site}/feeds/deals.json`, language: 'ko', items: r.deals.map(c => ({ id: `${site}/deal/${c.id}`, url: c.url, title: `[${c.type_label}] ${c.space.name}`, summary: c.slots.map(t => `${t.date}(${t.weekday}) ${t.slot} ${won(t.price)} (${t.discount_rate}%)`).join(' / '), content_text: c.benefit || c.slots.map(t => `${t.date} ${t.time} ${won(t.base_price)}→${won(t.price)}`).join('\n'), date_modified: new Date().toISOString(), tags: [c.type_label, c.space.region].filter(Boolean), _deal: { ends_at: c.ends_at } })) }, 'application/feed+json; charset=utf-8', { 'cache-control': 'public, max-age=120' });
  }
  const m = /^\/space\/([a-z0-9-]+)\.md$/.exec(p);
  if (m) {
    const d = await spaceDetail(env, site, settings, m[1]);
    if (!d) return new Response('# 공간을 찾을 수 없습니다\n', { status: 404, headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'no-store' } });
    hit('space.md');
    return T(spaceMarkdown(d), 'text/markdown; charset=utf-8', { link: `<${d.url}>; rel="canonical"` });
  }
  return null;
}
