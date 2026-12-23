// 공간 상세: 사진 크게 보기, 고정 메뉴, 소개 펼치기, 후기 사진 올리기, 영상 재생
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const smooth = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
  let D = {}; try { D = JSON.parse($('#space-data').textContent); } catch { }

  /* ---- 사진 크게 보기 ---- */
  let dlg, all = [], list = [], at = 0, cat = null, pushed = false;
  const svg = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${d}"/></svg>`;
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  function build() {
    dlg = el(`<dialog class="pv" aria-label="사진 크게 보기"><div class="pv-top"><span class="pv-n" aria-live="polite"></span><div class="pv-cats"></div><button type="button" class="pv-x" aria-label="닫기">${svg('M6 6l12 12M18 6 6 18')}</button></div>
      <div class="pv-mid"><div class="pv-track" tabindex="-1"></div><button type="button" class="pv-nav l" aria-label="이전 사진">${svg('m15 5-7 7 7 7')}</button><button type="button" class="pv-nav r" aria-label="다음 사진">${svg('m9 5 7 7-7 7')}</button></div>
      <div class="pv-cap"></div><div class="pv-th"></div></dialog>`);
    document.body.appendChild(dlg);
    const track = $('.pv-track', dlg);
    let raf = 0;
    track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== at && list[i]) { at = i; paint(); } }); }, { passive: true });
    dlg.addEventListener('click', (e) => {
      if (e.target.closest('.pv-x')) return shut();
      if (e.target.closest('.pv-nav.l')) return go(at - 1);
      if (e.target.closest('.pv-nav.r')) return go(at + 1);
      const c = e.target.closest('[data-c]'); if (c) { fill(c.dataset.c === '*' ? null : c.dataset.c, 0); return; }
      const t = e.target.closest('[data-t]'); if (t) return go(Number(t.dataset.t));
      const im = e.target.closest('.pv-s img'); if (im) { const s = im.parentElement, r = im.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; const z = s.classList.toggle('z'); track.style.overflowX = z ? 'hidden' : ''; if (z) { s.scrollLeft = s.scrollWidth * fx - s.clientWidth / 2; s.scrollTop = s.scrollHeight * fy - s.clientHeight / 2; } return; }
      if (e.target.closest('.pv-s') && !$('.pv-s.z', dlg)) shut();
    });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); } });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
    addEventListener('popstate', () => { if (dlg.open) { pushed = false; hide(); } });
    addEventListener('resize', () => { if (dlg.open) go(at, 'auto'); });
  }
  function fill(c, i) {
    cat = c; list = c === null ? all : all.filter(p => p.c === c); at = Math.max(0, Math.min(i, list.length - 1));
    const track = $('.pv-track', dlg), th = $('.pv-th', dlg); track.style.overflowX = '';
    track.replaceChildren(...list.map((p, k) => { const d = document.createElement('div'); d.className = 'pv-s'; const im = new Image(); im.alt = p.t || `사진 ${k + 1}`; im.draggable = false; im.dataset.src = p.u; d.appendChild(im); return d; }));
    th.replaceChildren(...(list.length > 1 ? list.map((p, k) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.t = k; b.setAttribute('aria-label', p.t || `사진 ${k + 1}`); const im = new Image(); im.loading = 'lazy'; im.src = p.u; im.alt = ''; b.appendChild(im); return b; }) : []));
    const cats = (D.cats || []).filter(([k]) => all.some(p => p.c === k));
    $('.pv-cats', dlg).innerHTML = all.some(p => p.c) && cats.length > 1 ? `<button type="button" data-c="*" class="${c === null ? 'on' : ''}">전체</button>` + cats.map(([k, n]) => `<button type="button" data-c="${k}" class="${c === k ? 'on' : ''}">${n}</button>`).join('') : '';
    go(at, 'auto'); paint();
  }
  function go(i, how) {
    if (i < 0 || i >= list.length) return;
    const track = $('.pv-track', dlg); $$('.pv-s.z', dlg).forEach(s => s.classList.remove('z')); track.style.overflowX = '';
    at = i; paint(); track.scrollTo({ left: i * track.clientWidth, behavior: how || (Math.abs(i * track.clientWidth - track.scrollLeft) > track.clientWidth * 1.5 ? 'auto' : smooth()) });
  }
  function paint() {
    $$('.pv-s', dlg).forEach((s, k) => { const im = s.firstChild; if (Math.abs(k - at) <= 2 && im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; } if (k !== at) s.classList.remove('z'); });
    $('.pv-n', dlg).textContent = `${at + 1} / ${list.length}`; $('.pv-cap', dlg).textContent = list[at] ? list[at].t : '';
    $('.pv-nav.l', dlg).disabled = at === 0; $('.pv-nav.r', dlg).disabled = at === list.length - 1;
    $$('.pv-th button', dlg).forEach((b, k) => { b.classList.toggle('on', k === at); if (k === at) { const th = b.parentElement; th.scrollTo({ left: b.offsetLeft - th.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } });
  }
  function open(photos, i, c = null) {
    if (!dlg) build(); all = photos; if (!all.length) return;
    dlg.showModal(); document.documentElement.style.overflow = 'hidden';
    if (!pushed) { history.pushState({ pv: 1 }, ''); pushed = true; }
    fill(c, i);
  }
  function hide() { dlg.close(); document.documentElement.style.overflow = ''; }
  function shut() { hide(); if (pushed) { pushed = false; history.back(); } }
  const main = (D.photos || []).map(([u, c, t]) => ({ u, c, t }));
  document.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const o = e.target.closest('[data-pv-one]');
    if (o) { e.preventDefault(); const as = $$('[data-pv-one]', o.closest('[data-pv-set]')); open(as.map(a => ({ u: a.getAttribute('href'), c: '', t: '방문자가 올린 사진' })), as.indexOf(o)); return; }
    const b = e.target.closest('[data-pv]'); if (!b || !main.length) return;
    e.preventDefault(); const c = b.dataset.pvCat; if (c !== undefined) open(main, 0, c); else open(main, Number(b.dataset.pv) || 0);
  });
  $$('figure[data-fit] img').forEach(im => { const f = () => { if (im.naturalWidth) im.closest('figure').classList.toggle('pt', im.naturalWidth / im.naturalHeight < 1.1), im.closest('figure').style.setProperty('--r', (im.naturalWidth / im.naturalHeight).toFixed(2)); }; if (im.complete) f(); else im.addEventListener('load', f); });

  /* ---- 고정 메뉴 ---- */
  const hdr = $('.hdr'), nav = $('[data-sp-tabs]');
  const stick = () => document.documentElement.style.setProperty('--stick', (hdr ? hdr.offsetHeight : 0) + 'px');
  stick(); addEventListener('resize', stick);
  if (nav) {
    const links = $$('a', nav), secs = links.map(a => $(a.getAttribute('href')));
    const track = $('.wrap', nav); let lock = 0;
    const mark = (k) => links.forEach((a, i) => { const on = i === k; if (on && !a.classList.contains('on')) track.scrollTo({ left: a.offsetLeft - 60, behavior: 'smooth' }); a.classList.toggle('on', on); });
    const spy = () => { if (Date.now() < lock) return; const y = hdr.offsetHeight + 80; let k = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= y) k = i; }); mark(k); };
    addEventListener('scroll', spy, { passive: true }); spy();
    links.forEach((a, i) => a.addEventListener('click', (e) => { const s = secs[i]; if (!s) return; e.preventDefault(); lock = Date.now() + 900; mark(i); s.scrollIntoView({ behavior: smooth() }); history.replaceState(history.state, '', a.getAttribute('href')); }));
  }

  /* ---- 소개 더 보기 ---- */
  const more = $('[data-ds-more]'), ds = $('[data-ds]');
  if (more && ds) {
    if (ds.scrollHeight <= ds.clientHeight + 40) { ds.classList.remove('cut'); more.remove(); }
    else more.addEventListener('click', () => { const cut = ds.classList.toggle('cut'); more.textContent = cut ? '소개 더 보기' : '접기'; if (cut) $('#about').scrollIntoView({ block: 'start' }); });
  }

  /* ---- 영상 재생 ---- */
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-yt]'); if (!b) return; const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1&playsinline=1`; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.title = b.getAttribute('aria-label'); b.replaceWith(f); });

  /* ---- 후기 사진 ---- */
  const inp = $('[data-rv-files]');
  if (inp) {
    const form = inp.closest('form'), prev = $('[data-rv-prev]', form), msg = $('.msg', form); form._photos = [];
    const shrink = async (file) => {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.84)); return new File([blob], 'review.jpg', { type: 'image/jpeg' });
    };
    const draw = () => { prev.innerHTML = form._photos.map((u, i) => `<span><img src="${u}" alt=""><button type="button" data-rm="${i}" aria-label="사진 빼기">×</button></span>`).join(''); };
    inp.addEventListener('change', async () => {
      const files = [...inp.files].slice(0, 5 - form._photos.length); inp.value = ''; msg.textContent = '';
      if (!files.length) { msg.textContent = '사진은 5장까지 넣을 수 있어요.'; return; }
      const btn = $('button[type=submit]', form); btn.disabled = true;
      for (const f of files) {
        const t = document.createElement('span'); t.textContent = '올리는 중'; prev.appendChild(t);
        try { const fd = new FormData(); fd.append('file', await shrink(f)); const r = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'same-origin' }).then(x => x.json()); if (!r.ok) throw new Error(r.error); form._photos.push(r.url); draw(); }
        catch (e) { t.remove(); msg.textContent = /로그인/.test(e.message || '') ? '로그인하면 사진을 넣을 수 있어요.' : e.message && !/decode|bitmap/i.test(e.message) ? e.message : '이 사진은 열 수 없어요. JPG나 PNG로 다시 골라 주세요.'; }
      }
      btn.disabled = false;
    });
    prev.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { form._photos.splice(Number(b.dataset.rm), 1); draw(); } });
  }
})();
