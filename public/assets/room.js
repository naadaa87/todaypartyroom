/* 폰 연결 게임·온라인 파티룸 화면 (TV · 휴대폰 · 온라인) */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  function post(url, body) { return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json().catch(function () { return { ok: false, error: '응답을 읽지 못했어요.' }; }); }); }
  function qr(text) { try { var q = window.qrcode(0, 'M'); q.addData(text); q.make(); var n = q.getModuleCount(), m = 2, d = ''; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z'; return '<svg class="rm-qr" viewBox="0 0 ' + (n + m * 2) + ' ' + (n + m * 2) + '" shape-rendering="crispEdges" role="img" aria-label="입장 QR"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#181818"/></svg>'; } catch (e) { return ''; } }
  function copy(t, b) { var done = function () { if (b) { var o = b.textContent; b.textContent = '복사했어요'; setTimeout(function () { b.textContent = o; }, 1400); } }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, done); else done(); }
  var AV = ['🎉', '🎈', '🥳', '🎂', '🍕', '🎤', '🎲', '🎮', '🌙', '⭐', '🐶', '🐱', '🦊', '🐻', '🐰', '🐼', '🦄', '🍀', '🔥', '🍓'];
  var GAMES = { quiz: ['퀴즈쇼', '보기 네 개 중 정답 고르기', 1], ox: ['OX 퀴즈', '맞으면 O, 틀리면 X', 1], balance: ['밸런스 게임', '둘 중 하나만 고르기', 2], who: ['이미지 게임', '"우리 중에 누가" 몰래 투표', 3], liar: ['라이어 게임', '한 명만 제시어를 몰라요', 3], chosung: ['초성 퀴즈', '초성 보고 먼저 맞히기', 1] };

  /* ---------- 방 만들기·들어가기 (안내 화면) ---------- */
  $$('[data-room-create]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var mode = f.dataset.roomCreate, msg = $('.msg', f), btn = $('button[type=submit]', f); btn.disabled = true;
      var body = { mode: mode, name: f.elements.name ? f.elements.name.value : '', nick: f.nick ? f.nick.value : '', avatar: f.avatar ? f.avatar.value : '' };
      post('/api/room/create', body).then(function (r) {
        btn.disabled = false; if (!r.ok) { if (msg) msg.textContent = r.error || '방을 만들지 못했어요.'; return; }
        LS.set('tpr_room_' + r.code, { k: r.hostKey, pid: r.pid || '', name: body.nick, avatar: body.avatar });
        var g = f.dataset.game; location.href = (mode === 'online' ? '/live/r/' : '/room/tv/') + r.code + (g ? '#g=' + g : '');
      });
    });
  });
  $$('[data-room-enter]').forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); var c = (f.code.value || '').replace(/\D/g, ''); if (c.length !== 5) { var m = $('.msg', f); if (m) m.textContent = '방 번호 숫자 다섯 자리를 넣어 주세요.'; return; } location.href = (f.dataset.roomEnter === 'online' ? '/live/r/' : '/room/p/') + c; }); });
  $$('[data-av-pick]').forEach(function (box) { var inp = $('input[name=avatar]', box.closest('form')); box.innerHTML = AV.map(function (a, i) { return '<button type="button" class="' + (i === 0 ? 'on' : '') + '" data-a="' + a + '">' + a + '</button>'; }).join(''); if (inp) inp.value = AV[0]; box.addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (!b) return; $$('button', box).forEach(function (x) { x.classList.toggle('on', x === b); }); if (inp) inp.value = b.dataset.a; }); });

  var root = $('[data-room]'); if (!root) return;
  var role = root.dataset.role, code = root.dataset.code, site = root.dataset.site || location.origin, KEY = 'tpr_room_' + code;
  var sess = LS.get(KEY) || {}, S = null, v = -1, pollT = null, lastMsg = 0, pingAt = 0, sig = {}, failN = 0;
  var hk = (location.hash.match(/k=([a-z0-9]+)/) || [])[1]; if (hk) { sess.k = hk; LS.set(KEY, sess); history.replaceState(null, '', location.pathname); }
  var preGame = (location.hash.match(/g=([a-z]+)/) || [])[1] || '';
  var joinUrl = site + (role === 'online' ? '/live/r/' : '/room/p/') + code;

  function act(a, extra) { var b = Object.assign({ a: a, k: sess.k }, extra || {}); return post('/api/room/' + code + '/act', b).then(function (r) { if (!r.ok) toast(r.error); poll(true); return r; }); }
  function toast(t) { var el = $('.rm-toast', root); if (!el) { el = document.createElement('div'); el.className = 'rm-toast'; root.appendChild(el); } el.textContent = t || ''; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('on'); }, 2600); }
  function put(sel, html, key) { var el = $(sel, root); if (!el) return; if (key !== undefined) { if (sig[sel] === key) return; sig[sel] = key; } el.innerHTML = html; }
  function nameOf(id) { var p = (S.players || []).filter(function (x) { return x.id === Number(id); })[0]; return p ? p.name : '나간 사람'; }

  /* ---------- 상태 받아 오기 ---------- */
  function poll(force) {
    clearTimeout(pollT);
    var now = Date.now(), ping = sess.pid && now - pingAt > 20000; if (ping) pingAt = now;
    fetch('/api/room/' + code + '/state?v=' + (force ? -1 : v) + (sess.pid ? '&pid=' + sess.pid : '') + (sess.k ? '&k=' + sess.k : '') + (ping ? '&ping=1' : ''), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (r) {
      failN = 0;
      if (!r.ok) { if (/찾을 수 없/.test(r.error || '')) { root.innerHTML = '<div class="rm-gone"><b>방이 닫혔어요</b><p>방은 만든 지 하루가 지나면 사라져요.</p><a class="btn btn-p" href="' + (role === 'online' ? '/live' : '/room') + '">새 방 만들기</a></div>'; return; } }
      else if (r.code) { S = r; v = r.v; if (sess.pid && !r.me) { sess.pid = ''; LS.set(KEY, sess); } render(); }
      next();
    }).catch(function () { failN++; next(); });
  }
  function next() { var ms = document.hidden ? 6000 : (S && S.phase === 'ask' ? 1200 : 2000); if (failN > 3) ms = 5000; pollT = setTimeout(poll, ms); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });

  /* ---------- 화면 조각 ---------- */
  function playersHtml(withScore) {
    var ps = S.players.slice(); if (withScore) ps.sort(function (a, b) { return b.score - a.score; });
    return ps.map(function (p) { var done = S.phase === 'ask' && S.answered.indexOf(p.id) >= 0; return '<span class="rm-p' + (p.on ? '' : ' off') + (done ? ' done' : '') + (S.me && S.me.id === p.id ? ' me' : '') + '"><i>' + esc(p.avatar) + '</i><b>' + esc(p.name) + '</b>' + (S.game && S.phase !== 'lobby' ? '<em>' + p.score + '</em>' : '') + (S.host && S.phase === 'lobby' && !(S.me && S.me.id === p.id) ? '<button type="button" data-kick="' + p.id + '" aria-label="' + esc(p.name) + ' 내보내기">×</button>' : '') + '</span>'; }).join('') || '<span class="rm-muted">아직 아무도 없어요</span>';
  }
  function bars(labels, tally, hi) { var sum = tally.reduce(function (a, b) { return a + b; }, 0) || 1; return '<div class="rm-bars">' + labels.map(function (l, i) { var pc = Math.round(tally[i] / sum * 100); return '<div class="rm-bar' + (hi === i ? ' hi' : '') + '"><span>' + esc(l) + '</span><i style="width:' + Math.max(4, pc) + '%"></i><b>' + tally[i] + '명</b></div>'; }).join('') + '</div>'; }

  function stageHtml() {
    var st = S.stage, g = GAMES[S.game] || ['', ''], head = S.game && S.phase !== 'lobby' && S.phase !== 'end' ? '<p class="rm-k">' + esc(g[0]) + ' · ' + S.round + ' / ' + S.total + (st && st.cat ? ' · 주제 ' + esc(st.cat) : '') + '</p>' : '';
    if (S.phase === 'lobby') {
      var invite = '<div class="rm-invite">' + qr(joinUrl) + '<div><p class="rm-k">' + (role === 'online' ? '친구에게 링크를 보내 주세요' : '휴대폰 카메라로 QR을 찍어 주세요') + '</p><b class="rm-code">' + code + '</b><p class="rm-url">' + esc(joinUrl.replace(/^https?:\/\//, '')) + '</p><button type="button" class="btn btn-o" data-copy="' + esc(joinUrl) + '">입장 링크 복사</button></div></div>';
      return '<div class="rm-lobby">' + (role === 'phone' ? '<b class="rm-h">입장했어요</b><p class="rm-sub">진행자가 게임을 시작하면 화면이 바뀌어요.</p>' : invite) + (S.draw ? '<p class="rm-draw">🎯 뽑힌 사람 <b>' + esc(S.draw.name) + '</b></p>' : '') + '</div>';
    }
    if (!st) return '<p class="rm-sub">잠시만요…</p>';
    if (S.phase === 'deal') return head + '<b class="rm-h">각자 화면에서 제시어를 확인하세요</b><p class="rm-sub"><b>' + esc(st.first || '') + '</b>부터 한 문장씩 설명해요. 두 바퀴 돌고 투표해요.</p>';
    if (S.phase === 'ask') {
      var n = S.players.filter(function (p) { return p.on; }).length, opts = '';
      if (st.kind === 'choice') opts = '<ol class="rm-opts n' + st.opts.length + '">' + st.opts.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ol>';
      return head + '<b class="rm-q' + (st.kind === 'text' ? ' cho' : '') + '">' + esc(st.q) + '</b>' + (role === 'tv' ? opts : '') + '<p class="rm-sub">' + (st.kind === 'text' ? '먼저 맞히는 사람이 점수를 받아요' : S.answered.length + ' / ' + n + '명 답했어요') + '</p>';
    }
    var res = st.res || {};
    if (S.phase === 'reveal') {
      if (!st.res) return head + '<p class="rm-sub">결과를 모으는 중…</p>';
      if (S.game === 'quiz' || S.game === 'ox') return head + '<b class="rm-q sm">' + esc(st.q) + '</b>' + bars(st.opts, res.tally, st.ans) + '<p class="rm-ans">정답 <b>' + esc(st.opts[st.ans]) + '</b>' + (st.ex ? ' · ' + esc(st.ex) : '') + '</p><p class="rm-sub">' + (res.right.length ? '맞힌 사람 ' + res.right.map(nameOf).map(esc).join(', ') + (res.fast ? ' · 가장 빨랐던 ' + esc(nameOf(res.fast)) + ' +5' : '') : '아무도 못 맞혔어요') + '</p>';
      if (S.game === 'balance') return head + bars(st.opts, res.tally, res.tally[0] === res.tally[1] ? -1 : (res.tally[0] > res.tally[1] ? 0 : 1)) + '<div class="rm-by"><p><b>' + esc(st.opts[0]) + '</b> ' + (res.by[0].map(esc).join(', ') || '없음') + '</p><p><b>' + esc(st.opts[1]) + '</b> ' + (res.by[1].map(esc).join(', ') || '없음') + '</p></div><p class="rm-sub">적게 나온 쪽부터 이유를 말해 볼까요?</p>';
      if (S.game === 'who' || S.game === 'liar') {
        var ids = Object.keys(res.tally).sort(function (a, b) { return res.tally[b] - res.tally[a]; }), list = bars(ids.map(nameOf), ids.map(function (i) { return res.tally[i]; }), ids.length ? 0 : -1);
        if (S.game === 'who') return head + '<b class="rm-q sm">' + esc(st.q) + '</b>' + (ids.length ? list : '<p class="rm-sub">아무도 투표하지 않았어요</p>') + (res.top.length ? '<p class="rm-ans">' + res.top.map(nameOf).map(esc).join(', ') + '</p>' : '');
        return head + '<p class="rm-k">라이어는</p><b class="rm-h liar">' + esc(nameOf(st.liar)) + '</b><p class="rm-ans">제시어 <b>' + esc(st.word) + '</b></p>' + list + '<p class="rm-sub">' + (res.caught ? '라이어를 찾았어요. 라이어가 제시어를 맞히면 역전이에요.' : '라이어가 들키지 않았어요. 라이어 승리!') + '</p>';
      }
      if (S.game === 'chosung') return head + '<b class="rm-q cho sm">' + esc(st.q) + '</b><p class="rm-ans">정답 <b>' + esc(st.word) + '</b></p><p class="rm-sub">' + (res.winner ? esc(nameOf(res.winner)) + ' 정답! +10' : '아무도 못 맞혔어요') + '</p>';
    }
    if (S.phase === 'end') {
      var ps = S.players.slice().sort(function (a, b) { return b.score - a.score; }), scored = ps.some(function (p) { return p.score > 0; });
      return '<p class="rm-k">' + esc(g[0]) + ' 끝</p>' + (scored ? '<b class="rm-h">🏆 ' + esc(ps[0].name) + '</b><ol class="rm-rank">' + ps.slice(0, 10).map(function (p, i) { return '<li><span>' + (i + 1) + '</span><i>' + esc(p.avatar) + '</i><b>' + esc(p.name) + '</b><em>' + p.score + '점</em></li>'; }).join('') + '</ol>' : '<b class="rm-h">수고했어요</b><p class="rm-sub">다른 게임도 해 볼까요?</p>');
    }
    return '';
  }

  function padHtml() {
    var me = S.me, st = S.stage; if (!me) return '';
    if (S.phase === 'lobby' || S.phase === 'end' || !st) return '';
    var secret = me.secret ? '<div class="rm-secret' + (me.secret.liar ? ' liar' : '') + '">' + (me.secret.liar ? '<b>당신은 라이어</b><span>주제는 ' + esc(me.secret.cat) + '. 아는 척하세요.</span>' : '<span>주제 ' + esc(me.secret.cat) + '</span><b>' + esc(me.secret.word) + '</b>') + '</div>' : '';
    if (S.phase === 'deal') return secret + '<p class="rm-sub">다른 사람이 보지 않게 확인하세요.</p>';
    if (S.phase === 'ask') {
      if (st.kind === 'text') return '<form class="rm-text" data-ans-form><input name="value" maxlength="20" autocomplete="off" placeholder="정답을 적어 주세요" required><button class="btn btn-p btn-lg" type="submit">보내기</button></form>' + (me.value ? '<p class="rm-sub">보낸 답: ' + esc(me.value) + ' · 다시 보낼 수 있어요</p>' : '');
      if (me.value !== null) return secret + '<div class="rm-sent"><b>답을 보냈어요</b><span>다른 사람을 기다리는 중…</span></div>';
      if (st.kind === 'choice') return '<div class="rm-pad n' + st.opts.length + '">' + st.opts.map(function (o, i) { return '<button type="button" data-ans="' + i + '" class="o' + i + '">' + esc(o) + '</button>'; }).join('') + '</div>';
      return secret + '<p class="rm-k">' + esc(st.q) + '</p><div class="rm-pad ppl">' + S.players.filter(function (p) { return !(S.game === 'liar' && p.id === me.id); }).map(function (p) { return '<button type="button" data-ans="' + p.id + '"><i>' + esc(p.avatar) + '</i>' + esc(p.name) + '</button>'; }).join('') + '</div>';
    }
    if (S.phase === 'reveal' && st.res) {
      var r = st.res, t = '';
      if (S.game === 'quiz' || S.game === 'ox') t = me.value === null ? '답을 못 냈어요' : (r.right.indexOf(me.id) >= 0 ? '정답! +' + (r.fast === me.id ? 15 : 10) : '아쉬워요');
      else if (S.game === 'chosung') t = r.winner === me.id ? '정답! +10' : '정답은 ' + st.word;
      else if (S.game === 'liar') t = st.liar === me.id ? (r.caught ? '들켰어요' : '안 들켰어요! +20') : (Number(me.value) === st.liar ? '라이어를 맞혔어요 +10' : '라이어는 ' + nameOf(st.liar));
      else if (S.game === 'who') t = r.top.indexOf(me.id) >= 0 ? '내가 뽑혔어요' : '결과를 확인하세요';
      else t = '결과를 확인하세요';
      return '<div class="rm-sent"><b>' + esc(t) + '</b><span>내 점수 ' + me.score + '점</span></div>';
    }
    return '';
  }

  function hostHtml() {
    if (!S.host) return '';
    if (S.phase === 'lobby') return '<div class="rm-host"><p class="rm-k">게임 고르기 <small>지금 ' + S.players.length + '명</small></p><div class="rm-games">' + Object.keys(GAMES).map(function (k) { var g = GAMES[k], off = S.players.length < g[2]; return '<button type="button" data-game="' + k + '"' + (off ? ' disabled' : '') + ' class="' + (preGame === k ? 'on' : '') + '"><b>' + g[0] + '</b><small>' + (off ? g[2] + '명부터' : g[1]) + '</small></button>'; }).join('') + '</div><div class="rm-hrow"><label>문제 수 <select data-total><option>5</option><option>10</option><option>15</option></select></label><button type="button" class="btn btn-o" data-act="draw">한 명 뽑기</button>' + (role === 'tv' ? '<button type="button" class="btn btn-o" data-copy="' + esc(site + '/room/p/' + code + '#k=' + sess.k) + '">진행자 폰 리모컨 링크</button>' : '') + '</div></div>';
    var b = '';
    if (S.phase === 'deal') b = '<button type="button" class="btn btn-p btn-lg" data-act="vote">투표 시작</button>';
    else if (S.phase === 'ask') b = '<button type="button" class="btn btn-p btn-lg" data-act="reveal">' + (S.game === 'balance' || S.game === 'who' || S.game === 'liar' ? '결과 보기' : '정답 공개') + '</button>';
    else if (S.phase === 'reveal') b = '<button type="button" class="btn btn-p btn-lg" data-act="next">' + (S.round >= S.total ? '최종 결과' : '다음 문제') + '</button>';
    else if (S.phase === 'end') b = '<button type="button" class="btn btn-p btn-lg" data-act="lobby">다른 게임 고르기</button>';
    return '<div class="rm-host on">' + b + (S.phase !== 'end' ? '<button type="button" class="btn btn-o" data-act="lobby">그만하기</button>' : '') + '</div>';
  }

  function joinHtml() {
    if (!sess.avatar) sess.avatar = AV[Math.floor(Math.random() * AV.length)];
    return '<form class="rm-join" data-join><b class="rm-h">' + esc(S.name) + '</b><p class="rm-sub">별명을 정하고 들어와요. 가입은 필요 없어요.</p><label>별명<input name="name" maxlength="10" required placeholder="예: 지은" value="' + esc(sess.name || '') + '"></label><div class="rm-av" data-av>' + AV.map(function (a, i) { return '<button type="button" class="' + ((sess.avatar || AV[0]) === a ? 'on' : '') + '" data-a="' + a + '">' + a + '</button>'; }).join('') + '</div><p class="msg"></p><button class="btn btn-p btn-lg" type="submit">입장하기</button></form>';
  }

  function chat() {
    var box = $('[data-chat]', root); if (!box) return;
    var fresh = S.msgs.filter(function (m) { return m.id > lastMsg; }); if (!fresh.length) return;
    var first = lastMsg === 0; lastMsg = S.msgs[S.msgs.length - 1].id;
    fresh.forEach(function (m) {
      if (m.kind === 'react') { if (!first) fly(m.body); return; }
      var el = document.createElement('p'); el.className = 'rm-m ' + m.kind + (S.me && m.player_id === S.me.id ? ' me' : ''); el.innerHTML = m.kind === 'sys' ? esc(m.body) : '<b>' + esc(m.name) + '</b>' + esc(m.body); box.appendChild(el);
    });
    while (box.children.length > 60) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }
  function fly(e) { var el = document.createElement('span'); el.className = 'rm-fly'; el.textContent = e; el.style.left = (15 + Math.random() * 70) + '%'; root.appendChild(el); setTimeout(function () { el.remove(); }, 2200); }

  function render() {
    root.classList.toggle('is-host', !!S.host); root.dataset.phase = S.phase;
    if (!root.dataset.built) {
      root.dataset.built = '1';
      root.innerHTML = role === 'tv'
        ? '<header class="rm-top"><a href="/room" class="rm-brand">오늘의파티룸</a><span class="rm-topcode">방 번호 <b>' + code + '</b></span><span class="rm-topqr" data-topqr></span></header><main class="rm-stage" data-stage></main><div data-host></div><footer class="rm-plist" data-players></footer>'
        : role === 'phone'
          ? '<header class="rm-top"><a href="/room" class="rm-brand">오늘의파티룸</a><span class="rm-topcode">방 <b>' + code + '</b></span></header><div data-me></div><main class="rm-stage sm" data-stage></main><div data-pad></div><div data-host></div>'
          : '<header class="rm-top"><a href="/live" class="rm-brand">온라인 파티룸</a><span class="rm-topcode" data-rname></span><button type="button" class="btn btn-o rm-share" data-copy="' + esc(joinUrl) + '">초대 링크 복사</button></header><div class="rm-cols"><div class="rm-left"><main class="rm-stage" data-stage></main><div data-pad></div><div data-host></div></div><aside class="rm-right"><div class="rm-plist" data-players></div><div class="rm-chat" data-chat aria-live="polite"></div><div class="rm-react" data-react>' + ['👏', '😂', '❤️', '🎉', '😮', '👍'].map(function (e) { return '<button type="button" data-re="' + e + '">' + e + '</button>'; }).join('') + '</div><form class="rm-send" data-send><input name="body" maxlength="200" autocomplete="off" placeholder="메시지 보내기"><button class="btn btn-d" type="submit">보내기</button></form></aside></div>';
    }
    if (role !== 'tv' && !S.me) { put('[data-stage]', joinHtml(), 'join'); put('[data-pad]', '', ''); put('[data-host]', '', ''); if (role === 'online') { put('[data-players]', playersHtml(), JSON.stringify(S.players)); } return; }
    put('[data-stage]', stageHtml(), [S.phase, S.round, S.game, S.answered.length, S.players.length, !!(S.stage && S.stage.res), S.draw && S.draw.t].join('|'));
    put('[data-players]', playersHtml(S.phase === 'end'), JSON.stringify([S.players, S.answered, S.phase]));
    put('[data-pad]', padHtml(), [S.phase, S.round, S.me && (S.stage && S.stage.kind === 'text' ? 'T' + S.me.value : S.me.value), !!(S.stage && S.stage.res), S.players.length].join('|'));
    put('[data-host]', hostHtml(), [S.host, S.phase, S.round, S.total, S.phase === 'lobby' ? S.players.length : 0, S.game].join('|'));
    put('[data-me]', S.me ? '<div class="rm-me"><i>' + esc(S.me.avatar) + '</i><b>' + esc(S.me.name) + '</b>' + (S.game ? '<em>' + S.me.score + '점</em>' : '') + '</div>' : '', JSON.stringify(S.me && [S.me.name, S.me.score, S.game]));
    put('[data-topqr]', S.phase === 'lobby' ? '' : qr(joinUrl), S.phase === 'lobby' ? 'x' : 'qr');
    put('[data-rname]', esc(S.name) + ' · <b>' + code + '</b>', S.name);
    if (role === 'online') chat();
  }

  /* ---------- 누르기 ---------- */
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-ans],[data-act],[data-game],[data-copy],[data-kick],[data-a],[data-re]'); if (!t) return;
    if (t.dataset.copy) return copy(t.dataset.copy, t);
    if (t.dataset.a) { $$('[data-a]', t.parentNode).forEach(function (x) { x.classList.toggle('on', x === t); }); sess.avatar = t.dataset.a; return; }
    if (t.dataset.ans !== undefined) { $$('[data-ans]', root).forEach(function (x) { x.disabled = true; }); t.classList.add('on'); return post('/api/room/' + code + '/answer', { pid: sess.pid, value: t.dataset.ans }).then(function (r) { if (!r.ok) toast(r.error); poll(true); }); }
    if (t.dataset.game) { var tot = $('[data-total]', root); preGame = ''; return act('start', { game: t.dataset.game, total: tot ? Number(tot.value) : 5 }); }
    if (t.dataset.act) { if (t.dataset.act === 'lobby' && S.phase !== 'end' && !confirmStop()) return; return act(t.dataset.act); }
    if (t.dataset.kick) return act('kick', { id: Number(t.dataset.kick) });
    if (t.dataset.re) return post('/api/room/' + code + '/msg', { pid: sess.pid, kind: 'react', body: t.dataset.re }).then(function () { fly(t.dataset.re); });
  });
  var stopAt = 0; function confirmStop() { var n = Date.now(); if (n - stopAt < 3000) return true; stopAt = n; toast('한 번 더 누르면 게임을 그만해요'); return false; }
  root.addEventListener('submit', function (e) {
    var f = e.target; e.preventDefault();
    if (f.matches('[data-join]')) { var nm = f.elements.name.value.trim(); sess.name = nm; return post('/api/room/' + code + '/join', { name: nm, avatar: sess.avatar || AV[0], pid: sess.pid || '' }).then(function (r) { if (!r.ok) { $('.msg', f).textContent = r.error || '들어가지 못했어요.'; return; } sess.pid = r.pid; LS.set(KEY, sess); sig = {}; pingAt = 0; poll(true); }); }
    if (f.matches('[data-ans-form]')) { var vi = f.elements.value, val = vi.value.trim(); if (!val) return; vi.value = ''; return post('/api/room/' + code + '/answer', { pid: sess.pid, value: val }).then(function (r) { if (!r.ok) toast(r.error); else if (!r.right) toast('아쉬워요, 다시!'); poll(true); }); }
    if (f.matches('[data-send]')) { var body = f.body.value.trim(); if (!body) return; f.body.value = ''; return post('/api/room/' + code + '/msg', { pid: sess.pid, body: body }).then(function (r) { if (!r.ok) toast(r.error); poll(true); }); }
  });
  poll(true);
})();
