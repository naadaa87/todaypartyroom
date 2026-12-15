// 호스트 AI 연결 키: GET 목록 / POST 만들기 {name, scope: read|write} / DELETE ?id= 해지
import { api, requireHost, HttpError } from '../../../lib/auth.js';
import { all, run, getSettings } from '../../../lib/db.js';
import { json, readBody, toInt } from '../../../lib/util.js';
import { canonicalSite } from '../../../lib/seo.js';
import { createAgentKey } from '../../../lib/agent.js';

export const onRequestGet = api(async (context) => {
  const host = await requireHost(context);
  const site = canonicalSite(context.env, context.request, await getSettings(context.env.DB));
  const keys = await all(context.env.DB, 'SELECT id, name, prefix, scope, calls, last_used_at, last_client, created_at FROM host_agent_keys WHERE host_id = ? AND revoked = 0 ORDER BY id DESC', [host.id]);
  return json({ ok: true, keys, mcp: `${site}/mcp`, guide: `${site}/for-ai` });
});
export const onRequestPost = api(async (context) => {
  const host = await requireHost(context);
  if (host.via === 'admin') throw new HttpError('관리자 화면에서 연 호스트센터에서는 연결 키를 만들 수 없습니다. 호스트 본인이 만들어야 합니다.', 403);
  const b = await readBody(context.request);
  const site = canonicalSite(context.env, context.request, await getSettings(context.env.DB));
  const k = await createAgentKey(context.env.DB, host.id, b.name, b.scope);
  return json({ ok: true, ...k, url: `${site}/mcp/k/${k.key}` });
});
export const onRequestDelete = api(async (context) => {
  const host = await requireHost(context);
  const id = toInt(new URL(context.request.url).searchParams.get('id'));
  await run(context.env.DB, 'UPDATE host_agent_keys SET revoked = 1 WHERE id = ? AND host_id = ?', [id, host.id]);
  return json({ ok: true });
});
