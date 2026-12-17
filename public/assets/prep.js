/* 파티 준비 — 초대장(만들기·답장)과 파티 플래너(수량·체크리스트·N빵·진행표) */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  function req(method, url, body) { return fetch(url, { method: method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json().catch(function () { return { ok: false, error: '응답을 읽지 못했어요.' }; }); }); }
  function copy(t, b) { var done = function () { if (b) { var o = b.textContent; b.textContent = '복사했어요'; setTimeout(function () { b.textContent = o; }, 1400); } }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, done); else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); done(); } }
  var DAY = ['일', '월', '화', '수', '목', '금', '토'];
  var won = function (n) { return Math.round(n).toLocaleString('ko-KR') + '원'; };
  document.addEventListener('click', function (e) { var c = e.target.closest('[data-copy]'); if (c) copy(c.dataset.copy, c); });

  /* ---------- 초대장 만들기 ---------- */
  var f = $('[data-invite-form]');
  if (f) {
    var pv = $('[data-iv-preview]'), val = function (n) { var el = f.elements[n]; return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
    var paint = function () {
      if (!pv) return; var cov = $('input[name=cover]:checked', f), d = val('date'), dt = '';
      if (d) { var x = new Date(d + 'T00:00:00'); dt = (x.getMonth() + 1) + '월 ' + x.getDate() + '일 (' + DAY[x.getDay()] + ')'; }
      if (val('time')) dt += (dt ? ' ' : '') + val('time');
      pv.innerHTML = '<div class="iv-cover"><img src="' + (cov ? cov.dataset.img : '') + '" alt=""></div><div class="iv-body"><p class="iv-k">INVITATION</p><b class="iv-t">' + esc(val('title') || '초대장 제목') + '</b>' + (val('host_name') ? '<p class="iv-from">' + esc(val('host_name')) + ' 드림</p>' : '') + '<dl class="iv-info">' + (dt ? '<div><dt>언제</dt><dd>' + esc(dt) + '</dd></div>' : '') + (val('place') ? '<div><dt>어디서</dt><dd>' + esc(val('place')) + '</dd></div>' : '') + '</dl>' + (val('message') ? '<p class="iv-msg">' + esc(val('message')).replace(/\n/g, '<br>') + '</p>' : '') + '</div>';
    };
    f.addEventListener('input', paint); f.addEventListener('change', paint); paint();
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var msg = $('.msg', f), btn = $('button[type=submit]', f); msg.textContent = ''; btn.disabled = true;
      var b = {}; ['title', 'host_name', 'date', 'time', 'place', 'place_url', 'message', 'dress', 'fee', 'bring'].forEach(function (k) { b[k] = val(k); }); b.cover = ($('input[name=cover]:checked', f) || {}).value; b.rsvp_on = val('rsvp_on') ? 1 : 0;
      var id = f.dataset.id, k = f.dataset.k; if (id) b.k = k;
      req(id ? 'PUT' : 'POST', '/api/invite' + (id ? '/' + id : ''), b).then(function (r) {
        if (!r.ok) { msg.textContent = r.error || '저장하지 못했어요.'; btn.disabled = false; return; }
        if (!id) { var mine = LS.get('tpr_invites', []); mine.unshift({ id: r.id, k: r.key, t: b.title, d: b.date }); LS.set('tpr_invites', mine.slice(0, 20)); }
        location.href = r.manage || r.url;
      });
    });
  }
  var mineBox = $('[data-my-invites]');
  if (mineBox) { var mine = LS.get('tpr_invites', []); if (mine.length) { mineBox.hidden = false; $('[data-list]', mineBox).innerHTML = mine.map(function (m) { return '<a class="chip" href="/i/' + m.id + '?k=' + m.k + '">' + esc(m.t) + (m.d ? ' · ' + m.d.slice(5).replace('-', '/') : '') + '</a>'; }).join(''); } }

  /* ---------- 초대장 보기: 답장·캘린더·관리 ---------- */
  var iv = $('[data-invite]');
  if (iv) {
    var id = iv.dataset.invite, k = iv.dataset.k || '', tkKey = 'tpr_rsvp_' + id, rf = $('[data-rsvp-form]');
    if (rf) {
      var saved = LS.get(tkKey, null); if (saved) { rf.elements.name.value = saved.name || ''; $('[data-rsvp-state]', iv).textContent = '답장을 보냈어요. 바꾸려면 다시 보내 주세요.'; }
      rf.addEventListener('click', function (e) { var b = e.target.closest('[data-st]'); if (!b) return; $$('[data-st]', rf).forEach(function (x) { x.classList.toggle('on', x === b); }); rf.elements.status.value = b.dataset.st; });
      rf.addEventListener('submit', function (e) {
        e.preventDefault(); var msg = $('.msg', rf); msg.textContent = ''; var body = { name: rf.elements.name.value, status: rf.elements.status.value, guests: rf.elements.guests.value, note: rf.elements.note.value, token: saved ? saved.token : '' };
        req('POST', '/api/invite/' + id + '/rsvp', body).then(function (r) { if (!r.ok) { msg.textContent = r.error || '보내지 못했어요.'; return; } LS.set(tkKey, { token: r.token, name: body.name }); location.reload(); });
      });
    }
    var ics = $('[data-ics]', iv);
    if (ics) ics.addEventListener('click', function () {
      var d = iv.dataset.date.replace(/-/g, ''), t = (iv.dataset.time || '').replace(':', ''), start = t ? d + 'T' + t + '00' : d, end;
      if (t) { var x = new Date(iv.dataset.date + 'T' + iv.dataset.time + ':00'); x.setHours(x.getHours() + 3); var p = function (n) { return (n < 10 ? '0' : '') + n; }; end = x.getFullYear() + p(x.getMonth() + 1) + p(x.getDate()) + 'T' + p(x.getHours()) + p(x.getMinutes()) + '00'; }
      else { var y = new Date(iv.dataset.date + 'T00:00:00'); y.setDate(y.getDate() + 1); end = y.getFullYear() + ('0' + (y.getMonth() + 1)).slice(-2) + ('0' + y.getDate()).slice(-2); }
      var q = function (s) { return String(s || '').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n'); };
      var txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//partyroom.life//invite//KO', 'BEGIN:VEVENT', 'UID:' + id + '@partyroom.life', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', (t ? 'DTSTART;TZID=Asia/Seoul:' : 'DTSTART;VALUE=DATE:') + start, (t ? 'DTEND;TZID=Asia/Seoul:' : 'DTEND;VALUE=DATE:') + end, 'SUMMARY:' + q(iv.dataset.title), 'LOCATION:' + q(iv.dataset.place), 'URL:' + location.origin + '/i/' + id, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = 'invite.ics'; document.body.appendChild(a); a.click(); a.remove();
    });
    var sh = $('[data-iv-share]', iv); if (sh) sh.addEventListener('click', function () { var u = location.origin + '/i/' + id; if (navigator.share) navigator.share({ title: iv.dataset.title, url: u }).catch(function () {}); else copy(u, sh); });
    var del = $('[data-iv-del]', iv); if (del) del.addEventListener('click', function () { if (!confirm('초대장과 받은 답장을 모두 지울까요? 되돌릴 수 없어요.')) return; req('DELETE', '/api/invite/' + id, { k: k }).then(function (r) { if (r.ok) { LS.set('tpr_invites', LS.get('tpr_invites', []).filter(function (m) { return m.id !== id; })); location.href = '/invite'; } else alert(r.error); }); });
    iv.addEventListener('click', function (e) { var b = e.target.closest('[data-rsvp-del]'); if (!b || !confirm('이 답장을 지울까요?')) return; req('DELETE', '/api/invite/' + id + '/rsvp/' + b.dataset.rsvpDel, { k: k }).then(function () { location.reload(); }); });
    var rp = $('[data-iv-report]', iv); if (rp) rp.addEventListener('click', function () { var why = prompt('어떤 점이 문제인지 알려 주세요.'); if (!why || why.length < 5) return; req('POST', '/api/report', { kind: 'content', target: '/i/' + id, content: why }).then(function () { alert('신고를 접수했어요. 확인하고 조치할게요.'); }); });
  }

  /* ---------- 플래너: 준비물 수량 ---------- */
  var qf = $('[data-qty]');
  if (qf) {
    var qout = $('[data-qty-out]'), txt = '';
    var calc = function () {
      var n = Math.max(2, Math.min(60, Number(qf.people.value) || 8)), h = Number(qf.hours.value) || 3, kind = qf.kind.value, long = h >= 4 ? 1.5 : 1, up = Math.ceil;
      var rows = [['음식', [['피자(라지)', up(n / 3) + '판', '한 판에 세 명'], ['치킨', up(n / 3) + '마리', '다른 음식과 함께일 때 세 명에 한 마리'], ['분식·핑거푸드', up(n / 4) + '접시', '떡볶이·튀김·샐러드 중에서'], ['과자·과일', up(n / 2) + '봉지(팩)', '두 명에 하나']]],
        ['음료', [['물(500ml)', up(n * long) + '병', '한 사람에 한 병' + (long > 1 ? ', 네 시간 넘으면 1.5배' : '')], ['탄산·주스(1.5L)', up(n * 0.4 * long) + '병', '컵으로 두세 잔씩'], ['얼음(1kg)', up(n / 6) + '봉지', '여름에는 두 배']]],
        ['식기', [['접시', up(n * 2) + '개', '음식용·케이크용'], ['컵', up(n * 2) + '개', '이름을 써 두면 한 개로 충분해요'], ['수저·포크', up(n * 1.5) + '벌', '여유분 포함'], ['냅킨·물티슈', up(n * 3) + '장', '한 사람에 세 장'], ['쓰레기봉투', (up(n / 6) + 1) + '장', '일반·재활용 나눠서']]]];
      if (kind === 'birthday' || kind === 'kids' || kind === 'bridal') { var cake = n <= 4 ? '1호(지름 15cm) 1개' : n <= 6 ? '2호(18cm) 1개' : n <= 10 ? '3호(21cm) 1개' : '3호 ' + up(n / 10) + '개 또는 컵케이크 ' + n + '개'; rows.push(['축하', [['케이크', cake, '한 조각씩 맛볼 때 기준'], ['초·라이터', '초 1세트, 라이터 1개', '라이터는 공간에 있는지 확인'], ['풍선·가랜드', '풍선 ' + (n <= 8 ? 10 : 20) + '개, 가랜드 1줄', '붙이는 테이프는 자국 안 남는 것으로']]]); }
      if (kind === 'yearend') rows.push(['진행', [['선물 교환용 선물', n + '개', '한 사람에 하나, 금액을 정해요'], ['시상식 상장·상품', '5개 안팎', '상 이름은 미리 정해요'], ['이름표·펜', n + '개', '처음 보는 사람이 있을 때']]]);
      if (kind === 'kids') rows[1][1][1] = ['어린이 음료(팩)', up(n * 1.5) + '개', '탄산 대신 주스·우유'];
      qout.innerHTML = rows.map(function (g) { return '<h3>' + g[0] + '</h3><table class="pp-t"><tbody>' + g[1].map(function (r) { return '<tr><th>' + r[0] + '</th><td><b>' + r[1] + '</b></td><td>' + r[2] + '</td></tr>'; }).join('') + '</tbody></table>'; }).join('');
      txt = n + '명 · ' + h + '시간 준비물\n' + rows.map(function (g) { return '[' + g[0] + ']\n' + g[1].map(function (r) { return '- ' + r[0] + ' ' + r[1]; }).join('\n'); }).join('\n');
    };
    qf.addEventListener('input', calc); calc();
    $('[data-qty-copy]').addEventListener('click', function (e) { copy(txt, e.target); });
  }

  /* ---------- 플래너: N빵 ---------- */
  var sf = $('[data-split]');
  if (sf) {
    var sout = $('[data-split-out]'), stxt = '';
    var scalc = function () {
      var v = function (k) { return Math.max(0, Number(sf[k].value) || 0); }, n = Math.max(1, v('people')), exn = Math.max(0, n - v('base')), ex = exn * v('extra'), total = v('rent') + ex + v('food'), r = Number(sf.round.value) || 1000, each = Math.ceil(total / n / r) * r;
      sout.innerHTML = '<div class="so-main"><span>1인당</span><b>' + won(each) + '</b></div><ul><li>대여료 ' + won(v('rent')) + '</li><li>추가 인원 ' + exn + '명 × ' + won(v('extra')) + ' = ' + won(ex) + '</li><li>음식·기타 ' + won(v('food')) + '</li><li>합계 ' + won(total) + ' ÷ ' + n + '명</li>' + (v('deposit') ? '<li>보증금 ' + won(v('deposit')) + '은 퇴실 뒤 돌려받아요. 한 명이 대신 내고 돌려받으면 편해요.</li>' : '') + (each * n - total > 0 ? '<li>올림해서 남는 ' + won(each * n - total) + '은 총무 몫이나 다음 모임 회비로 정해 두세요.</li>' : '') + '</ul>';
      stxt = '파티룸 정산\n합계 ' + won(total) + ' ÷ ' + n + '명 = 1인 ' + won(each) + (v('deposit') ? '\n보증금 ' + won(v('deposit')) + '은 퇴실 뒤 돌려받아요.' : '');
    };
    sf.addEventListener('input', scalc); scalc();
    $('[data-split-copy]').addEventListener('click', function (e) { copy(stxt, e.target); });
  }

  /* ---------- 플래너: 체크리스트 ---------- */
  var tabs = $('[data-cl-tabs]');
  if (tabs) {
    var st = LS.get('tpr_checklist', {}), prog = $('[data-cl-prog]');
    var up2 = function () { var cur = $('.chip.on', tabs).dataset.cl, boxes = $$('[data-cl-list="' + cur + '"] input'); prog.textContent = boxes.filter(function (b) { return b.checked; }).length + ' / ' + boxes.length + '개 챙겼어요'; };
    $$('[data-ck]').forEach(function (b) { b.checked = !!st[b.dataset.ck]; b.addEventListener('change', function () { st[b.dataset.ck] = b.checked; LS.set('tpr_checklist', st); up2(); }); });
    tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-cl]'); if (!b) return; $$('.chip', tabs).forEach(function (x) { x.classList.toggle('on', x === b); }); $$('[data-cl-list]').forEach(function (l) { l.hidden = l.dataset.clList !== b.dataset.cl; }); up2(); });
    $('[data-cl-reset]').addEventListener('click', function () { st = {}; LS.set('tpr_checklist', st); $$('[data-ck]').forEach(function (b) { b.checked = false; }); up2(); });
    up2();
  }

  /* ---------- 플래너: 진행표 ---------- */
  var tf = $('[data-tt]');
  if (tf) {
    var TT = JSON.parse($('[data-tt-data]').textContent), tout = $('[data-tt-out]'), ttxt = '';
    var tcalc = function () {
      var segs = TT[tf.kind.value], total = Number(tf.hours.value) * 60, startP = (tf.start.value || '18:00').split(':'), cur = Number(startP[0]) * 60 + Number(startP[1]), head = 15, tail = total >= 240 ? 30 : 20, mid = total - head - tail, wsum = segs.reduce(function (a, s) { return a + s[0]; }, 0);
      var fmt = function (m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; };
      var rows = [[head, '입실·세팅', '입실하면 먼저 시설과 비품 상태를 사진으로 남겨 두세요.', '']], used = 0;
      segs.forEach(function (s, i) { var len = i === segs.length - 1 ? mid - used : Math.max(10, Math.round(mid * s[0] / wsum / 5) * 5); used += len; rows.push([len, s[1], s[2], s[3] || '']); });
      rows.push([tail, '정리·퇴실', '쓰레기 분리, 설거지, 가구 제자리. 퇴실 시간은 꼭 지켜요.', '']);
      var html = '', lines = [];
      rows.forEach(function (r) { var a = fmt(cur), b = fmt(cur + r[0]); html += '<tr><th>' + a + '<small>' + r[0] + '분</small></th><td><b>' + esc(r[1]) + '</b><p>' + esc(r[2]) + (r[3] ? ' <a href="' + r[3] + '">바로 가기</a>' : '') + '</p></td></tr>'; lines.push(a + '~' + b + ' ' + r[1]); cur += r[0]; });
      tout.innerHTML = '<table class="pp-tt"><tbody>' + html + '</tbody></table>'; ttxt = '모임 진행표\n' + lines.join('\n');
    };
    tf.addEventListener('input', tcalc); tcalc();
    $('[data-tt-copy]').addEventListener('click', function (e) { copy(ttxt, e.target); });
    $('[data-tt-print]').addEventListener('click', function () { window.print(); });
  }
})();
