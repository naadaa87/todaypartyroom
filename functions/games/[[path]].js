// /games — 파티게임 모음과 게임별 하는 법
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc } from '../../lib/util.js';
import { GAMES, gameBySlug, CATS, NOISE, SETS } from '../../lib/play-data.js';
import { DECKS } from '../../lib/play-decks.js';
import { playHead, playScript, playData, gameCard, playNav, findBand, people, guideLinks } from '../../lib/play-ui.js';
import { PAGE_IMG, ogImage, brandImg, GAME_CAT_IMG } from '../../lib/media.js';
import { notFound } from '../[[path]].js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const parts = (context.params.path || []).filter(Boolean);
  if (!parts.length) return hub(p);
  const g = parts.length === 1 ? gameBySlug(parts[0]) : null;
  if (!g) return notFound(p);
  return gamePage(p, g);
}

function hub(p) {
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티게임', href: '/games' }], site);
  const faqs = [
    { q: '준비물 없이 할 수 있는 파티 게임은 무엇인가요?', a: '밸런스 게임, 369 게임, 눈치 게임, 베스킨라빈스 31, 스무고개, 끝말잇기는 아무것도 없이 앉은 자리에서 바로 할 수 있어요. 라이어 게임과 초성 퀴즈는 휴대폰 한 대만 있으면 돼요.' },
    { q: '처음 만난 사람들과 하기 좋은 게임은요?', a: '첫 만남 질문 카드, 진실 둘 거짓 하나, 공통점 찾기처럼 서로를 알아 가는 게임으로 시작하세요. 몸을 쓰거나 벌칙이 있는 게임은 분위기가 풀린 뒤에 하는 편이 좋아요.' },
    { q: '인원이 많은 송년회에서는 어떤 게임이 좋나요?', a: '가위바위보 왕과 OX 퀴즈는 스무 명이 넘어도 한 번에 할 수 있어요. 팀을 나눌 수 있으면 스피드 퀴즈와 몸으로 말해요가 반응이 좋아요.' },
    { q: '술 없이도 재미있게 놀 수 있나요?', a: '이 화면의 게임은 모두 술 없이 하는 규칙으로 적었어요. 벌칙도 노래 한 소절이나 뒷정리 돕기처럼 가벼운 것으로 안내해요.' },
    { q: '파티룸에서 게임할 때 주의할 점은요?', a: '뛰거나 구르는 동작은 아래층에 소리가 울려요. 밤 10시 이후에는 조용한 게임으로 바꾸고, 공간마다 정해 둔 소음 규칙을 먼저 확인하세요.' },
  ];
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">PARTY GAMES</p>
  <h1>파티게임 <em>${GAMES.length}가지</em> 하는 법</h1>
  <p class="lead">생일파티, 송년회, 워크숍, 가족 모임에서 바로 할 수 있는 게임을 규칙과 진행 순서까지 정리했어요. 질문 카드와 제시어는 이 화면에서 바로 뽑아 쓸 수 있어요.</p>
  ${playNav('games')}
  <div class="gm-filter" data-game-filter>
    <div class="chips"><button type="button" class="chip on" data-fc="">전체</button>${Object.entries(CATS).map(([k, [n]]) => `<button type="button" class="chip" data-fc="${k}">${esc(n)}</button>`).join('')}</div>
    <div class="chips"><button type="button" class="chip on" data-fn="0">인원 상관없이</button>${[[2, '둘이서'], [4, '4명'], [6, '6명'], [10, '10명'], [20, '20명 이상']].map(([n, t]) => `<button type="button" class="chip" data-fn="${n}">${t}</button>`).join('')}</div>
  </div>
  <div class="gm-grid">${GAMES.map(gameCard).join('')}</div>
  <p class="muted" data-game-empty hidden>조건에 맞는 게임이 없어요. 인원이나 분류를 바꿔 보세요.</p>
</div></section>
<section class="sec"><div class="wrap">
  <h2 class="pl-h2">모임별 추천 순서</h2>
  <div class="gm-sets">${SETS.map(([t, list]) => `<div class="gm-set"><b>${esc(t)}</b><ol>${list.map(s => { const g = gameBySlug(s); return g ? `<li><a href="/games/${g.slug}">${esc(g.name)}</a><small>${g.mins}분</small></li>` : ''; }).join('')}</ol></div>`).join('')}</div>
</div></section>
<section class="sec"><div class="wrap narrow"><h2 class="pl-h2">게임 고르는 기준</h2>
  <div class="prose"><p>게임은 인원, 사이, 공간 세 가지로 고르면 실패가 적어요. <b>인원</b>이 여섯 명을 넘으면 한 사람씩 돌아가는 게임보다 팀으로 나누는 게임이 덜 지루해요. <b>사이</b>가 아직 어색하면 벌칙이 있는 게임보다 질문 카드처럼 이야기하는 게임을 먼저 하세요. <b>공간</b>은 소리와 넓이를 봐요. 방음이 약하거나 밤이 깊으면 조용한 게임을, TV나 빔프로젝터가 있으면 <a href="/room">폰 연결 게임</a>을 고르면 돼요.</p>
  <p>한 게임은 15분을 넘기지 않는 편이 좋아요. 두 시간 모임이라면 가벼운 게임 하나, 팀 게임 하나, 이야기하는 게임 하나면 충분해요. 진행표가 필요하면 <a href="/planner#timetable">파티 플래너</a>에서 만들어 보세요.</p></div>
  ${faqHtml(faqs)}
</div></section>
${guideLinks(['partyroom-games-no-prep', 'icebreaking-for-first-meeting', 'phone-connect-games-guide', 'party-timetable-3hours'])}
${findBand()}${playScript}`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'play', extraHead: playHead,
    title: `파티게임 ${GAMES.length}가지 하는 법 — 준비물 없는 게임부터 팀 대항까지 | ${settings.site_name}`,
    description: `라이어 게임, 밸런스 게임, 몸으로 말해요, 초성 퀴즈, 마피아, 윷놀이까지 파티게임 ${GAMES.length}가지의 규칙과 진행 순서, 꿀팁. 질문 카드와 제시어를 화면에서 바로 뽑아 써요.`,
    keywords: '파티 게임, 파티게임 추천, 모임 게임, 실내 게임, 단체 게임, 아이스브레이킹 게임, 송년회 게임, 생일파티 게임, 준비물 없는 게임, 술 없는 게임',
    canonical: `${site}/games`, og: { image: ogImage(site, PAGE_IMG.games.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'ItemList', name: '파티게임', numberOfItems: GAMES.length, itemListElement: GAMES.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/games/${g.slug}`, name: g.name })) }],
    body,
  }));
}

