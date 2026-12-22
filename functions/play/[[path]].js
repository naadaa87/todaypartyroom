// /play — 놀이터(파티 도구) 모음과 도구별 화면
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc } from '../../lib/util.js';
import { TOOLS, toolBySlug, GAMES } from '../../lib/play-data.js';
import { PENALTY, MENU, MISSION, TOAST } from '../../lib/play-decks.js';
import { playHead, playScript, playData, toolCard, playNav, findBand, gameCard, guideLinks } from '../../lib/play-ui.js';
import { PAGE_IMG, pageFigure, ogImage } from '../../lib/media.js';
import { notFound } from '../[[path]].js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const parts = (context.params.path || []).filter(Boolean);
  if (!parts.length) return hub(p);
  const tool = parts.length === 1 ? toolBySlug(parts[0]) : null;
  if (!tool) return notFound(p);
  return toolPage(p, tool);
}

function hub(p) {
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '놀이터', href: '/play' }], site);
  const faqs = [
    { q: '놀이터 도구는 무료인가요?', a: '모두 무료예요. 앱 설치도 회원 가입도 필요 없고, 휴대폰이나 노트북 브라우저에서 바로 써요.' },
    { q: '입력한 이름은 어디에 저장되나요?', a: '이름과 점수는 쓰고 있는 기기에만 저장돼요. 서버로 보내지 않아서 다른 사람이 볼 수 없어요.' },
    { q: '파티룸 TV에 띄울 수 있나요?', a: '노트북을 HDMI로 연결하거나 휴대폰 화면을 미러링하면 TV로 함께 볼 수 있어요. 타이머와 돌림판은 큰 화면에서 보기 좋게 만들었어요.' },
    { q: '벌칙은 어떤 내용인가요?', a: '노래 한 소절, 칭찬 세 가지, 뒷정리 돕기처럼 가볍게 웃고 넘어갈 수 있는 것만 담았어요. 술을 권하는 벌칙은 없어요.' },
  ];
  const picks = ['liar-game', 'balance-game', 'charades', 'manito'].map(s => GAMES.find(g => g.slug === s));
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">PLAYGROUND</p>
  <h1>놀이터 <em>파티 도구 ${TOOLS.length}가지</em></h1>
  <p class="lead">팀 나누기, 사다리 타기, 돌림판 룰렛, 타이머, 점수판까지. 모임에서 바로 꺼내 쓰는 도구를 모았어요. 설치도 가입도 없어요.</p>
  ${playNav('play')}
  <div class="tl-grid">${TOOLS.map(toolCard).join('')}</div>
</div></section>
<section class="sec"><div class="wrap">
  <h2 class="pl-h2">이럴 때 이렇게 써요</h2>
  <div class="pl-use">
    <div><b>입실하자마자</b><p><a href="/play/teams">팀 나누기</a>로 편을 가르고 <a href="/play/order">순서 정하기</a>로 첫 차례를 정해요.</p></div>
    <div><b>게임 중에</b><p><a href="/play/timer">타이머</a>를 TV에 띄우고 <a href="/play/score">점수판</a>으로 팀 점수를 적어요.</p></div>
    <div><b>진 팀이 나오면</b><p><a href="/play/penalty">벌칙 룰렛</a>을 돌리거나 <a href="/play/ladder">사다리</a>로 뒷정리 당번을 뽑아요.</p></div>
    <div><b>배가 고파지면</b><p><a href="/play/wheel">돌림판</a>에 메뉴를 넣고 돌려요. 계산은 <a href="/planner#split">N빵 계산기</a>로.</p></div>
  </div>
</div></section>
<section class="sec"><div class="wrap"><h2 class="pl-h2">도구와 같이 하면 좋은 게임</h2><div class="gm-grid">${picks.map(gameCard).join('')}</div><p class="pl-more"><a class="btn btn-o" href="/games">파티게임 전부 보기</a></p></div></section>
<section class="sec"><div class="wrap narrow">${faqHtml(faqs)}</div></section>
${guideLinks(['party-timetable-3hours', 'partyroom-games-no-prep', 'treasurer-guide'])}
${findBand()}`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'play', extraHead: playHead,
    title: `놀이터 — 팀 나누기·사다리 타기·룰렛·타이머 파티 도구 ${TOOLS.length}가지 | ${settings.site_name}`,
    description: `팀 나누기, 사다리 타기, 돌림판 룰렛, 벌칙 룰렛, 행운 번호 추첨, 타이머, 점수판, 윷 던지기까지. 설치와 가입 없이 바로 쓰는 무료 파티 도구 ${TOOLS.length}가지.`,
    keywords: '파티 도구, 팀 나누기, 사다리 타기, 돌림판, 룰렛 돌리기, 벌칙 룰렛, 제비뽑기, 온라인 타이머, 점수판, 윷 던지기',
    canonical: `${site}/play`, og: { image: ogImage(site, PAGE_IMG.play.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'ItemList', name: '파티 도구', itemListElement: TOOLS.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}/play/${t.slug}`, name: t.name })) }],
    body,
  }));
}

