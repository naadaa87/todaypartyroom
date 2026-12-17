// 커뮤니티: /community · /community/{게시판} · /community/post/{번호} · /community/write
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, sectionTitle } from '../../lib/html.js';
import { all, one, run } from '../../lib/db.js';
import { html, esc, parseJSON, toInt } from '../../lib/util.js';
import { BOARDS, BOARD_ORDER, listPosts, getPost, hotPosts, postRow, userChip, wantedMeta, joinMeta, isJoinBoard, renderText, pager, timeAgo, PAGE_SIZE } from '../../lib/community.js';
import { ranking, levelOf } from '../../lib/members.js';
import { notFound } from '../[[path]].js';

const boardTabs = (cur) => `<nav class="btabs" aria-label="게시판"><a href="/community" class="${!cur ? 'on' : ''}">전체</a>${BOARD_ORDER.map(k => `<a href="/community/${k}" class="${cur === k ? 'on' : ''}">${BOARDS[k].icon} ${esc(BOARDS[k].name)}</a>`).join('')}</nav>`;

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const parts = (context.params.path || []).filter(Boolean);
  if (!parts.length) return hub(p);
  if (parts[0] === 'write' && parts.length === 1) return writePage(p);
  if (parts[0] === 'post' && parts.length === 2 && /^\d+$/.test(parts[1])) return postPage(p, context, Number(parts[1]));
  if (parts.length === 1 && BOARDS[parts[0]]) return boardPage(p, parts[0]);
  return notFound(p);
}

