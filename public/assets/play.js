/* 놀이터(파티 도구)·파티게임 바로 하기 — 이름과 점수는 이 기기에만 저장합니다 */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var rnd = function (n) { return Math.floor(Math.random() * n); };
  var shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var store = { get: function (k, d) { try { var v = localStorage.getItem('tpr_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem('tpr_' + k, JSON.stringify(v)); } catch (e) {} } };
  var DATA = (function () { var el = $('[data-play-data]'); try { return el ? JSON.parse(el.textContent) : {}; } catch (e) { return {}; } })();
  var ac;
  function beep(freq, ms) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = freq || 880; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.15, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + (ms || 200) / 1000); o.start(); o.stop(ac.currentTime + (ms || 200) / 1000); } catch (e) {} }
  function copy(text, btn) { var done = function () { if (btn) { var t = btn.textContent; btn.textContent = '복사했어요'; setTimeout(function () { btn.textContent = t; }, 1400); } }; if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); done(); } }

  /* ---- 이름 입력(도구끼리 함께 씀) ---- */
  function parseNames(v) { return String(v || '').split(/[\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 60); }
  function namesBox(label, min) {
    var saved = store.get('names', '');
    return '<label class="pl-l">' + (label || '참가자 이름') + ' <small>한 줄에 한 명, 쉼표로 나눠도 돼요</small><textarea class="pl-names" rows="5" placeholder="민수\n지은\n현우\n서연">' + esc(saved) + '</textarea></label><p class="pl-hint" data-n-count></p>';
  }
  function bindNames(root, min, onChange) {
    var ta = $('.pl-names', root), cnt = $('[data-n-count]', root);
    var up = function () { var n = parseNames(ta.value); store.set('names', ta.value); if (cnt) cnt.textContent = n.length ? n.length + '명' + (n.length < (min || 2) ? ' · ' + (min || 2) + '명 이상 넣어 주세요' : '') : ''; if (onChange) onChange(n); };
    ta.addEventListener('input', up); up();
    return function () { return parseNames(ta.value); };
  }
  function need(root, names, min) { if (names.length < min) { var m = $('.pl-msg', root); if (m) { m.textContent = '이름을 ' + min + '명 이상 넣어 주세요.'; m.hidden = false; } return true; } var m2 = $('.pl-msg', root); if (m2) m2.hidden = true; return false; }

  /* ---- 한 명씩 돌려 보는 화면(라이어·마피아·마니또) ---- */
  function passAround(stage, list, done, doneLabel) {
    var i = 0;
    function cover() {
      if (i >= list.length) return done();
      stage.innerHTML = '<div class="pl-pass"><p class="pl-k">' + (i + 1) + ' / ' + list.length + '</p><b class="pl-big">' + esc(list[i].name) + '</b><p>본인만 화면을 보고 눌러 주세요.</p><button type="button" class="btn btn-p btn-lg" data-open>내 화면 확인</button></div>';
      $('[data-open]', stage).onclick = show;
    }
    function show() {
      stage.innerHTML = '<div class="pl-pass open"><p class="pl-k">' + esc(list[i].name) + '</p>' + list[i].html + '<button type="button" class="btn btn-d btn-lg" data-hide>확인했어요 · 가리기</button></div>';
      $('[data-hide]', stage).onclick = function () { i++; if (i < list.length) cover(); else { stage.innerHTML = '<div class="pl-pass"><b class="pl-big">모두 확인했어요</b><button type="button" class="btn btn-p btn-lg" data-go>' + (doneLabel || '시작') + '</button></div>'; $('[data-go]', stage).onclick = done; } };
    }
    cover();
  }

  var T = {};

  T.teams = function (root) {
    root.innerHTML = namesBox() + '<div class="pl-row"><label class="pl-l">팀 수<select data-k>' + [2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label><button type="button" class="btn btn-p btn-lg" data-go>팀 나누기</button></div><p class="pl-msg" hidden></p><div class="pl-out" data-out></div>';
    var get = bindNames(root, 2), out = $('[data-out]', root);
    $('[data-go]', root).onclick = function () {
      var names = get(), k = Number($('[data-k]', root).value); if (need(root, names, Math.max(2, k))) return;
      var s = shuffle(names), teams = []; for (var i = 0; i < k; i++) teams.push([]); s.forEach(function (n, i) { teams[i % k].push(n); });
      var txt = teams.map(function (t, i) { return (i + 1) + '팀: ' + t.join(', '); }).join('\n');
      out.innerHTML = '<div class="pl-teams">' + teams.map(function (t, i) { return '<div class="pl-team"><b>' + (i + 1) + '팀 <small>' + t.length + '명</small></b><ul>' + t.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>'; }).join('') + '</div><div class="pl-act"><button type="button" class="btn btn-o" data-re>다시 섞기</button><button type="button" class="btn btn-o" data-cp>결과 복사</button></div>';
      $('[data-re]', out).onclick = $('[data-go]', root).onclick; $('[data-cp]', out).onclick = function (e) { copy(txt, e.target); };
    };
  };

  T.order = function (root) {
    root.innerHTML = namesBox() + '<button type="button" class="btn btn-p btn-lg" data-go>순서 정하기</button><p class="pl-msg" hidden></p><div class="pl-out" data-out></div>';
    var get = bindNames(root, 2), out = $('[data-out]', root);
    $('[data-go]', root).onclick = function () {
      var names = get(); if (need(root, names, 2)) return; var s = shuffle(names);
      out.innerHTML = '<ol class="pl-order">' + s.map(function (n, i) { return '<li style="animation-delay:' + (i * 60) + 'ms"><span>' + (i + 1) + '</span>' + esc(n) + '</li>'; }).join('') + '</ol><div class="pl-act"><button type="button" class="btn btn-o" data-cp>결과 복사</button></div>';
      $('[data-cp]', out).onclick = function (e) { copy(s.map(function (n, i) { return (i + 1) + '. ' + n; }).join('\n'), e.target); };
    };
  };

  T.pick = function (root) {
    root.innerHTML = namesBox() + '<div class="pl-row"><label class="pl-l">뽑을 인원<select data-k>' + [1, 2, 3, 4, 5].map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label><button type="button" class="btn btn-p btn-lg" data-go>뽑기</button></div><p class="pl-msg" hidden></p><div class="pl-stage" data-out hidden></div>';
    var get = bindNames(root, 2), out = $('[data-out]', root), busy = false;
    $('[data-go]', root).onclick = function () {
      var names = get(), k = Number($('[data-k]', root).value); if (busy || need(root, names, Math.max(2, k + 1))) return; busy = true; out.hidden = false;
      var win = shuffle(names).slice(0, k), t = 0, iv = setInterval(function () {
        out.innerHTML = '<b class="pl-big roll">' + esc(names[rnd(names.length)]) + '</b>'; t++;
        if (t > 18) { clearInterval(iv); busy = false; beep(990, 300); out.innerHTML = '<p class="pl-k">뽑힌 사람</p><b class="pl-big pop">' + win.map(esc).join(' · ') + '</b>'; }
      }, 80);
    };
  };

  T.ladder = function (root) {
    root.innerHTML = '<div class="pl-row2"><label class="pl-l">이름 <small>2~12명</small><textarea class="pl-names" rows="5" placeholder="민수\n지은\n현우">' + esc(store.get('names', '')) + '</textarea></label><label class="pl-l">결과 <small>모자라면 "통과"로 채워요</small><textarea data-res rows="5" placeholder="설거지\n통과\n통과">' + esc(store.get('ladder_res', '')) + '</textarea></label></div><p class="pl-hint" data-n-count></p><button type="button" class="btn btn-p btn-lg" data-go>사다리 만들기</button><p class="pl-msg" hidden></p><div class="pl-out" data-out></div>';
    var get = bindNames(root, 2), out = $('[data-out]', root);
    $('[data-go]', root).onclick = function () {
      var names = get().slice(0, 12); if (need(root, names, 2)) return;
      var resTa = $('[data-res]', root); store.set('ladder_res', resTa.value);
      var res = parseNames(resTa.value).slice(0, names.length); while (res.length < names.length) res.push('통과'); res = shuffle(res);
      var n = names.length, rows = 9, W = Math.max(320, n * 76), H = 300, gx = W / n, x = function (c) { return gx / 2 + c * gx; }, y = function (r) { return 30 + (r + 1) * ((H - 60) / (rows + 1)); };
      var rungs = []; for (var r = 0; r < rows; r++) { var row = [], c = 0; while (c < n - 1) { if (Math.random() < 0.45) { row.push(c); c += 2; } else c++; } if (!row.length) row.push(rnd(n - 1)); rungs.push(row); }
      function trace(c) { var pts = [[x(c), 30]]; for (var r = 0; r < rows; r++) { pts.push([x(c), y(r)]); if (rungs[r].indexOf(c) >= 0) { c++; pts.push([x(c), y(r)]); } else if (rungs[r].indexOf(c - 1) >= 0) { c--; pts.push([x(c), y(r)]); } } pts.push([x(c), H - 30]); return { pts: pts, end: c }; }
      var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="pl-ladder" style="min-width:' + W + 'px">';
      for (var c2 = 0; c2 < n; c2++) svg += '<line x1="' + x(c2) + '" y1="30" x2="' + x(c2) + '" y2="' + (H - 30) + '"/>';
      rungs.forEach(function (row, r) { row.forEach(function (c3) { svg += '<line x1="' + x(c3) + '" y1="' + y(r) + '" x2="' + x(c3 + 1) + '" y2="' + y(r) + '"/>'; }); });
      svg += '<polyline data-path points="" /></svg>';
      out.innerHTML = '<div class="pl-lwrap"><div class="pl-lrow" style="min-width:' + W + 'px">' + names.map(function (nm, i) { return '<button type="button" class="pl-ln" data-c="' + i + '">' + esc(nm) + '</button>'; }).join('') + '</div>' + svg + '<div class="pl-lrow" style="min-width:' + W + 'px">' + res.map(function (rs, i) { return '<span class="pl-lr" data-r="' + i + '">?</span>'; }).join('') + '</div></div><div class="pl-act"><button type="button" class="btn btn-o" data-all>전체 결과</button><button type="button" class="btn btn-o" data-re>다시 만들기</button></div><div data-list></div>';
      var path = $('[data-path]', out);
      function run(c) { var t = trace(c); path.setAttribute('points', t.pts.map(function (p) { return p.join(','); }).join(' ')); var len = path.getTotalLength ? path.getTotalLength() : 1000; path.style.transition = 'none'; path.style.strokeDasharray = len; path.style.strokeDashoffset = len; path.getBoundingClientRect(); path.style.transition = 'stroke-dashoffset 1.6s linear'; path.style.strokeDashoffset = 0; $$('.pl-ln', out).forEach(function (b) { b.classList.toggle('on', Number(b.dataset.c) === c); }); setTimeout(function () { var el = $('[data-r="' + t.end + '"]', out); el.textContent = res[t.end]; el.classList.add('on'); beep(880, 150); }, 1650); }
      $$('.pl-ln', out).forEach(function (b) { b.onclick = function () { run(Number(b.dataset.c)); }; });
      $('[data-all]', out).onclick = function () { $$('.pl-lr', out).forEach(function (el, i) { el.textContent = res[i]; el.classList.add('on'); }); $('[data-list]', out).innerHTML = '<ul class="pl-res">' + names.map(function (nm, i) { return '<li><b>' + esc(nm) + '</b><span>' + esc(res[trace(i).end]) + '</span></li>'; }).join('') + '</ul>'; };
      $('[data-re]', out).onclick = $('[data-go]', root).onclick;
    };
  };

  function wheel(root, key, presets, defKey) {
    var saved = store.get('wheel_' + key, null), items = saved || (DATA[defKey] || []).slice();
    root.innerHTML = '<div class="pl-wheel"><div class="pl-wbox"><canvas width="640" height="640" data-cv></canvas><i class="pl-pin"></i></div><div class="pl-wside"><b class="pl-wres" data-res>돌려 보세요</b><button type="button" class="btn btn-p btn-lg" data-go>돌리기</button><button type="button" class="btn btn-o" data-rm hidden>나온 칸 지우고 계속</button></div></div><label class="pl-l">칸에 넣을 내용 <small>한 줄에 하나</small><textarea data-items rows="6">' + esc(items.join('\n')) + '</textarea></label><div class="chips">' + presets.map(function (p) { return '<button type="button" class="chip" data-preset="' + p[1] + '">' + p[0] + ' 불러오기</button>'; }).join('') + '</div>';
    var cv = $('[data-cv]', root), ctx = cv.getContext('2d'), ta = $('[data-items]', root), resEl = $('[data-res]', root), rm = $('[data-rm]', root), ang = 0, spinning = false, last = -1;
    var COL = ['#FF5A1F', '#FFE9DF', '#181818', '#FFC7AE', '#F5F6F8', '#FF8A5C'];
    function read() { items = parseNames(ta.value).slice(0, 24); store.set('wheel_' + key, items); draw(); }
    function draw() {
      var n = items.length, R = 310, cx = 320, cy = 320; ctx.clearRect(0, 0, 640, 640);
      if (n < 2) { ctx.fillStyle = '#F5F6F8'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill(); return; }
      var a = Math.PI * 2 / n;
      for (var i = 0; i < n; i++) {
        var col = COL[i % COL.length]; if (i === n - 1 && n % COL.length === 1) col = COL[3];
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, ang + i * a, ang + (i + 1) * a); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang + (i + 0.5) * a); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = (col === '#181818' || col === '#FF5A1F') ? '#fff' : '#181818';
        var fs = n > 16 ? 19 : n > 10 ? 23 : 28; ctx.font = '600 ' + fs + 'px Pretendard Variable, Pretendard, sans-serif'; var t = items[i]; while (ctx.measureText(t).width > R - 80 && t.length > 2) t = t.slice(0, -2) + '…'; ctx.fillText(t, R - 22, 0); ctx.restore();
      }
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    }
    ta.addEventListener('input', read);
    $$('[data-preset]', root).forEach(function (b) { b.onclick = function () { ta.value = (DATA[b.dataset.preset] || []).join('\n'); read(); }; });
    $('[data-go]', root).onclick = function () {
      if (spinning || items.length < 2) return; spinning = true; rm.hidden = true; resEl.textContent = '…';
      var n = items.length, a = Math.PI * 2 / n, target = rnd(n), end = Math.PI * 2 * (5 + rnd(3)) + (-Math.PI / 2 - (target + 0.15 + Math.random() * 0.7) * a), start = ang % (Math.PI * 2), t0 = performance.now(), dur = 4200;
      (function f(t) { var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); ang = start + (end - start) * e; draw(); if (p < 1) requestAnimationFrame(f); else { spinning = false; last = target; resEl.textContent = items[target]; beep(990, 350); rm.hidden = items.length < 3; } })(t0);
    };
    rm.onclick = function () { if (last < 0) return; items.splice(last, 1); ta.value = items.join('\n'); last = -1; rm.hidden = true; read(); };
    draw();
  }
  T.wheel = function (root) { wheel(root, 'free', [['메뉴', 'menu'], ['미션', 'mission'], ['벌칙', 'penalty']], 'menu'); };
  T.penalty = function (root) { wheel(root, 'pen', [['기본 벌칙', 'penalty'], ['미션', 'mission']], 'penalty'); };

  T.dice = function (root) {
    var face = function (n) { var on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; var h = '<span class="pl-die">'; for (var i = 0; i < 9; i++) h += '<i' + (on.indexOf(i) >= 0 ? ' class="on"' : '') + '></i>'; return h + '</span>'; };
    root.innerHTML = '<div class="pl-row"><label class="pl-l">주사위 개수<select data-k><option>1</option><option selected>2</option><option>3</option></select></label><button type="button" class="btn btn-p btn-lg" data-go>굴리기</button><button type="button" class="btn btn-o btn-lg" data-coin>동전 던지기</button></div><div class="pl-stage" data-out><p class="pl-k">굴려 보세요</p></div>';
    var out = $('[data-out]', root);
    $('[data-go]', root).onclick = function () { var k = Number($('[data-k]', root).value), t = 0, iv = setInterval(function () { var v = []; for (var i = 0; i < k; i++) v.push(1 + rnd(6)); t++; out.innerHTML = '<div class="pl-dice' + (t > 9 ? '' : ' roll') + '">' + v.map(face).join('') + '</div>' + (t > 9 && k > 1 ? '<p class="pl-k">합계 <b>' + v.reduce(function (a, b) { return a + b; }, 0) + '</b></p>' : ''); if (t > 9) { clearInterval(iv); beep(660, 120); } }, 70); };
    $('[data-coin]', root).onclick = function () { out.innerHTML = '<b class="pl-big roll">…</b>'; setTimeout(function () { out.innerHTML = '<p class="pl-k">동전</p><b class="pl-big pop">' + (rnd(2) ? '앞면' : '뒷면') + '</b>'; beep(660, 120); }, 500); };
  };

  T.lots = function (root) {
    var st = store.get('lots', { a: 1, b: 50, drawn: [] });
    root.innerHTML = '<div class="pl-row"><label class="pl-l">시작 번호<input type="number" data-a value="' + st.a + '" min="0" max="9999"></label><label class="pl-l">끝 번호<input type="number" data-b value="' + st.b + '" min="1" max="9999"></label><button type="button" class="btn btn-p btn-lg" data-go>번호 뽑기</button></div><div class="pl-stage" data-out><p class="pl-k">번호를 뽑아 보세요</p></div><p class="pl-hint" data-left></p><div class="pl-balls" data-hist></div><button type="button" class="link" data-reset>처음부터 다시</button>';
    var out = $('[data-out]', root), hist = $('[data-hist]', root), left = $('[data-left]', root);
    function show() { hist.innerHTML = st.drawn.map(function (n) { return '<span>' + n + '</span>'; }).join(''); var total = Math.max(0, st.b - st.a + 1); left.textContent = '남은 번호 ' + Math.max(0, total - st.drawn.length) + '개 / 전체 ' + total + '개'; store.set('lots', st); }
    function range() { var a = Number($('[data-a]', root).value) || 0, b = Number($('[data-b]', root).value) || 0; if (a !== st.a || b !== st.b) { st = { a: a, b: Math.max(a, Math.min(b, a + 999)), drawn: [] }; } }
    $('[data-go]', root).onclick = function () { range(); var pool = []; for (var i = st.a; i <= st.b; i++) if (st.drawn.indexOf(i) < 0) pool.push(i); if (!pool.length) { out.innerHTML = '<p class="pl-k">번호를 모두 뽑았어요</p>'; return; } var pick = pool[rnd(pool.length)], t = 0, iv = setInterval(function () { out.innerHTML = '<b class="pl-big roll">' + pool[rnd(pool.length)] + '</b>'; if (++t > 12) { clearInterval(iv); st.drawn.push(pick); out.innerHTML = '<p class="pl-k">' + st.drawn.length + '번째 번호</p><b class="pl-big pop">' + pick + '</b>'; beep(880, 200); show(); } }, 60); };
    $('[data-reset]', root).onclick = function () { st.drawn = []; out.innerHTML = '<p class="pl-k">번호를 뽑아 보세요</p>'; show(); };
    show();
  };

  T.timer = function (root) {
    root.innerHTML = '<div class="chips" data-pre>' + [[30, '30초'], [60, '1분'], [180, '3분'], [300, '5분'], [600, '10분']].map(function (p) { return '<button type="button" class="chip" data-s="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '<button type="button" class="chip" data-s="0">스톱워치</button></div><div class="pl-row"><label class="pl-l">직접 정하기(분)<input type="number" data-m min="0" max="180" placeholder="예: 7"></label><label class="pl-l">초<input type="number" data-sec min="0" max="59" placeholder="0"></label></div><div class="pl-stage pl-timer" data-out><b class="pl-clock" data-clock>01:00</b><div class="pl-bar"><i data-bar></i></div></div><div class="pl-act"><button type="button" class="btn btn-p btn-lg" data-go>시작</button><button type="button" class="btn btn-o btn-lg" data-reset>처음으로</button></div>';
    var total = 60, leftMs = 60000, run = false, t0 = 0, base = 0, raf, sw = false, clock = $('[data-clock]', root), bar = $('[data-bar]', root), go = $('[data-go]', root), out = $('[data-out]', root);
    function fmt(ms) { var s = Math.ceil(ms / 1000); if (sw) s = Math.floor(ms / 1000); var m = Math.floor(s / 60); return (m < 10 ? '0' : '') + m + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
    function paint() { clock.textContent = fmt(leftMs); bar.style.width = sw ? '0%' : (total ? Math.max(0, leftMs / (total * 1000) * 100) : 0) + '%'; out.classList.toggle('warn', !sw && leftMs <= 10000 && leftMs > 0); }
    function set(sec) { cancelAnimationFrame(raf); run = false; sw = sec === 0; total = sec; leftMs = sw ? 0 : sec * 1000; go.textContent = '시작'; out.classList.remove('done'); paint(); }
    function tick() { var el = performance.now() - t0; leftMs = sw ? base + el : Math.max(0, base - el); paint(); if (!sw && leftMs <= 0) { run = false; go.textContent = '시작'; out.classList.add('done'); beep(880, 250); setTimeout(function () { beep(880, 250); }, 350); setTimeout(function () { beep(1175, 500); }, 700); return; } raf = requestAnimationFrame(tick); }
    $$('[data-s]', root).forEach(function (b) { b.onclick = function () { $$('[data-s]', root).forEach(function (x) { x.classList.toggle('on', x === b); }); set(Number(b.dataset.s)); }; });
    var custom = function () { var s = (Number($('[data-m]', root).value) || 0) * 60 + (Number($('[data-sec]', root).value) || 0); if (s > 0) { $$('[data-s]', root).forEach(function (x) { x.classList.remove('on'); }); set(s); } };
    $('[data-m]', root).addEventListener('input', custom); $('[data-sec]', root).addEventListener('input', custom);
    go.onclick = function () { if (run) { run = false; cancelAnimationFrame(raf); go.textContent = '계속'; return; } if (!sw && leftMs <= 0) leftMs = total * 1000; out.classList.remove('done'); run = true; base = leftMs; t0 = performance.now(); go.textContent = '잠깐 멈춤'; tick(); };
    $('[data-reset]', root).onclick = function () { set(total); };
    $('[data-s="60"]', root).classList.add('on'); set(60);
  };

  T.score = function (root) {
    var st = store.get('score', [{ n: '1팀', s: 0 }, { n: '2팀', s: 0 }]);
    function draw() {
      root.innerHTML = '<div class="pl-score">' + st.map(function (t, i) { return '<div class="pl-sc"><input value="' + esc(t.n) + '" data-n="' + i + '" maxlength="10" aria-label="팀 이름"><b>' + t.s + '</b><div><button type="button" data-d="' + i + ':-1">−1</button><button type="button" data-d="' + i + ':1">+1</button><button type="button" data-d="' + i + ':5">+5</button></div></div>'; }).join('') + '</div><div class="pl-act"><button type="button" class="btn btn-o" data-add ' + (st.length >= 8 ? 'disabled' : '') + '>팀 추가</button><button type="button" class="btn btn-o" data-del ' + (st.length <= 2 ? 'disabled' : '') + '>마지막 팀 빼기</button><button type="button" class="btn btn-o" data-zero>점수 0으로</button></div>';
      $$('[data-d]', root).forEach(function (b) { b.onclick = function () { var p = b.dataset.d.split(':'); st[p[0]].s += Number(p[1]); save(); }; });
      $$('[data-n]', root).forEach(function (inp) { inp.onchange = function () { st[inp.dataset.n].n = inp.value || (Number(inp.dataset.n) + 1) + '팀'; store.set('score', st); }; });
      $('[data-add]', root).onclick = function () { st.push({ n: (st.length + 1) + '팀', s: 0 }); save(); };
      $('[data-del]', root).onclick = function () { st.pop(); save(); };
      $('[data-zero]', root).onclick = function () { st.forEach(function (t) { t.s = 0; }); save(); };
    }
    function save() { store.set('score', st); draw(); }
    draw();
  };

  T.yut = function (root) {
    root.innerHTML = '<div class="pl-stage" data-out><p class="pl-k">윷을 던져 보세요</p></div><div class="pl-act"><button type="button" class="btn btn-p btn-lg" data-go>윷 던지기</button><label class="pl-ck"><input type="checkbox" data-back checked> 뒷도 쓰기</label></div><div class="pl-balls" data-hist></div>';
    var out = $('[data-out]', root), hist = $('[data-hist]', root), NAME = ['모', '도', '개', '걸', '윷'], MOVE = ['5칸', '1칸', '2칸', '3칸', '4칸'];
    $('[data-go]', root).onclick = function () {
      out.innerHTML = '<div class="pl-yut roll"><i></i><i></i><i></i><i></i></div>';
      setTimeout(function () {
        var s = [0, 0, 0, 0].map(function () { return Math.random() < 0.6 ? 1 : 0; }), flat = s.reduce(function (a, b) { return a + b; }, 0), back = $('[data-back]', root).checked && flat === 1 && s[0] === 1, nm = back ? '뒷도' : NAME[flat], mv = back ? '한 칸 뒤로' : MOVE[flat];
        out.innerHTML = '<div class="pl-yut">' + s.map(function (v, i) { return '<i class="' + (v ? 'flat' : 'round') + (i === 0 ? ' mark' : '') + '"></i>'; }).join('') + '</div><b class="pl-big pop">' + nm + '</b><p class="pl-k">' + mv + (flat === 4 || flat === 0 ? ' · 한 번 더 던져요' : '') + '</p>';
        hist.insertAdjacentHTML('afterbegin', '<span>' + nm + '</span>'); beep(flat === 4 || flat === 0 ? 1175 : 700, 200);
      }, 550);
    };
  };

  T.toast = function (root) {
    var list = DATA.toast || [];
    root.innerHTML = '<div class="pl-stage" data-out><p class="pl-k">오늘의 건배사를 뽑아 보세요</p></div><div class="pl-act"><button type="button" class="btn btn-p btn-lg" data-go>건배사 뽑기</button></div>';
    $('[data-go]', root).onclick = function () { var t = list[rnd(list.length)]; $('[data-out]', root).innerHTML = '<p class="pl-k">선창</p><b class="pl-big pop">' + esc(t[0]) + '</b><p class="pl-sub">' + esc(t[1]) + '</p>'; };
  };

  /* ---- 카드형 게임 ---- */
  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var cho = function (w) { return w.split('').map(function (ch) { var c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c <= 11171 ? CHO[Math.floor(c / 588)] : ch; }).join(''); };
  T.deck = function (root) {
    var mode = root.dataset.mode, deck = DATA.deck, deck2 = DATA.deck2, cat = null, list = [], i = 0, score = 0, pile = 'a';
    var cats = deck && !Array.isArray(deck) ? Object.keys(deck) : null;
    function load() { var src = cats ? deck[cat || cats[0]] : (mode === 'tm' && pile === 'b' ? deck2 : deck); list = shuffle(src); i = 0; }
    function card() {
      var it = list[i], h = '', n = '<p class="pl-k">' + (i + 1) + ' / ' + list.length + (mode === 'ox' ? ' · 맞힌 문제 ' + score : '') + '</p>';
      if (mode === 'ab') h = n + '<div class="pl-ab"><button type="button" class="a" data-ab>' + esc(it[0]) + '</button><span>VS</span><button type="button" class="b" data-ab>' + esc(it[1]) + '</button></div><p class="pl-sub">셋을 세고 동시에 골라요. 적게 나온 쪽부터 이유를 말해요.</p>';
      else if (mode === 'qa') h = n + '<b class="pl-q">' + esc(it[0]) + '</b><div class="pl-ans" data-ans hidden>' + esc(it[1]) + '</div><button type="button" class="btn btn-o" data-show>정답 보기</button>';
      else if (mode === 'ox') h = n + '<b class="pl-q">' + esc(it[0]) + '</b><div class="pl-ox"><button type="button" data-ox="O">O</button><button type="button" data-ox="X">X</button></div><div class="pl-ans" data-ans hidden></div>';
      else if (mode === 'chosung') h = n + '<b class="pl-cho">' + esc(cho(it)) + '</b><div class="pl-ans" data-ans hidden>' + esc(it) + '</div><div class="pl-act c"><button type="button" class="btn btn-o" data-hint>첫 글자 힌트</button><button type="button" class="btn btn-o" data-show>정답 보기</button></div>';
      else h = n + '<b class="pl-q">' + esc(it) + '</b>';
      $('[data-card]', root).innerHTML = h;
      var show = $('[data-show]', root); if (show) show.onclick = function () { $('[data-ans]', root).hidden = false; show.hidden = true; };
      var hint = $('[data-hint]', root); if (hint) hint.onclick = function () { hint.textContent = '첫 글자: ' + it.charAt(0); };
      $$('[data-ab]', root).forEach(function (b) { b.onclick = function () { $$('[data-ab]', root).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      $$('[data-ox]', root).forEach(function (b) { b.onclick = function () { if ($('[data-ans]', root).hidden === false) return; var ok = b.dataset.ox === it[1]; if (ok) score++; b.classList.add(ok ? 'ok' : 'no'); var a = $('[data-ans]', root); a.hidden = false; a.innerHTML = '<b>정답은 ' + it[1] + '</b> ' + esc(it[2]); beep(ok ? 990 : 300, 200); }; });
    }
    root.innerHTML = (cats ? '<div class="chips" data-cats>' + cats.map(function (c, k) { return '<button type="button" class="chip' + (k ? '' : ' on') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div>' : '') + (mode === 'tm' ? '<div class="chips"><button type="button" class="chip on" data-pile="a">진실 카드</button><button type="button" class="chip" data-pile="b">미션 카드</button></div>' : '') + '<div class="pl-stage pl-card" data-card></div><div class="pl-act"><button type="button" class="btn btn-o btn-lg" data-prev>이전</button><button type="button" class="btn btn-p btn-lg" data-next>다음 카드</button><button type="button" class="btn btn-o btn-lg" data-mix>섞기</button></div>';
    $$('[data-cat]', root).forEach(function (b) { b.onclick = function () { cat = b.dataset.cat; $$('[data-cat]', root).forEach(function (x) { x.classList.toggle('on', x === b); }); load(); card(); }; });
    $$('[data-pile]', root).forEach(function (b) { b.onclick = function () { pile = b.dataset.pile; $$('[data-pile]', root).forEach(function (x) { x.classList.toggle('on', x === b); }); load(); card(); }; });
    $('[data-next]', root).onclick = function () { i = (i + 1) % list.length; card(); };
    $('[data-prev]', root).onclick = function () { i = (i - 1 + list.length) % list.length; card(); };
    $('[data-mix]', root).onclick = function () { score = 0; load(); card(); };
    load(); card();
  };

  /* ---- 제시어 게임(몸으로 말해요·스피드 퀴즈·이마 퀴즈) ---- */
  T.words = function (root) {
    var deck = DATA.deck, cats = Object.keys(deck), cat = cats[0], sec = Number(root.dataset.sec) || 60;
    function setup() {
      root.innerHTML = '<p class="pl-l">주제</p><div class="chips">' + cats.map(function (c) { return '<button type="button" class="chip' + (c === cat ? ' on' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '<button type="button" class="chip' + (cat === '*' ? ' on' : '') + '" data-cat="*">전부 섞기</button></div><div class="pl-row"><label class="pl-l">제한 시간<select data-sec>' + [30, 60, 90, 120].map(function (s) { return '<option value="' + s + '"' + (s === sec ? ' selected' : '') + '>' + s + '초</option>'; }).join('') + '</select></label><button type="button" class="btn btn-p btn-lg" data-go>시작</button></div><p class="pl-hint">설명하는 사람만 화면을 봐요. 맞히면 "정답", 어려우면 "패스"를 눌러요.</p>';
      $$('[data-cat]', root).forEach(function (b) { b.onclick = function () { cat = b.dataset.cat; setup(); }; });
      $('[data-sec]', root).onchange = function (e) { sec = Number(e.target.value); };
      $('[data-go]', root).onclick = play;
    }
    function play() {
      var list = shuffle(cat === '*' ? cats.reduce(function (a, c) { return a.concat(deck[c]); }, []) : deck[cat]), i = 0, ok = 0, pass = 0, end = Date.now() + sec * 1000, got = [], iv;
      root.innerHTML = '<div class="pl-stage pl-word"><div class="pl-bar"><i data-bar></i></div><p class="pl-k"><span data-left>' + sec + '</span>초 · 정답 <b data-ok>0</b></p><b class="pl-big" data-w></b></div><div class="pl-act"><button type="button" class="btn btn-o btn-lg" data-pass>패스</button><button type="button" class="btn btn-p btn-lg" data-ok-btn>정답</button></div>';
      var w = $('[data-w]', root); function next() { if (i >= list.length) { list = shuffle(list); i = 0; } w.textContent = list[i]; }
      $('[data-ok-btn]', root).onclick = function () { ok++; got.push(list[i]); i++; $('[data-ok]', root).textContent = ok; beep(990, 90); next(); };
      $('[data-pass]', root).onclick = function () { pass++; i++; next(); };
      iv = setInterval(function () { var l = Math.max(0, end - Date.now()); $('[data-left]', root).textContent = Math.ceil(l / 1000); $('[data-bar]', root).style.width = (l / (sec * 10)) + '%'; if (l <= 0) { clearInterval(iv); beep(880, 250); setTimeout(function () { beep(1175, 500); }, 300); root.innerHTML = '<div class="pl-stage"><p class="pl-k">시간 끝</p><b class="pl-big pop">' + ok + '개 정답</b><p class="pl-sub">패스 ' + pass + '번' + (got.length ? ' · ' + got.map(esc).join(', ') : '') + '</p></div><div class="pl-act"><button type="button" class="btn btn-p btn-lg" data-again>다음 팀 시작</button><button type="button" class="btn btn-o btn-lg" data-back>주제 바꾸기</button></div>'; $('[data-again]', root).onclick = play; $('[data-back]', root).onclick = setup; } }, 200);
      next();
    }
    setup();
  };

  /* ---- 라이어 게임 ---- */
  T.liar = function (root) {
    var deck = DATA.deck, cats = Object.keys(deck);
    function setup() {
      root.innerHTML = namesBox('참가자 이름', 3) + '<div class="pl-row"><label class="pl-l">주제<select data-cat>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '<option value="*">아무거나</option></select></label><label class="pl-l">라이어 수<select data-liars><option>1</option><option>2</option></select></label><button type="button" class="btn btn-p btn-lg" data-go>역할 나누기</button></div><p class="pl-msg" hidden></p>';
      var get = bindNames(root, 3);
      $('[data-go]', root).onclick = function () {
        var names = get(), liars = Number($('[data-liars]', root).value); if (need(root, names, liars === 2 ? 6 : 3)) return;
        var c = $('[data-cat]', root).value; if (c === '*') c = cats[rnd(cats.length)]; var word = deck[c][rnd(deck[c].length)], li = shuffle(names.map(function (_, i) { return i; })).slice(0, liars);
        var list = names.map(function (n, i) { return { name: n, html: li.indexOf(i) >= 0 ? '<b class="pl-big liar">당신은 라이어</b><p>주제는 <b>' + esc(c) + '</b>. 제시어를 아는 척하세요.</p>' : '<p>주제 <b>' + esc(c) + '</b></p><b class="pl-big">' + esc(word) + '</b><p>라이어가 눈치채지 못하게 설명하세요.</p>' }; });
        var first = names[rnd(names.length)];
        passAround(root, list, function () {
          root.innerHTML = '<div class="pl-stage"><p class="pl-k">주제 · ' + esc(c) + '</p><b class="pl-big">' + esc(first) + '부터 설명해요</b><p class="pl-sub">한 사람씩 한 문장으로 설명하고, 두 바퀴 뒤에 투표해요.</p><div data-rev hidden><p class="pl-k">라이어</p><b class="pl-big liar">' + li.map(function (i) { return esc(names[i]); }).join(' · ') + '</b><p class="pl-sub">제시어는 <b>' + esc(word) + '</b></p></div></div><div class="pl-act"><button type="button" class="btn btn-p btn-lg" data-rv>라이어 공개</button><button type="button" class="btn btn-o btn-lg" data-again>새 판</button></div>';
          $('[data-rv]', root).onclick = function (e) { $('[data-rev]', root).hidden = false; e.target.hidden = true; }; $('[data-again]', root).onclick = setup;
        }, '설명 시작');
      };
    }
    setup();
  };

  /* ---- 마피아 역할 나누기 ---- */
  T.mafia = function (root) {
    function setup() {
      root.innerHTML = namesBox('참가자 이름(사회자 제외)', 5) + '<div class="pl-row"><label class="pl-l">마피아 수<select data-m><option value="0">자동</option><option>1</option><option>2</option><option>3</option></select></label><label class="pl-ck"><input type="checkbox" data-doc checked> 의사</label><label class="pl-ck"><input type="checkbox" data-pol checked> 경찰</label><button type="button" class="btn btn-p btn-lg" data-go>역할 나누기</button></div><p class="pl-msg" hidden></p>';
      var get = bindNames(root, 5);
      $('[data-go]', root).onclick = function () {
        var names = get(); if (need(root, names, 5)) return;
        var m = Number($('[data-m]', root).value) || (names.length >= 11 ? 3 : names.length >= 7 ? 2 : 1), roles = []; for (var i = 0; i < m; i++) roles.push('마피아');
        if ($('[data-doc]', root).checked) roles.push('의사'); if ($('[data-pol]', root).checked) roles.push('경찰'); while (roles.length < names.length) roles.push('시민'); roles = shuffle(roles.slice(0, names.length));
        var DESC = { '마피아': '밤에 눈을 뜨고 시민 한 명을 지목해요. 낮에는 시민인 척하세요.', '의사': '밤에 한 명을 골라 살려요. 자신을 골라도 돼요.', '경찰': '밤에 한 명이 마피아인지 사회자에게 확인해요.', '시민': '낮 토론에서 마피아를 찾아 투표하세요.' };
        passAround(root, names.map(function (n, i) { return { name: n, html: '<b class="pl-big' + (roles[i] === '마피아' ? ' liar' : '') + '">' + roles[i] + '</b><p>' + DESC[roles[i]] + '</p>' }; }), function () {
          root.innerHTML = '<div class="pl-stage left"><p class="pl-k">사회자 진행 순서 · 마피아 ' + m + '명</p><ol class="pl-script"><li>"밤이 되었습니다. 모두 눈을 감아 주세요."</li><li>"마피아는 눈을 뜨고 한 명을 지목해 주세요." → "마피아는 눈을 감아 주세요."</li>' + (roles.indexOf('의사') >= 0 ? '<li>"의사는 눈을 뜨고 살릴 사람을 지목해 주세요."</li>' : '') + (roles.indexOf('경찰') >= 0 ? '<li>"경찰은 눈을 뜨고 조사할 사람을 지목해 주세요." → 고개로 알려 줘요.</li>' : '') + '<li>"아침이 되었습니다." → 밤사이 일어난 일을 알려요.</li><li>토론 3분 → 투표 → 지목된 사람의 마지막 한마디</li><li>마피아를 모두 찾거나, 마피아 수가 시민 수와 같아지면 끝나요.</li></ol><details><summary>사회자만 보기: 역할표</summary><ul class="pl-res">' + names.map(function (n, i) { return '<li><b>' + esc(n) + '</b><span>' + roles[i] + '</span></li>'; }).join('') + '</ul></details></div><div class="pl-act"><button type="button" class="btn btn-o btn-lg" data-again>새 판</button></div>';
          $('[data-again]', root).onclick = setup;
        }, '게임 시작');
      };
    }
    setup();
  };

  /* ---- 마니또 뽑기 ---- */
  T.santa = function (root) {
    function setup() {
      root.innerHTML = namesBox('참가자 이름', 3) + '<button type="button" class="btn btn-p btn-lg" data-go>마니또 뽑기</button><p class="pl-msg" hidden></p>';
      var get = bindNames(root, 3);
      $('[data-go]', root).onclick = function () {
        var names = get(); if (need(root, names, 3)) return;
        var s = shuffle(names), to = {}; s.forEach(function (n, i) { to[n] = s[(i + 1) % s.length]; });
        passAround(root, names.map(function (n) { return { name: n, html: '<p>내가 챙겨 줄 사람</p><b class="pl-big">' + esc(to[n]) + '</b><p>모임 날까지 비밀이에요.</p>' }; }), function () { root.innerHTML = '<div class="pl-stage"><b class="pl-big">마니또가 정해졌어요</b><p class="pl-sub">선물 금액과 공개하는 날을 정해 보세요.</p></div><div class="pl-act"><button type="button" class="btn btn-o btn-lg" data-again>다시 뽑기</button></div>'; $('[data-again]', root).onclick = setup; }, '완료');
      };
    }
    setup();
  };

  /* ---- 업다운 ---- */
  T.updown = function (root) {
    var max = 100, ans, n, lo, hi;
    function start() { ans = 1 + rnd(max); n = 0; lo = 1; hi = max; root.innerHTML = '<div class="chips"><button type="button" class="chip' + (max === 50 ? ' on' : '') + '" data-max="50">1~50</button><button type="button" class="chip' + (max === 100 ? ' on' : '') + '" data-max="100">1~100</button></div><div class="pl-stage" data-out><p class="pl-k">숫자를 정했어요</p><b class="pl-big">' + lo + ' ~ ' + hi + '</b></div><form class="pl-row" data-f><label class="pl-l">숫자<input type="number" inputmode="numeric" data-g min="1" max="' + max + '" required></label><button class="btn btn-p btn-lg" type="submit">말하기</button></form>'; $$('[data-max]', root).forEach(function (b) { b.onclick = function () { max = Number(b.dataset.max); start(); }; }); $('[data-f]', root).onsubmit = guess; }
    function guess(e) {
      e.preventDefault(); var inp = $('[data-g]', root), g = Number(inp.value); if (!g || g < 1 || g > max) return; n++; var out = $('[data-out]', root);
      if (g === ans) { beep(1175, 500); out.innerHTML = '<p class="pl-k">' + n + '번째에 정답</p><b class="pl-big pop">' + ans + '</b><button type="button" class="btn btn-p" data-again>한 판 더</button>'; $('[data-again]', root).onclick = start; $('[data-f]', root).hidden = true; return; }
      if (g < ans) lo = Math.max(lo, g + 1); else hi = Math.min(hi, g - 1);
      out.innerHTML = '<p class="pl-k">' + g + ' 은(는)</p><b class="pl-big pop ' + (g < ans ? 'up' : 'down') + '">' + (g < ans ? 'UP ▲' : 'DOWN ▼') + '</b><p class="pl-sub">' + lo + ' ~ ' + hi + ' 사이 · ' + n + '번 말했어요</p>'; beep(g < ans ? 800 : 400, 120); inp.value = ''; inp.focus();
    }
    start();
  };

  $$('[data-play]').forEach(function (el) { var f = T[el.dataset.play]; if (f) f(el); });
  /* 목록 필터 */
  var fl = $('[data-game-filter]');
  if (fl) { var cur = { cat: '', n: 0 }; var apply = function () { var shown = 0; $$('[data-game]').forEach(function (c) { var ok = (!cur.cat || c.dataset.cat === cur.cat) && (!cur.n || (Number(c.dataset.min) <= cur.n && Number(c.dataset.max) >= cur.n)); c.hidden = !ok; if (ok) shown++; }); var e = $('[data-game-empty]'); if (e) e.hidden = shown > 0; }; $$('[data-fc]', fl).forEach(function (b) { b.onclick = function () { cur.cat = b.dataset.fc; $$('[data-fc]', fl).forEach(function (x) { x.classList.toggle('on', x === b); }); apply(); }; }); $$('[data-fn]', fl).forEach(function (b) { b.onclick = function () { cur.n = Number(b.dataset.fn); $$('[data-fn]', fl).forEach(function (x) { x.classList.toggle('on', x === b); }); apply(); }; }); }
})();
