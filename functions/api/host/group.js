// GET /api/host/group — 내 공간에 맞는 단체 문의 / POST — 제안 보내기
import { api, requireHost } from '../../../lib/auth.js';
import { json, readBody } from '../../../lib/util.js';
import { hostGroups, sendOffer } from '../../../lib/group.js';
export const onRequestGet = api(async (context) => { const host = await requireHost(context); return json({ ok: true, requests: await hostGroups(context.env.DB, host.id) }); });
export const onRequestPost = api(async (context) => { const host = await requireHost(context); await sendOffer(context.env.DB, host, await readBody(context.request)); return json({ ok: true }); });
