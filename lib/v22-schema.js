// v2.2 (AI·에이전트 연결) 테이블 — 입점 신청·제휴 문의·호스트 AI 연결 키·호출 제한
// 여러 번 실행해도 안전한 문장만 둡니다.
export const V22_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS host_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT DEFAULT 'web', agent TEXT DEFAULT '',
    space_name TEXT NOT NULL, contact_name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL,
    biz_name TEXT DEFAULT '', address TEXT DEFAULT '', region_text TEXT DEFAULT '',
    capacity_std INTEGER, capacity_max INTEGER, price_from INTEGER,
    space_type TEXT DEFAULT '', booking_url TEXT DEFAULT '', place_url TEXT DEFAULT '', sns_url TEXT DEFAULT '',
    photo_urls_json TEXT DEFAULT '[]', amenities_json TEXT DEFAULT '[]', description TEXT DEFAULT '',
    wants_json TEXT DEFAULT '[]', memo TEXT DEFAULT '',
    status TEXT DEFAULT 'new', admin_note TEXT DEFAULT '',
    host_id INTEGER, space_id INTEGER, ip_hash TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_happ_status ON host_applications(status, id DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_happ_phone ON host_applications(phone, created_at)`,
  `CREATE TABLE IF NOT EXISTS partnership_inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT DEFAULT 'web', agent TEXT DEFAULT '',
    kind TEXT NOT NULL, org_name TEXT NOT NULL, contact_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT DEFAULT '',
    title TEXT NOT NULL, message TEXT NOT NULL, budget TEXT DEFAULT '', period TEXT DEFAULT '', url TEXT DEFAULT '',
    status TEXT DEFAULT 'new', admin_note TEXT DEFAULT '', ip_hash TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_pinq_status ON partnership_inquiries(status, id DESC)`,
  `CREATE TABLE IF NOT EXISTS host_agent_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT, host_id INTEGER NOT NULL,
    name TEXT DEFAULT '', prefix TEXT NOT NULL, key_hash TEXT UNIQUE NOT NULL,
    scope TEXT DEFAULT 'read', calls INTEGER DEFAULT 0, last_used_at TEXT, last_client TEXT DEFAULT '',
    revoked INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_hak_host ON host_agent_keys(host_id, revoked)`,
  `CREATE TABLE IF NOT EXISTS rate_hits (k TEXT NOT NULL, bucket INTEGER NOT NULL, n INTEGER DEFAULT 0, PRIMARY KEY (k, bucket))`,
];
export const V22_ALTERS = [
  'ALTER TABLE hosts ADD COLUMN claim_token TEXT',
  'ALTER TABLE hosts ADD COLUMN claim_expires TEXT',
  'ALTER TABLE booking_requests ADD COLUMN source TEXT DEFAULT \'web\'',
];
import { HOST_START_BODY, HOST_START_FAQ } from './content-host-articles.js';
export const V22_SETTINGS = [
  [`UPDATE articles SET body = ?, faq_json = ?, summary = ?, updated_at = datetime('now') WHERE slug = 'partyroom-host-start-guide' AND body LIKE '%구글, 카카오로%'`, [HOST_START_BODY, JSON.stringify(HOST_START_FAQ), '오늘의파티룸 등록은 무료예요. 직접 간편 등록 4단계, 입점 신청, AI 비서 중 편한 방법으로 올리고, 사진과 소개 글로 문의를 늘리는 요령까지 정리했어요.']],
  [`INSERT OR IGNORE INTO settings (key, value) VALUES ('content_signal', 'search=yes, ai-input=yes, ai-train=yes')`, []],
  [`INSERT OR IGNORE INTO settings (key, value) VALUES ('agent_api_open', '1')`, []],
  [`INSERT OR IGNORE INTO settings (key, value) VALUES ('verify_bing', ''), ('verify_daum', ''), ('primary_host', '')`, []],
  [`UPDATE settings SET value = 'partyroom.life' WHERE key = 'primary_host' AND (value IS NULL OR value = '')`, []],
  [`UPDATE settings SET value = 'f87a2dd6585a5b8a8eb75c122129a771da7e379e' WHERE key = 'verify_naver' AND (value IS NULL OR value = '')`, []],
  [`UPDATE settings SET value = '#DaumWebMasterTool:9340c336afaffad1b84e995f36c5cb142ab39971bbf3daeacf249d065fad538b:NL+/hHI9BCi+CkEzk7qTug==' WHERE key = 'verify_daum' AND (value IS NULL OR value = '')`, []],
];
