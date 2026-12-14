// POST /api/host/spaces/:id/subscription — 무료 플랫폼이라 결제·해지 절차가 없습니다(예전 화면 호환용).
import { api, requireHost } from '../../../../../lib/auth.js';
import { json } from '../../../../../lib/util.js';
import { ownSpace } from '../../../../../lib/host-api.js';
export const onRequestPost = api(async (context) => {
  const host = await requireHost(context);
  await ownSpace(context.env, host, context.params.id);
  return json({ ok: true, message: '등록과 노출은 무료입니다. 따로 결제하거나 해지할 것이 없어요.' });
});
