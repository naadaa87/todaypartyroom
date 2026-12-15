// v2 (오픈 플랫폼) 테이블 — 회원·점수·커뮤니티·리뷰·문의·예약 신청·찜·알림·방문 집계
// 여러 번 실행해도 안전한 문장만 둡니다. 컬럼 추가는 lib/migrate.js 의 ALTERS 에 있습니다.
export const V2_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT, password_hash TEXT DEFAULT '',
    nickname TEXT NOT NULL, avatar TEXT DEFAULT '🎉', bio TEXT DEFAULT '',
    provider TEXT DEFAULT 'local', provider_id TEXT DEFAULT '',
    phone TEXT DEFAULT '', points INTEGER DEFAULT 0, exp INTEGER DEFAULT 0,
    streak INTEGER DEFAULT 0, last_attend TEXT, host_id INTEGER,
    status TEXT DEFAULT 'active', marketing INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')), last_login_at TEXT)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email) WHERE email IS NOT NULL AND email != ''`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_nick ON users(nickname)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_provider ON users(provider, provider_id) WHERE provider != 'local'`,
  `CREATE INDEX IF NOT EXISTS idx_users_exp ON users(exp DESC)`,
  `CREATE TABLE IF NOT EXISTS points_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, action TEXT NOT NULL,
    points INTEGER NOT NULL, ref TEXT DEFAULT '', day TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_points_user ON points_log(user_id, day)`,
  `CREATE INDEX IF NOT EXISTS idx_points_day ON points_log(day, user_id)`,
  `CREATE TABLE IF NOT EXISTS user_badges (user_id INTEGER NOT NULL, badge TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')), PRIMARY KEY (user_id, badge))`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT DEFAULT '', body TEXT NOT NULL,
    link TEXT DEFAULT '', read INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_noti_user ON notifications(user_id, read, id DESC)`,
  `CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT, board TEXT NOT NULL, user_id INTEGER NOT NULL,
    title TEXT NOT NULL, body TEXT NOT NULL, meta_json TEXT DEFAULT '{}', space_id INTEGER, region_id INTEGER,
    views INTEGER DEFAULT 0, likes INTEGER DEFAULT 0, comments_n INTEGER DEFAULT 0,
    pinned INTEGER DEFAULT 0, best INTEGER DEFAULT 0, status TEXT DEFAULT 'ok',
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_posts_board ON posts(board, status, id DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, body TEXT NOT NULL,
    as_host INTEGER DEFAULT 0, space_id INTEGER, status TEXT DEFAULT 'ok', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, id)`,
  `CREATE TABLE IF NOT EXISTS post_likes (post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, created_at TEXT DEFAULT (datetime('now')), PRIMARY KEY (post_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS wishlist (user_id INTEGER NOT NULL, space_id INTEGER NOT NULL, created_at TEXT DEFAULT (datetime('now')), PRIMARY KEY (user_id, space_id))`,
  `CREATE INDEX IF NOT EXISTS idx_wish_space ON wishlist(space_id)`,
  `CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT, space_id INTEGER NOT NULL, user_id INTEGER NOT NULL, body TEXT NOT NULL,
    secret INTEGER DEFAULT 0, answer TEXT DEFAULT '', answered_at TEXT, status TEXT DEFAULT 'ok', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_inq_space ON inquiries(space_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS booking_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, space_id INTEGER NOT NULL, user_id INTEGER,
    name TEXT NOT NULL, phone TEXT NOT NULL, date TEXT NOT NULL, slot_id INTEGER, slot_name TEXT DEFAULT '',
    people INTEGER DEFAULT 0, message TEXT DEFAULT '', status TEXT DEFAULT 'new',
    host_reply TEXT DEFAULT '', replied_at TEXT, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_breq_space ON booking_requests(space_id, status, id DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_breq_user ON booking_requests(user_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS flags (
    id INTEGER PRIMARY KEY AUTOINCREMENT, target_type TEXT NOT NULL, target_id INTEGER NOT NULL, user_id INTEGER,
    reason TEXT DEFAULT '', status TEXT DEFAULT 'open', created_at TEXT DEFAULT (datetime('now')))`,
  // 방문 집계: 하루·지표·키 단위 합계 / 하루 방문자(브라우저 임의 번호) 중복 제거
  `CREATE TABLE IF NOT EXISTS kpi_daily (day TEXT NOT NULL, metric TEXT NOT NULL, k TEXT NOT NULL DEFAULT '', n INTEGER DEFAULT 0, PRIMARY KEY (day, metric, k))`,
  `CREATE TABLE IF NOT EXISTS kpi_visitors (day TEXT NOT NULL, vid TEXT NOT NULL, PRIMARY KEY (day, vid))`,
];

// 예전 DB에 컬럼을 더하는 문장 (이미 있으면 건너뜀)
export const V2_ALTERS = [
  'ALTER TABLE claims ADD COLUMN user_id INTEGER',
  'ALTER TABLE reviews ADD COLUMN user_id INTEGER',
  'ALTER TABLE reviews ADD COLUMN reply TEXT DEFAULT \'\'',
  'ALTER TABLE reviews ADD COLUMN replied_at TEXT',
  'ALTER TABLE articles ADD COLUMN faq_json TEXT DEFAULT \'[]\'',
  'ALTER TABLE hosts ADD COLUMN user_id INTEGER',
];

// 무료 오픈 플랫폼 기본값 — 이미 관리자가 바꾼 값은 건드리지 않고, 예전 기본 문구만 바꿉니다.
export const V2_SETTINGS = [
  [`UPDATE settings SET value = ? WHERE key = 'site_tagline' AND value = '오늘 비는 파티룸, 오늘 가장 싸게'`, ['누구나 올리고 누구나 찾는 파티룸, 오늘 특가까지']],
  [`UPDATE settings SET value = ? WHERE key = 'host_fee_text' AND value LIKE '월 30,000원%'`, ['등록·노출 무료 · 수수료 0원']],
  [`INSERT OR IGNORE INTO settings (key, value) VALUES ('primary_host', 'partyroom.life')`, []],
  [`INSERT OR IGNORE INTO settings (key, value) VALUES ('hero_spaces', 'sinchon-restel#1, sinchon-urbanholy#1, sinchon-restel#4, sinchon-urbanholy#7')`, []],
  [`INSERT OR IGNORE INTO settings (key, value) VALUES ('verify_naver', ''), ('verify_google', ''), ('ga4_id', ''), ('domain_live', '')`, []],
  [`INSERT OR IGNORE INTO settings (key, value) VALUES ('indexnow_key', lower(hex(randomblob(16))))`, []],
  // 처음 등록된 공간의 호스트 표시 이름·안내 문구 정리
  [`UPDATE hosts SET name = ? WHERE name = ?`, ['플레이션·레스텔 운영팀', '\uC3D8\uD50C\uD30C\uD2F0\uB8F8']],
  [`UPDATE hosts SET email = 'host-0001@partyroom.local' WHERE email LIKE '%@todaypartyroom.local'`, []],
  [`UPDATE spaces SET rules = REPLACE(rules, ?, '호스트 카카오톡') WHERE rules LIKE ?`, ['\uC3D8\uD50C\uD30C\uD2F0\uB8F8 카카오톡', '%\uC3D8\uD50C%']],
  // 무료: 승인된 공간은 구독과 상관없이 노출
  [`UPDATE spaces SET subscription_status = 'active', subscription_until = NULL`, []],
  [`UPDATE settings SET value = '0' WHERE key = 'trial_days'`, []],
];
