// 방 게임(폰 연결·온라인 파티룸) — 방 번호로 모여 각자 기기에서 답하는 게임의 서버 쪽 규칙
import { all, one } from './db.js';
import { HttpError } from './auth.js';
import { cleanText, maskPhones } from './members.js';
import { parseJSON } from './util.js';
import { QUIZ, OX, BALANCE, WHO, CHOSUNG, LIAR } from './play-decks.js';

export const ROOM_GAMES = {
  quiz: { name: '퀴즈쇼', desc: '보기 네 개 중 정답을 골라요', min: 1, slug: 'quiz-show' },
  ox: { name: 'OX 퀴즈', desc: '맞으면 O, 틀리면 X', min: 1, slug: 'ox-quiz' },
  balance: { name: '밸런스 게임', desc: '둘 중 하나만 고르고 결과를 봐요', min: 2, slug: 'balance-game' },
  who: { name: '이미지 게임', desc: '"우리 중에 누가" 몰래 투표해요', min: 3, slug: 'image-game' },
  liar: { name: '라이어 게임', desc: '한 명만 제시어를 몰라요', min: 3, slug: 'liar-game' },
  chosung: { name: '초성 퀴즈', desc: '초성을 보고 먼저 맞혀요', min: 1, slug: 'chosung-quiz' },
};
export const AVATARS = ['🎉', '🎈', '🥳', '🎂', '🍕', '🎤', '🎲', '🎮', '🌙', '⭐', '🐶', '🐱', '🦊', '🐻', '🐰', '🐼', '🦄', '🍀', '🔥', '🍓'];
const MAX_PLAYERS = 30;
const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const cho = (w) => [...w].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c <= 11171 ? CHO[Math.floor(c / 588)] : ch; }).join('');
const norm = (s) => String(s || '').replace(/[\s·.,!?]/g, '').toLowerCase();
const rnd = (n) => Math.floor(Math.random() * n);
const token = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join(''); };
const bumpV = (db, code) => db.prepare(`UPDATE rooms SET v = v + 1, updated_at = datetime('now') WHERE code = ?`).bind(code).run();

async function getRoom(db, code) {
  const r = await one(db, 'SELECT * FROM rooms WHERE code = ?', [String(code || '').replace(/\D/g, '').slice(0, 6)]);
  if (!r) throw new HttpError('방을 찾을 수 없어요. 방 번호를 확인해 주세요.', 404);
  return r;
}
const activePlayers = (db, code) => all(db, `SELECT id, pid, name, avatar, score, (seen_at >= datetime('now', '-75 seconds')) AS on_line FROM room_players WHERE code = ? AND kicked = 0 ORDER BY id`, [code]);

export async function createRoom(db, { mode, name, nick, avatar, ipHash }) {
  // 하루 지난 방은 지웁니다
  await db.batch(['room_answers', 'room_msgs', 'room_players'].map(t => db.prepare(`DELETE FROM ${t} WHERE code IN (SELECT code FROM rooms WHERE created_at < datetime('now', '-1 day'))`)).concat([db.prepare(`DELETE FROM rooms WHERE created_at < datetime('now', '-1 day')`)]));
  const made = await one(db, `SELECT COUNT(*) AS n FROM rooms WHERE ip_hash = ? AND created_at >= datetime('now', '-1 hour')`, [ipHash]);
  if (made.n >= 20) throw new HttpError('방을 너무 자주 만들었어요. 잠시 뒤에 다시 해 주세요.', 429);
  mode = mode === 'online' ? 'online' : 'tv';
  let code = '';
  for (let i = 0; i < 8; i++) { code = String(10000 + rnd(90000)); if (!(await one(db, 'SELECT code FROM rooms WHERE code = ?', [code]))) break; code = ''; }
  if (!code) throw new HttpError('방을 만들지 못했어요. 다시 눌러 주세요.', 503);
  const hostKey = token(20);
  await db.prepare('INSERT INTO rooms (code, mode, name, host_key, ip_hash) VALUES (?,?,?,?,?)').bind(code, mode, cleanText(name, 24) || (mode === 'online' ? '온라인 파티룸' : '파티룸'), hostKey, ipHash).run();
  let pid = '';
  if (mode === 'online') pid = (await joinRoom(db, code, { name: nick, avatar })).pid;
  return { code, hostKey, pid };
}

