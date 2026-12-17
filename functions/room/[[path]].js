// /room — 폰 연결 게임: TV에 띄우고 각자 휴대폰으로 답하는 방
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc } from '../../lib/util.js';
import { ROOM_GAMES } from '../../lib/room.js';
import { playHead, playNav, findBand, guideLinks } from '../../lib/play-ui.js';
import { PAGE_IMG, pageFigure, ogImage } from '../../lib/media.js';
import { ASSET_V } from '../../lib/asset-version.js';
import { notFound } from '../[[path]].js';

export const roomScripts = `<script src="/assets/qrcode.js?v=${ASSET_V}" defer></script><script src="/assets/room.js?v=${ASSET_V}" defer></script>`;

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const parts = (context.params.path || []).filter(Boolean);
  if (!parts.length) return landing(p);
  if (parts.length === 2 && (parts[0] === 'tv' || parts[0] === 'p') && /^\d{5}$/.test(parts[1])) return screen(p, parts[0] === 'tv' ? 'tv' : 'phone', parts[1]);
  return notFound(p);
}

export function screen(p, role, code) {
  const { settings, site } = p;
  const body = `<div class="rm rm-${role}" data-room data-role="${role}" data-code="${code}" data-site="${esc(site)}"><p class="rm-load">방에 들어가는 중…</p></div>${roomScripts}`;
  return html(layout({ settings, regions: p.regions, region: p.region, site, nav: 'play', extraHead: playHead, bodyClass: 'pg-room', noindex: true, title: `${role === 'online' ? '온라인 파티룸' : '폰 연결 게임'} ${code} — ${settings.site_name}`, description: '방 번호로 모여 함께 하는 파티게임', body }));
}

