/* 오늘의파티룸 관리자 */
(function () {
  'use strict';
  const app = document.getElementById('app');
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';
  const TYPE = { TODAY: '당일', TOMORROW: '전날', TIME: '타임딜', HOT: '핫딜', FLASH: '반짝', EVENT: '이벤트' };
  const STATUS = { draft: ['초안', ''], pending: ['검수 대기', 'info'], revision: ['보완 요청', 'warn'], approved: ['공개', 'ok'], rejected: ['반려', 'bad'], hidden: ['비공개', ''] };
  const SUB = { none: ['미결제', 'warn'], trial: ['체험', 'info'], active: ['구독', 'ok'], past_due: ['지연', 'bad'], cancelled: ['해지', ''] };
  const S = { admin: null, regions: null };
  const api = async (url, opt = {}) => {
    const res = await fetch(url, { credentials: 'same-origin', headers: opt.body ? { 'content-type': 'application/json' } : {}, method: opt.method || 'GET', body: opt.body ? JSON.stringify(opt.body) : undefined });
    let d = {}; try { d = await res.json(); } catch { }
    if (!res.ok || d.ok === false) throw new Error(d.error || '요청에 실패했어요.');
    return d;
  };
  const toast = m => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); };
  const pill = (map, k) => { const [t, c] = map[k] || [k, '']; return `<span class="pill ${c}">${t}</span>`; };
  const NAV = [['dash', '대시보드'], ['kpi', 'KPI'], ['review', '검수'], ['support', '1:1 문의'], ['group', '단체 문의'], ['spaces', '공간'], ['hosts', '호스트'], ['members', '회원'], ['community', '커뮤니티'], ['feedback', '리뷰·문의'], ['flags', '신고'], ['requests', '예약 신청'], ['intake', '입점·제휴·AI'], ['deals', '딜 모니터링'], ['reports', '고객센터 접수'], ['subs', '알림 구독'], ['regions', '지역'], ['themes', '테마'], ['articles', '가이드 글'], ['settings', '설정']];

  function shell(inner, cur) {
    app.innerHTML = `<header class="c-hdr"><div class="c-hdr-in"><a class="logo" href="#dash"><span class="logo-t">오늘의파티룸</span><span class="logo-dot"></span></a><span class="pill" style="background:var(--navy);color:#fff">관리자</span><div class="who">${S.admin ? `<span>${h(S.admin.name || S.admin.email)}</span><button type="button" data-act="logout">로그아웃</button>` : ''}<a href="/" target="_blank">사이트</a></div></div></header><div class="c-wrap">${S.admin ? `<nav class="a-nav">${NAV.map(([k, l]) => `<a href="#${k}" class="${k === cur ? 'on' : ''}">${l}</a>`).join('')}</nav>` : ''}${inner}</div>`;
  }
  async function route() {
    const [name, id] = (location.hash.replace(/^#/, '').split('?')[0] || 'dash').split('/');
    if (!S.admin) {
      let st;
      try { st = await api('/api/admin/setup'); }
      catch (e) { shell(`<div class="auth-box"><h1>연결 확인이 필요합니다</h1><p class="msg">${h(e.message)}</p><p class="muted">Cloudflare Pages → Settings → Bindings 에 D1 바인딩(변수명 DB)이 있는지, 추가 후 다시 배포했는지 확인하세요.</p></div>`); return; }
      if (st.needs_install) return renderInstall();
      if (st.needs_setup) return renderSetup();
      return renderLogin();
    }
    const views = { group, support, ticket, intake, dash, kpi, review, spaces, hosts, members, community, feedback, flags, requests, deals, reports, subs, regions, themes, articles, settings, space: spaceDetail, article: articleEdit };
    try { await (views[name] || dash)(id); } catch (e) { shell(`<div class="panel"><p class="msg">${h(e.message)}</p></div>`, name); }
  }
  window.addEventListener('hashchange', route);

  function renderInstall() {
    shell(`<div class="auth-box"><h1>DB 준비하기</h1><p class="muted">연결된 D1 데이터베이스에 오늘의파티룸 테이블과 기본 지역·테마·설정값을 만듭니다. 처음 한 번만 하면 됩니다.</p>
    <form class="form" data-form="install"><label class="inline"><input type="checkbox" name="seed" checked> 샘플 공간 3곳도 함께 넣기 <span class="mini">(화면 확인용, 나중에 설정 메뉴에서 한 번에 삭제 가능)</span></label><p class="msg"></p><button class="btn btn-p btn-lg" type="submit">DB 준비하기</button></form></div>`);
  }
  function renderSetup() {
    shell(`<div class="auth-box"><h1>최초 관리자 만들기</h1><p class="muted">아직 관리자가 없습니다. 첫 관리자 계정을 만드세요. 이 화면은 한 번만 나타납니다.</p><form class="form" data-form="setup"><label>이름<input name="name" value="관리자"></label><label>이메일<input name="email" type="email" required></label><label>비밀번호 (10자 이상)<input name="password" type="password" minlength="10" required></label><p class="msg"></p><button class="btn btn-p btn-lg" type="submit">만들고 로그인</button></form></div>`);
  }
  function renderLogin() {
    shell(`<div class="auth-box"><h1>관리자 로그인</h1><form class="form" data-form="login"><label>이메일<input name="email" type="email" required></label><label>비밀번호<input name="password" type="password" required></label><p class="msg"></p><button class="btn btn-p btn-lg" type="submit">로그인</button></form></div>`);
  }

  /* ---- 대시보드 ---- */
  async function dash() {
    const d = await api('/api/admin/dashboard');
    const live = d.spaces.filter(x => x.status === 'approved').reduce((a, x) => a + x.n, 0);
    const v = d.v2 || {};
    const vis = {}; for (const r of d.visits || []) (vis[r.day] = vis[r.day] || {})[r.metric] = r.n;
    const tv = vis[d.today] || {};
    const days = Object.keys(vis).sort();
    const bars = days.length ? (() => { const m = Math.max(1, ...days.map(k => vis[k].uv || 0)); return `<div class="bars">${days.map(k => `<i style="height:${Math.round((vis[k].uv || 0) / m * 100)}%" title="${k} 방문자 ${vis[k].uv || 0} · 페이지뷰 ${vis[k].pv || 0}"></i>`).join('')}</div>`; })() : '<p class="muted">아직 방문 기록이 없어요.</p>';
    const todo = [[d.support_new, '답변할 1:1 문의', '#support'], [d.group_open, '진행 중인 단체 문의', '#group'], [d.pending, '검수 대기 공간', '#review'], [d.resets, '비밀번호 재설정 요청', '#hosts'], [v.flags_open, '처리할 신고', '#flags'], [d.reports_open, '고객센터 접수', '#reports'], [v.req_new, '호스트 답변을 기다리는 예약 신청', '#requests'], [v.inq_open, '답변 없는 문의', '#feedback'], [v.apps_open, '확인할 입점 신청', '#intake'], [v.ptn_open, '새 제휴·협찬 제안', '#intake']].filter(x => x[0]);
    shell(`<div class="c-title"><h1>대시보드</h1><div class="right"><a class="btn btn-o" href="#kpi">KPI 자세히</a></div></div>
    <div class="kpis"><div class="kpi pt"><b>${(tv.uv || 0).toLocaleString()}</b><span>오늘 방문자</span></div><div class="kpi"><b>${(tv.pv || 0).toLocaleString()}</b><span>오늘 페이지뷰</span></div><div class="kpi"><b>${live}</b><span>공개 공간</span></div><div class="kpi"><b>${d.pending}</b><span>검수 대기 <a href="#review">›</a></span></div>
    <div class="kpi"><b>${(v.users || 0).toLocaleString()}</b><span>회원 (7일 신규 ${v.users7 || 0})</span></div><div class="kpi"><b>${d.hosts.n}</b><span>호스트 (30일 신규 ${d.hosts.new30 || 0})</span></div><div class="kpi"><b>${v.req7 || 0}</b><span>7일 예약 신청</span></div><div class="kpi"><b>${d.claims.n || 0}</b><span>30일 특가 코드 (사용 ${d.claims.used || 0})</span></div></div>
    <div class="split"><div class="panel"><h2>지금 처리할 일</h2>${todo.length ? `<div class="todos">${todo.map(([n, l, href]) => `<a class="todo" href="${href}"><b>${n}건</b><span>${l}</span></a>`).join('')}</div>` : '<p class="muted">밀린 일이 없어요.</p>'}</div>
    <div class="panel"><h2>최근 14일 방문자</h2>${bars}<p class="mini">30일 합계: 공간 조회 ${d.events.view_space || 0} · 특가 클릭 ${d.events.click_deal || 0} · 예약 채널 이동 ${d.events.click_channel || 0} · 빈방 알림 ${d.events.subscribe || 0}</p></div></div>
    <div class="panel"><h2>30일 딜 생성</h2><table class="stat-tbl"><thead><tr><th>유형</th><th>출처</th><th>상태</th><th>건수</th></tr></thead><tbody>${d.deals.map(x => `<tr><td>${TYPE[x.type] || x.type}</td><td>${x.origin}</td><td>${x.status}</td><td>${x.n}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">없음</td></tr>'}</tbody></table></div>`, 'dash');
  }

  /* ---- KPI ---- */
  const num = n => Number(n || 0).toLocaleString('ko-KR');
  const delta = (cur, prev) => { if (!prev) return cur ? '<em class="up">신규</em>' : '<em>-</em>'; const p = Math.round((cur - prev) / prev * 100); return `<em class="${p > 0 ? 'up' : p < 0 ? 'down' : ''}">${p > 0 ? '▲' : p < 0 ? '▼' : ''} ${Math.abs(p)}%</em>`; };
  function lineChart(dates, series) {
    // series: [{ name, color, data }]
    const W = 720, H = 220, L = 44, R = 12, T = 12, B = 26;
    const max = Math.max(1, ...series.flatMap(x => x.data));
    const step = Math.pow(10, Math.floor(Math.log10(max))); const top = Math.max(4, Math.ceil(max / step) * step);
    const x = i => L + (dates.length > 1 ? i * (W - L - R) / (dates.length - 1) : (W - L - R) / 2), y = v => T + (H - T - B) * (1 - v / top);
    const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${y(top * f)}" y2="${y(top * f)}" stroke="#E8E8EC"/><text x="${L - 6}" y="${y(top * f) + 4}" text-anchor="end" font-size="11" fill="#8A8F99">${num(Math.round(top * f))}</text>`).join('');
    const every = Math.max(1, Math.ceil(dates.length / 8));
    const xl = dates.map((d, i) => i % every === 0 || i === dates.length - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#8A8F99">${d.slice(5).replace('-', '/')}</text>` : '').join('');
    const lines = series.map(sr => `<polyline fill="none" stroke="${sr.color}" stroke-width="2" stroke-linejoin="round" points="${sr.data.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>${sr.data.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${dates.length > 40 ? 1.5 : 3}" fill="${sr.color}"><title>${dates[i]} ${sr.name} ${num(v)}</title></circle>`).join('')}`).join('');
    return `<div class="chart"><div class="lg">${series.map(sr => `<span><i style="background:${sr.color}"></i>${sr.name}</span>`).join('')}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${series.map(x => x.name).join(', ')} 일별 추이">${grid}${xl}${lines}</svg></div>`;
  }
  const hbar = (rows, label = r => r.k, total) => { const m = Math.max(1, ...rows.map(r => r.n)); const sum = total || rows.reduce((a, r) => a + r.n, 0) || 1; return rows.length ? `<div class="hbars">${rows.map(r => `<div><span title="${h(label(r))}">${h(label(r))}</span><i><b style="width:${Math.max(2, Math.round(r.n / m * 100))}%"></b></i><em>${num(r.n)} <small>${Math.round(r.n / sum * 100)}%</small></em></div>`).join('')}</div>` : '<p class="muted">기록이 없어요.</p>'; };
  async function kpi() {
    const u = new URLSearchParams(location.hash.split('?')[1] || ''); const days = Number(u.get('days')) || 30;
    const r = await api(`/api/admin/x/kpi?days=${days}`);
    const s = r.sum, b = r.before, t = r.totals || {};
    const card = (k, label, hint = '') => `<div class="kpi"><b>${num(s[k])}</b><span>${label} ${delta(s[k], b[k])}</span>${hint ? `<small>${hint}</small>` : ''}</div>`;
    const rate = (a, c) => c ? (a / c * 100).toFixed(1) + '%' : '-';
    const ser = k => r.series[k] || r.dates.map(() => 0);
    const funnel = [['방문자', s.uv], ['공간 조회', s.view_space], ['예약 채널 클릭 + 예약 신청 + 특가 코드', s.click_channel + s.request + s.claim], ['예약 신청', s.request]];
    const fm = Math.max(1, ...funnel.map(x => x[1]));
    const hours = Array.from({ length: 24 }, (_, i) => { const k = String(i).padStart(2, '0'); return { k, n: (r.hours.find(x => x.k === k) || {}).n || 0 }; });
    const hm = Math.max(1, ...hours.map(x => x.n));
    shell(`<div class="c-title"><h1>KPI</h1><span class="sub">${r.from} ~ ${r.to} · 증감은 바로 앞 ${days}일과 비교</span><div class="right">${[[1, '오늘'], [7, '7일'], [14, '14일'], [30, '30일'], [90, '90일']].map(([d, l]) => `<a class="btn ${d === days ? 'btn-p' : 'btn-o'}" href="#kpi?days=${d}">${l}</a>`).join('')}</div></div>
    <h2 class="k-h">방문</h2>
    <div class="kpis">${card('uv', '방문자', '하루 단위로 중복을 뺀 수')}${card('pv', '페이지뷰', `1인당 ${s.uv ? (s.pv / s.uv).toFixed(1) : '-'}쪽`)}${card('newv', '처음 온 방문자', `전체의 ${rate(s.newv, s.uv)}`)}${card('search', '검색·조건 찾기')}</div>
    <h2 class="k-h">예약으로 이어진 행동</h2>
    <div class="kpis">${card('view_space', '공간 조회')}${card('request', '예약 신청', `공간 조회 대비 ${rate(s.request, s.view_space)}`)}${card('click_channel', '예약 채널 클릭', `공간 조회 대비 ${rate(s.click_channel, s.view_space)}`)}${card('claim', '특가 코드 발급')}${card('inquiry', '문의')}${card('wish', '찜')}${card('click_deal', '특가 클릭')}${card('subscribe', '빈방 알림 신청')}</div>
    <h2 class="k-h">회원·커뮤니티</h2>
    <div class="kpis">${card('signup', '회원 가입', `방문자 대비 ${rate(s.signup, s.uv)}`)}${card('post', '게시글')}${card('comment', '댓글')}${card('review', '리뷰')}</div>
    <div class="panel"><h2>일별 방문 추이</h2>${lineChart(r.dates, [{ name: '방문자', color: '#FF5A1F', data: ser('uv') }, { name: '페이지뷰', color: '#1B2340', data: ser('pv') }])}</div>
    <div class="panel"><h2>일별 예약 행동</h2>${lineChart(r.dates, [{ name: '공간 조회', color: '#1B2340', data: ser('view_space') }, { name: '예약 채널 클릭', color: '#FF5A1F', data: ser('click_channel') }, { name: '예약 신청', color: '#0E9F6E', data: ser('request') }])}</div>
    <div class="split"><div class="panel"><h2>방문에서 예약 신청까지</h2><div class="funnel">${funnel.map(([l, n], i) => `<div><span>${l}</span><i><b style="width:${Math.max(2, Math.round(n / fm * 100))}%"></b></i><em>${num(n)}${i ? ` <small>${rate(n, funnel[0][1])}</small>` : ''}</em></div>`).join('')}</div><p class="mini">예약 신청 ${num(t.requests)}건 중 호스트가 답한 건 ${num(t.requests_replied)}건(${rate(t.requests_replied, t.requests)}), 답변 대기 ${num(t.requests_new)}건 · 누적 기준</p></div>
    <div class="panel"><h2>공간 등록 현황</h2>${hbar(Object.entries(r.pipeline).map(([k, n]) => ({ k: (STATUS[k] || [k])[0], n })))}<p class="mini">누적: 회원 ${num(t.users)}명 · 호스트 ${num(t.hosts)}명 · 게시글 ${num(t.posts)}개 · 리뷰 ${num(t.reviews)}개 · 기간 내 호스트 가입 ${num(s.host_signup)} · 검수 신청 ${num(s.space_submit)}</p></div></div>
    <div class="split"><div class="panel"><h2>어떤 화면을 많이 보나</h2>${hbar(r.page_types, x => r.page_type_label[x.k] || x.k)}</div>
    <div class="panel"><h2>어디서 들어오나</h2>${hbar(r.refs)}<p class="mini">방문자가 그날 처음 들어올 때의 유입 사이트 기준이에요.</p></div></div>
    <div class="split"><div class="panel"><h2>시간대별 페이지뷰</h2><div class="bars tall">${hours.map(x => `<i style="height:${Math.round(x.n / hm * 100)}%" title="${x.k}시 ${num(x.n)}"></i>`).join('')}</div><div class="bars-x"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>23시</span></div></div>
    <div class="panel"><h2>기기 · 예약 채널</h2>${hbar(r.devices)}<h3 class="k-h3">손님이 누른 예약 채널</h3>${hbar(r.channels, x => ({ link: '예약 링크', tel: '전화', kakao: '카카오톡', deal: '특가 전용 링크', web: '홈페이지' }[x.k] || x.k || '기타'))}</div></div>
    <div class="panel"><h2>많이 본 공간</h2><div class="tbl-wrap"><table class="stat-tbl"><thead><tr><th>공간</th><th>조회</th><th>예약 채널 클릭</th><th>예약 신청</th><th>클릭률</th></tr></thead><tbody>${r.top_spaces.map(x => `<tr><td><a href="#space/${x.id}">${h(x.name)}</a></td><td>${num(x.views)}</td><td>${num(x.clicks)}</td><td>${num(x.reqs)}</td><td>${rate(x.clicks, x.views)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">기록이 없어요.</td></tr>'}</tbody></table></div></div>
    <div class="split"><div class="panel"><h2>많이 본 주소</h2><table class="stat-tbl"><tbody>${r.paths.map(x => `<tr><td><a href="${h(x.k)}" target="_blank">${h(decodeURIComponent(x.k))}</a></td><td>${num(x.n)}</td></tr>`).join('') || '<tr><td class="muted">기록이 없어요.</td></tr>'}</tbody></table></div>
    <div class="panel"><h2>사이트 안 검색어</h2><table class="stat-tbl"><tbody>${r.searches.map(x => `<tr><td>${h(x.k)}</td><td>${num(x.n)}</td></tr>`).join('') || '<tr><td class="muted">아직 검색 기록이 없어요.</td></tr>'}</tbody></table><p class="mini">검색했는데 결과가 적은 지역·조건은 호스트를 모을 우선순위가 됩니다.</p></div></div>
    <p class="hint">방문 수치는 사이트 자체 집계입니다. 검색 로봇과 관리자·호스트센터 화면은 빼고 셉니다. 검색 유입 키워드는 네이버 서치어드바이저와 구글 서치 콘솔에서 확인하세요.</p>`, 'kpi');
  }

  /* ---- 회원 ---- */
  async function members() {
    const u = new URLSearchParams(location.hash.split('?')[1] || ''); const q = u.get('q') || '', page = Number(u.get('page')) || 1, sort = u.get('sort') || '';
    const r = await api(`/api/admin/x/members?q=${encodeURIComponent(q)}&page=${page}&sort=${sort}`);
    const PV = { local: '이메일', google: '구글', kakao: '카카오' };
    shell(`<div class="c-title"><h1>회원</h1><span class="sub">${num(r.total)}명</span></div>
    <form class="filters-row" data-form="members-filter"><input name="q" value="${h(q)}" placeholder="닉네임·이메일"><select name="sort"><option value="">최근 가입순</option><option value="exp" ${sort === 'exp' ? 'selected' : ''}>점수 높은 순</option></select><button class="btn btn-o" type="submit">찾기</button></form>
    <div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>회원</th><th>가입</th><th>등급·점수</th><th>활동</th><th>최근 로그인</th><th>상태</th><th></th></tr></thead><tbody>${r.members.map(m => `<tr><td>${m.id}</td><td><b>${h(m.avatar)} ${h(m.nickname)}</b>${m.host_id ? ' <span class="pill pt">호스트</span>' : ''}<br><span class="mini">${h(m.email || '-')}</span></td><td class="mini">${PV[m.provider] || m.provider}<br>${h((m.created_at || '').slice(0, 10))}</td><td>${m.level.icon} Lv.${m.level.lv} ${h(m.level.name)}<br><span class="mini">${num(m.exp)}점 · 연속 출석 ${m.streak}일</span></td><td class="mini">글 ${m.posts} · 댓글 ${m.comments} · 리뷰 ${m.reviews}</td><td class="mini">${h((m.last_login_at || '').slice(0, 10) || '-')}</td><td>${m.status === 'active' ? '<span class="pill ok">정상</span>' : '<span class="pill bad">정지</span>'}</td><td class="ops"><button class="btn btn-o" data-mem="points" data-id="${m.id}">점수</button><button class="btn btn-o" data-mem="${m.status === 'active' ? 'suspend' : 'activate'}" data-id="${m.id}">${m.status === 'active' ? '정지' : '정지 해제'}</button>${m.provider === 'local' ? `<button class="btn btn-o" data-mem="reset_password" data-id="${m.id}">임시 비밀번호</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">회원이 없어요.</td></tr>'}</tbody></table></div>${pagerA(`members?q=${encodeURIComponent(q)}&sort=${sort}`, r.page, r.pages)}`, 'members');
  }
  const pagerA = (base, page, pages) => pages > 1 ? `<div class="actions">${page > 1 ? `<a class="btn btn-o" href="#${base}&page=${page - 1}">‹ 이전</a>` : ''}<span class="mini">${page} / ${pages}</span>${page < pages ? `<a class="btn btn-o" href="#${base}&page=${page + 1}">다음 ›</a>` : ''}</div>` : '';

  /* ---- 커뮤니티 ---- */
  async function community() {
    const u = new URLSearchParams(location.hash.split('?')[1] || ''); const board = u.get('board') || '', st = u.get('status') || '', q = u.get('q') || '', page = Number(u.get('page')) || 1;
    const r = await api(`/api/admin/x/posts?board=${board}&status=${st}&q=${encodeURIComponent(q)}&page=${page}`);
    shell(`<div class="c-title"><h1>커뮤니티</h1><span class="sub">${num(r.total)}개</span><div class="right"><a class="btn btn-o" href="/community/write?board=notice" target="_blank">공지 쓰기</a></div></div>
    <form class="filters-row" data-form="community-filter"><select name="board"><option value="">전체 게시판</option>${Object.entries(r.boards).map(([k, v]) => `<option value="${k}" ${k === board ? 'selected' : ''}>${v}</option>`).join('')}</select><select name="status"><option value="">전체 상태</option><option value="ok" ${st === 'ok' ? 'selected' : ''}>공개</option><option value="hidden" ${st === 'hidden' ? 'selected' : ''}>가림</option><option value="deleted" ${st === 'deleted' ? 'selected' : ''}>삭제</option></select><input name="q" value="${h(q)}" placeholder="제목·내용·닉네임"><button class="btn btn-o" type="submit">찾기</button></form>
    <div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>글</th><th>작성</th><th>반응</th><th>상태</th><th></th></tr></thead><tbody>${r.posts.map(p => `<tr><td>${p.id}</td><td><span class="pill">${h(r.boards[p.board] || p.board)}</span> ${p.pinned ? '<span class="pill info">고정</span>' : ''}${p.best ? '<span class="pill pt">베스트</span>' : ''}${p.flags ? `<span class="pill bad">신고 ${p.flags}</span>` : ''}<br><a href="/community/post/${p.id}" target="_blank"><b>${h(p.title)}</b></a><br><span class="mini">${h(p.excerpt)}</span></td><td class="mini">${h(p.nickname)}<br>${h((p.created_at || '').slice(0, 16))}</td><td class="mini">조회 ${p.views}<br>공감 ${p.likes} · 댓글 ${p.comments_n}</td><td>${p.status === 'ok' ? '<span class="pill ok">공개</span>' : p.status === 'hidden' ? '<span class="pill warn">가림</span>' : '<span class="pill">삭제</span>'}</td><td class="ops">${p.status === 'ok' ? `<button class="btn btn-o" data-post="hide" data-id="${p.id}">가리기</button>` : p.status === 'hidden' ? `<button class="btn btn-o" data-post="show" data-id="${p.id}">다시 공개</button>` : ''}<button class="btn btn-o" data-post="${p.best ? 'unbest' : 'best'}" data-id="${p.id}">${p.best ? '베스트 해제' : '베스트'}</button><button class="btn btn-o" data-post="${p.pinned ? 'unpin' : 'pin'}" data-id="${p.id}">${p.pinned ? '고정 해제' : '고정'}</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">글이 없어요.</td></tr>'}</tbody></table></div>${pagerA(`community?board=${board}&status=${st}&q=${encodeURIComponent(q)}`, r.page, r.pages)}
    <p class="hint">베스트로 뽑으면 작성자에게 100점과 알림이 갑니다. 공지는 이 브라우저에서 회원 계정으로도 로그인한 상태일 때 쓸 수 있어요. 글쓴이는 그 회원 닉네임으로 표시됩니다.</p>`, 'community');
  }

  /* ---- 리뷰·문의 ---- */
  async function feedback() {
    const [rv, iq] = await Promise.all([api('/api/admin/x/reviews'), api('/api/admin/x/inquiries')]);
    shell(`<div class="c-title"><h1>리뷰·문의</h1></div>
    <div class="panel"><h2>리뷰 <span class="mini">최근 ${rv.reviews.length}개</span></h2><div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>공간</th><th>별점</th><th>내용</th><th>작성</th><th>상태</th><th></th></tr></thead><tbody>${rv.reviews.map(v => `<tr><td><a href="/space/${h(v.slug)}#reviews" target="_blank">${h(v.space_name)}</a></td><td>${'★'.repeat(v.rating || 0)}</td><td>${h(v.body)}${v.reply ? `<br><span class="mini">↳ 호스트: ${h(v.reply)}</span>` : ''}</td><td class="mini">${h(v.nickname || '-')}<br>${h((v.created_at || '').slice(0, 10))}</td><td>${v.status === 'visible' ? '<span class="pill ok">공개</span>' : '<span class="pill warn">가림</span>'}</td><td class="ops"><button class="btn btn-o" data-x="reviews" data-id="${v.id}" data-action="${v.status === 'visible' ? 'hide' : 'show'}">${v.status === 'visible' ? '가리기' : '다시 공개'}</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">리뷰가 없어요.</td></tr>'}</tbody></table></div></div>
    <div class="panel"><h2>문의 <span class="mini">최근 ${iq.inquiries.length}개</span></h2><div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>공간</th><th>문의</th><th>답변</th><th>작성</th><th>상태</th><th></th></tr></thead><tbody>${iq.inquiries.map(v => `<tr><td><a href="/space/${h(v.slug)}#qna" target="_blank">${h(v.space_name)}</a></td><td>${v.secret ? '<span class="pill">비공개</span> ' : ''}${h(v.body)}</td><td>${v.answer ? h(v.answer) : '<span class="pill warn">답변 대기</span>'}</td><td class="mini">${h(v.nickname)}<br>${h((v.created_at || '').slice(0, 10))}</td><td>${v.status === 'ok' ? '<span class="pill ok">공개</span>' : '<span class="pill warn">가림</span>'}</td><td class="ops"><button class="btn btn-o" data-x="inquiries" data-id="${v.id}" data-action="${v.status === 'ok' ? 'hide' : 'show'}">${v.status === 'ok' ? '가리기' : '다시 공개'}</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">문의가 없어요.</td></tr>'}</tbody></table></div></div>`, 'feedback');
  }

  /* ---- 신고 ---- */
  async function flags() {
    const u = new URLSearchParams(location.hash.split('?')[1] || ''); const st = u.get('status') || 'open';
    const r = await api(`/api/admin/x/flags?status=${st}`);
    const T = { post: '게시글', comment: '댓글', review: '리뷰', inquiry: '문의', space: '공간' };
    shell(`<div class="c-title"><h1>신고</h1><span class="sub">${r.flags.length}건</span><div class="right"><a class="btn ${st === 'open' ? 'btn-p' : 'btn-o'}" href="#flags">처리 전</a><a class="btn ${st === 'done' ? 'btn-p' : 'btn-o'}" href="#flags?status=done">처리됨</a></div></div>
    <div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>대상</th><th>내용</th><th>신고 사유</th><th>신고자</th><th></th></tr></thead><tbody>${r.flags.map(f => `<tr><td><span class="pill">${T[f.target_type] || f.target_type}</span></td><td>${f.link ? `<a href="${h(f.link)}" target="_blank">${h(f.target_text || '(지워진 대상)')}</a>` : h(f.target_text || '(지워진 대상)')}</td><td>${h(f.reason || '-')}</td><td class="mini">${h(f.reporter || '비회원')}<br>${h((f.created_at || '').slice(0, 16))}</td><td class="ops">${f.status === 'open' ? `${f.target_type !== 'space' ? `<button class="btn btn-p" data-x="flags" data-id="${f.id}" data-action="hide">가리고 닫기</button>` : `<a class="btn btn-o" href="#space/${f.target_id}">공간 보기</a>`}<button class="btn btn-o" data-x="flags" data-id="${f.id}" data-action="dismiss">문제없음</button>` : `<span class="pill">${f.status === 'done' ? '가림 처리' : '문제없음'}</span>`}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">신고가 없어요.</td></tr>'}</tbody></table></div>`, 'flags');
  }

  /* ---- 예약 신청 현황 ---- */
  async function requests() {
    const r = await api('/api/admin/x/requests');
    const ST = { new: ['답변 대기', 'warn'], accepted: ['가능 안내', 'ok'], declined: ['어려움 안내', ''], done: ['이용 완료', 'info'] };
    const bs = r.by_status; const total = Object.values(bs).reduce((a, b) => a + b, 0);
    const mins = m => m == null ? '-' : m < 60 ? `${m}분` : m < 1440 ? `${Math.round(m / 60)}시간` : `${Math.round(m / 1440)}일`;
    shell(`<div class="c-title"><h1>예약 신청</h1><span class="sub">누적 ${num(total)}건</span></div>
    <div class="kpis"><div class="kpi pt"><b>${num(bs.new)}</b><span>답변 대기</span></div><div class="kpi"><b>${num(bs.accepted)}</b><span>가능 안내</span></div><div class="kpi"><b>${num(bs.declined)}</b><span>어려움 안내</span></div><div class="kpi"><b>${num(bs.done)}</b><span>이용 완료</span></div></div>
    <div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>공간</th><th>희망 일시</th><th>인원</th><th>접수</th><th>상태</th><th>답변까지</th></tr></thead><tbody>${r.requests.map(q => `<tr><td>${q.id}</td><td><a href="/space/${h(q.slug)}" target="_blank"><b>${h(q.space_name)}</b></a><br><span class="mini">${h(q.host_name)}</span></td><td>${h(q.date)}<br><span class="mini">${h(q.slot_name || '')}</span></td><td>${q.people}명</td><td class="mini">${h((q.created_at || '').slice(0, 16))}</td><td>${pill(ST, q.status)}</td><td class="mini">${q.status === 'new' ? '-' : mins(q.reply_min)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">아직 예약 신청이 없어요.</td></tr>'}</tbody></table></div>
    <p class="hint">답변 대기가 오래 쌓인 공간은 호스트 메뉴에서 호스트센터를 열어 직접 확인하거나 연락해 주세요. 손님 연락처는 해당 호스트에게만 보입니다.</p>`, 'requests');
  }

  /* ---- 입점 신청·제휴 제안·AI 연결 ---- */
  async function intake(id) {
    const st = (location.hash.split('?')[1] || '').replace('status=', '') || 'open';
    const r = await api('/api/admin/x/intake?status=' + st);
    const AS = r.app_status, PS = r.partner_status;
    const opt = (map, cur) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v}</option>`).join('');
    const SRC = { web: '화면', mcp: 'AI(MCP)', agent: 'AI(API)', api: 'API' };
    const use = (m) => r.usage.filter(u => u.metric === m);
    const sum = (m) => use(m).reduce((a, u) => a + u.n, 0);
    const list = (m, n = 8) => use(m).slice(0, n).map(u => `<li><span>${h(u.k || '-')}</span><b>${num(u.n)}</b></li>`).join('') || '<li class="muted">아직 없어요</li>';
    const ca = r.counts.applications, cp = r.counts.partnerships;
    const app = a => `<div class="intake-card"><div><b>#${a.id} ${h(a.space_name)}</b> ${pill(Object.fromEntries(Object.entries(AS).map(([k, v]) => [k, [v, k === 'new' ? 'warn' : k === 'approved' ? 'ok' : k === 'rejected' ? 'bad' : 'info']])), a.status)} <span class="meta">${h(SRC[a.source] || a.source)}${a.agent ? ' · ' + h(a.agent) : ''} · ${h(a.created_at)}</span></div>
      <dl><dt>담당자</dt><dd>${h(a.contact_name)} · ${h(a.phone)} · ${h(a.email)}</dd><dt>주소·지역</dt><dd>${h(a.address || '-')} ${a.region_text ? '(' + h(a.region_text) + ')' : ''}</dd>
      <dt>인원·요금</dt><dd>${[a.capacity_std || a.capacity_max ? `${a.capacity_std || '?'}~${a.capacity_max || '?'}명` : '', a.price_from ? won(a.price_from) + '부터' : '', h(a.space_type || '')].filter(Boolean).join(' · ') || '-'}</dd>
      ${a.booking_url || a.place_url || a.sns_url ? `<dt>링크</dt><dd>${[a.booking_url, a.place_url, a.sns_url].filter(Boolean).map(u => `<a href="${h(u)}" target="_blank" rel="noopener">${h(u)}</a>`).join('<br>')}</dd>` : ''}
      ${a.amenities.length ? `<dt>시설</dt><dd>${h(a.amenities.join(', '))}</dd>` : ''}${a.photo_urls.length ? `<dt>사진</dt><dd>${a.photo_urls.length}장 ${a.photo_urls.slice(0, 3).map(u => `<a href="${h(u)}" target="_blank" rel="noopener">보기</a>`).join(' ')}</dd>` : ''}
      ${a.description ? `<dt>소개</dt><dd>${h(a.description)}</dd>` : ''}${a.wants.length ? `<dt>원하는 것</dt><dd>${h(a.wants.join(', '))}</dd>` : ''}${a.memo ? `<dt>메모</dt><dd>${h(a.memo)}</dd>` : ''}
      ${a.space_id ? `<dt>공간 초안</dt><dd><a href="#space/${a.space_id}">공간 #${a.space_id}</a> · 호스트 #${a.host_id}</dd>` : ''}</dl>
      <form class="form" data-intake-app="${a.id}"><div class="row"><label>상태<select name="status">${opt(AS, a.status)}</select></label><label>안내 메모(보완·반려 사유는 신청자에게 보여요)<input name="note" value="${h(a.admin_note || '')}" maxlength="500"></label></div>
      <div class="actions"><button class="btn btn-o" type="submit">상태 저장</button>${a.space_id ? `<button type="button" class="btn btn-o" data-intake-relink="${a.id}">시작 링크 다시 만들기</button>` : `<button type="button" class="btn btn-p" data-intake-convert="${a.id}">확인 완료 → 계정·공간 초안 만들기</button>`}</div><p class="msg"></p></form></div>`;
    const ptn = q => `<div class="intake-card"><div><b>#${q.id} [${h(r.partner_kinds[q.kind] || q.kind)}] ${h(q.title)}</b> ${pill(Object.fromEntries(Object.entries(PS).map(([k, v]) => [k, [v, k === 'new' ? 'warn' : k === 'replied' ? 'ok' : '']])), q.status)} <span class="meta">${h(SRC[q.source] || q.source)}${q.agent ? ' · ' + h(q.agent) : ''} · ${h(q.created_at)}</span></div>
      <dl><dt>보낸 곳</dt><dd>${h(q.org_name)} · ${h(q.contact_name)} · <a href="mailto:${h(q.email)}">${h(q.email)}</a>${q.phone ? ' · ' + h(q.phone) : ''}</dd><dt>내용</dt><dd style="white-space:pre-wrap">${h(q.message)}</dd>${q.budget || q.period ? `<dt>예산·기간</dt><dd>${h(q.budget || '-')} · ${h(q.period || '-')}</dd>` : ''}${q.url ? `<dt>참고</dt><dd><a href="${h(q.url)}" target="_blank" rel="noopener">${h(q.url)}</a></dd>` : ''}</dl>
      <form class="form" data-intake-ptn="${q.id}"><div class="row"><label>상태<select name="status">${opt(PS, q.status)}</select></label><label>메모<input name="note" value="${h(q.admin_note || '')}" maxlength="500"></label></div><div class="actions"><button class="btn btn-o" type="submit">저장</button><a class="btn btn-o" href="mailto:${h(q.email)}?subject=${encodeURIComponent('[오늘의파티룸] ' + q.title)}">메일로 회신</a></div><p class="msg"></p></form></div>`;
    shell(`<div class="c-title"><h1>입점 신청 · 제휴 제안 · AI 연결</h1><span class="sub">화면·AI 비서·API로 들어온 접수를 한곳에서</span></div>
    <div class="kpis"><div class="kpi pt"><b>${num((ca.new || 0) + (ca.reviewing || 0))}</b><span>확인할 입점 신청</span></div><div class="kpi"><b>${num(ca.approved)}</b><span>계정 발급 완료</span></div><div class="kpi${cp.new ? ' pt' : ''}"><b>${num(cp.new)}</b><span>새 제휴 제안</span></div><div class="kpi"><b>${num(sum('mcp_call') + sum('api_call'))}</b><span>AI·API 호출(30일)</span></div></div>
    <nav class="c-tabs">${[['open', '처리할 것'], ['all', '전체'], ['approved', '등록 완료'], ['rejected', '반려']].map(([k, l]) => `<a href="#intake?status=${k}" class="${k === st ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <div class="split"><div class="panel"><h2>입점 신청 <span class="mini">${r.applications.length}건</span></h2>${r.applications.map(app).join('') || '<p class="muted">해당하는 신청이 없어요.</p>'}</div>
    <div class="panel"><h2>제휴·협찬 제안 <span class="mini">${r.partnerships.length}건</span></h2>${r.partnerships.map(ptn).join('') || '<p class="muted">해당하는 제안이 없어요.</p>'}</div></div>
    <div class="panel"><h2>AI·에이전트 이용 현황 <span class="mini">최근 30일</span></h2>
      <div class="split"><div><h3>많이 쓴 MCP 도구</h3><ul class="rank-list">${list('mcp_call')}</ul><h3>연결한 AI 클라이언트</h3><ul class="rank-list">${list('mcp_client')}</ul></div>
      <div><h3>공개 API 호출</h3><ul class="rank-list">${list('api_call')}</ul><h3>발견 문서 조회</h3><ul class="rank-list">${list('discovery')}</ul><h3>호스트 AI 연결 키</h3><p>${num(r.keys.n)}개 · 호스트 ${num(r.keys.hosts)}명 · 누적 ${num(r.keys.calls || 0)}회</p></div></div>
      <p class="hint">MCP 주소 <code>${h(r.site)}/mcp</code> · <a href="/for-ai" target="_blank">AI 연결 안내 화면</a> · <a href="/.well-known/agent-card.json" target="_blank">에이전트 카드</a> · <a href="/openapi.json" target="_blank">OpenAPI</a></p></div>`, 'intake');
    const done = (f, m, ok = true) => { const el = $('.msg', f); el.innerHTML = m; el.className = 'msg' + (ok ? ' ok' : ''); };
    $$('[data-intake-app]').forEach(f => f.addEventListener('submit', async e => { e.preventDefault(); try { const d = await api('/api/admin/x/applications/' + f.dataset.intakeApp, { method: 'PUT', body: { status: f.status.value, note: f.note.value } }); toast(d.message); intake(); } catch (err) { done(f, h(err.message), false); } }));
    $$('[data-intake-ptn]').forEach(f => f.addEventListener('submit', async e => { e.preventDefault(); try { const d = await api('/api/admin/x/partnerships/' + f.dataset.intakePtn, { method: 'PUT', body: { status: f.status.value, note: f.note.value } }); toast(d.message); intake(); } catch (err) { done(f, h(err.message), false); } }));
    const linkOut = (f, d) => done(f, `${h(d.message)}${d.start_url ? `<div class="code-box"><code>${h(d.start_url)}</code><button type="button" class="code-copy" data-cp="${h(d.start_url)}">복사</button></div>` : ''}`);
    $$('[data-intake-convert]').forEach(b => b.addEventListener('click', async () => { const f = b.closest('form'); if (!confirm('호스트 계정과 공간 초안(비공개)을 만들까요?')) return; b.disabled = true; try { const d = await api('/api/admin/x/applications/' + b.dataset.intakeConvert, { method: 'PUT', body: { action: 'convert' } }); linkOut(f, d); b.remove(); } catch (err) { done(f, h(err.message), false); b.disabled = false; } }));
    $$('[data-intake-relink]').forEach(b => b.addEventListener('click', async () => { const f = b.closest('form'); try { const d = await api('/api/admin/x/applications/' + b.dataset.intakeRelink, { method: 'PUT', body: { action: 'relink' } }); linkOut(f, d); } catch (err) { done(f, h(err.message), false); } }));
  }
  document.addEventListener('click', async e => { const c = e.target.closest('[data-cp]'); if (!c) return; try { await navigator.clipboard.writeText(c.dataset.cp); c.textContent = '복사했어요'; } catch { } });

  /* ---- 검수 ---- */
  async function review() {
    const r = await api('/api/admin/spaces?status=pending');
    shell(`<div class="c-title"><h1>검수 대기</h1><span class="sub">${r.spaces.length}건</span></div>${table(r.spaces)}`, 'review');
  }
  function table(rows) {
    return `<div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>공간</th><th>호스트</th><th>지역</th><th>상태</th><th>사진/슬롯</th><th>수정</th><th></th></tr></thead><tbody>${rows.map(s => `<tr><td>${s.id}</td><td><b>${h(s.name)}</b>${s.venue_type && s.venue_type !== 'partyroom' ? ` <span class="pill info">${VT[s.venue_type]}</span>` : ''}<br><span class="mini">${h(s.review_note || '')}</span></td><td>${h(s.host_name)}<br><span class="mini">${h(s.host_email)} ${h(s.host_phone)}</span></td><td>${h(s.region_name || '-')}</td><td>${pill(STATUS, s.status)}</td><td>${s.photo_n}장 / ${s.slot_n}개</td><td class="mini">${h((s.updated_at || '').slice(0, 10))}</td><td class="ops"><a class="btn btn-o" href="#space/${s.id}">열기</a></td></tr>`).join('') || '<tr><td colspan="8" class="muted">없음</td></tr>'}</tbody></table></div>`;
  }
  async function spaces() {
    const u = new URLSearchParams(location.hash.split('?')[1] || '');
    const status = u.get('status') || '', q = u.get('q') || '';
    const r = await api(`/api/admin/spaces?status=${status}&q=${encodeURIComponent(q)}`);
    shell(`<div class="c-title"><h1>공간</h1><span class="sub">${r.spaces.length}건</span></div><form class="form" data-form="spaces-filter" style="margin-bottom:10px"><div class="row3"><select name="status"><option value="">전체 상태</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === status ? 'selected' : ''}>${v[0]}</option>`).join('')}</select><input name="q" value="${h(q)}" placeholder="공간·호스트·이메일 검색"><button class="btn btn-o" type="submit">검색</button></div></form>${table(r.spaces)}`, 'spaces');
  }
  async function spaceDetail(id) {
    const r = await api(`/api/admin/spaces/${id}`); const s = r.space;
    shell(`<div class="c-title"><a class="btn btn-o" href="#review" style="height:34px;padding:0 10px">‹</a><h1>${h(s.name)}</h1>${pill(STATUS, s.status)}<div class="right"><a class="btn btn-o" href="/space/${h(s.slug)}" target="_blank">페이지 보기</a></div></div>
    <div class="split"><div>
      <div class="panel"><h2>자동 검사</h2>${r.issues.length ? `<div class="issues"><ul>${r.issues.map(i => `<li>${h(i)}</li>`).join('')}</ul></div>` : '<div class="issues ok">필수 항목 충족</div>'}${r.duplicates.length ? `<div class="issues">같은 주소의 공간: ${r.duplicates.map(d => `#${d.id} ${h(d.name)}(${d.status})`).join(', ')}</div>` : ''}</div>
      <div class="panel"><h2>판정</h2><form class="form" data-form="judge"><label>메모(호스트에게 표시)<textarea name="note" rows="3" placeholder="보완 요청 사유를 구체적으로. 승인하면 바로 공개되고 검색엔진에 새 주소를 알립니다.">${h(s.review_note || '')}</textarea></label><div class="actions"><button class="btn btn-p" data-judge="approve">승인(공개)</button><button class="btn btn-o" data-judge="revision">보완 요청</button><button class="btn btn-o" data-judge="reject">반려</button>${s.status === 'approved' ? '<button class="btn btn-o" data-judge="hide">비공개</button>' : ''}${s.status === 'hidden' ? '<button class="btn btn-o" data-judge="unhide">공개 복구</button>' : ''}</div></form></div>
      <div class="panel"><h2>정가 변경 이력</h2>${r.price_history.length ? `<table class="stat-tbl">${r.price_history.map(p => `<tr><td>${h(p.changed_at.slice(0, 10))}</td><td>${h(p.slot_name)}</td><td>${won(p.old_weekday)}/${won(p.old_weekend)} → <b>${won(p.new_weekday)}/${won(p.new_weekend)}</b></td></tr>`).join('')}</table>` : '<p class="muted">없음</p>'}</div>
    </div><div>
      ${s.dining ? `<div class="panel"><h2>${VT[s.venue_type]} · 단체 정보</h2><table class="kv"><tbody>${[['음식', s.group.cuisine], ['단체 메뉴', s.group.courses.map(c => `${c.name} ${won(c.price)}`).join(', ')], ['1인 예산', s.group.per_person ? won(s.group.per_person) : ''], ['최소 주문', s.group.min_spend ? won(s.group.min_spend) : ''], ['인원', `${s.group.min_people || '-'}~${s.capacity_max}명`], ['영업시간', [s.group.hours, s.group.closed].filter(Boolean).join(' / ')], ['룸·대관', [s.group.rooms, s.group.private_text].filter(Boolean).join(' / ')]].filter(x => x[1]).map(([k, v]) => `<tr><th>${k}</th><td>${h(v)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="panel"><h2>호스트</h2><p>${h(s.host_name)} · ${h(s.host_email)} · ${h(s.host_phone)}<br><span class="mini">사업자 ${h(s.biz_no || '-')} · 대표 ${h(s.representative || '-')}</span></p></div>
      <div class="panel"><h2>사진 ${s.photos.length}장</h2><div class="photo-grid">${s.photos.map(p => `<div class="photo"><img src="${h(p)}" alt=""></div>`).join('')}</div></div>
      <div class="panel"><h2>정보</h2><p><b>${h(s.intro)}</b></p><p class="mini">${h(s.address)} ${h(s.address_detail)} · ${s.capacity_std}~${s.capacity_max}명 · ${h(s.floor_info)} · 주차 ${h(s.parking)}</p><p style="white-space:pre-wrap;font-size:13px">${h(s.description)}</p><p class="mini">규칙: ${h(s.rules)}<br>환불: ${h(s.refund_policy)}</p><p class="mini">채널: ${h(s.booking_type)} · ${h(s.booking_url)} · ${h(s.booking_tel)} · ${h(s.booking_kakao)} · 딜링크 ${h(s.deal_link)}</p>
      <table class="stat-tbl">${s.slots.map(sl => `<tr><td>${h(sl.name)}</td><td>${h(sl.start_time)}~${h(sl.end_time)}</td><td>월~목 ${won(sl.price_weekday)}${sl.price_fri ? ` · 금 ${won(sl.price_fri)}` : ''} · 토 ${won(sl.price_weekend)}${sl.price_sun ? ` · 일 ${won(sl.price_sun)}` : ''}</td><td>${sl.base_people}명</td></tr>`).join('')}</table></div>
    </div></div>`, 'review');
    $$('[data-judge]').forEach(b => b.addEventListener('click', async e => { e.preventDefault(); const note = $('[data-form=judge] [name=note]').value; try { await api(`/api/admin/spaces/${id}`, { method: 'PUT', body: { action: b.dataset.judge, note } }); toast('처리했어요.'); spaceDetail(id); } catch (err) { toast(err.message); } }));
    $$('[data-extend]').forEach(b => b.addEventListener('click', async () => { try { await api(`/api/admin/spaces/${id}`, { method: 'PUT', body: { action: 'extend', months: b.dataset.extend } }); toast('활성화했어요.'); spaceDetail(id); } catch (err) { toast(err.message); } }));
  }
  async function hosts() {
    const r = await api('/api/admin/hosts');
    shell(`<div class="c-title"><h1>호스트</h1><span class="sub">${r.hosts.length}명</span></div><div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>상호</th><th>연락처</th><th>사업자</th><th>공간</th><th>가입</th><th>상태</th><th></th></tr></thead><tbody>${r.hosts.map(x => `<tr><td>${x.id}</td><td><b>${h(x.name)}</b></td><td>${h(x.email)}<br>${h(x.phone)}</td><td>${h(x.biz_no || '-')}</td><td>${x.space_n} (공개 ${x.live_n})</td><td class="mini">${h((x.created_at || '').slice(0, 10))}</td><td>${x.status === 'active' ? '<span class="pill ok">정상</span>' : '<span class="pill bad">정지</span>'}${x.reset_requested_at ? `<br><span class="pill warn">비밀번호 재설정 요청</span><br><span class="mini">${h(x.reset_requested_at.slice(0, 16))}</span>` : ''}</td><td class="ops"><button class="btn ${x.reset_requested_at ? 'btn-p' : 'btn-o'}" data-host-reset="${x.id}">재설정 링크</button>${x.status === 'active' ? `<button class="btn btn-p" data-host-open="${x.id}">호스트센터 열기</button>` : ''}<button class="btn btn-o" data-host-cred="${x.id}" data-email="${h(x.email)}">로그인 정보</button>${x.status === 'active' ? `<button class="btn btn-o" data-host="suspend" data-id="${x.id}">정지</button>` : `<button class="btn btn-o" data-host="activate" data-id="${x.id}">해제</button>`}${/\.local$/.test(x.email) ? '<br><span class="mini">운영 계정 · 로그인 정보를 정하면 이메일로도 들어갈 수 있어요</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`, 'hosts');
  }
  async function deals() {
    const r = await api('/api/admin/deals');
    shell(`<div class="c-title"><h1>딜 모니터링</h1><span class="sub">진행·예정 ${r.deals.length}건</span></div><div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>공간</th><th>유형</th><th>할인</th><th>대상</th><th>기간</th><th>수량</th><th>플래그</th><th></th></tr></thead><tbody>${r.deals.map(d => `<tr><td>${d.id}</td><td><a href="#space/${d.space_id}"><b>${h(d.space_name)}</b></a><br><span class="mini">${h(d.host_name)}</span></td><td><span class="badge b-${d.type.toLowerCase()}">${TYPE[d.type]}</span> ${d.origin === 'AUTO' ? '<span class="pill pt">자동</span>' : ''}</td><td>${d.type === 'EVENT' ? h(d.benefit_text) : d.discount_mode === 'RATE' ? d.discount_value + '%' : won(d.discount_value)}</td><td class="mini">${d.targets.length}개</td><td class="mini">${h(d.starts_at.replace('T', ' '))}<br>~${h(d.ends_at.replace('T', ' '))}</td><td>${d.quantity != null ? `${d.claimed}/${d.quantity}` : d.claimed}</td><td>${d.flags.map(f => `<span class="flag">${h(f)}</span>`).join('') || '-'}</td><td class="ops"><a class="btn btn-o" href="/space/${h(d.slug)}/deal/${d.id}" target="_blank">보기</a><button class="btn btn-o" data-dealstop="${d.id}">중지</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">없음</td></tr>'}</tbody></table></div>`, 'deals');
  }
  async function reports() {
    const u = new URLSearchParams(location.hash.split('?')[1] || ''); const st = u.get('status') || 'open';
    const r = await api(`/api/admin/reports?status=${st}`);
    const KIND = { deal_unfulfilled: '딜 미이행', content: '콘텐츠', inquiry: '문의', other: '기타' };
    shell(`<div class="c-title"><h1>신고·문의</h1><div class="right"><a class="btn btn-o" href="#reports?status=open">미처리</a><a class="btn btn-o" href="#reports?status=resolved">처리됨</a><a class="btn btn-o" href="#reports?status=all">전체</a></div></div>${r.reports.map(x => `<div class="panel"><p><span class="pill ${x.status === 'open' ? 'warn' : 'ok'}">${x.status === 'open' ? '미처리' : '처리됨'}</span> <b>${KIND[x.kind] || x.kind}</b> <span class="mini">#${x.id} · ${h(x.created_at)} · ${h(x.contact)}${x.target_type === 'space' ? ` · <a href="#space/${x.target_id}">공간 #${x.target_id}</a>` : ''}</span></p><p style="white-space:pre-wrap;font-size:14px">${h(x.content)}</p><form class="form" data-form="report" data-id="${x.id}"><div class="row"><input name="admin_note" value="${h(x.admin_note || '')}" placeholder="처리 메모"><div class="actions"><button class="btn btn-o" name="status" value="${x.status === 'open' ? 'resolved' : 'open'}">${x.status === 'open' ? '처리 완료' : '다시 열기'}</button></div></div></form></div>`).join('') || '<div class="panel"><p class="muted">없음</p></div>'}`, 'reports');
  }
  async function subs() {
    const r = await api('/api/admin/subs');
    shell(`<div class="c-title"><h1>알림 구독</h1><span class="sub">${r.subs.length}명 · 알림 발송(카카오·이메일) 연동 전까지는 이 목록으로 수동 안내</span></div><div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>연락처</th><th>채널</th><th>지역</th><th>요일</th><th>인원</th><th>유형</th><th>등록</th></tr></thead><tbody>${r.subs.map(x => `<tr><td>${x.id}</td><td>${h(x.contact)}</td><td>${h(x.channel)}</td><td class="mini">${h(x.regions_json)}</td><td class="mini">${h(x.days_json)}</td><td>${x.size || '-'}</td><td class="mini">${h(x.types_json)}</td><td class="mini">${h((x.created_at || '').slice(0, 10))}</td></tr>`).join('')}</tbody></table></div>`, 'subs');
  }
  async function regions() {
    const r = await api('/api/admin/regions'); S.regions = r.regions;
    const name = id => (r.regions.find(x => x.id === id) || {}).name || '';
    shell(`<div class="c-title"><h1>지역</h1><span class="sub">시 › 구 › 상권. 상권 설명·FAQ는 검색 노출용 허브 페이지에 들어갑니다</span></div>
    <div class="panel"><h2>추가</h2><form class="form" data-form="region-add"><div class="row3"><label>레벨<select name="level"><option value="area">상권</option><option value="gu">구/시</option><option value="si">시/도</option></select></label><label>상위<select name="parent_id"><option value="">(없음)</option>${r.regions.filter(x => x.level !== 'area').map(x => `<option value="${x.id}">${x.level === 'si' ? '' : name(x.parent_id) + ' › '}${h(x.name)}</option>`).join('')}</select></label><label>이름<input name="name" required placeholder="예: 성수"></label></div><div class="row"><label>슬러그(영문)<input name="slug" placeholder="seongsu"></label><label>&nbsp;<button class="btn btn-p" type="submit">추가</button></label></div></form></div>
    <div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>경로</th><th>슬러그</th><th>설명</th><th>색인</th><th></th></tr></thead><tbody>${r.regions.filter(x => x.level === 'area').map(x => `<tr><td>${x.id}</td><td>${h(name(x.parent_id))} › <b>${h(x.name)}</b></td><td class="mini">${h(x.slug)}</td><td class="mini">${h((x.description || '').slice(0, 60))}</td><td>${x.indexable ? '예' : '아니오'}</td><td class="ops"><button class="btn btn-o" data-region-edit="${x.id}">편집</button></td></tr>`).join('')}</tbody></table></div><div id="region-editor"></div>`, 'regions');
  }
  function regionEditor(id) {
    const x = S.regions.find(r => r.id === id); if (!x) return;
    const faq = JSON.parse(x.faq_json || '[]');
    $('#region-editor').innerHTML = `<div class="panel"><h2>${h(x.name)} 편집</h2><form class="form" data-form="region-edit" data-id="${x.id}"><div class="row3"><label>이름<input name="name" value="${h(x.name)}"></label><label>정렬<input name="sort" type="number" value="${x.sort}"></label><label class="inline" style="align-self:end"><input type="checkbox" name="indexable" ${x.indexable ? 'checked' : ''}> 검색 색인 허용</label></div><label>상권 설명 (허브 페이지 상단, 150~300자 권장)<textarea name="description" rows="4">${h(x.description || '')}</textarea></label><label>FAQ (한 줄에 "질문 | 답변")<textarea name="faq" rows="5" placeholder="홍대 파티룸은 몇 명까지 되나요? | 등록된 공간 기준 4~20명입니다.">${faq.map(f => `${f.q} | ${f.a}`).join('\n')}</textarea></label><p class="msg"></p><div class="actions"><button class="btn btn-p" type="submit">저장</button></div></form></div>`;
    $('#region-editor').scrollIntoView({ behavior: 'smooth' });
  }
  async function themes() {
    const r = await api('/api/admin/themes');
    shell(`<div class="c-title"><h1>테마</h1></div><div class="panel"><form class="form" data-form="theme-add"><div class="row3"><input name="name" placeholder="이름" required><input name="icon" placeholder="아이콘(이모지)"><input name="slug" placeholder="slug(영문)"></div><div class="row"><input name="description" placeholder="설명"><button class="btn btn-p" type="submit">추가</button></div></form></div><div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>아이콘</th><th>이름</th><th>슬러그</th><th>설명</th><th>정렬</th><th></th></tr></thead><tbody>${r.themes.map(t => `<tr><form data-form="theme-edit" data-id="${t.id}"><td>${t.id}</td><td><input name="icon" value="${h(t.icon)}" style="width:50px"></td><td><input name="name" value="${h(t.name)}"></td><td class="mini">${h(t.slug)}</td><td><input name="description" value="${h(t.description)}"></td><td><input name="sort" type="number" value="${t.sort}" style="width:60px"></td><td class="ops"><button class="btn btn-o" type="submit">저장</button></td></form></tr>`).join('')}</tbody></table></div>`, 'themes');
  }
  async function articles() {
    const r = await api('/api/admin/articles');
    shell(`<div class="c-title"><h1>가이드 글</h1><div class="right"><a class="btn btn-p" href="#article/new">+ 새 글</a></div></div><div class="tbl-wrap"><table class="a-tbl"><thead><tr><th>ID</th><th>제목</th><th>분류</th><th>공개</th><th>수정</th><th></th></tr></thead><tbody>${r.articles.map(a => `<tr><td>${a.id}</td><td><b>${h(a.title)}</b><br><span class="mini">/magazine/${h(a.slug)}</span></td><td>${h(a.category)}</td><td>${a.published ? '<span class="pill ok">공개</span>' : '<span class="pill">비공개</span>'}</td><td class="mini">${h((a.updated_at || '').slice(0, 10))}</td><td class="ops"><a class="btn btn-o" href="#article/${a.id}">편집</a></td></tr>`).join('') || '<tr><td colspan="6" class="muted">없음</td></tr>'}</tbody></table></div>`, 'articles');
  }
  async function articleEdit(id) {
    const a = id === 'new' ? { title: '', summary: '', body: '', category: 'guide', region_id: '', published: 0 } : (await api(`/api/admin/articles/${id}`)).article;
    if (!S.regions) S.regions = (await api('/api/admin/regions')).regions;
    shell(`<div class="c-title"><a class="btn btn-o" href="#articles" style="height:34px;padding:0 10px">‹</a><h1>${id === 'new' ? '새 글' : '글 편집'}</h1></div><div class="panel"><form class="form" data-form="article" data-id="${id}"><div class="row"><label>제목<input name="title" value="${h(a.title)}" required></label><label>영문 주소(slug)<input name="slug" value="${h(a.slug || '')}" placeholder="hongdae-partyroom-guide" ${id !== 'new' ? 'readonly' : ''}></label></div><div class="row3"><label>분류<select name="category">${['guide', 'tip', 'region', 'host', 'report', 'season', 'party'].map(c => `<option value="${c}" ${a.category === c ? 'selected' : ''}>${{ guide: '가이드', tip: '이용 팁', region: '지역', host: '호스트 이야기', report: '시세 리포트', season: '시즌', party: '파티 준비' }[c]}</option>`).join('')}</select></label><label>연결 상권<select name="region_id"><option value="">없음</option>${S.regions.filter(r => r.level === 'area').map(r => `<option value="${r.id}" ${a.region_id === r.id ? 'selected' : ''}>${h(r.name)}</option>`).join('')}</select></label><label class="inline" style="align-self:end"><input type="checkbox" name="published" ${a.published ? 'checked' : ''}> 공개</label></div><label>요약(검색 설명, 80~120자)<input name="summary" value="${h(a.summary)}" maxlength="300"></label><label>본문 (빈 줄로 단락, "## 소제목", "- 목록", [링크 텍스트](/주소))<textarea name="body" rows="18">${h(a.body)}</textarea></label><label>자주 묻는 질문 (검색·AI 답변에 쓰이는 Q&A, "Q. 질문" 다음 줄에 "A. 답")<textarea name="faq_text" rows="8" placeholder="Q. 당일에도 파티룸 예약이 되나요?&#10;A. 비어 있는 시간대가 있으면 가능해요.">${h((() => { try { return JSON.parse(a.faq_json || '[]').map(f => `Q. ${f.q}\nA. ${f.a}`).join('\n\n'); } catch { return ''; } })())}</textarea></label><p class="hint">소제목은 사람들이 실제로 묻는 질문 형태로 쓰고, 첫 문장에서 바로 답하세요. 숫자에는 기준일을 적습니다.</p><p class="msg"></p><div class="actions"><button class="btn btn-p" type="submit">저장</button>${id !== 'new' ? `<button type="button" class="btn btn-o" data-article-del="${id}">삭제</button>` : ''}</div></form></div>`, 'articles');
  }
  async function settings() {
    const [r, it] = await Promise.all([api('/api/admin/settings'), api('/api/admin/x/integrations').catch(() => null)]); const s = r.settings;
    const F = (k, l, hint = '') => `<label>${l}<input name="${k}" value="${h(s[k] || '')}">${hint ? `<span class="mini">${hint}</span>` : ''}</label>`;
    const ok = v => v ? '<span class="pill ok">연결됨</span>' : '<span class="pill warn">키 없음</span>';
    shell(`<div class="c-title"><h1>설정</h1></div><div class="panel"><form class="form" data-form="settings">
      <h2>사이트</h2><div class="row">${F('site_name', '사이트 이름')}${F('site_tagline', '한 줄 슬로건')}</div><div class="row">${F('company_name', '회사명')}${F('contact_email', '문의 이메일')}</div>${F('company_info', '사업자 정보(푸터) · 예: 사업자등록번호 123-45-67890 | 대표 ○○○ | 주소 | 통신판매업 신고번호')}<div class="row">${F('privacy_officer', '개인정보 보호책임자 · 예: 홍길동 대표 / privacy@도메인')}${F('policy_date', '약관·개인정보처리방침 시행일 · 예: 2027-01-01')}</div>${F('contact_kakao', '카카오톡 채널 링크')}
      <h2>도메인·검색 등록</h2><div class="row">${F('primary_host', '대표 도메인', '예: partyroom.life — 이 주소로 처음 접속되는 순간부터 다른 주소(pages.dev 등)는 자동으로 여기로 넘깁니다.')}<label>대표 도메인으로 넘기기<select name="domain_live"><option value="1" ${s.domain_live === '1' ? 'selected' : ''}>켜짐 (다른 주소 → 대표 도메인)</option><option value="" ${s.domain_live === '1' ? '' : 'selected'}>꺼짐 (도메인 연결 전)</option></select><span class="mini">도메인에 문제가 생기면 잠시 꺼 두세요.</span></label></div>
      <div class="row3">${F('verify_naver', '네이버 서치어드바이저 확인 코드', 'HTML 태그의 content 값만')}${F('verify_google', '구글 서치 콘솔 확인 코드', 'HTML 태그의 content 값만')}${F('verify_bing', '빙 웹마스터 확인 코드', 'msvalidate.01 태그의 content 값만')}${F('verify_daum', '다음 웹마스터도구 robots.txt 줄', '예: #DaumWebMasterTool:... 한 줄 그대로')}${F('ga4_id', '구글 애널리틱스 측정 ID', 'G-로 시작 (선택)')}</div>
      <h2>첫 화면 배너</h2>${F('hero_spaces', '배너에 쓸 공간과 사진 번호', '쉼표로 구분, 최대 5개. 예: sinchon-restel#1, sinchon-urbanholy#3 (#숫자는 공간 사진 순서, 생략하면 1번). 비워 두면 최근 공간 사진을 씁니다.')}
      <h2>호스트</h2><div class="row">${F('host_fee_text', '요금 안내 문구')}${F('index_min_spaces', '지역 화면을 검색에 올릴 최소 공간 수')}</div>
      <h2>특가</h2><div class="row">${F('deal_cutoff_minutes', '특가 종료 여유(이용 시작 N분 전)')}</div>
      <label>공휴일 (JSON 배열)<textarea name="holidays" rows="3" class="code">${h(s.holidays || '[]')}</textarea></label>
      <label>편의시설 목록 (JSON 배열)<textarea name="amenities" rows="3" class="code">${h(s.amenities || '[]')}</textarea></label>
      <label>함께하는 사이트(푸터, JSON: [{"name":"...","url":"..."}])<textarea name="footer_links" rows="3" class="code">${h(s.footer_links || '[]')}</textarea></label>
      <p class="msg"></p><div class="actions"><button class="btn btn-p" type="submit">저장</button></div></form></div>
      ${it ? `<div class="panel"><h2>연동 상태</h2><table class="stat-tbl"><tbody>
        <tr><td>대표 도메인</td><td>${h(it.primary_host || '-')} ${it.domain_live ? '<span class="pill ok">연결됨</span>' : '<span class="pill warn">아직 이 주소로 접속된 적 없음</span>'}</td></tr>
        <tr><td>구글 로그인</td><td>${ok(it.google)} <span class="mini">환경 변수 GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET · 리디렉션 URI <code>${h(it.redirect.google)}</code></span></td></tr>
        <tr><td>카카오 로그인</td><td>${ok(it.kakao)} <span class="mini">환경 변수 KAKAO_REST_KEY (선택: KAKAO_CLIENT_SECRET) · Redirect URI <code>${h(it.redirect.kakao)}</code></span></td></tr>
        <tr><td>로그인 암호화 키</td><td>${it.session_secret ? '<span class="pill ok">설정됨</span>' : '<span class="pill bad">SESSION_SECRET 없음</span>'}</td></tr>
        <tr><td>사진 저장소(R2)</td><td>${it.images ? '<span class="pill ok">연결됨</span>' : '<span class="pill">없음 (외부 사진 주소만 사용)</span>'}</td></tr>
        <tr><td>사이트맵</td><td><a href="${h(it.sitemap)}" target="_blank">${h(it.sitemap)}</a> <span class="mini">서치어드바이저·서치 콘솔에 이 주소를 제출하세요</span></td></tr>
        <tr><td>RSS · AI 안내 파일</td><td><a href="${h(it.rss)}" target="_blank">rss.xml</a> · <a href="${h(it.llms)}" target="_blank">llms.txt</a></td></tr>
        <tr><td>색인 알림 키(IndexNow)</td><td><code>${h(it.indexnow_key)}</code> <span class="mini">공간 승인·가이드 글 공개 때 네이버·빙에 새 주소를 자동으로 알립니다</span></td></tr>
      </tbody></table><p class="hint">로그인 키는 Cloudflare → Workers & Pages → 프로젝트 → 설정 → 변수 및 암호에 직접 넣습니다. 키가 없으면 로그인 화면에 해당 버튼이 나타나지 않아요.</p></div>` : ''}
      <div class="panel"><h2>DB 관리</h2><p class="mini" data-dbstate>상태 확인 중…</p><div class="actions"><button type="button" class="btn btn-o" data-db="install">DB 점검·업데이트</button><button type="button" class="btn btn-o" data-db="seed">샘플 데이터 넣기</button><button type="button" class="btn btn-o" data-db="remove_demo">샘플 데이터 삭제</button></div><p class="hint">DB 점검·업데이트는 빠진 테이블과 기본값만 채우고 기존 데이터는 건드리지 않습니다. 실제 오픈 전에는 샘플 데이터를 삭제하세요.</p></div>`, 'settings');
    try { const st = await api('/api/admin/install'); $('[data-dbstate]').textContent = `테이블 ${st.tables}개 · 관리자 ${st.admins}명 · 샘플 데이터 ${st.demo ? '있음' : '없음'} · 스키마 v${st.version}`; } catch (e) { $('[data-dbstate]').textContent = e.message; }
  }

  /* ---- 단체 문의 ---- */
  const VT = { partyroom: '파티룸', lounge: '라운지·세미나', restaurant: '식당', cafe: '카페', pub: '주점·바' };
  const GQ_ST = { open: ['제안 받는 중', 'warn'], picked: ['장소 정함', 'ok'], closed: ['마감', ''] };
  async function group() {
    const r = await api('/api/admin/group');
    shell(`<div class="c-title"><h1>단체 문의</h1><span class="sub">${r.requests.length}건 · 제안이 없는 문의는 매장에 직접 연결해 주세요</span></div>
    ${r.requests.length ? r.requests.map(q => `<div class="panel"><p>${pill(GQ_ST, q.status)} <b>${h(q.region)} · ${h(q.date)} ${h(q.time || '')} · ${q.people}명</b> <span class="mini">${h(q.types.join(', '))}${q.purpose ? ` · ${h(q.purpose)}` : ''}${q.budget ? ` · 1인 ${won(q.budget)}` : ''} · 접수 ${h(new Date(q.created_at.replace(' ', 'T') + 'Z').toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' }))}</span></p>
      <p>${h(q.name)} · <a href="tel:${h(q.phone)}">${h(q.phone)}</a>${q.needs.length ? ` · ${h(q.needs.join(', '))}` : ''}${q.message ? `<br>${h(q.message)}` : ''}</p>
      ${q.offers.length ? `<ul>${q.offers.map(o => `<li><a href="/space/${h(o.slug)}" target="_blank">${h(o.space_name)}</a>${o.status === 'picked' ? ' <span class="pill ok">선택됨</span>' : ''} ${h(o.price)} — ${h(o.message)}</li>`).join('')}</ul>` : '<p class="muted">아직 제안이 없어요.</p>'}
      <div class="actions"><a class="btn btn-o" href="sms:${h(q.phone)}?body=${encodeURIComponent(`[오늘의파티룸] ${q.name}님, 단체 문의에 온 제안을 아래에서 확인해 주세요.\n${q.url}`)}">제안 안내 문자</a>${q.status === 'open' ? `<button type="button" class="btn btn-o" data-gq="close" data-id="${q.id}">마감</button>` : `<button type="button" class="btn btn-o" data-gq="reopen" data-id="${q.id}">다시 열기</button>`}<button type="button" class="btn btn-o" data-gq="delete" data-id="${q.id}">삭제</button></div></div>`).join('') : '<div class="panel"><p class="muted">아직 단체 문의가 없어요. 손님이 /dining 에서 한 번에 문의를 남기면 여기에 모여요.</p></div>'}`, 'group');
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-gq]'); if (!b) return;
    if (b.dataset.gq === 'delete' && !confirm('이 문의와 받은 제안을 지울까요? 되돌릴 수 없어요.')) return;
    try { await api('/api/admin/group', { method: 'POST', body: { id: Number(b.dataset.id), action: b.dataset.gq } }); toast('처리했어요.'); group(); } catch (err) { toast(err.message); }
  });

  /* ---- 1:1 문의 ---- */
  const TK_ST = { new: ['답변 대기', 'warn'], answered: ['답변 완료', 'ok'], closed: ['종료', ''] };
  const TPL = [
    ['인사', '안녕하세요, 오늘의파티룸 운영팀입니다.\n\n'],
    ['가입·등록', '호스트센터(partyroom.life/host/app)에서 가입한 뒤 \'공간 등록\'을 누르면 4단계로 등록할 수 있어요. 주소, 사진 3장 이상, 요금만 있으면 5분 안에 끝나요. 등록비와 수수료는 없습니다.'],
    ['검수', '검수는 보통 하루 안에 끝나요. 결과는 호스트센터에 로그인하면 바로 보이고, 고칠 점이 있으면 메모로 알려 드려요. 메모대로 고친 뒤 \'검수 제출\'을 다시 눌러 주시면 됩니다.'],
    ['사진', '사진은 한 번에 여러 장 고를 수 있고, 큰 사진은 자동으로 줄여서 올라가요. 그래도 안 올라가면 휴대폰 카메라 설정에서 사진 형식을 \'높은 호환성(JPG)\'으로 바꾸거나, 사진을 캡처해서 올려 주세요.'],
    ['비밀번호', '로그인 화면의 \'비밀번호를 잊으셨나요?\'에서 요청해 주시면, 확인 후 가입하신 휴대폰으로 새 비밀번호를 정하는 링크를 보내 드려요.'],
    ['마무리', '\n\n더 궁금한 점은 이 문의 화면에서 이어서 남겨 주세요. 감사합니다.'],
  ];
  async function support() {
    const qs = new URLSearchParams(location.hash.split('?')[1] || '');
    const st = qs.get('status') || 'new', q = qs.get('q') || '';
    const r = await api(`/api/admin/support?status=${encodeURIComponent(st)}&q=${encodeURIComponent(q)}`);
    const c = r.counts;
    shell(`<div class="c-title"><h1>1:1 문의</h1><span class="sub">${st === 'new' ? '오래 기다린 순' : '최근 순'}</span></div>
    <nav class="c-tabs">${[['new', '답변 대기', c.new], ['answered', '답변 완료', c.answered], ['closed', '종료', c.closed], ['all', '전체', c.all]].map(([k, l, n]) => `<a href="#support?status=${k}" class="${k === r.status ? 'on' : ''}">${l}${n ? `<em>${n}</em>` : ''}</a>`).join('')}</nav>
    <form class="form tk-search" data-tk-search><input name="q" value="${h(q)}" placeholder="문의번호·이메일·이름·휴대폰·공간 이름으로 찾기"><button class="btn btn-o">찾기</button></form>
    ${r.tickets.length ? `<div class="tk-list">${r.tickets.map(t => `<a class="tk-row" href="#ticket/${t.id}"><div class="tk-top">${pill(TK_ST, t.status)} <b>${h(t.subject || t.category_name)}</b>${t.last_author === 'user' && t.status !== 'closed' && t.msg_n > 1 ? ' <span class="pill info">추가 질문</span>' : ''}</div><p class="tk-prev">${h(t.last_body)}</p><span class="mini">${h(t.code)} · ${h(t.category_name)} · ${h(t.name || '이름 없음')} · ${h(t.email)}${t.host_name ? ` · 호스트 ${h(t.host_name)}` : ''}${t.space_ref ? ` · ${h(t.space_ref)}` : ''} · ${h(t.updated_at)}</span></a>`).join('')}</div>` : `<div class="panel"><p class="muted">${st === 'new' ? '답변할 문의가 없어요.' : '문의가 없어요.'}</p></div>`}`, 'support');
  }
  function shareBox(sh, t) {
    const sms = sh.phone ? `sms:${sh.phone}?body=${encodeURIComponent(sh.text)}` : '';
    const mail = sh.email ? `mailto:${sh.email}?subject=${encodeURIComponent(sh.subject)}&body=${encodeURIComponent(sh.text)}` : '';
    return `<div class="panel reset-box tk-share"><h2>문의하신 분께 답변 소식을 알려 주세요</h2><p class="mini">메일·문자는 자동으로 나가지 않아요. 아래 버튼으로 보내 주세요.${t.host_id ? ' 호스트센터에는 답변 표시가 자동으로 떠요.' : ''}${t.user_id ? ' 회원 알림은 자동으로 보냈어요.' : ''}</p><textarea rows="3" readonly>${h(sh.text)}</textarea><div class="actions">${sms ? `<a class="btn btn-p" href="${h(sms)}">문자로 보내기</a>` : ''}${mail ? `<a class="btn btn-o" href="${h(mail)}">메일 쓰기</a>` : ''}<button type="button" class="btn btn-o" data-cp="${h(sh.text)}">안내 문구 복사</button><a class="btn btn-o" href="${h(sh.url)}" target="_blank">문의 화면 열기</a></div></div>`;
  }
  async function ticket(id) {
    const r = await api(`/api/admin/support/${id}`);
    const t = r.ticket;
    const tel = p => { const d = String(p || ''); return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d; };
    shell(`<div class="c-title"><h1>${h(t.subject || t.category_name)}</h1><span class="sub">${h(t.code)}</span><div class="right"><a class="btn btn-o" href="#support">목록</a></div></div>
    <div class="split tk-split"><div>
      <div class="panel"><p>${pill(TK_ST, t.status)} <span class="mini">${h(t.category_name)} · 접수 ${h(t.created_at)}${t.space_ref ? ` · 공간: ${h(t.space_ref)}` : ''}</span></p>
      <div class="tk-thread">${r.messages.map(m => `<div class="tk-msg ${m.author === 'admin' ? 'me' : ''}"><span class="mini">${m.author === 'admin' ? '운영팀' : h(t.name || '문의자')} · ${h(m.created_at)}</span><p>${h(m.body)}</p></div>`).join('')}</div></div>
      <div data-tk-share></div>
      <div class="panel"><h2>답변 쓰기</h2><div class="tk-tpl">${TPL.map(([l], i) => `<button type="button" class="chip" data-tpl="${i}">${h(l)}</button>`).join('')}</div>
      <form class="form" data-tk-reply="${t.id}"><textarea name="body" rows="8" required placeholder="문의하신 분이 보는 답변이에요. 위 버튼으로 자주 쓰는 문구를 넣을 수 있어요."></textarea>
      <label class="inline"><input type="checkbox" name="close"> <span>답변하고 문의 종료 (추가 질문이 없을 때)</span></label><p class="msg"></p>
      <div class="actions"><button class="btn btn-p" type="submit">답변 등록</button></div></form></div>
    </div><div>
      <div class="panel"><h2>문의한 분</h2><table class="kv"><tbody>
        <tr><th>이름</th><td>${h(t.name || '-')}</td></tr><tr><th>이메일</th><td>${t.email ? `<a href="mailto:${h(t.email)}">${h(t.email)}</a>` : '-'}</td></tr><tr><th>휴대폰</th><td>${t.phone ? `<a href="tel:${h(t.phone)}">${h(tel(t.phone))}</a>` : '-'}</td></tr>
        ${r.host ? `<tr><th>호스트</th><td>${h(r.host.name)} <span class="mini">#${r.host.id} · 가입 ${h(String(r.host.created_at).slice(0, 10))}</span></td></tr><tr><th>공간</th><td>${r.spaces.map(s => `<a href="#space/${s.id}">${h(s.name)}</a> ${pill(STATUS, s.status)}`).join('<br>') || '아직 없음'}</td></tr>` : ''}
        ${r.user ? `<tr><th>회원</th><td>${h(r.user.nickname)} <span class="mini">#${r.user.id}</span></td></tr>` : ''}
      </tbody></table>
      ${r.others.length ? `<p class="mini">같은 이메일의 다른 문의: ${r.others.map(o => `<a href="#ticket/${o.id}">${h(o.code)}</a> (${h(o.status_name)})`).join(', ')}</p>` : ''}</div>
      <div class="panel"><h2>운영 메모 <span class="mini">문의한 분에게는 보이지 않아요</span></h2><form class="form" data-tk-note="${t.id}"><textarea name="note" rows="3">${h(t.admin_note || '')}</textarea><div class="actions"><button class="btn btn-o" type="submit">메모 저장</button></div></form></div>
      <div class="panel"><h2>처리</h2><div class="actions">${t.status === 'closed' ? `<button type="button" class="btn btn-o" data-tk-act="reopen" data-id="${t.id}">다시 열기</button>` : `<button type="button" class="btn btn-o" data-tk-act="close" data-id="${t.id}">문의 종료</button>`}<button type="button" class="btn btn-o" data-tk-act="delete" data-id="${t.id}">스팸이라 삭제</button></div>
      <p class="mini">답변 안내 문구를 다시 보내려면 <button type="button" class="linkbtn" data-tk-reshare>여기</button>를 누르세요.</p></div>
    </div></div>`, 'support');
    S.tkShare = { share: r.share, t };
  }
  document.addEventListener('click', async e => {
    const tp = e.target.closest('[data-tpl]'); if (tp) { const ta = $('[data-tk-reply] textarea'); if (ta) { const v = TPL[Number(tp.dataset.tpl)][1]; const at = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, at) + v + ta.value.slice(at); ta.focus(); ta.selectionStart = ta.selectionEnd = at + v.length; } return; }
    if (e.target.closest('[data-tk-reshare]') && S.tkShare) { $('[data-tk-share]').innerHTML = shareBox(S.tkShare.share, S.tkShare.t); $('[data-tk-share]').scrollIntoView({ block: 'center' }); return; }
    const ab = e.target.closest('[data-tk-act]'); if (!ab) return;
    const act = ab.dataset.tkAct;
    if (act === 'delete' && !confirm('이 문의를 지울까요? 되돌릴 수 없어요.')) return;
    try { await api(`/api/admin/support/${ab.dataset.id}`, { method: 'POST', body: { action: act } }); toast({ close: '종료했어요.', reopen: '다시 열었어요.', delete: '삭제했어요.' }[act]); if (act === 'delete') location.hash = 'support'; else route(); } catch (err) { toast(err.message); }
  });
  document.addEventListener('submit', async e => {
    const sf = e.target.closest('[data-tk-search]'); if (sf) { e.preventDefault(); const q = new FormData(sf).get('q') || ''; location.hash = `support?status=all&q=${encodeURIComponent(q)}`; return; }
    const nf = e.target.closest('[data-tk-note]'); if (nf) { e.preventDefault(); try { await api(`/api/admin/support/${nf.dataset.tkNote}`, { method: 'POST', body: { action: 'note', note: new FormData(nf).get('note') } }); toast('메모를 저장했어요.'); } catch (err) { toast(err.message); } return; }
    const rf = e.target.closest('[data-tk-reply]'); if (!rf) return; e.preventDefault();
    const fd = new FormData(rf), btn = $('button[type=submit]', rf), msg = $('.msg', rf);
    btn.disabled = true; msg.textContent = '';
    try {
      const id = rf.dataset.tkReply;
      const r = await api(`/api/admin/support/${id}`, { method: 'POST', body: { action: 'reply', body: fd.get('body'), close: !!fd.get('close') } });
      const t = S.tkShare ? S.tkShare.t : {};
      await ticket(id);
      $('[data-tk-share]').innerHTML = shareBox(r.share, t);
      $('[data-tk-share]').scrollIntoView({ block: 'center' });
      toast('답변을 등록했어요.');
    } catch (err) { msg.textContent = err.message; btn.disabled = false; }
  });

  /* ---- 이벤트 ---- */
  const fd2obj = f => Object.fromEntries(new FormData(f).entries());
  document.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    const k = f.dataset.form, o = fd2obj(f), msg = $('.msg', f), id = f.dataset.id;
    if (msg) { msg.textContent = ''; msg.classList.remove('ok'); }
    try {
      if (k === 'install') { const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = '준비 중…'; await api('/api/admin/install', { method: 'POST', body: { action: 'install', seed: !!o.seed } }); toast('DB를 준비했어요. 이제 관리자 계정을 만드세요.'); route(); }
      else if (k === 'setup') { await api('/api/admin/setup', { method: 'POST', body: o }); S.admin = (await api('/api/admin/me')).admin; location.hash = 'dash'; route(); }
      else if (k === 'login') { await api('/api/admin/login', { method: 'POST', body: o }); S.admin = (await api('/api/admin/me')).admin; route(); }
      else if (k === 'members-filter') { location.hash = `members?q=${encodeURIComponent(o.q)}&sort=${o.sort}`; }
      else if (k === 'community-filter') { location.hash = `community?board=${o.board}&status=${o.status}&q=${encodeURIComponent(o.q)}`; }
      else if (k === 'spaces-filter') { location.hash = `spaces?status=${o.status}&q=${encodeURIComponent(o.q)}`; }
      else if (k === 'subscription') { await api(`/api/admin/spaces/${location.hash.split('/')[1]}`, { method: 'PUT', body: { action: 'subscription', status: o.status, until: o.until } }); toast('저장했어요.'); }
      else if (k === 'report') { const st = e.submitter?.value || 'resolved'; await api(`/api/admin/reports/${id}`, { method: 'PUT', body: { status: st, admin_note: o.admin_note } }); route(); }
      else if (k === 'region-add') { await api('/api/admin/regions', { method: 'POST', body: o }); toast('추가했어요.'); route(); }
      else if (k === 'region-edit') { const faq = (o.faq || '').split('\n').map(l => l.split('|')).filter(p => p.length >= 2).map(p => ({ q: p[0].trim(), a: p.slice(1).join('|').trim() })); await api('/api/admin/regions', { method: 'PUT', body: { id: Number(id), name: o.name, sort: o.sort, indexable: !!o.indexable, description: o.description, faq } }); msg.textContent = '저장했어요.'; msg.classList.add('ok'); }
      else if (k === 'theme-add') { await api('/api/admin/themes', { method: 'POST', body: o }); route(); }
      else if (k === 'theme-edit') { await api('/api/admin/themes', { method: 'PUT', body: { id: Number(id), ...o } }); toast('저장했어요.'); }
      else if (k === 'article') { const body = { ...o, published: !!o.published, region_id: o.region_id || null }; if (id === 'new') { const r = await api('/api/admin/articles', { method: 'POST', body }); location.hash = `article/${r.id}`; } else { await api(`/api/admin/articles/${id}`, { method: 'PUT', body }); msg.textContent = '저장했어요.'; msg.classList.add('ok'); } }
      else if (k === 'settings') { await api('/api/admin/settings', { method: 'PUT', body: o }); msg.textContent = '저장했어요.'; msg.classList.add('ok'); }
    } catch (err) { if (msg) msg.textContent = err.message; else toast(err.message); }
  });
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-act=logout]'); if (a) { await api('/api/admin/logout', { method: 'POST' }); S.admin = null; route(); }
    const mb = e.target.closest('[data-mem]'); if (mb) {
      const act = mb.dataset.mem, body = { action: act };
      if (act === 'points') { const a = prompt('더하거나 뺄 점수 (예: 100, -50)', '100'); if (a === null) return; body.amount = Number(a); const why = prompt('사유 (회원 알림에 함께 표시)', ''); if (why === null) return; body.reason = why; }
      if (act === 'suspend' && !confirm('이 회원의 이용을 정지할까요? 로그인과 글쓰기가 막힙니다.')) return;
      if (act === 'reset_password' && !confirm('임시 비밀번호를 새로 만들까요? 기존 비밀번호는 쓸 수 없게 됩니다.')) return;
      try { const r = await api(`/api/admin/x/members/${mb.dataset.id}`, { method: 'PUT', body }); if (r.temp) prompt('임시 비밀번호입니다. 복사해서 회원에게 직접 전달해 주세요.', r.temp); else toast(r.message || '처리했어요.'); route(); } catch (err) { toast(err.message); }
      return;
    }
    const pb = e.target.closest('[data-post]'); if (pb && pb.closest('.a-tbl')) {
      const body = { action: pb.dataset.post };
      if (body.action === 'hide') { const why = prompt('가리는 사유 (작성자 알림에 표시, 비워도 됩니다)', ''); if (why === null) return; body.reason = why; }
      try { await api(`/api/admin/x/posts/${pb.dataset.id}`, { method: 'PUT', body }); toast('처리했어요.'); route(); } catch (err) { toast(err.message); }
      return;
    }
    const xb = e.target.closest('[data-x]'); if (xb) { try { const r = await api(`/api/admin/x/${xb.dataset.x}/${xb.dataset.id}`, { method: 'PUT', body: { action: xb.dataset.action } }); toast(r.message || '처리했어요.'); route(); } catch (err) { toast(err.message); } return; }
    const ho = e.target.closest('[data-host-open]'); if (ho) { try { const r = await api(`/api/admin/hosts/${ho.dataset.hostOpen}`, { method: 'PUT', body: { action: 'impersonate' } }); window.open(r.url, '_blank'); } catch (err) { toast(err.message); } return; }
    const hr = e.target.closest('[data-host-reset]'); if (hr) {
      if (!confirm('이 호스트가 새 비밀번호를 정할 수 있는 1회용 링크(14일)를 만들까요? 이전 링크는 쓸 수 없게 됩니다.')) return;
      try {
        const r = await api(`/api/admin/hosts/${hr.dataset.hostReset}`, { method: 'PUT', body: { action: 'reset_link' } });
        try { await navigator.clipboard.writeText(r.text); toast('안내 문자를 복사했어요. 호스트 휴대폰으로 보내 주세요.'); } catch { }
        const sms = `sms:${r.phone}?body=${encodeURIComponent(r.text)}`;
        const box = document.createElement('div'); box.className = 'panel reset-box';
        box.innerHTML = `<h2>재설정 링크를 만들었어요</h2><p class="mini">가입 휴대폰 ${h(r.phone)}로 보내 주세요. 링크는 14일 동안 한 번 쓸 수 있어요.</p><textarea rows="4" style="width:100%" readonly>${h(r.text)}</textarea><div class="actions"><a class="btn btn-p" href="${h(sms)}">문자 앱으로 보내기</a><button class="btn btn-o" type="button" data-close-reset>닫기</button></div>`;
        document.querySelector('#app .c-title').after(box); box.querySelector('[data-close-reset]').onclick = () => { box.remove(); route(); };
      } catch (err) { toast(err.message); }
      return;
    }
    const hc = e.target.closest('[data-host-cred]'); if (hc) {
      const email = prompt('호스트가 로그인할 이메일', /\.local$/.test(hc.dataset.email) ? '' : hc.dataset.email); if (email === null) return;
      const pw = prompt('새 비밀번호 (8자 이상, 비우면 이메일만 바꿉니다)', ''); if (pw === null) return;
      try { const r = await api(`/api/admin/hosts/${hc.dataset.hostCred}`, { method: 'PUT', body: { action: 'credentials', email, password: pw } }); toast(r.message); route(); } catch (err) { toast(err.message); }
      return;
    }
    const hs = e.target.closest('[data-host]'); if (hs) { try { await api(`/api/admin/hosts/${hs.dataset.id}`, { method: 'PUT', body: { action: hs.dataset.host } }); route(); } catch (err) { toast(err.message); } }
    const ds = e.target.closest('[data-dealstop]'); if (ds && confirm('이 딜을 중지할까요?')) { try { await api(`/api/admin/deals/${ds.dataset.dealstop}`, { method: 'PUT', body: { action: 'stop' } }); route(); } catch (err) { toast(err.message); } }
    const db = e.target.closest('[data-db]'); if (db) { const label = { install: 'DB 점검·업데이트를 실행할까요?', seed: '샘플 공간 3곳을 넣을까요?', remove_demo: '샘플 데이터(공간 3곳·샘플 호스트·매거진 글)를 삭제할까요?' }[db.dataset.db]; if (confirm(label)) { try { await api('/api/admin/install', { method: 'POST', body: { action: db.dataset.db } }); toast('완료했어요.'); route(); } catch (err) { toast(err.message); } } }
    const re = e.target.closest('[data-region-edit]'); if (re) regionEditor(Number(re.dataset.regionEdit));
    const ad = e.target.closest('[data-article-del]'); if (ad && confirm('삭제할까요?')) { await api(`/api/admin/articles/${ad.dataset.articleDel}`, { method: 'DELETE' }); location.hash = 'articles'; }
  });
  (async () => { try { S.admin = (await api('/api/admin/me')).admin; } catch { S.admin = null; } route(); })();
})();
