// /live — 온라인 파티룸: 멀리 있는 친구와 링크 하나로 모여 게임하고 이야기하는 방
import { pageCtx } from '../../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../../lib/html.js';
import { html, esc } from '../../lib/util.js';
import { ROOM_GAMES } from '../../lib/room.js';
import { playHead, playNav, guideLinks } from '../../lib/play-ui.js';
import { PAGE_IMG, pageFigure, ogImage } from '../../lib/media.js';
import { ASSET_V } from '../../lib/asset-version.js';
import { notFound } from '../[[path]].js';
import { screen } from '../room/[[path]].js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const parts = (context.params.path || []).filter(Boolean);
  if (!parts.length) return landing(p);
  if (parts.length === 2 && parts[0] === 'r' && /^\d{5}$/.test(parts[1])) return screen(p, 'online', parts[1]);
  return notFound(p);
}

function landing(p) {
  const { settings, site } = p;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '파티게임', href: '/games' }, { name: '온라인 파티룸', href: '/live' }], site);
  const faqs = [
    { q: '온라인 파티룸은 무엇인가요?', a: '링크 하나로 친구들이 모이는 온라인 방이에요. 각자 휴대폰이나 컴퓨터로 들어와 채팅하고, 퀴즈쇼·밸런스 게임·라이어 게임 같은 게임을 함께 해요.' },
    { q: '화상 통화가 되나요?', a: '영상과 음성은 지원하지 않아요. 평소 쓰는 영상 통화나 단체 통화를 켜 두고, 온라인 파티룸은 게임 화면으로 쓰면 가장 좋아요.' },
    { q: '모르는 사람이 들어올 수 있나요?', a: '방은 공개 목록에 나오지 않아요. 초대 링크나 방 번호를 받은 사람만 들어올 수 있고, 방을 만든 사람은 대기 화면에서 참가자를 내보낼 수 있어요.' },
    { q: '비용이 드나요?', a: '무료예요. 설치도 회원 가입도 필요 없어요.' },
    { q: '방과 대화는 언제 지워지나요?', a: '방을 만든 지 하루가 지나면 방, 점수, 채팅이 모두 지워져요.' },
    { q: '실제로 만나서 놀 공간도 찾을 수 있나요?', a: '오늘·내일 비어 있는 파티룸을 지역과 인원으로 찾을 수 있어요. 온라인에서 날짜를 정하고 오프라인 모임으로 이어 가 보세요.' },
  ];
  const uses = [['생일 전날 밤', '자정에 맞춰 모여 축하 메시지를 보내고 밸런스 게임으로 한바탕 웃어요.'], ['멀리 사는 친구들과', '사는 곳이 달라 자주 못 보는 친구들과 퀴즈쇼 한 판. 점수가 자동으로 매겨져요.'], ['모임 전 아이스브레이킹', '처음 만나는 동호회 사람들과 미리 이미지 게임으로 얼굴을 익혀요.'], ['재택 근무 팀 회식', '화상 회의를 켜 둔 채 라이어 게임을 하면 30분이 금방 가요.']];
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">ONLINE PARTYROOM</p>
  <h1>온라인 파티룸 <em>멀리 있어도, 링크 하나로</em></h1>
  <p class="lead">방을 만들고 링크를 보내면 끝. 각자 화면에서 채팅하고 게임 여섯 가지를 함께 해요. 설치도 가입도 없어요.</p>
  ${playNav('live')}
  <div class="rm-start">
    <form class="rm-card" data-room-create="online"><b>온라인 파티룸 만들기</b>
      <label>방 이름<input name="name" maxlength="24" placeholder="예: 지은이 생일 전야제"></label>
      <label>내 별명<input name="nick" maxlength="10" required placeholder="예: 민수"></label>
      <div class="rm-av" data-av-pick></div><input type="hidden" name="avatar">
      <p class="msg"></p><button class="btn btn-p btn-lg" type="submit">방 만들기</button></form>
    <form class="rm-card" data-room-enter="online"><b>초대받았나요?</b><p>받은 링크를 누르면 바로 들어가요. 방 번호만 알면 여기에 넣어 주세요.</p><input name="code" inputmode="numeric" maxlength="5" placeholder="방 번호" aria-label="방 번호" required><p class="msg"></p><button class="btn btn-d btn-lg" type="submit">들어가기</button></form>
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <h2 class="pl-h2">이럴 때 열어 보세요</h2>
  <div class="pl-use">${uses.map(([t, d]) => `<div><b>${t}</b><p>${d}</p></div>`).join('')}</div>
  <h2 class="pl-h2">함께 하는 게임</h2>
  <div class="gm-grid">${Object.entries(ROOM_GAMES).map(([k, v]) => `<a class="gm-card" href="/games/${v.slug}"><span class="gm-cat c-ice">온라인</span><b>${esc(v.name)}</b><p>${esc(v.desc)}</p><span class="gm-meta">${v.min}명부터 · 규칙 보기</span></a>`).join('')}</div>
  ${pageFigure(PAGE_IMG.live.img, PAGE_IMG.live.alt)}
</div></section>
<section class="sec"><div class="wrap narrow">
  <h2 class="pl-h2">지켜 주세요</h2>
  <ul class="pl-tips"><li>초대 링크는 함께할 사람에게만 보내 주세요.</li><li>채팅에 전화번호를 적으면 자동으로 가려져요. 개인 정보는 적지 않는 편이 안전해요.</li><li>다른 사람을 불편하게 하는 말은 하지 않아요. 방을 만든 사람은 참가자를 내보낼 수 있어요.</li></ul>
  ${faqHtml(faqs)}
</div></section>
${guideLinks(['online-party-guide', 'icebreaking-for-first-meeting', 'new-year-countdown-party'])}
<section class="sec"><div class="wrap"><div class="pl-band"><div><b>다음엔 진짜로 모여 볼까요?</b><p>오늘·내일 비어 있는 파티룸을 할인가로 찾아보세요.</p></div><div class="pl-band-a"><a class="btn btn-d" href="/spaces">파티룸 찾기</a><a class="btn btn-o" href="/invite">초대장 만들기</a></div></div></div></section>
<script src="/assets/room.js?v=${ASSET_V}" defer></script>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'play', extraHead: playHead,
    title: `온라인 파티룸 — 링크 하나로 모여 게임하는 무료 온라인 모임 방 | ${settings.site_name}`,
    description: '멀리 있는 친구와 링크 하나로 모이는 온라인 파티룸. 채팅하며 퀴즈쇼, 밸런스 게임, 이미지 게임, 라이어 게임을 함께 해요. 설치와 가입 없이 무료.',
    keywords: '온라인 파티룸, 온라인 모임, 랜선 파티, 온라인 파티 게임, 비대면 모임 게임, 랜선 생일파티, 온라인 송년회, 온라인 아이스브레이킹',
    canonical: `${site}/live`, og: { image: ogImage(site, PAGE_IMG.live.img) },
    jsonld: [bc.ld, faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'WebApplication', name: `온라인 파티룸 — ${settings.site_name}`, url: `${site}/live`, applicationCategory: 'SocialNetworkingApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } }],
    body,
  }));
}