async function hub(p) {
  const { settings, site } = p;
  const page = Math.max(1, toInt(p.url.searchParams.get('page'), 1));
  const [list, hot, rank, wanted] = await Promise.all([
    listPosts(p.db, { page }),
    page === 1 ? hotPosts(p.db, 5) : [],
    page === 1 ? ranking(p.db, 'week', 5) : [],
    page === 1 ? all(p.db, `SELECT p.id, p.title, p.meta_json FROM posts p WHERE p.status = 'ok' AND p.board = 'wanted' ORDER BY p.id DESC LIMIT 4`) : [],
  ]);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '커뮤니티', href: '/community' }], site);
  const body = `<section class="sec sec-top"><div class="wrap">
    ${bc.html}
    <div class="ttl-row"><h1>커뮤니티</h1><a class="btn btn-p" href="/community/write" data-need-login>글쓰기</a></div>
    <p class="lead">파티룸을 찾는 사람과 운영하는 사람이 함께 쓰는 게시판이에요. 후기와 꿀팁을 나누고, 원하는 조건을 올려 호스트의 제안을 받아 보세요.</p>
    ${boardTabs('')}
    <div class="cm-grid">
      <div class="cm-main">
        ${page === 1 && hot.length ? `${sectionTitle('요즘 많이 본 글')}<div class="plist hot">${hot.map(postRow).join('')}</div>` : ''}
        ${sectionTitle('새 글')}
        <div class="plist">${list.rows.map(postRow).join('') || '<div class="empty"><p>아직 글이 없어요. 첫 글을 남겨 보세요.</p></div>'}</div>
        ${pager('/community', page, list.pages)}
      </div>
      <aside class="cm-side">
        <div class="box"><h3>📣 파티룸 구해요</h3><p class="muted">날짜·인원·예산을 올리면 호스트가 먼저 제안해요.</p>${wanted.map(w => `<a class="mini-row" href="/community/post/${w.id}">${esc(w.title)}${wantedMeta(w.meta_json)}</a>`).join('')}<a class="btn btn-o btn-s" href="/community/write?board=wanted" data-need-login>조건 올리기</a></div>
        <div class="box"><h3>🏆 이번 주 활동 랭킹</h3>${rank.length ? `<ol class="mini-rank">${rank.map((r, i) => `<li><b>${i + 1}</b>${userChip(r)}<span>${r.score}점</span></li>`).join('')}</ol>` : '<p class="muted">이번 주 첫 활동의 주인공이 되어 보세요.</p>'}<a class="link" href="/ranking">랭킹 전체 보기 ›</a></div>
        <div class="box"><h3>게시판 안내</h3><ul class="blist">${BOARD_ORDER.map(k => `<li><a href="/community/${k}">${BOARDS[k].icon} ${esc(BOARDS[k].name)}</a><span>${esc(BOARDS[k].desc)}</span></li>`).join('')}</ul></div>
      </aside>
    </div></div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'community',
    title: `파티룸 커뮤니티 — 후기·꿀팁·질문·파티룸 구해요 | ${settings.site_name}`,
    description: '파티룸 이용 후기, 파티 준비 꿀팁, 질문과 답변, 원하는 조건을 올리면 호스트가 제안하는 "파티룸 구해요"까지. 파티룸을 찾는 사람과 운영하는 사람이 함께하는 커뮤니티예요.',
    canonical: `${site}/community${page > 1 ? `?page=${page}` : ''}`, jsonld: [bc.ld], body,
  }));
}

async function boardPage(p, key) {
  const { settings, site } = p;
  const b = BOARDS[key];
  const page = Math.max(1, toInt(p.url.searchParams.get('page'), 1));
  const sort = p.url.searchParams.get('sort') === 'hot' ? 'hot' : 'new';
  const list = await listPosts(p.db, { board: key, page, sort });
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '커뮤니티', href: '/community' }, { name: b.name, href: `/community/${key}` }], site);
  const base = `/community/${key}${sort === 'hot' ? '?sort=hot' : ''}`;
  const body = `<section class="sec sec-top"><div class="wrap">
    ${bc.html}
    <div class="ttl-row"><h1>${b.icon} ${esc(b.name)}</h1><a class="btn btn-p" href="/community/write?board=${key}" data-need-login>글쓰기</a></div>
    <p class="lead">${esc(b.desc)}</p>
    ${boardTabs(key)}
    <div class="tabs"><a class="tab${sort === 'new' ? ' on' : ''}" href="/community/${key}">최신순</a><a class="tab${sort === 'hot' ? ' on' : ''}" href="/community/${key}?sort=hot">인기순</a></div>
    <div class="plist">${list.rows.map(postRow).join('') || `<div class="empty"><p>아직 글이 없어요. ${key === 'wanted' ? '원하는 날짜와 인원을 올려 보세요.' : key === 'crew' ? '같이 갈 사람을 찾는 첫 글을 올려 보세요.' : key === 'meetup' ? '우리 모임을 처음으로 소개해 보세요.' : '첫 글을 남겨 보세요.'}</p><a class="btn btn-p" href="/community/write?board=${key}" data-need-login>글쓰기</a></div>`}</div>
    ${pager(base, page, list.pages)}
  </div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'community',
    title: `${b.name} — 파티룸 커뮤니티${page > 1 ? ` (${page}쪽)` : ''} | ${settings.site_name}`, description: `${b.desc} ${settings.site_name} 커뮤니티 ${b.name} 게시판.`,
    canonical: `${site}/community/${key}${page > 1 ? `?page=${page}` : ''}`, noindex: sort === 'hot' || (list.total === 0),
    jsonld: [bc.ld, list.rows.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: b.name, itemListElement: list.rows.slice(0, PAGE_SIZE).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/community/post/${r.id}`, name: r.title })) } : null], body,
  }));
}

async function postPage(p, context, id) {
  const { settings, site } = p;
  const post = await getPost(p.db, id);
  if (!post) return notFound(p);
  context.waitUntil?.(run(p.db, 'UPDATE posts SET views = views + 1 WHERE id = ?', [id]));
  const b = BOARDS[post.board] || BOARDS.free;
  const [comments, space, more] = await Promise.all([
    all(p.db, `SELECT c.id, c.body, c.as_host, c.space_id, c.created_at, c.user_id, u.nickname, u.avatar, u.exp, s.name AS space_name, s.slug AS space_slug
      FROM comments c JOIN users u ON u.id = c.user_id LEFT JOIN spaces s ON s.id = c.space_id AND s.status = 'approved' WHERE c.post_id = ? AND c.status = 'ok' ORDER BY c.id LIMIT 300`, [id]),
    post.space_id ? one(p.db, `SELECT name, slug FROM spaces WHERE id = ? AND status = 'approved'`, [post.space_id]) : null,
    all(p.db, `SELECT id, title FROM posts WHERE board = ? AND status = 'ok' AND id != ? ORDER BY id DESC LIMIT 5`, [post.board, id]),
  ]);
  const meta = parseJSON(post.meta_json, {});
  const joiners = isJoinBoard(post.board) ? await all(p.db, `SELECT j.user_id, j.note, u.nickname, u.avatar FROM post_joins j JOIN users u ON u.id = j.user_id WHERE j.post_id = ? ORDER BY j.created_at LIMIT 100`, [id]) : [];
  const joinBox = isJoinBoard(post.board) ? `<div class="wbox jbox" data-join-box data-joiners="${joiners.map(j => j.user_id).join(',')}">${joinMeta(post.board, meta, joiners.length)}
    <div class="jlist">${joiners.map(j => `<span class="uchip"><i>${esc(j.avatar || '🎉')}</i>${esc(j.nickname)}${j.note ? `<em>${esc(j.note)}</em>` : ''}</span>`).join('') || '<span class="muted">아직 참여 신청이 없어요.</span>'}</div>
    <div class="jact"><input type="text" maxlength="60" placeholder="한마디 (선택) 예: 저 포함 2명이에요" data-join-note><button type="button" class="btn btn-p" data-join>참여 신청</button></div>
    <p class="muted">처음 만나는 사람과는 파티룸처럼 여럿이 함께하는 곳에서 만나고, 회비는 현장에서 나눠 내는 편이 안전해요. 연락처는 댓글 대신 참여가 확정된 뒤에 나눠 주세요.</p></div>` : '';
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '커뮤니티', href: '/community' }, { name: b.name, href: `/community/${post.board}` }, { name: post.title, href: `/community/post/${id}` }], site);
  const url = `${site}/community/post/${id}`;
  const author = { '@type': 'Person', name: post.nickname };
  const iso = (d) => String(d || '').replace(' ', 'T') + '+00:00';
  const ld = post.board === 'qna' || post.board === 'wanted'
    ? { '@context': 'https://schema.org', '@type': 'QAPage', mainEntity: { '@type': 'Question', name: post.title, text: post.body.slice(0, 1000), dateCreated: iso(post.created_at), author, answerCount: comments.length, upvoteCount: post.likes,
        suggestedAnswer: comments.slice(0, 10).map(c => ({ '@type': 'Answer', text: c.body, dateCreated: iso(c.created_at), url: `${url}#c${c.id}`, author: { '@type': 'Person', name: c.nickname } })) } }
    : { '@context': 'https://schema.org', '@type': 'DiscussionForumPosting', headline: post.title, text: post.body.slice(0, 2000), url, datePublished: iso(post.created_at), author,
        interactionStatistic: [{ '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: post.likes }, { '@type': 'InteractionCounter', interactionType: 'https://schema.org/CommentAction', userInteractionCount: comments.length }],
        comment: comments.slice(0, 10).map(c => ({ '@type': 'Comment', text: c.body, datePublished: iso(c.created_at), author: { '@type': 'Person', name: c.nickname } })) };
  const lv = levelOf(post.exp);
  const body = `<article class="sec sec-top"><div class="wrap narrow">
    ${bc.html}
    <header class="post-h"><span class="tag">${esc(b.name)}</span>${post.best ? '<span class="tag best">베스트</span>' : ''}<h1>${esc(post.title)}</h1>
      <div class="prow-m">${userChip(post)}<span>${esc(String(post.created_at).slice(0, 16))}</span><span>조회 ${post.views + 1}</span></div></header>
    ${post.board === 'wanted' ? `<div class="wbox">${wantedMeta(meta)}<p class="muted">호스트라면 아래 댓글에서 내 공간을 골라 제안할 수 있어요.</p></div>` : ''}${joinBox}
    ${space ? `<a class="sp-ref" href="/space/${esc(space.slug)}">🏠 이 글에 나온 공간: <b>${esc(space.name)}</b> ›</a>` : ''}
    <div class="post-b">${renderText(post.body)}</div>
    <div class="post-a" data-post="${id}" data-owner="${post.user_id}" data-board="${esc(post.board)}">
      <button type="button" class="btn btn-o" data-like><span>공감</span> <b data-like-n>${post.likes}</b></button>
      <button type="button" class="btn btn-o" data-share="${url}">공유</button>
      <button type="button" class="link" data-flag="post" data-id="${id}">신고</button>
      <span class="own" hidden>${post.board === 'wanted' || isJoinBoard(post.board) ? `<button type="button" class="link" data-close-wanted="${meta.open ? 1 : 0}">${meta.open ? '마감하기' : '다시 열기'}</button>` : ''}<a class="link" href="/community/write?id=${id}">수정</a><button type="button" class="link" data-del-post>삭제</button></span>
    </div>
    <section class="cmts" id="comments"><h2>댓글 <small>${comments.length}</small></h2>
      ${comments.map(c => `<div class="cmt${c.as_host ? ' host' : ''}" id="c${c.id}" data-owner="${c.user_id}"><div class="prow-m">${userChip(c)}${c.as_host ? '<span class="tag hosttag">호스트 제안</span>' : ''}<span>${timeAgo(c.created_at)}</span><button type="button" class="link own" hidden data-del-cmt="${c.id}">삭제</button><button type="button" class="link" data-flag="comment" data-id="${c.id}">신고</button></div><p>${renderText(c.body)}</p>${c.space_slug ? `<a class="sp-ref" href="/space/${esc(c.space_slug)}">🏠 ${esc(c.space_name)} 보러 가기 ›</a>` : ''}</div>`).join('') || '<p class="muted">첫 댓글을 남겨 보세요.</p>'}
      <form class="cmt-form" data-cmt-form="${id}"><div data-host-pick hidden></div><textarea name="body" rows="3" maxlength="1000" placeholder="댓글을 남겨 주세요. 연락처는 공개 게시판에서 자동으로 가려져요." required></textarea><div class="row-act"><span class="muted" data-cmt-hint>댓글 1개에 3점이 쌓여요.</span><button class="btn btn-p" type="submit">등록</button></div></form>
    </section>
    ${more.length ? `<section class="more-posts"><h2>${esc(b.name)}의 다른 글</h2><ul>${more.map(m => `<li><a href="/community/post/${m.id}">${esc(m.title)}</a></li>`).join('')}</ul></section>` : ''}
    <p class="muted lvnote">작성자 등급: ${lv.icon} ${esc(lv.name)}</p>
  </div></article>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'community',
    title: `${post.title} — ${b.name} | ${settings.site_name}`, description: post.body.replace(/\s+/g, ' ').slice(0, 150),
    canonical: url, og: {}, noindex: post.body.length < 30 && !comments.length, jsonld: [bc.ld, ld], body,
  }));
}

async function writePage(p) {
  const { settings, site } = p;
  const id = toInt(p.url.searchParams.get('id'));
  const edit = id ? await getPost(p.db, id) : null;
  const cur = edit ? edit.board : (BOARDS[p.url.searchParams.get('board')] ? p.url.searchParams.get('board') : 'free');
  const spaceId = toInt(p.url.searchParams.get('space'));
  const space = spaceId ? await one(p.db, `SELECT id, name FROM spaces WHERE id = ? AND status = 'approved'`, [spaceId]) : null;
  const body = `<section class="sec sec-top"><div class="wrap narrow">
    <h1>${edit ? '글 고치기' : '글쓰기'}</h1>
    <form class="form wform" data-post-form data-id="${edit ? edit.id : ''}" data-owner="${edit ? edit.user_id : ''}">
      <label>게시판<select name="board" ${edit ? 'disabled' : ''}>${BOARD_ORDER.filter(k => k !== 'notice' || cur === 'notice').map(k => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(BOARDS[k].name)}</option>`).join('')}<option value="notice" data-admin hidden>공지 (운영자)</option></select></label>
      <div class="wanted-f" data-meta="crew" ${cur === 'crew' && !edit ? '' : 'hidden'}>
        <div class="row"><label>모이는 날짜<input type="date" name="date"></label><label>모집 인원(나 빼고)<input type="number" name="need" min="1" max="50" placeholder="예: 4"></label></div>
        <div class="row"><label>지역<input name="area" maxlength="30" placeholder="예: 홍대·합정"></label><label>1인 예상 비용(선택)<input type="number" name="fee" step="1000" min="0" placeholder="예: 25000"></label></div>
        <label>모임 성격(선택)<input name="purpose" maxlength="20" placeholder="예: 보드게임 밤, 연말 파티"></label>
      </div>
      <div class="wanted-f" data-meta="meetup" ${cur === 'meetup' && !edit ? '' : 'hidden'}>
        <div class="row"><label>모임 주제<input name="topic" maxlength="20" placeholder="예: 보드게임, 독서, 와인"></label><label>지역<input name="area" maxlength="30" placeholder="예: 강남·역삼"></label></div>
        <div class="row"><label>모이는 때<input name="when" maxlength="30" placeholder="예: 매주 토요일 오후"></label><label>모집 인원(선택)<input type="number" name="need" min="1" max="100" placeholder="예: 6"></label></div>
      </div>
      <div class="wanted-f" data-wanted data-meta="wanted" ${cur === 'wanted' && !edit ? '' : 'hidden'}>
        <div class="row"><label>이용 날짜<input type="date" name="date"></label><label>인원<input type="number" name="people" min="1" max="200" placeholder="예: 10"></label></div>
        <div class="row"><label>희망 지역<input name="area" maxlength="30" placeholder="예: 홍대·신촌"></label><label>예산(총액, 선택)<input type="number" name="budget" step="10000" min="0" placeholder="예: 200000"></label></div>
        <label>모임 종류(선택)<input name="purpose" maxlength="20" placeholder="예: 생일파티, 송년회"></label>
      </div>
      ${space ? `<input type="hidden" name="space_id" value="${space.id}"><p class="muted">🏠 ${esc(space.name)} 이야기로 연결돼요.</p>` : ''}
      <label>제목<input name="title" maxlength="80" required value="${edit ? esc(edit.title) : ''}" placeholder="제목을 적어 주세요"></label>
      <label>내용<textarea name="body" rows="12" maxlength="5000" required placeholder="내용을 적어 주세요. 전화번호는 공개 게시판에서 자동으로 가려져요.">${edit ? esc(edit.body) : ''}</textarea></label>
      <p class="hint">광고·도배, 다른 사람을 깎아내리는 글은 숨김 처리될 수 있어요. 글 1개에 10점(구해요는 15점)이 쌓여요.</p>
      <p class="msg"></p>
      <div class="row-act"><a class="btn btn-o" href="/community">취소</a><button class="btn btn-p" type="submit">${edit ? '수정 저장' : '등록'}</button></div>
    </form>
  </div></section>`;
  return html(layout({ settings, regions: p.regions, region: p.region, site, nav: 'community', title: `글쓰기 — ${settings.site_name}`, description: '커뮤니티 글쓰기', noindex: true, body }));
}
