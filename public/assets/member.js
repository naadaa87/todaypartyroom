/* 회원 기능: 로그인 상태, 방문 집계, 찜·비교, 커뮤니티, 리뷰·문의·예약 신청, 출석 */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const api = async (url, opt = {}) => {
    const res = await fetch(url, { headers: { 'content-type': 'application/json' }, credentials: 'same-origin', ...opt, body: opt.body ? JSON.stringify(opt.body) : undefined });
    let data = {}; try { data = await res.json(); } catch { }
    if (!res.ok || data.ok === false) { const e = new Error(data.error || '요청에 실패했어요.'); e.status = res.status; throw e; }
    return data;
  };
  const toast = (msg) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); };
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
  const loggedIn = /(?:^|; )tpr_u=1/.test(document.cookie);
  const goLogin = () => { location.href = '/login?next=' + encodeURIComponent(location.pathname + location.search + location.hash); };
  const fd = (form) => Object.fromEntries(new FormData(form).entries());
  const gained = (r, base) => toast(base + (r && r.points ? ` +${r.points}점` : '') + (r && r.badges && r.badges.length ? ' · 새 뱃지를 받았어요' : ''));
  const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
  let me = null;

  /* ---- 방문 집계 (관리자 KPI) ---- */
  try {
    if (!navigator.webdriver && !/^\/(admin|host\/app)/.test(location.pathname)) {
      let v = ls.get('tpr_vid', null); const isNew = !v;
      if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 20); ls.set('tpr_vid', v); }
      let ref = ''; try { if (document.referrer) { const r = new URL(document.referrer); if (r.host !== location.host) ref = r.host; } } catch { }
      const body = JSON.stringify({ p: location.pathname, r: ref, v, n: isNew ? 1 : 0 });
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/m/pv', new Blob([body], { type: 'application/json' })))) fetch('/api/m/pv', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => { });
    }
  } catch { }

  /* ---- 로그인 상태 ---- */
  async function loadMe() {
    if (!loggedIn) return null;
    try { const r = await api('/api/m/me'); me = r.user; if (me) me.unread = r.unread; } catch { me = null; }
    return me;
  }
  function paintAuth() {
    const slot = $('[data-auth-slot]');
    if (slot && me) { slot.href = '/me'; slot.className = 'btn-me'; slot.innerHTML = `<i>${me.avatar || '🎉'}</i><span>${me.nickname}</span>${me.unread ? '<em aria-label="새 알림"></em>' : ''}`; }
    if (me) {
      $$('[data-owner]').forEach(el => { if (String(el.dataset.owner) === String(me.id)) $$('.own', el).forEach(o => { o.hidden = false; }); });
      const jbox = $('[data-join-box]'), jpa = $('.post-a[data-post]');
      if (jbox && jpa) { if (String(jpa.dataset.owner) === String(me.id)) $('.jact', jbox).hidden = true; else if (jbox.dataset.joiners.split(',').includes(String(me.id))) { $('[data-join]', jbox).textContent = '참여 취소'; const jn = $('[data-join-note]', jbox); if (jn) jn.hidden = true; } }
      const rf = $('[data-req-form]'); if (rf && me.phone && !rf.phone.value) rf.phone.value = me.phone;
    }
  }
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-need-login]'); if (a && !loggedIn) { e.preventDefault(); toast('로그인이 필요해요.'); setTimeout(() => { location.href = '/login?next=' + encodeURIComponent(a.getAttribute('href') || location.pathname); }, 500); } });

  /* ---- 로그인·가입 ---- */
  const af = $('[data-auth-form]');
  if (af) af.addEventListener('submit', async (e) => {
    e.preventDefault(); const msg = $('.msg', af); msg.textContent = '';
    const b = fd(af); const btn = $('button[type=submit]', af); btn.disabled = true;
    try { await api('/api/m/' + af.dataset.authForm, { method: 'POST', body: b }); location.href = af.dataset.authForm === 'signup' ? '/me?welcome=1' : (af.dataset.next || '/me'); }
    catch (err) { msg.textContent = err.message; btn.disabled = false; }
  });

  /* ---- 찜 ---- */
  let wishSet = new Set();
  function paintWish() { $$('[data-wish]').forEach(b => { const on = wishSet.has(Number(b.dataset.wish)); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (b.classList.contains('wish-btn')) b.textContent = on ? '♥ 찜했어요' : '♡ 찜'; }); }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-wish]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (!loggedIn) return goLogin();
    try { const r = await api('/api/m/wish', { method: 'POST', body: { space_id: Number(b.dataset.wish) } }); if (r.on) wishSet.add(Number(b.dataset.wish)); else wishSet.delete(Number(b.dataset.wish)); paintWish(); toast(r.on ? '찜했어요. 마이에서 모아 볼 수 있어요.' : '찜을 풀었어요.'); }
    catch (err) { toast(err.message); }
  });

  /* ---- 비교 ---- */
  const cmpGet = () => ls.get('tpr_cmp', []);
  function paintCmp() {
    const ids = cmpGet(); const bar = $('[data-cmp-bar]');
    if (bar) { bar.hidden = ids.length < 1; $('[data-cmp-n]', bar).textContent = `비교함 ${ids.length}곳`; $('[data-cmp-go]', bar).href = '/compare?ids=' + ids.join(','); }
    $$('[data-cmp-add]').forEach(b => { b.textContent = ids.includes(Number(b.dataset.cmpAdd)) ? '비교함에서 빼기' : '비교 담기'; });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-cmp-add]');
    if (a) { let ids = cmpGet(); const id = Number(a.dataset.cmpAdd); if (ids.includes(id)) ids = ids.filter(x => x !== id); else { if (ids.length >= 4) return toast('비교는 4곳까지 담을 수 있어요.'); ids.push(id); toast('비교함에 담았어요.'); } ls.set('tpr_cmp', ids); paintCmp(); if (ids.length >= 2 && ids.includes(id)) { const t = document.createElement('a'); t.className = 'toast'; t.href = '/compare?ids=' + ids.join(','); t.textContent = `${ids.length}곳 비교하러 가기 ›`; document.body.appendChild(t); setTimeout(() => t.remove(), 4000); } }
    if (e.target.closest('[data-cmp-clear]')) { ls.set('tpr_cmp', []); paintCmp(); }
  });

  /* ---- 최근 본 공간 ---- */
  const sdEl = $('#space-data');
  if (sdEl) { try { const d = JSON.parse(sdEl.textContent); const list = ls.get('tpr_recent', []).filter(x => x.slug !== d.slug); list.unshift({ slug: d.slug, name: d.name }); ls.set('tpr_recent', list.slice(0, 8)); } catch { } }
  const rc = $('[data-recent]');
  if (rc) { const list = ls.get('tpr_recent', []); if (list.length) { rc.hidden = false; $('[data-recent-list]', rc).innerHTML = list.map(x => `<a class="chip" href="/space/${encodeURIComponent(x.slug)}">${String(x.name).replace(/</g, '&lt;')}</a>`).join(''); } }

  /* ---- 인원별 1인 요금 ---- */
  const pc = $('[data-percap]');
  if (pc && sdEl) {
    let slots = []; try { slots = JSON.parse(sdEl.textContent).slots || []; } catch { }
    const out = $('[data-percap-out]', pc), inp = $('[data-percap-n]', pc);
    const calc = () => { const n = Math.max(1, Number(inp.value) || 1); out.innerHTML = slots.map(s => { const ex = Math.max(0, n - s.base) * s.extra; return `<div><b>${s.name}</b><span>평일 1인 ${won(Math.ceil((s.wk + ex) / n / 100) * 100)}</span><span>주말 1인 ${won(Math.ceil((s.we + ex) / n / 100) * 100)}</span></div>`; }).join(''); };
    inp.addEventListener('input', calc); calc();
  }

  /* ---- 예약 신청·리뷰·문의 ---- */
  const bindForm = (sel, url, build, done, needLogin) => {
    const f = $(sel); if (!f) return;
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = $('.msg', f); msg.textContent = ''; msg.classList.remove('ok');
      if (needLogin && !loggedIn) return goLogin();
      const btn = $('button[type=submit]', f); btn.disabled = true;
      try { const r = await api(url, { method: 'POST', body: build(fd(f), f) }); done(r, f, msg); }
      catch (err) { msg.textContent = err.message; }
      btn.disabled = false;
    });
  };
  bindForm('[data-req-form]', '/api/m/requests', (b, f) => ({ ...b, needs: new FormData(f).getAll('needs'), space_id: Number(f.dataset.reqForm) }), (r, f, msg) => { msg.classList.add('ok'); msg.innerHTML = r.member ? '신청을 보냈어요. 호스트 답변은 <a href="/me#req">마이 → 예약 신청</a>에서 볼 수 있어요.' : '신청을 보냈어요. 호스트가 확인하면 남기신 번호로 연락드려요. 로그인하면 답변을 마이에서 볼 수 있어요.'; gained(r, '예약 신청을 보냈어요.'); f.message.value = ''; });
  /* ---- 단체 자리 한 번에 문의 ---- */
  bindForm('[data-group-form]', '/api/group', (b, f) => { const d = new FormData(f); if (!d.getAll('types').length) throw new Error('원하는 장소 종류를 하나 이상 골라 주세요.'); return { ...b, types: d.getAll('types'), needs: d.getAll('needs') }; }, (r, f) => {
    f.innerHTML = `<div class="sup-done"><h2>문의를 보냈어요</h2><p>${r.matched ? `조건에 맞는 <b>${r.matched}곳</b>이 이 문의를 볼 수 있어요.` : '아직 이 지역에 맞는 곳이 적어요. 새 매장이 들어오면 문의가 바로 보여요.'} 제안이 오면 아래 화면에 쌓여요.</p><p class="muted">링크를 저장해 두세요. 이름과 연락처는 고른 곳에만 전달돼요.</p><div class="sup-act"><a class="btn btn-p" href="${r.url}">내 문의 보기</a><button type="button" class="btn btn-o" data-copy-link="${location.origin}${r.url}">링크 복사</button></div></div>`;
    f.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  document.addEventListener('click', async (e) => {
    const pk = e.target.closest('[data-group-pick]'), cl = e.target.closest('[data-group-close]'); if (!pk && !cl) return;
    if (!confirm(pk ? `「${pk.dataset.name}」에 이름과 연락처를 전달하고 이곳으로 정할까요?` : '문의를 마감할까요? 더 이상 제안을 받지 않아요.')) return;
    const b = pk || cl; b.disabled = true;
    try { await api('/api/group/' + b.dataset.token, { method: 'POST', body: pk ? { action: 'pick', offer_id: Number(pk.dataset.groupPick) } : { action: 'close' } }); location.reload(); } catch (err) { toast(err.message); b.disabled = false; }
  });
  bindForm('[data-review-form]', '/api/m/reviews', (b, f) => ({ ...b, space_id: Number(f.dataset.reviewForm) }), (r) => { gained(r, '리뷰를 남겼어요.'); setTimeout(() => location.reload(), 900); }, true);
  bindForm('[data-inquiry-form]', '/api/m/inquiries', (b, f) => ({ ...b, space_id: Number(f.dataset.inquiryForm) }), () => { toast('문의를 남겼어요. 호스트가 답하면 알림으로 알려 드려요.'); setTimeout(() => location.reload(), 900); }, true);

  /* ---- 커뮤니티 ---- */
  const pf = $('[data-post-form]');
  if (pf) {
    if (!loggedIn) goLogin();
    const sel = pf.board, metas = [...pf.querySelectorAll('[data-meta]')];
    const showMeta = () => metas.forEach(m => { const on = !pf.dataset.id && m.dataset.meta === sel.value; m.hidden = !on; m.querySelectorAll('input').forEach(i => { i.disabled = !on; }); });
    if (sel) { sel.addEventListener('change', showMeta); showMeta(); }
    pf.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = $('.msg', pf); msg.textContent = ''; const btn = $('button[type=submit]', pf); btn.disabled = true;
      const b = fd(pf); const id = pf.dataset.id;
      try { const r = id ? await api('/api/m/posts/' + id, { method: 'PUT', body: b }) : await api('/api/m/posts', { method: 'POST', body: { ...b, board: sel.value } }); if (!id) gained(r, '글을 올렸어요.'); setTimeout(() => { location.href = r.url; }, id ? 0 : 700); }
      catch (err) { msg.textContent = err.message; btn.disabled = false; }
    });
  }
  const pa = $('.post-a[data-post]');
  const jbtn = $('[data-join]');
  if (jbtn && pa) jbtn.addEventListener('click', async () => { if (!loggedIn) return goLogin(); try { const note = $('[data-join-note]'); const r = await api(`/api/m/posts/${pa.dataset.post}/join`, { method: 'POST', body: { note: note ? note.value : '' } }); toast(r.joined ? '참여를 신청했어요. 글쓴이에게 알림이 갔어요.' : '참여 신청을 취소했어요.'); setTimeout(() => location.reload(), 800); } catch (err) { toast(err.message); } });
  if (pa) {
    const pid = pa.dataset.post;
    pa.addEventListener('click', async (e) => {
      try {
        if (e.target.closest('[data-like]')) { if (!loggedIn) return goLogin(); const r = await api(`/api/m/posts/${pid}/like`, { method: 'POST' }); $('[data-like-n]', pa).textContent = r.likes; $('[data-like]', pa).classList.toggle('on', r.liked); }
        if (e.target.closest('[data-del-post]') && confirm('이 글을 지울까요?')) { await api('/api/m/posts/' + pid, { method: 'DELETE' }); location.href = '/community/' + pa.dataset.board; }
        const cw = e.target.closest('[data-close-wanted]'); if (cw) { await api('/api/m/posts/' + pid, { method: 'PUT', body: { close: cw.dataset.closeWanted === '1' } }); location.reload(); }
      } catch (err) { toast(err.message); }
    });
  }
  const cf = $('[data-cmt-form]');
  if (cf) {
    cf.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!loggedIn) return goLogin();
      const b = fd(cf); const btn = $('button[type=submit]', cf); btn.disabled = true;
      try { const r = await api(`/api/m/posts/${cf.dataset.cmtForm}/comments`, { method: 'POST', body: b }); gained(r, '댓글을 남겼어요.'); setTimeout(() => location.reload(), 700); }
      catch (err) { toast(err.message); btn.disabled = false; }
    });
  }
  document.addEventListener('click', async (e) => {
    const dc = e.target.closest('[data-del-cmt]');
    if (dc && confirm('댓글을 지울까요?')) { try { await api('/api/m/comments/' + dc.dataset.delCmt, { method: 'DELETE' }); dc.closest('.cmt').remove(); } catch (err) { toast(err.message); } }
    const fl = e.target.closest('[data-flag]');
    if (fl) { const reason = prompt('신고하는 이유를 알려 주세요.'); if (reason === null) return; try { await api('/api/m/flag', { method: 'POST', body: { type: fl.dataset.flag, id: Number(fl.dataset.id), reason } }); toast('신고를 접수했어요. 운영팀이 확인할게요.'); } catch (err) { toast(err.message); } }
  });

  /* ---- 마이 ---- */
  document.addEventListener('click', async (e) => {
    const at = e.target.closest('[data-attend]');
    if (at) { try { const r = await api('/api/m/attend', { method: 'POST' }); toast(r.already ? '오늘은 이미 출석했어요.' : `출석 완료! +${r.points}점 · 연속 ${r.streak}일째`); at.disabled = true; at.textContent = '오늘 출석 완료'; at.classList.replace('btn-p', 'btn-o'); } catch (err) { if (err.status === 401) goLogin(); else toast(err.message); } }
    const hl = e.target.closest('[data-host-link]');
    if (hl) { e.preventDefault(); if (!loggedIn) { location.href = '/signup?next=' + encodeURIComponent('/host?start=1'); return; } try { const r = await api('/api/m/host-link', { method: 'POST' }); location.href = r.url; } catch (err) { if (err.status === 409) { toast(err.message); setTimeout(() => { location.href = '/host/app#login'; }, 1200); } else toast(err.message); } }
  });
  const prf = $('[data-profile-form]');
  if (prf) prf.addEventListener('submit', async (e) => { e.preventDefault(); const msg = $('.msg', prf); msg.textContent = ''; try { await api('/api/m/profile', { method: 'POST', body: fd(prf) }); toast('저장했어요.'); setTimeout(() => location.reload(), 600); } catch (err) { msg.textContent = err.message; } });

  /* ---- 가로 카드 줄 ---- */
  $$('[data-rail]').forEach(r => {
    const tr = $('.rail-track', r), pv = $('.rail-btn.prev', r), nx = $('.rail-btn.next', r);
    const upd = () => { const max = tr.scrollWidth - tr.clientWidth - 2; pv.hidden = tr.scrollLeft <= 2; nx.hidden = tr.scrollLeft >= max; };
    const step = () => Math.max(240, tr.clientWidth * 0.9);
    pv.addEventListener('click', () => tr.scrollBy({ left: -step(), behavior: 'smooth' }));
    nx.addEventListener('click', () => tr.scrollBy({ left: step(), behavior: 'smooth' }));
    tr.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
  });

  /* ---- 첫 화면 배너 ---- */
  const hero = $('[data-hero]');
  if (hero) {
    const tr = $('.hero-track', hero), n = tr.children.length, bar = $('.hero-bar span', hero), cnt = $('.hero-n b', hero);
    let i = 0, timer = null;
    const go = (k) => { i = (k + n) % n; tr.scrollTo({ left: tr.clientWidth * i, behavior: 'smooth' }); };
    const paint = () => { const k = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); i = k; if (bar) bar.style.transform = `translateX(${k * 100}%)`; if (cnt) cnt.textContent = String(k + 1).padStart(2, '0'); };
    tr.addEventListener('scroll', paint, { passive: true });
    const prev = $('.hero-arr.prev', hero), next = $('.hero-arr.next', hero);
    if (prev) prev.addEventListener('click', () => { go(i - 1); restart(); });
    if (next) next.addEventListener('click', () => { go(i + 1); restart(); });
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function restart() { clearInterval(timer); if (n > 1 && !reduce) timer = setInterval(() => { if (!document.hidden) go(i + 1); }, 5000); }
    hero.addEventListener('mouseenter', () => clearInterval(timer)); hero.addEventListener('mouseleave', restart);
    restart();
  }

  /* ---- 타임세일 남은 시간 (한국 시간 기준) ---- */
  const ts = $('[data-tsale]');
  if (ts) {
    const end = new Date(ts.dataset.tsale + ':00Z').getTime();
    const p2 = n => String(n).padStart(2, '0');
    const t = () => { const d = Math.floor((end - (Date.now() + 9 * 3600e3)) / 1000); if (d <= 0) { ts.textContent = '마감'; return; } ts.textContent = `${p2(Math.floor(d / 3600))}:${p2(Math.floor(d / 60) % 60)}:${p2(d % 60)}`; };
    t(); setInterval(t, 1000);
  }

  /* ---- 공간 사진 모두 보기 ---- */
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-gal-all]'); if (b) { const g = b.closest('.gallery'); g.classList.toggle('all'); b.textContent = g.classList.contains('all') ? '사진 접기' : b.textContent.replace('접기', ''); if (!g.classList.contains('all')) b.textContent = `사진 ${$$('.gal-track img', g).length}장 모두 보기`; } });

  /* ---- 시작 ---- */
  paintCmp();
  (async () => {
    await loadMe(); paintAuth();
    if (me) {
      if ($('[data-wish]')) { try { wishSet = new Set((await api('/api/m/wish')).ids); paintWish(); } catch { } }
      const hp = $('[data-host-pick]');
      if (hp && me.host_id) { try { const r = await api('/api/m/my-spaces'); if (r.spaces.length) { hp.hidden = false; hp.innerHTML = `<label class="inline"><span>호스트로 제안하기</span> <select name="space_id"><option value="">제안 없이 댓글만</option>${r.spaces.map(s => `<option value="${s.id}">${String(s.name).replace(/</g, '&lt;')}</option>`).join('')}</select></label>`; } } catch { } }
      if (new URLSearchParams(location.search).get('start') === '1' && location.pathname === '/host') { const b = $('[data-host-link]'); if (b) b.click(); }
    }
  })();
  /* ---------- 입점 신청·제휴 제안·신청 상태·복사 (AI 연결 화면) ---------- */
  const esc2 = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-api-form]');
    if (f) {
      e.preventDefault();
      const msg = $('.msg', f); const btn = $('button[type=submit]', f);
      const b = { source: 'web' };
      for (const el of f.elements) {
        if (!el.name || el.disabled) continue;
        if (el.type === 'checkbox') {
          if (el.name === 'consent') { b.consent = el.checked; continue; }
          if (!Array.isArray(b[el.name])) b[el.name] = [];
          if (el.checked) b[el.name].push(el.value);
        } else if (el.hasAttribute('data-list')) b[el.name] = el.value.split(/\n|,/).map(x => x.trim()).filter(Boolean);
        else if (el.value !== '') b[el.name] = el.value.trim();
      }
      btn.disabled = true; msg.textContent = '보내는 중이에요…'; msg.className = 'msg';
      try {
        const r = await api(f.dataset.apiForm, { method: 'POST', body: b });
        const a = r.application || r.inquiry || {};
        const box = document.createElement('div');
        box.className = 'ai-done';
        box.innerHTML = f.dataset.done === 'app'
          ? `<h2>입점 신청이 접수됐어요</h2><p class="ai-no">신청 번호 <b>${esc2(a.id)}</b></p><p>${esc2(a.message || '')}</p><p class="mini">신청 번호와 휴대폰 뒤 4자리로 진행 상태를 확인할 수 있어요. 메일이 안 보이면 스팸함도 확인해 주세요.</p><a class="btn btn-o" href="/host">호스트 안내 보기</a>`
          : `<h2>제안이 접수됐어요</h2><p class="ai-no">접수 번호 <b>${esc2(a.id)}</b> · ${esc2(a.kind_label || '')}</p><p>${esc2(a.message || '')}</p><a class="btn btn-o" href="/">첫 화면으로</a>`;
        f.replaceWith(box); box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (err) { msg.textContent = err.message; msg.className = 'msg err'; btn.disabled = false; }
      return;
    }
    const sf = e.target.closest('[data-status-form]');
    if (sf) {
      e.preventDefault();
      const msg = $('.msg', sf);
      const id = sf.elements.id.value.replace(/\D/g, ''), last4 = sf.elements.last4.value.replace(/\D/g, '');
      try {
        const r = await api(`/api/v1/applications/${id}?last4=${last4}`);
        const a = r.application;
        msg.className = 'msg ok';
        msg.innerHTML = `<b>${esc2(a.space_name)}</b> — ${esc2(a.status_label)}<br>${esc2(a.next)}${a.note ? `<br>안내: ${esc2(a.note)}` : ''}${a.space_url ? `<br><a href="${esc2(a.space_url)}">공개된 공간 보기</a>` : ''}`;
      } catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
    }
  });
  document.addEventListener('click', async e => {
    const c = e.target.closest('[data-copy]');
    if (!c) return;
    const v = c.dataset.copy;
    try { await navigator.clipboard.writeText(v); } catch { const t = document.createElement('textarea'); t.value = v; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch { } t.remove(); }
    const o = c.textContent; c.textContent = '복사했어요'; c.classList.add('on'); setTimeout(() => { c.textContent = o; c.classList.remove('on'); }, 1600);
  });
  /* WebMCP: 브라우저 안 AI 에이전트가 이 화면의 기능을 도구로 쓸 수 있게 알려 줍니다(지원 브라우저에서만) */
  try {
    const mc = (document.modelContext || navigator.modelContext);
    if (mc && typeof mc.registerTool === 'function') {
      const call = (url, init) => fetch(url, init).then(r => r.json());
      mc.registerTool({ name: 'search_partyrooms', title: '파티룸 찾기', description: '오늘의파티룸에서 지역·인원·예산으로 파티룸을 찾습니다.', inputSchema: { type: 'object', properties: { region: { type: 'string' }, people: { type: 'integer' }, max_price: { type: 'integer' }, q: { type: 'string' } } }, annotations: { readOnlyHint: true }, execute: (a = {}) => call('/api/v1/spaces?' + new URLSearchParams(Object.entries(a).filter(([, v]) => v != null && v !== '')).toString()) });
      mc.registerTool({ name: 'list_partyroom_deals', title: '오늘·내일 특가', description: '오늘 또는 내일 비어 있어 할인 중인 파티룸을 보여 줍니다.', inputSchema: { type: 'object', properties: { day: { type: 'string', enum: ['today', 'tomorrow', 'week'] }, region: { type: 'string' } } }, annotations: { readOnlyHint: true }, execute: (a = {}) => call('/api/v1/deals?' + new URLSearchParams(Object.entries(a).filter(([, v]) => v)).toString()) });
      mc.registerTool({ name: 'get_platform_info', title: '플랫폼 안내', description: '수수료, 입점·제휴·예약 절차, AI 연결 주소를 알려 줍니다.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true }, execute: () => call('/api/v1/platform') });
    }
  } catch { }
})();
