// DB 스키마 적용·자동 업데이트
import { SCHEMA, SCHEMA_VERSION } from './schema-sql.js';
import { applyRealSeed } from './seed-real.js';
import { V2_SCHEMA, V2_ALTERS, V2_SETTINGS } from './v2-schema.js';
import { applyContentSeed } from './seed-content.js';
import { V22_SCHEMA, V22_ALTERS, V22_SETTINGS } from './v22-schema.js';
import { V3_SCHEMA } from './v3-schema.js';
import { VENUE_ALTERS, GROUP_SCHEMA } from './venues.js';
import { VIEW_ALTERS } from './space-view.js';
import { PHOTO_MOVES } from './photo-moves.js';
import { PHOTO_CAPTIONS } from './photo-captions.js';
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
  for (const sql of [...ALTERS, ...V2_ALTERS, ...V22_ALTERS, ...VENUE_ALTERS, ...VIEW_ALTERS]) {
    try { await db.prepare(sql).run(); }
    catch (e) { if (!/duplicate column/i.test(String(e.message || e))) throw e; }
  }
  try { await applyRealSeed(db); } catch (e) { console.error('real seed', e); }
  try { await seedCaptions(db); } catch (e) { console.error('captions', e); }
  try { await movePhotos(db); } catch (e) { console.error('photo moves', e); }
  for (const [sql, params] of [...V2_SETTINGS, ...V22_SETTINGS, ...COMPANY_SETTINGS]) { try { await db.prepare(sql).bind(...params).run(); } catch (e) { console.error('v2 settings', e); } }
  try { await applyContentSeed(db); } catch (e) { console.error('content seed', e); }
  await db.prepare(`INSERT INTO settings (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(SCHEMA_VERSION).run();
}

/** 등록 지점 사진 설명: 한 번만, 호스트가 이미 적은 곳은 건드리지 않음 */
async function seedCaptions(db) {
  if (await db.prepare(`SELECT value FROM settings WHERE key = 'seed_captions_v1'`).first()) return;
  const st = Object.entries(PHOTO_CAPTIONS).map(([slug, rows]) => db.prepare(`UPDATE spaces SET photo_meta_json = ? WHERE slug = ? AND (photo_meta_json IS NULL OR photo_meta_json = '')`).bind(JSON.stringify(Object.fromEntries(rows.map(([u, ...x]) => [u, x]))), slug));
  // 세면대 사진이 대표로 걸려 있던 지점: 자리가 보이는 사진을 앞으로
  const nm = '/assets/spaces/nonhyeon-midari-rooftop', nmp = [`${nm}/04.webp`, `${nm}/02.webp`, `${nm}/03.webp`, `${nm}/05.webp`, `${nm}.webp`];
  st.push(db.prepare(`UPDATE spaces SET photos_json = ? WHERE slug = 'nonhyeon-midari-rooftop' AND photos_json = ?`).bind(JSON.stringify(nmp), JSON.stringify([nmp[4], nmp[1], nmp[2], nmp[0], nmp[3]])));
  st.push(db.prepare(`INSERT INTO settings (key, value) VALUES ('seed_captions_v1', '1') ON CONFLICT(key) DO NOTHING`));
  await db.batch(st);
}

/** 바깥 사이트 주소로 걸린 사진을 우리 파일로 바꾼다. 순서·설명은 그대로 둔다 */
async function movePhotos(db) {
  if (await db.prepare(`SELECT value FROM settings WHERE key = 'photo_moves_v1'`).first()) return;
  const { results } = await db.prepare(`SELECT id, photos_json, photo_meta_json FROM spaces WHERE photos_json LIKE '%daroom.b-cdn.net%'`).all();
  const st = results.map(r => {
    const swap = u => PHOTO_MOVES[String(u).replace('#keep', '')] || u;
    let ph = [], meta = {}; try { ph = JSON.parse(r.photos_json || '[]'); } catch { } try { meta = JSON.parse(r.photo_meta_json || '{}') || {}; } catch { }
    return db.prepare('UPDATE spaces SET photos_json = ?, photo_meta_json = ? WHERE id = ?').bind(JSON.stringify(ph.map(swap)), JSON.stringify(Object.fromEntries(Object.entries(meta).map(([u, x]) => [swap(u), x]))), r.id);
  });
  st.push(db.prepare(`INSERT INTO settings (key, value) VALUES ('photo_moves_v1', '1') ON CONFLICT(key) DO NOTHING`));
  await db.batch(st);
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