export async function joinRoom(db, code, { name, avatar, pid }) {
  const r = await getRoom(db, code);
  const nm = maskPhones(cleanText(name, 10)).replace(/[<>]/g, '');
  if (nm.length < 1) throw new HttpError('별명을 적어 주세요.');
  const av = AVATARS.includes(avatar) ? avatar : AVATARS[rnd(AVATARS.length)];
  if (pid) {
    const ex = await one(db, 'SELECT id, kicked FROM room_players WHERE code = ? AND pid = ?', [r.code, String(pid)]);
    if (ex) { if (ex.kicked) throw new HttpError('이 방에는 다시 들어올 수 없어요.', 403); await db.prepare(`UPDATE room_players SET name = ?, avatar = ?, seen_at = datetime('now') WHERE id = ?`).bind(nm, av, ex.id).run(); await bumpV(db, r.code); return { pid, id: ex.id }; }
  }
  const n = await one(db, 'SELECT COUNT(*) AS n FROM room_players WHERE code = ? AND kicked = 0', [r.code]);
  if (n.n >= MAX_PLAYERS) throw new HttpError(`한 방에는 ${MAX_PLAYERS}명까지 들어올 수 있어요.`);
  const newPid = token(16);
  const res = await db.prepare('INSERT INTO room_players (code, pid, name, avatar) VALUES (?,?,?,?)').bind(r.code, newPid, nm, av).run();
  await bumpV(db, r.code);
  return { pid: newPid, id: res.meta.last_row_id };
}

export async function roomState(db, code, { v, pid, key, ping }) {
  const r = await getRoom(db, code);
  if (ping && pid) await db.prepare(`UPDATE room_players SET seen_at = datetime('now') WHERE code = ? AND pid = ?`).bind(r.code, String(pid)).run();
  if (v !== undefined && Number(v) === r.v) return { ok: true, v: r.v };
  const [players, answers, msgs] = await Promise.all([
    activePlayers(db, r.code),
    r.round ? all(db, 'SELECT player_id, value FROM room_answers WHERE code = ? AND round = ?', [r.code, r.round]) : [],
    r.mode === 'online' ? all(db, 'SELECT id, player_id, name, body, kind FROM room_msgs WHERE code = ? ORDER BY id DESC LIMIT 40', [r.code]) : [],
  ]);
  const data = parseJSON(r.data_json, {}), cur = data.cur || null;
  const me = pid ? players.find(p => p.pid === String(pid)) : null;
  const done = r.phase === 'reveal' || r.phase === 'end';
  let stage = null;
  if (cur && r.phase !== 'lobby') {
    stage = { kind: cur.kind, q: cur.q, cat: cur.cat || '', opts: cur.kind === 'players' ? null : cur.opts || null };
    if (r.phase === 'deal') stage.first = cur.firstName;
    if (done) { stage.res = data.res || null; stage.ans = cur.ans; stage.ex = cur.ex || ''; stage.word = cur.word || ''; stage.liar = cur.liar || 0; }
  }
  const mine = me ? answers.find(a => a.player_id === me.id) : null;
  let secret = null;
  if (me && cur && r.game === 'liar' && (r.phase === 'deal' || r.phase === 'ask')) secret = cur.liar === me.id ? { liar: true, cat: cur.cat } : { word: cur.word, cat: cur.cat };
  return {
    ok: true, v: r.v, code: r.code, mode: r.mode, name: r.name, game: r.game, phase: r.phase, round: r.round, total: r.total, stage,
    players: players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score, on: !!p.on_line })),
    answered: answers.map(a => a.player_id), draw: data.draw || null,
    me: me ? { id: me.id, name: me.name, avatar: me.avatar, score: me.score, value: mine ? mine.value : null, secret } : null,
    host: !!(key && key === r.host_key), msgs: msgs.reverse(),
  };
}

