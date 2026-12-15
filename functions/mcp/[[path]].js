// MCP 서버 (Streamable HTTP) — /mcp, 호스트 개인 주소 /mcp/k/<키>
// 2026-07-28 방식(요청마다 _meta·헤더, 세션 없음)과 2025년 방식(initialize)을 함께 받습니다.
import { getSettings } from '../../lib/db.js';
import { canonicalSite } from '../../lib/seo.js';
import { HttpError } from '../../lib/auth.js';
import { bump } from '../../lib/kpi.js';
import { MCP_VERSIONS, AGENT_VERSION, keyRow, touchKey, rateLimit, clientIp } from '../../lib/agent.js';
import { PUBLIC_TOOLS, HOST_TOOLS, SERVER_INSTRUCTIONS, RESOURCES, PROMPTS, getPrompt, readResource, runTool } from '../../lib/mcp-tools.js';

const MODERN = '2026-07-28';
const LEGACY_DEFAULT = '2025-11-25';
const SERVER_INFO = { name: 'partyroom-life', title: '오늘의파티룸', version: AGENT_VERSION, websiteUrl: 'https://partyroom.life' };
const ALLOW_HEADERS = 'content-type, accept, authorization, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id, last-event-id';

function corsHeaders(origin) {
  return { 'access-control-allow-origin': origin || '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': ALLOW_HEADERS, 'access-control-expose-headers': 'mcp-protocol-version', 'access-control-max-age': '86400', vary: 'Origin' };
}
function originOk(origin) {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    if (u.protocol === 'https:') return true;
    return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  } catch { return false; }
}
const reply = (body, status, origin, extra = {}) => new Response(body == null ? null : JSON.stringify(body), { status, headers: { ...(body == null ? {} : { 'content-type': 'application/json; charset=utf-8' }), 'cache-control': 'no-store', ...corsHeaders(origin), ...extra } });
const rpcError = (id, code, message, data) => ({ jsonrpc: '2.0', ...(id === undefined ? {} : { id }), error: { code, message, ...(data ? { data } : {}) } });
const decodeHeader = (v) => { const m = /^=\?base64\?(.+)\?=$/.exec(v || ''); if (!m) return v; try { return new TextDecoder().decode(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0))); } catch { return null; } };

function toolList(key) {
  const strip = t => { const { scope, ...rest } = t; return rest; };
  return [...PUBLIC_TOOLS.map(strip), ...(key ? HOST_TOOLS.filter(t => t.scope === 'read' || key.scope === 'write').map(strip) : [])];
}
function capabilities() { return { tools: { listChanged: false }, resources: { listChanged: false, subscribe: false }, prompts: { listChanged: false } }; }

export async function onRequest(context) {
  const { request, env } = context;
  const origin = request.headers.get('origin');
  if (!originOk(origin)) return reply(rpcError(undefined, -32600, 'Origin not allowed'), 403, null);
  if (request.method === 'OPTIONS') return reply(null, 204, origin);

  const parts = (context.params.path || []).filter(Boolean);
  let raw = '';
  if (parts[0] === 'k' && parts[1] && parts.length === 2) raw = parts[1];
  else if (parts.length) return reply(rpcError(undefined, -32600, '없는 주소입니다. MCP 주소는 /mcp 입니다.'), 404, origin);

  if (request.method === 'GET') {
    const accept = request.headers.get('accept') || '';
    if (accept.includes('text/html') && !accept.includes('text/event-stream')) return new Response(null, { status: 302, headers: { location: '/for-ai#connect' } });
    return reply(rpcError(undefined, -32600, 'This MCP endpoint accepts POST only (Streamable HTTP, stateless). 이 주소는 POST 요청만 받습니다.'), 405, origin, { allow: 'POST, OPTIONS' });
  }
  if (request.method !== 'POST') return reply(rpcError(undefined, -32600, 'Method not allowed'), 405, origin, { allow: 'POST, OPTIONS' });

  const db = env.DB;
  const auth = request.headers.get('authorization') || '';
  if (!raw && /^Bearer\s+tpr_/i.test(auth)) raw = auth.replace(/^Bearer\s+/i, '').trim();
  let key = null;
  if (raw) {
    key = await keyRow(db, raw);
    if (!key) return reply(rpcError(undefined, -32001, '호스트 연결 키가 올바르지 않거나 해지되었습니다. 호스트센터 → AI 연결에서 새 키를 만드세요.'), 403, origin);
  }

  try {
    await rateLimit(db, `mcp:${clientIp(request)}`, 120, 60);
    if (key) await rateLimit(db, `mcpk:${key.id}`, 300, 60);
  } catch (e) { return reply(rpcError(undefined, -32029, e.message), 429, origin, { 'retry-after': '60' }); }

  let msg;
  try { msg = await request.json(); } catch { return reply(rpcError(null, -32700, 'Parse error'), 400, origin); }
  if (Array.isArray(msg)) {
    // 2025-03-26 묶음 요청
    const out = [];
    for (const m of msg.slice(0, 20)) { const r = await handleOne(context, m, key, true); if (r.body) out.push(r.body); }
    return out.length ? reply(out, 200, origin) : reply(null, 202, origin);
  }
  const r = await handleOne(context, msg, key, false);
  return reply(r.body, r.status, origin, r.headers || {});
}

