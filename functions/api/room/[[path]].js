// /api/room/* — 방 게임 API (만들기·들어오기·상태·진행·답·채팅)
import { api, HttpError } from '../../../lib/auth.js';
import { json, readBody } from '../../../lib/util.js';
import { ipHash } from '../../../lib/agent.js';
import { createRoom, joinRoom, roomState, roomAct, roomAnswer, roomMsg } from '../../../lib/room.js';
import { bump } from '../../../lib/kpi.js';

const noStore = (data) => json(data, 200, { 'cache-control': 'no-store' });
export const onRequest = api(async (context) => {
  const { request, env, params } = context;
  const parts = (params.path || []).filter(Boolean), m = request.method, db = env.DB;
  if (m === 'POST' && parts[0] === 'create' && parts.length === 1) {
    const b = await readBody(request);
    const out = await createRoom(db, { mode: b.mode, name: b.name, nick: b.nick, avatar: b.avatar, ipHash: await ipHash(env, request) });
    context.waitUntil?.(bump(db, 'room', b.mode === 'online' ? 'online' : 'tv'));
    return noStore({ ok: true, ...out });
  }
  const code = parts[0], act = parts[1];
  if (!/^\d{5}$/.test(code || '')) throw new HttpError('방 번호는 숫자 다섯 자리예요.', 404);
  if (m === 'GET' && act === 'state') { const q = new URL(request.url).searchParams; return noStore(await roomState(db, code, { v: q.get('v') ?? undefined, pid: q.get('pid') || '', key: q.get('k') || '', ping: q.get('ping') === '1' })); }
  if (m !== 'POST') throw new HttpError('지원하지 않는 요청이에요.', 405);
  const b = await readBody(request);
  if (act === 'join') return noStore({ ok: true, ...(await joinRoom(db, code, b)) });
  if (act === 'act') return noStore(await roomAct(db, code, b));
  if (act === 'answer') return noStore(await roomAnswer(db, code, b));
  if (act === 'msg') return noStore(await roomMsg(db, code, b));
  throw new HttpError('지원하지 않는 요청이에요.', 404);
});