// 도구별 쓰임새: 어떤 순간에 꺼내 쓰는지
const USES = {
  teams: ['처음 만난 사람이 많을 때 아는 사람끼리 뭉치지 않게 섞기', '요리·꾸미기·설거지 조 나누기', '게임이 한쪽으로 기울면 다시 섞기'],
  order: ['노래 부르는 순서나 선물 고르는 순서 정하기', '자기소개를 누가 먼저 할지 정하기', '보드게임 첫 차례 정하기'],
  pick: ['배달 받으러 갈 사람 뽑기', '마피아 게임 사회자나 술래 정하기', '마지막 케이크 한 조각의 주인 정하기'],
  ladder: ['벌칙과 상품을 섞어 두근두근하게 나누기', '뒷정리 구역 나누기', '커피 살 사람 정하기'],
  wheel: ['저녁 메뉴를 못 정할 때 후보를 넣고 돌리기', '생일 선물이나 소소한 상품 추첨', '다음에 할 게임 고르기'],
  penalty: ['진 팀에게 가벼운 벌칙 주기', '어색한 분위기를 한 번에 풀기', '벌칙이 마음에 안 들면 한 번만 다시 돌리는 규칙 두기'],
  dice: ['주사위를 잃어버린 보드게임 살리기', '숫자가 큰 사람이 먼저 하는 순서 정하기', '동전 던지기로 둘 중 하나 고르기'],
  lots: ['입장 순서대로 번호를 주고 경품 추첨하기', '빙고 숫자 부르기', '좌석 번호 정하기'],
  timer: ['스피드 퀴즈와 몸으로 말해요의 제한 시간 재기', '워크숍 발표 시간을 화면에 띄우기', '퇴실 30분 전 정리 시작 알리기'],
  score: ['팀 대항전 점수를 TV에 띄워 함께 보기', '노래방 점수 대결 기록하기', '여러 게임 점수를 합쳐 최종 우승 팀 뽑기'],
  yut: ['윷과 담요가 없을 때 말판만 놓고 바로 시작하기', '명절 가족 모임에서 아이도 함께 던지기', '여러 팀이 한 화면을 보며 진행하기'],
  toast: ['송년회나 신년회에서 건배사를 부탁받았을 때', '돌아가며 한 사람씩 뽑아 읽기', '술 대신 음료로 건배할 때 분위기 띄우기'],
};
function toolPage(p, t) {
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '놀이터', href: '/play' }, { name: t.name, href: `/play/${t.slug}` }], site);
  const faqs = t.faq.map(([q, a]) => ({ q, a }));
  const data = { penalty: PENALTY, menu: MENU, mission: MISSION, toast: TOAST };
  const related = GAMES.filter(g => g.play && g.play.href === `/play/${t.slug}`);
  const body = `<section class="sec sec-top"><div class="wrap narrow">${bc.html}
  <h1><span class="tl-h-ic" aria-hidden="true">${t.icon}</span> ${esc(t.name)}</h1>
  <p class="lead">${esc(t.one)}. 설치 없이 이 화면에서 바로 써요.</p>
  <div class="pl-box" id="play"><div data-play="${t.slug}"></div></div>
  <h2 class="pl-h2">쓰는 방법</h2>
  <ol class="pl-steps">${t.how.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
  ${USES[t.slug] ? `<h2 class="pl-h2">이럴 때 꺼내 쓰세요</h2><ul class="tip-list">${USES[t.slug].map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  ${related.length ? `<h2 class="pl-h2">이 도구를 쓰는 게임</h2><div class="chips">${related.map(g => `<a class="chip" href="/games/${g.slug}">${esc(g.name)}</a>`).join('')}</div>` : ''}
  ${faqHtml(faqs)}
  <h2 class="pl-h2">다른 도구</h2>
  <div class="chips">${TOOLS.filter(x => x.slug !== t.slug).map(x => `<a class="chip" href="/play/${x.slug}">${x.icon} ${esc(x.name)}</a>`).join('')}</div>
</div></section>
${findBand()}
${playData(data)}${playScript}`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'play', extraHead: playHead,
    title: `${t.name} — 설치 없이 바로 쓰는 무료 파티 도구 | ${settings.site_name}`,
    description: `${t.one}. ${t.how[0]} 앱 설치와 가입 없이 휴대폰·노트북에서 바로 쓰는 ${t.name} 도구.`,
    keywords: t.kw, canonical: `${site}/play/${t.slug}`, og: { image: ogImage(site, PAGE_IMG.play.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'WebApplication', name: `${t.name} — ${settings.site_name}`, url: `${site}/play/${t.slug}`, applicationCategory: 'GameApplication', operatingSystem: 'Any', inLanguage: 'ko', description: t.one, offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } }],
    body,
  }));
}