async function handleOne(context, msg, key, inBatch) {
  const { request, env } = context;
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    if (msg && msg.jsonrpc === '2.0' && ('result' in msg || 'error' in msg)) return { status: 202, body: null };
    return { status: 400, body: rpcError(msg && msg.id !== undefined ? msg.id : null, -32600, 'Invalid Request') };
  }
  const { id, method } = msg;
  const params = msg.params || {};
  const isNote = !('id' in msg);
  const meta = params._meta || {};
  const bodyVer = meta['io.modelcontextprotocol/protocolVersion'];
  const hdrVer = request.headers.get('mcp-protocol-version');

  // 1) 버전 판단
  let ver;
  if (method === 'initialize') {
    const want = params.protocolVersion;
    ver = MCP_VERSIONS.includes(want) && want !== MODERN ? want : LEGACY_DEFAULT;
  } else {
    ver = bodyVer || hdrVer || '2025-03-26';
    if (!MCP_VERSIONS.includes(ver)) return { status: 400, body: rpcError(id ?? null, -32022, 'Unsupported protocol version', { supported: MCP_VERSIONS, requested: ver }) };
  }
  const modern = ver === MODERN && method !== 'initialize';

  // 2) 2026-07-28: 헤더와 본문 일치 확인
  if (modern && !inBatch) {
    const mm = (m) => ({ status: 400, body: rpcError(id ?? null, -32020, `Header mismatch: ${m}`) });
    if (!hdrVer) return mm('MCP-Protocol-Version header is required');
    if (bodyVer && hdrVer !== bodyVer) return mm(`MCP-Protocol-Version '${hdrVer}' does not match _meta '${bodyVer}'`);
    const hm = request.headers.get('mcp-method');
    if (!hm) return mm('Mcp-Method header is required');
    if (hm !== method) return mm(`Mcp-Method header value '${hm}' does not match body value '${method}'`);
    if (['tools/call', 'resources/read', 'prompts/get'].includes(method)) {
      const want = method === 'resources/read' ? params.uri : params.name;
      const hn = request.headers.get('mcp-name');
      if (hn == null) return mm('Mcp-Name header is required');
      if (decodeHeader(hn) !== want) return mm(`Mcp-Name header value does not match body value '${want}'`);
    }
  } else if (hdrVer && !MCP_VERSIONS.includes(hdrVer)) {
    return { status: 400, body: rpcError(id ?? null, -32022, 'Unsupported protocol version', { supported: MCP_VERSIONS, requested: hdrVer }) };
  }

  if (isNote || method.startsWith('notifications/')) return { status: 202, body: null };

  const settings = await getSettings(env.DB);
  const site = canonicalSite(env, request, settings);
  const client = (meta['io.modelcontextprotocol/clientInfo'] || params.clientInfo || {}).name || '';
  const ok = (result) => ({ status: 200, body: { jsonrpc: '2.0', id, result: modern ? { resultType: 'complete', ...result } : result }, headers: modern ? {} : { 'mcp-protocol-version': ver } });

  try {
    switch (method) {
      case 'initialize':
        if (client) await bump(env.DB, 'mcp_client', client);
        return { status: 200, body: { jsonrpc: '2.0', id, result: { protocolVersion: ver, capabilities: capabilities(), serverInfo: SERVER_INFO, instructions: SERVER_INSTRUCTIONS + (key ? `\n- 지금은 호스트 「${key.host_name}」 계정으로 연결되어 있습니다(${key.scope === 'write' ? '읽기+쓰기' : '읽기 전용'}).` : '') } }, headers: { 'mcp-protocol-version': ver } };
      case 'server/discover':
        return ok({ supportedVersions: MCP_VERSIONS, capabilities: capabilities(), _meta: { 'io.modelcontextprotocol/serverInfo': SERVER_INFO }, instructions: SERVER_INSTRUCTIONS, ttlMs: 3600000, cacheScope: key ? 'private' : 'public' });
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: toolList(key), ...(modern ? { ttlMs: 3600000, cacheScope: key ? 'private' : 'public' } : {}) });
      case 'tools/call': {
        const name = String(params.name || '');
        if (![...PUBLIC_TOOLS, ...HOST_TOOLS].some(t => t.name === name)) return { status: 200, body: rpcError(id, -32602, `Unknown tool: ${name}`) };
        await bump(env.DB, 'mcp_call', name);
        if (client) await bump(env.DB, 'mcp_client', client);
        if (key) await touchKey(env.DB, key.id, client);
        try {
          const data = await runTool({ env, request, site, key, source: 'mcp' }, name, params.arguments || {});
          return ok({ content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError: false });
        } catch (e) {
          if (!(e instanceof HttpError)) console.error('mcp tool', name, e);
          return ok({ content: [{ type: 'text', text: e instanceof HttpError ? e.message : '처리 중 오류가 났습니다. 잠시 뒤 다시 시도해 주세요.' }], isError: true });
        }
      }
      case 'resources/list':
        return ok({ resources: RESOURCES });
      case 'resources/templates/list':
        return ok({ resourceTemplates: [] });
      case 'resources/read':
        return ok({ contents: [await readResource(env, site, String(params.uri || ''))] });
      case 'prompts/list':
        return ok({ prompts: PROMPTS });
      case 'prompts/get':
        return ok(getPrompt(String(params.name || ''), params.arguments || {}));
      case 'logging/setLevel':
        return ok({});
      case 'completion/complete':
        return ok({ completion: { values: [], hasMore: false } });
      default:
        return { status: modern ? 404 : 200, body: rpcError(id, -32601, `Method not found: ${method}`) };
    }
  } catch (e) {
    if (e instanceof HttpError) return { status: 200, body: rpcError(id, e.status === 404 ? -32002 : -32602, e.message) };
    console.error('mcp', e);
    return { status: 200, body: rpcError(id, -32603, 'Internal error') };
  }
}
