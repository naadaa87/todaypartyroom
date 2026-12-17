// v3 (놀이·같이 놀기·파티 준비) 테이블 — 방 게임, 초대장, 참여 신청
// 여러 번 실행해도 안전한 문장만 둡니다.
export const V3_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS rooms (
    code TEXT PRIMARY KEY, mode TEXT DEFAULT 'tv', name TEXT DEFAULT '', host_key TEXT NOT NULL,
    game TEXT DEFAULT '', phase TEXT DEFAULT 'lobby', round INTEGER DEFAULT 0, total INTEGER DEFAULT 0,
    data_json TEXT DEFAULT '{}', v INTEGER DEFAULT 1, ip_hash TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_rooms_created ON rooms(created_at)`,
  `CREATE TABLE IF NOT EXISTS room_players (
    id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, pid TEXT NOT NULL,
    name TEXT NOT NULL, avatar TEXT DEFAULT '🎉', score INTEGER DEFAULT 0, kicked INTEGER DEFAULT 0,
    seen_at TEXT DEFAULT (datetime('now')), UNIQUE(code, pid))`,
  `CREATE TABLE IF NOT EXISTS room_answers (
    code TEXT NOT NULL, round INTEGER NOT NULL, player_id INTEGER NOT NULL, value TEXT NOT NULL,
    at TEXT DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')), PRIMARY KEY (code, round, player_id))`,
  `CREATE TABLE IF NOT EXISTS room_msgs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, player_id INTEGER, name TEXT DEFAULT '',
    body TEXT NOT NULL, kind TEXT DEFAULT 'chat', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_room_msgs ON room_msgs(code, id)`,
  `CREATE TABLE IF NOT EXISTS invites (
    id TEXT PRIMARY KEY, edit_key TEXT NOT NULL, title TEXT NOT NULL, host_name TEXT DEFAULT '',
    date TEXT DEFAULT '', time TEXT DEFAULT '', place TEXT DEFAULT '', place_url TEXT DEFAULT '',
    message TEXT DEFAULT '', cover TEXT DEFAULT '', dress TEXT DEFAULT '', fee TEXT DEFAULT '', bring TEXT DEFAULT '',
    rsvp_on INTEGER DEFAULT 1, status TEXT DEFAULT 'ok', views INTEGER DEFAULT 0, ip_hash TEXT DEFAULT '', user_id INTEGER,
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_invites_ip ON invites(ip_hash, created_at)`,
  `CREATE TABLE IF NOT EXISTS invite_rsvps (
    id INTEGER PRIMARY KEY AUTOINCREMENT, invite_id TEXT NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL,
    guests INTEGER DEFAULT 1, note TEXT DEFAULT '', token TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_rsvp_invite ON invite_rsvps(invite_id, id)`,
  `CREATE TABLE IF NOT EXISTS post_joins (
    post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (post_id, user_id))`,
];
