// DB 스키마 적용·자동 업데이트
import { SCHEMA, SCHEMA_VERSION } from './schema-sql.js';
import { applyRealSeed } from './seed-real.js';
import { V2_SCHEMA, V2_ALTERS, V2_SETTINGS } from './v2-schema.js';
import { applyContentSeed } from './seed-content.js';
import { V22_SCHEMA, V22_ALTERS, V22_SETTINGS } from './v22-schema.js';
import { V3_SCHEMA } from './v3-schema.js';
import { VENUE_ALTERS, GROUP_SCHEMA } from './venues.js';
import { SUPPORT_SCHEMA, COMPANY_SETTINGS } from './support.js';

// 예전 DB에 컬럼을 더하는 문장 (이미 있으면 건너뜀)
const ALTERS = [
  'ALTER TABLE slots ADD COLUMN price_fri INTEGER',
  'ALTER TABLE slots ADD COLUMN price_sun INTEGER',
  'ALTER TABLE hosts ADD COLUMN reset_requested_at TEXT',
];

/** 스키마 전체 적용(여러 번 실행해도 안전) + 버전 기록 */
export async function applySchema(db) {
  await db.batch(SCHEMA.map(sql => db.prepare(sql)));
  await db.batch(V2_SCHEMA.map(sql => db.prepare(sql)));
  await db.batch(V22_SCHEMA.map(sql => db.prepare(sql)));
  await db.batch(V3_SCHEMA.map(sql => db.prepare(sql)));
  await db.batch(SUPPORT_SCHEMA.map(sql => db.prepare(sql)));
  await db.batch(GROUP_SCHEMA.map(sql => db.prepare(sql)));
  for (const sql of [...ALTERS, ...V2_ALTERS, ...V22_ALTERS, ...VENUE_ALTERS]) {
    try { await db.prepare(sql).run(); }
    catch (e) { if (!/duplicate column/i.test(String(e.message || e))) throw e; }
  }
  try { await applyRealSeed(db); } catch (e) { console.error('real seed', e); }
  for (const [sql, params] of [...V2_SETTINGS, ...V22_SETTINGS, ...COMPANY_SETTINGS]) { try { await db.prepare(sql).bind(...params).run(); } catch (e) { console.error('v2 settings', e); } }
  try { await applyContentSeed(db); } catch (e) { console.error('content seed', e); }
  await db.prepare(`INSERT INTO settings (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(SCHEMA_VERSION).run();
}

let checked = false;
let pending = null;
/**
 * 배포 후 첫 요청에서 한 번: 이미 설치된 DB인데 버전이 낮으면 새 테이블·컬럼을 자동으로 추가합니다.
 * 아직 설치 전(빈 DB)이면 아무것도 하지 않습니다 — 관리자 화면의 'DB 준비하기'가 처리합니다.
 */
export async function ensureSchema(db) {
  if (checked) return;
  if (pending) return pending;
  pending = (async () => {
    try {
      const row = await db.prepare(`SELECT value FROM settings WHERE key = 'schema_version'`).first();
      if (!row || row.value !== SCHEMA_VERSION) await applySchema(db);
      checked = true;
    } catch (e) {
      // settings 테이블이 없으면 설치 전 → 다음 요청에서 다시 확인
      if (!/no such table/i.test(String(e.message || e))) console.error('ensureSchema', e);
    } finally { pending = null; }
  })();
  return pending;
}