function pick(data, game, n) {
  data.used = data.used || {}; const used = data.used[game] = data.used[game] || [];
  let pool = []; for (let i = 0; i < n; i++) if (!used.includes(i)) pool.push(i);
  if (!pool.length) { used.length = 0; for (let i = 0; i < n; i++) pool.push(i); }
  const i = pool[rnd(pool.length)]; used.push(i); return i;
}
const flat = (obj) => Object.entries(obj).flatMap(([c, ws]) => ws.map(w => [c, w]));
const CHO_LIST = flat(CHOSUNG), LIAR_LIST = flat(LIAR);

async function nextRound(db, r, data, players) {
  const round = r.round + 1;
  if (round > r.total) { await db.prepare(`UPDATE rooms SET phase = 'end', v = v + 1, updated_at = datetime('now') WHERE code = ?`).bind(r.code).run(); return; }
  let cur, phase = 'ask';
  if (r.game === 'quiz') { const q = QUIZ[pick(data, 'quiz', QUIZ.length)]; cur = { kind: 'choice', q: q[0], opts: q[1], ans: q[2] }; }
  else if (r.game === 'ox') { const q = OX[pick(data, 'ox', OX.length)]; cur = { kind: 'choice', q: q[0], opts: ['O', 'X'], ans: q[1] === 'O' ? 0 : 1, ex: q[2] }; }
  else if (r.game === 'balance') { const q = BALANCE[pick(data, 'balance', BALANCE.length)]; cur = { kind: 'choice', q: '둘 중 하나만 고른다면?', opts: q }; }
  else if (r.game === 'who') { cur = { kind: 'players', q: WHO[pick(data, 'who', WHO.length)] }; }
  else if (r.game === 'chosung') { const [c, w] = CHO_LIST[pick(data, 'chosung', CHO_LIST.length)]; cur = { kind: 'text', q: cho(w), cat: c, word: w }; }
  else if (r.game === 'liar') {
    const on = players.filter(p => p.on_line); const pool = on.length >= 3 ? on : players;
    if (pool.length < 3) throw new HttpError('라이어 게임은 세 명부터 할 수 있어요.');
    const [c, w] = LIAR_LIST[pick(data, 'liar', LIAR_LIST.length)]; const first = pool[rnd(pool.length)];
    cur = { kind: 'players', q: '라이어는 누구일까요?', cat: c, word: w, liar: pool[rnd(pool.length)].id, firstName: first.name }; phase = 'deal';
  } else throw new HttpError('게임을 골라 주세요.');
  data.cur = cur; data.res = null;
  await db.prepare(`UPDATE rooms SET phase = ?, round = ?, game = ?, total = ?, data_json = ?, v = v + 1, updated_at = datetime('now') WHERE code = ?`).bind(phase, round, r.game, r.total, JSON.stringify(data), r.code).run();
}