function landing(p) {
  const { settings, site } = p;
  const g = ROOM_GAMES[p.url.searchParams.get('g')] ? p.url.searchParams.get('g') : '';
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티게임', href: '/games' }, { name: '폰 연결 게임', href: '/room' }], site);
  const faqs = [
    { q: '앱을 설치하거나 가입해야 하나요?', a: '아니요. 방을 만드는 사람도, 들어오는 사람도 설치나 가입 없이 휴대폰 브라우저에서 바로 해요. 별명만 정하면 돼요.' },
    { q: 'TV가 없으면 못 하나요?', a: '노트북이나 태블릿을 가운데 두고 해도 돼요. 화면이 하나도 없다면 진행자 휴대폰을 리모컨으로 쓰고 문제를 읽어 주세요.' },
    { q: '파티룸 TV에는 어떻게 띄우나요?', a: '노트북을 HDMI로 연결하거나, 스마트 TV의 인터넷 브라우저에서 partyroom.life/room 을 열면 돼요. 휴대폰 화면 미러링을 지원하는 TV라면 미러링해도 좋아요.' },
    { q: '몇 명까지 들어올 수 있나요?', a: '한 방에 서른 명까지 들어올 수 있어요. 퀴즈쇼와 OX 퀴즈는 혼자서도 되고, 이미지 게임과 라이어 게임은 세 명부터 할 수 있어요.' },
    { q: '방은 언제까지 남아 있나요?', a: '만든 지 하루가 지나면 방과 점수가 모두 지워져요. 별명 말고는 개인 정보를 받지 않아요.' },
    { q: '멀리 있는 친구와도 할 수 있나요?', a: '같은 자리에 모이지 않았다면 온라인 파티룸을 쓰세요. 각자 화면에서 문제와 결과를 보고 채팅도 할 수 있어요.' },
  ];
  const steps = [['방 만들기', 'TV에 연결한 노트북이나 스마트 TV에서 "방 만들기"를 눌러요. 방 번호와 QR이 화면에 떠요.'], ['휴대폰으로 입장', '각자 휴대폰 카메라로 QR을 찍거나, 이 화면에서 방 번호 다섯 자리를 넣어요. 별명을 정하면 끝.'], ['게임 고르고 시작', 'TV 화면에서 게임과 문제 수를 고르면 바로 시작해요. 답은 각자 휴대폰에서 눌러요.']];
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">PHONE CONNECT</p>
  <h1>폰 연결 게임 <em>TV에 띄우고, 각자 폰으로</em></h1>
  <p class="lead">파티룸 TV에 문제를 띄우고 각자 휴대폰으로 답해요. 퀴즈쇼, OX 퀴즈, 밸런스 게임, 이미지 게임, 라이어 게임, 초성 퀴즈 여섯 가지를 설치 없이 바로 할 수 있어요.</p>
  ${playNav('room')}
  <div class="rm-start">
    <form class="rm-card" data-room-create="tv" data-game="${g}"><b>방 만들기</b><p>TV·노트북처럼 다 같이 볼 화면에서 눌러 주세요.</p><p class="msg"></p><button class="btn btn-p btn-lg" type="submit">방 만들고 시작하기</button></form>
    <form class="rm-card" data-room-enter="tv"><b>방 번호로 들어가기</b><p>화면에 뜬 숫자 다섯 자리를 넣어 주세요.</p><input name="code" inputmode="numeric" maxlength="5" placeholder="방 번호" aria-label="방 번호" required><p class="msg"></p><button class="btn btn-d btn-lg" type="submit">들어가기</button></form>
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <h2 class="pl-h2">세 단계면 시작해요</h2>
  <ol class="rm-how">${steps.map(([t, d]) => `<li><b>${t}</b><p>${d}</p></li>`).join('')}</ol>
  <h2 class="pl-h2">할 수 있는 게임 ${Object.keys(ROOM_GAMES).length}가지</h2>
  <div class="gm-grid">${Object.entries(ROOM_GAMES).map(([k, v]) => `<a class="gm-card" href="/games/${v.slug}"><span class="gm-cat c-quiz">폰 연결</span><b>${esc(v.name)}</b><p>${esc(v.desc)}</p><span class="gm-meta">${v.min}명부터 · 규칙 보기</span></a>`).join('')}</div>
  ${pageFigure(PAGE_IMG.room.img, PAGE_IMG.room.alt)}
</div></section>
<section class="sec"><div class="wrap narrow">
  <h2 class="pl-h2">이럴 때 좋아요</h2>
  <div class="prose"><p>인원이 여섯 명을 넘으면 한 사람씩 돌아가며 답하는 게임은 기다리는 시간이 길어져요. 폰 연결 게임은 모두가 동시에 답하니 열 명이 넘어도 지루하지 않아요. 이미지 게임처럼 누가 누구를 골랐는지 드러나면 곤란한 투표도 휴대폰으로 하면 솔직해져요.</p>
  <p>빔프로젝터나 큰 TV가 있는 파티룸이라면 입실하고 음식을 기다리는 10분 동안 퀴즈쇼 다섯 문제로 시작해 보세요. 점수는 자동으로 계산돼요.</p></div>
  ${faqHtml(faqs)}
</div></section>
${guideLinks(['phone-connect-games-guide', 'partyroom-games-no-prep', 'reunion-partyroom-guide'])}
${findBand('TV·빔프로젝터가 있는 파티룸 찾기', '큰 화면이 있는 공간이면 폰 연결 게임이 훨씬 재미있어요.')}
<script src="/assets/room.js?v=${ASSET_V}" defer></script>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'play', extraHead: playHead,
    title: `폰 연결 게임 — TV에 띄우고 각자 폰으로 하는 파티게임 6가지 | ${settings.site_name}`,
    description: 'TV에 문제를 띄우고 각자 휴대폰으로 답하는 파티게임. 퀴즈쇼, OX 퀴즈, 밸런스 게임, 이미지 게임, 라이어 게임, 초성 퀴즈를 설치와 가입 없이 QR로 바로 시작해요.',
    keywords: '폰 연결 게임, TV 게임, 휴대폰으로 하는 파티 게임, 단체 퀴즈 게임, 모임 퀴즈, QR 게임, 파티룸 게임, 온라인 퀴즈쇼',
    canonical: `${site}/room`, og: { image: ogImage(site, PAGE_IMG.room.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'HowTo', name: '폰 연결 게임 시작하는 법', step: steps.map(([t, d], i) => ({ '@type': 'HowToStep', position: i + 1, name: t, text: d })) },
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: `폰 연결 게임 — ${settings.site_name}`, url: `${site}/room`, applicationCategory: 'GameApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } }],
    body,
  }));
}