const SPACE_TIP = {
  l: '소리가 커지는 게임이에요. 방음이 되는 공간인지, 밤 몇 시까지 소리를 낼 수 있는지 예약 전에 확인하세요. 뛰는 동작은 아래층에 울리니 제자리에서 하도록 정해 두면 좋아요.',
  m: '보통 대화 정도의 소리가 나요. 대부분의 파티룸에서 시간에 상관없이 할 수 있어요. 둥글게 앉을 수 있는 테이블이나 좌식 공간이면 더 편해요.',
  q: '조용히 할 수 있어서 늦은 밤이나 주택가에 있는 파티룸에서도 괜찮아요. 조명을 조금 낮추면 집중이 더 잘 돼요.',
};

function sampleList(g) {
  const pl = g.play; if (!pl || pl.k !== 'deck') return '';
  const d = DECKS[pl.deck]; let items = [];
  if (pl.mode === 'ab') items = d.slice(0, 12).map(x => `${x[0]} vs ${x[1]}`);
  else if (pl.mode === 'qa') items = d.slice(0, 10).map(x => `${x[0]} → ${x[1]}`);
  else if (pl.mode === 'ox') items = d.slice(0, 10).map(x => `${x[0]} (${x[1]})`);
  else if (pl.mode === 'chosung') items = Object.entries(d).map(([c, w]) => `${c}: ${w.slice(0, 6).join(', ')}`);
  else items = d.slice(0, 12);
  const label = { ab: '질문 예시', qa: '문제 예시', ox: '문제 예시', chosung: '주제별 낱말 예시', tm: '진실 질문 예시' }[pl.mode] || '질문 예시';
  return `<h2 class="pl-h2">${esc(g.name)} ${label}</h2><ul class="pl-samples">${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="muted">위 화면에서 "다음 카드"를 누르면 더 많은 ${label.replace(' 예시', '')}을 볼 수 있어요.</p>`;
}

function playBlock(g) {
  const pl = g.play; let stage = '', data = null;
  if (!pl) return { stage: '', data: null };
  if (pl.k === 'deck') { stage = `<div data-play="deck" data-mode="${pl.mode}"></div>`; data = { deck: DECKS[pl.deck], deck2: pl.deck2 ? DECKS[pl.deck2] : undefined }; }
  else if (pl.k === 'words') { stage = `<div data-play="words" data-sec="${pl.sec || 60}"></div>`; data = { deck: DECKS.words }; }
  else if (pl.k === 'liar') { stage = '<div data-play="liar"></div>'; data = { deck: DECKS.liar }; }
  else if (pl.k === 'mafia' || pl.k === 'santa' || pl.k === 'updown') { stage = `<div data-play="${pl.k}"></div>`; data = {}; }
  else if (pl.k === 'tool') stage = `<div class="pl-link"><p>이 게임은 놀이터 도구와 함께 하면 편해요.</p><a class="btn btn-p btn-lg" href="${pl.href}">${esc(pl.label)}</a></div>`;
  else if (pl.k === 'room') stage = `<div class="pl-link"><p>TV에 문제를 띄우고 각자 휴대폰으로 답해요. 설치도 가입도 없어요.</p><a class="btn btn-p btn-lg" href="/room?g=${pl.room}">방 만들고 시작하기</a></div>`;
  const room = pl.room && pl.k !== 'room' ? `<p class="pl-alt">여럿이 각자 휴대폰으로 하고 싶다면 <a href="/room?g=${pl.room}">폰 연결로 하기</a> · 멀리 있는 친구와는 <a href="/live">온라인 파티룸</a></p>` : '';
  return { stage: `<div class="pl-box" id="play"><p class="pl-box-t">바로 하기</p>${stage}</div>${room}`, data };
}