async function reveal(db, r) {
  const res0 = await db.prepare(`UPDATE rooms SET phase = 'reveal', v = v + 1, updated_at = datetime('now') WHERE code = ? AND phase = 'ask' AND round = ?`).bind(r.code, r.round).run();
  if (!res0.meta.changes) return;
  const data = parseJSON(r.data_json, {}), cur = data.cur || {};
  const [answers, players] = await Promise.all([all(db, 'SELECT player_id, value FROM room_answers WHERE code = ? AND round = ? ORDER BY at, rowid', [r.code, r.round]), activePlayers(db, r.code)]);
  const nameOf = (id) => (players.find(p => p.id === id) || {}).name || '';
  const res = {}; const add = [];
  if (r.game === 'quiz' || r.game === 'ox') {
    res.tally = cur.opts.map((_, i) => answers.filter(a => Number(a.value) === i).length);
    res.right = answers.filter(a => Number(a.value) === cur.ans).map(a => a.player_id); res.fast = res.right[0] || 0;
    res.right.forEach((id, i) => add.push([id, i === 0 ? 15 : 10]));
  } else if (r.game === 'balance') {
    res.tally = [0, 1].map(i => answers.filter(a => Number(a.value) === i).length);
    res.by = [0, 1].map(i => answers.filter(a => Number(a.value) === i).map(a => nameOf(a.player_id)));
  } else if (r.game === 'who' || r.game === 'liar') {
    const t = {}; answers.forEach(a => { t[a.value] = (t[a.value] || 0) + 1; });
    const max = Math.max(0, ...Object.values(t)); res.tally = t; res.top = max ? Object.keys(t).filter(k => t[k] === max).map(Number) : [];
    if (r.game === 'liar') { res.caught = res.top.length === 1 && res.top[0] === cur.liar; answers.filter(a => Number(a.value) === cur.liar && a.player_id !== cur.liar).forEach(a => add.push([a.player_id, 10])); if (!res.caught) add.push([cur.liar, 20]); }
  } else if (r.game === 'chosung') {
    const win = answers.find(a => norm(a.value) === norm(cur.word)); res.winner = win ? win.player_id : 0; if (win) add.push([win.player_id, 10]);
  }
  data.res = res;
  await db.batch([...add.map(([id, n]) => db.prepare('UPDATE room_players SET score = score + ? WHERE id = ? AND code = ?').bind(n, id, r.code)),
    db.prepare(`UPDATE rooms SET data_json = ?, v = v + 1 WHERE code = ?`).bind(JSON.stringify(data), r.code)]);
}

export async function roomAct(db, code, b) {
  const r = await getRoom(db, code);
  if (!b.k || b.k !== r.host_key) throw new HttpError('진행자만 할 수 있어요.', 403);
  const data = parseJSON(r.data_json, {}); const players = await activePlayers(db, r.code);
  const a = String(b.a || '');
  if (a === 'start') {
    const g = ROOM_GAMES[b.game]; if (!g) throw new HttpError('게임을 골라 주세요.');
    if (players.length < g.min) throw new HttpError(`${g.name}은(는) ${g.min}명부터 할 수 있어요. 지금 ${players.length}명이 들어와 있어요.`);
    const total = Math.max(1, Math.min(20, Number(b.total) || 5));
    await db.batch([db.prepare('UPDATE room_players SET score = 0 WHERE code = ?').bind(r.code), db.prepare('DELETE FROM room_answers WHERE code = ?').bind(r.code)]);
    await nextRound(db, { ...r, game: b.game, round: 0, total }, data, players);
  } else if (a === 'next') { if (r.phase === 'ask') await reveal(db, r); else if (r.phase === 'reveal') await nextRound(db, r, data, players); }
  else if (a === 'vote') { if (r.phase === 'deal') await db.prepare(`UPDATE rooms SET phase = 'ask', v = v + 1 WHERE code = ?`).bind(r.code).run(); }
  else if (a === 'reveal') await reveal(db, r);
  else if (a === 'end') await db.prepare(`UPDATE rooms SET phase = 'end', v = v + 1 WHERE code = ?`).bind(r.code).run();
  else if (a === 'lobby') { data.cur = null; data.res = null; await db.prepare(`UPDATE rooms SET phase = 'lobby', game = '', round = 0, data_json = ?, v = v + 1 WHERE code = ?`).bind(JSON.stringify(data), r.code).run(); }
  else if (a === 'draw') {
    const pool = players.filter(p => p.on_line); const list = pool.length ? pool : players; if (!list.length) throw new HttpError('아직 들어온 사람이 없어요.');
    const w = list[rnd(list.length)]; data.draw = { id: w.id, name: w.name, avatar: w.avatar, t: Date.now() };
    await db.batch([db.prepare(`UPDATE rooms SET data_json = ?, v = v + 1 WHERE code = ?`).bind(JSON.stringify(data), r.code), db.prepare(`INSERT INTO room_msgs (code, name, body, kind) VALUES (?, '', ?, 'sys')`).bind(r.code, `🎯 뽑기 결과: ${w.name}`)]);
  } else if (a === 'kick') { await db.prepare('UPDATE room_players SET kicked = 1 WHERE code = ? AND id = ?').bind(r.code, Number(b.id) || 0).run(); await bumpV(db, r.code); }
  else throw new HttpError('알 수 없는 동작이에요.');
  return { ok: true };
}

