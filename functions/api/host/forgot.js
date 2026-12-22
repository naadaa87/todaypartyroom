// POST /api/host/forgot { email, phone } — 비밀번호 재설정 요청
// 메일 발송 수단이 없어서, 이메일·휴대폰이 맞으면 요청만 기록하고 운영팀이 관리자 화면에서 재설정 링크를 만들어 휴대폰으로 보냅니다.
// 계정이 있는지 없는지는 알려 주지 않습니다(같은 안내 문구).
import { api, HttpError } from '../../../lib/auth.js';
import { one, run } from '../../../lib/db.js';
import { json, readBody, normalizePhone } from '../../../lib/util.js';
import { rateLimit, clientIp } from '../../../lib/agent.js';
export const onRequestPost = api(async (context) => {
  const db = context.env.DB;
  await rateLimit(db, `forgot:${clientIp(context.request)}`, 5, 3600);
  const b = await readBody(context.request);
  const email = String(b.email || '').trim().toLowerCase();
  const phone = normalizePhone(b.phone);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError('이메일을 확인해 주세요.');
  if (phone.length < 10) throw new HttpError('휴대폰 번호를 확인해 주세요.');
  const h = await one(db, 'SELECT id, phone, status FROM hosts WHERE email = ?', [email]);
  if (h && h.status === 'active' && normalizePhone(h.phone) === phone) {
    await run(db, "UPDATE hosts SET reset_requested_at = datetime('now') WHERE id = ?", [h.id]);
  }
  return json({ ok: true, message: '요청을 받았어요. 입력한 정보와 맞는 계정이 있으면, 운영팀이 확인한 뒤 가입하신 휴대폰으로 비밀번호 재설정 링크를 보내 드려요.' });
});