const GUIDE_BY_CAT = {
  talk: ['partyroom-games-no-prep', 'partyroom-noise-manners'],
  body: ['party-timetable-3hours', 'partyroom-noise-manners'],
  quiz: ['phone-connect-games-guide', 'workshop-partyroom-guide'],
  ice: ['icebreaking-for-first-meeting', 'find-party-members'],
  paper: ['partyroom-games-no-prep', 'christmas-party-partyroom'],
  family: ['family-gathering-partyroom', 'kids-party-partyroom-guide'],
};

function gamePage(p, g) {
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티게임', href: '/games' }, { name: g.name, href: `/games/${g.slug}` }], site);
  const faqs = g.faq.map(([q, a]) => ({ q, a }));
  const { stage, data } = playBlock(g);
  const same = GAMES.filter(x => x.cat === g.cat && x.slug !== g.slug).slice(0, 4);
  const others = GAMES.filter(x => x.cat !== g.cat && x.min <= g.max && x.max >= g.min).slice(0, 4 - Math.min(4, same.length) + 2);
  const url = `${site}/games/${g.slug}`;
  const body = `<article class="sec sec-top"><div class="wrap narrow">${bc.html}
  <span class="gm-cat c-${g.cat}">${esc(CATS[g.cat][0])}</span>
  <h1>${esc(g.name)} 하는 법</h1>
  <p class="lead">${esc(g.one)}. 규칙과 진행 순서, 더 재미있게 하는 요령을 정리했어요.</p>
  <figure class="art-cover gm-cover">${brandImg(GAME_CAT_IMG[g.cat][0], GAME_CAT_IMG[g.cat][1], { lazy: false })}</figure>
  <dl class="gm-spec"><div><dt>인원</dt><dd>${people(g)}</dd></div><div><dt>걸리는 시간</dt><dd>${g.mins}분 안팎</dd></div><div><dt>준비물</dt><dd>${esc(g.prep)}</dd></div><div><dt>소리</dt><dd>${NOISE[g.noise]}</dd></div></dl>
  <h2 class="pl-h2">30초 규칙</h2>
  <ul class="pl-rule">${g.rule.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
  ${stage}
  <h2 class="pl-h2">진행 순서</h2>
  <ol class="pl-steps">${g.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
  <h2 class="pl-h2">더 재미있게 하는 요령</h2>
  <ul class="pl-tips">${g.tips.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
  ${g.vars.length ? `<h2 class="pl-h2">바꿔서 하는 규칙</h2><div class="pl-vars">${g.vars.map(([t, d]) => `<div><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>` : ''}
  ${sampleList(g)}
  <h2 class="pl-h2">파티룸에서 할 때</h2>
  <p class="pl-p">${SPACE_TIP[g.noise]}${/TV/.test(g.prep) ? ' TV나 빔프로젝터가 있는 공간을 고르면 화면을 함께 보기 좋아요.' : ''} <a href="/theme/game">게임하기 좋은 파티룸 보기</a></p>
  ${faqHtml(faqs)}
  <div class="post-a"><button type="button" class="btn btn-o" data-share="${url}">공유</button><a class="btn btn-o" href="/play">놀이터 도구</a><a class="btn btn-p" href="/games">다른 게임 보기</a></div>
</div></article>
<section class="sec"><div class="wrap"><h2 class="pl-h2">이어서 하기 좋은 게임</h2><div class="gm-grid">${[...same, ...others].slice(0, 4).map(gameCard).join('')}</div></div></section>
${guideLinks(GUIDE_BY_CAT[g.cat])}
${findBand()}
${data ? playData(data) : ''}${playScript}`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'play', extraHead: playHead,
    title: `${g.name} 하는 법 — 규칙·진행 순서·꿀팁 (${people(g)}) | ${settings.site_name}`,
    description: `${g.name} 규칙: ${g.rule.join(' ')} ${people(g)}, ${g.mins}분 안팎.${g.play && g.play.k !== 'tool' ? ' 화면에서 바로 할 수 있어요.' : ''}`.slice(0, 160),
    keywords: [g.name, ...g.alias, `${g.name} 하는 법`, `${g.name} 규칙`, '파티 게임', '모임 게임'].join(', '),
    canonical: url, og: { type: 'article', image: ogImage(site, GAME_CAT_IMG[g.cat][0]) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'HowTo', name: `${g.name} 하는 법`, description: g.one, totalTime: `PT${g.mins}M`, supply: g.prep === '없음' ? undefined : [{ '@type': 'HowToSupply', name: g.prep }], step: g.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })) }],
    body,
  }));
}
