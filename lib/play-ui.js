// 놀이터·파티게임 화면 공통 조각
import { esc } from './util.js';
import { ASSET_V } from './asset-version.js';
import { CATS, NOISE, GAMES, TOOLS } from './play-data.js';

export const playHead = `<link rel="stylesheet" href="/assets/play.css?v=${ASSET_V}">`;
export const playScript = `<script src="/assets/play.js?v=${ASSET_V}" defer></script>`;
/** 화면 스크립트에 넘길 자료(질문·제시어) */
export const playData = (obj) => `<script type="application/json" data-play-data>${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

export const people = (g) => (g.max >= 100 ? `${g.min}명 이상` : `${g.min}~${g.max}명`);
export function gameCard(g) {
  return `<a class="gm-card" href="/games/${g.slug}" data-game data-cat="${g.cat}" data-min="${g.min}" data-max="${g.max}"><span class="gm-cat c-${g.cat}">${esc(CATS[g.cat][0])}</span><b>${esc(g.name)}</b><p>${esc(g.one)}</p><span class="gm-meta">${people(g)} · ${g.mins}분 · ${NOISE[g.noise]}${g.play ? ' · <em>바로 하기</em>' : ''}</span></a>`;
}
export function toolCard(t) {
  return `<a class="tl-card" href="/play/${t.slug}"><span class="tl-ic" aria-hidden="true">${t.icon}</span><b>${esc(t.name)}</b><p>${esc(t.one)}</p></a>`;
}
/** 놀기 메뉴 네 갈래 (게임·도구·폰 연결·온라인) */
export function playNav(cur = '') {
  const items = [['games', '/games', '파티게임', `규칙과 진행 순서 ${GAMES.length}가지`], ['play', '/play', '놀이터', `사다리·룰렛·타이머 등 도구 ${TOOLS.length}가지`], ['room', '/room', '폰 연결 게임', 'TV에 띄우고 각자 폰으로'], ['live', '/live', '온라인 파티룸', '멀리 있어도 링크 하나로']];
  return `<nav class="pn" aria-label="놀기 메뉴">${items.map(([k, href, t, d]) => `<a href="${href}" class="${cur === k ? 'on' : ''}"><b>${t}</b><small>${d}</small></a>`).join('')}</nav>`;
}
/** 공간 찾기로 이어지는 띠 */
export function findBand(text = '게임하기 좋은 파티룸을 찾고 있나요?', sub = '빔프로젝터·보드게임·노래방이 있는 공간을 지역과 인원으로 골라 보세요.') {
  return `<section class="sec"><div class="wrap"><div class="pl-band"><div><b>${esc(text)}</b><p>${esc(sub)}</p></div><div class="pl-band-a"><a class="btn btn-d" href="/theme/game">게임 파티룸 보기</a><a class="btn btn-o" href="/deals/today">오늘 특가</a></div></div></div></section>`;
}

/** 함께 읽으면 좋은 가이드 글 (글 목록에서 바로 꺼내 씁니다) */
import { ARTICLES } from './content-articles.js';
import { articleImg, brandImg } from './media.js';
export function guideLinks(slugs, title = '함께 읽으면 좋은 글') {
  const rows = slugs.map(s => ARTICLES.find(a => a.slug === s)).filter(Boolean);
  if (!rows.length) return '';
  return `<section class="sec"><div class="wrap narrow"><h2 class="pl-h2">${esc(title)}</h2><div class="art-list">${rows.map(a => `<a class="art has-pic" href="/magazine/${a.slug}"><span class="art-pic">${brandImg(articleImg(a.slug, a.category), '', { size: 's' })}</span><b>${esc(a.title)}</b><span>${esc(a.summary)}</span></a>`).join('')}</div></div></section>`;
}