export async function roomAnswer(db, code, b) {
  const r = await getRoom(db, code);
  if (r.phase !== 'ask') throw new HttpError('지금은 답할 수 없어요.');
  const me = await one(db, 'SELECT id FROM room_players WHERE code = ? AND pid = ? AND kicked = 0', [r.code, String(b.pid || '')]);
  if (!me) throw new HttpError('방에 다시 들어와 주세요.', 401);
  const cur = (parseJSON(r.data_json, {}).cur) || {};
  let value = cleanText(b.value, 30);
  if (cur.kind === 'choice') { const i = Number(value); if (!(i >= 0 && i < cur.opts.length)) throw new HttpError('보기를 골라 주세요.'); value = String(i); }
  else if (cur.kind === 'players') { const t = await one(db, 'SELECT id FROM room_players WHERE code = ? AND id = ? AND kicked = 0', [r.code, Number(value) || 0]); if (!t) throw new HttpError('사람을 골라 주세요.'); if (r.game === 'liar' && t.id === me.id) throw new HttpError('자기 자신은 고를 수 없어요.'); value = String(t.id); }
  else if (!value) throw new HttpError('답을 적어 주세요.');
  if (cur.kind === 'text') await db.prepare(`INSERT INTO room_answers (code, round, player_id, value) VALUES (?,?,?,?) ON CONFLICT(code, round, player_id) DO UPDATE SET value = excluded.value, at = strftime('%Y-%m-%d %H:%M:%f', 'now')`).bind(r.code, r.round, me.id, value).run();
  else { const ins = await db.prepare('INSERT OR IGNORE INTO room_answers (code, round, player_id, value) VALUES (?,?,?,?)').bind(r.code, r.round, me.id, value).run(); if (!ins.meta.changes) return { ok: true, dup: true }; }
  await bumpV(db, r.code);
  if (cur.kind === 'text') { if (norm(value) === norm(cur.word)) await reveal(db, r); return { ok: true, right: norm(value) === norm(cur.word) }; }
  const [n, on] = await Promise.all([one(db, 'SELECT COUNT(*) AS n FROM room_answers WHERE code = ? AND round = ?', [r.code, r.round]), activePlayers(db, r.code)]);
  const need = on.filter(p => p.on_line).length;
  if (need && n.n >= need) await reveal(db, r);
  return { ok: true };
}

export async function roomMsg(db, code, b) {
  const r = await getRoom(db, code);
  if (r.mode !== 'online') throw new HttpError('이 방에서는 채팅을 쓰지 않아요.');
  const me = await one(db, 'SELECT id, name FROM room_players WHERE code = ? AND pid = ? AND kicked = 0', [r.code, String(b.pid || '')]);
  if (!me) throw new HttpError('방에 다시 들어와 주세요.', 401);
  const kind = b.kind === 'react' ? 'react' : 'chat';
  const body = kind === 'react' ? (['👏', '😂', '❤️', '🎉', '😮', '👍'].includes(b.body) ? b.body : '👏') : maskPhones(cleanText(b.body, 200));
  if (!body) throw new HttpError('메시지를 적어 주세요.');
  const recent = await one(db, `SELECT COUNT(*) AS n FROM room_msgs WHERE code = ? AND player_id = ? AND created_at >= datetime('now', '-10 seconds')`, [r.code, me.id]);
  if (recent.n >= 8) throw new HttpError('조금만 천천히 보내 주세요.', 429);
  await db.batch([db.prepare('INSERT INTO room_msgs (code, player_id, name, body, kind) VALUES (?,?,?,?,?)').bind(r.code, me.id, me.name, body, kind),
    db.prepare(`DELETE FROM room_msgs WHERE code = ? AND id < (SELECT MIN(id) FROM (SELECT id FROM room_msgs WHERE code = ? ORDER BY id DESC LIMIT 80))`).bind(r.code, r.code)]);
  await bumpV(db, r.code);
  return { ok: true };
}
