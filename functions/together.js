// /together — 같이 놀기: 파티팀 모집, 모임, 파티룸 구해요, 이벤트, 커뮤니티
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { listPosts, postRow } from '../lib/community.js';
import { playHead, guideLinks } from '../lib/play-ui.js';
import { PAGE_IMG, ogImage } from '../lib/media.js';
import { hubCard } from './prep.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const [crew, meetup, wanted] = await Promise.all([listPosts(p.db, { board: 'crew', size: 4 }), listPosts(p.db, { board: 'meetup', size: 4 }), listPosts(p.db, { board: 'wanted', size: 3 })]);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '같이 놀기', href: '/together' }], site);
  const faqs = [
    { q: '파티팀 모집은 무엇인가요?', a: '파티룸을 같이 빌릴 사람을 찾는 게시판이에요. 날짜와 지역, 모집 인원, 1인 예상 비용을 올리면 다른 회원이 참여 신청을 눌러요. 인원이 모이면 공간을 예약하고 비용을 나눠 내면 돼요.' },
    { q: '모임 게시판은 파티팀 모집과 어떻게 다른가요?', a: '파티팀 모집은 날짜가 정해진 한 번의 모임이고, 모임 게시판은 보드게임이나 독서처럼 꾸준히 만나는 취미 모임을 소개하는 곳이에요.' },
    { q: '참여하려면 가입해야 하나요?', a: '글을 쓰거나 참여 신청을 하려면 무료 회원 가입이 필요해요. 누가 신청했는지 서로 확인할 수 있어야 안전하기 때문이에요. 글을 읽는 것은 가입 없이 할 수 있어요.' },
    { q: '모르는 사람과 만나도 안전한가요?', a: '처음 만나는 자리는 파티룸처럼 여럿이 함께하는 공간에서 열고, 회비는 현장에서 나눠 내세요. 돈을 먼저 보내 달라는 요청, 투자·종교·판매 권유가 있는 글은 신고해 주세요. 확인되면 글을 숨기고 이용을 제한해요.' },
    { q: '이런 모임은 올릴 수 없어요', a: '도박이나 사행성 모임, 투자·다단계·종교 권유, 이성 만남을 목적으로 한 모임, 미성년자에게 맞지 않는 모임은 올릴 수 없어요.' },
  ];
  const list = (rows, empty, href, label) => (rows.length ? `<div class="plist">${rows.map(postRow).join('')}</div>` : `<div class="empty sm"><p>${empty}</p><a class="btn btn-o" href="${href}" data-need-login>${label}</a></div>`);
  const body = `<section class="sec sec-top"><div class="wrap">${bc.html}
  <p class="pl-eyebrow">TOGETHER</p>
  <h1>같이 놀기 <em>같이 갈 사람, 여기서 찾아요</em></h1>
  <p class="lead">파티룸을 같이 빌릴 사람을 모으고, 꾸준히 만나는 모임을 찾고, 원하는 조건을 올려 호스트의 제안을 받아 보세요.</p>
  <div class="hub-grid">
    ${hubCard('/community/crew', PAGE_IMG.crew.img, 'PARTY TEAM', '파티팀 모집', '파티룸 같이 빌릴 사람 찾기')}
    ${hubCard('/community/meetup', PAGE_IMG.meetup.img, 'MEETUP', '모임', '꾸준히 만나는 취미 모임')}
    ${hubCard('/community/wanted', 'guide-choose', 'WANTED', '파티룸 구해요', '조건을 올리면 호스트가 제안해요')}
    ${hubCard('/community', PAGE_IMG.together.img, 'COMMUNITY', '커뮤니티', '후기·꿀팁·질문과 답변')}
  </div>
</div></section>
<section class="sec"><div class="wrap"><div class="tg-cols">
  <div><div class="row-h"><div><h2>파티팀 모집</h2><p>날짜가 정해진 모임에 같이 갈 사람을 찾아요.</p></div><a class="btn btn-o" href="/community/write?board=crew" data-need-login>모집 글 올리기</a></div>
    ${list(crew.rows, '아직 모집 글이 없어요. 날짜와 지역만 정해서 첫 글을 올려 보세요.', '/community/write?board=crew', '모집 글 올리기')}<p class="tg-more"><a href="/community/crew">파티팀 모집 전체 보기 ›</a></p></div>
  <div><div class="row-h"><div><h2>모임</h2><p>보드게임, 독서, 요리처럼 꾸준히 만나요.</p></div><a class="btn btn-o" href="/community/write?board=meetup" data-need-login>모임 소개하기</a></div>
    ${list(meetup.rows, '아직 소개된 모임이 없어요. 우리 모임을 처음으로 소개해 보세요.', '/community/write?board=meetup', '모임 소개하기')}<p class="tg-more"><a href="/community/meetup">모임 전체 보기 ›</a></p></div>
</div></div></section>
${wanted.rows.length ? `<section class="sec"><div class="wrap"><div class="row-h"><div><h2>파티룸 구해요</h2><p>조건을 올리면 맞는 공간의 호스트가 먼저 제안해요.</p></div><a class="btn btn-o" href="/community/wanted">전체 보기</a></div><div class="plist">${wanted.rows.map(postRow).join('')}</div></div></section>` : ''}
<section class="sec"><div class="wrap narrow">
  <h2 class="pl-h2">같이 놀 때 지켜요</h2>
  <ul class="pl-tips"><li>처음 만나는 자리는 여럿이 함께하는 공간에서, 끝나는 시간을 정해 두고 만나요.</li><li>회비는 미리 보내지 않고 현장에서 영수증을 보며 나눠요. <a href="/planner#split">N빵 계산기</a>를 쓰면 편해요.</li><li>연락처는 참여가 확정된 뒤에 나눠요. 게시판에 적은 전화번호는 자동으로 가려져요.</li><li>투자·판매·종교 권유, 술을 강요하는 모임은 신고해 주세요.</li></ul>
  ${faqHtml(faqs)}
</div></section>
${guideLinks(['find-party-members', 'icebreaking-for-first-meeting', 'treasurer-guide'])}
<section class="sec"><div class="wrap"><div class="pl-band"><div><b>인원이 모였나요?</b><p>초대장으로 참석을 확정하고, 인원에 맞는 파티룸을 찾아보세요.</p></div><div class="pl-band-a"><a class="btn btn-d" href="/spaces">파티룸 찾기</a><a class="btn btn-o" href="/invite">초대장 만들기</a></div></div></div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site, nav: 'together', extraHead: playHead,
    title: `같이 놀기 — 파티룸 같이 갈 사람·취미 모임 찾기 | ${settings.site_name}`,
    description: '파티룸을 같이 빌릴 사람을 찾는 파티팀 모집, 꾸준히 만나는 취미 모임, 조건을 올리면 호스트가 제안하는 파티룸 구해요까지. 같이 놀 사람을 무료로 찾아보세요.',
    keywords: '파티룸 같이 갈 사람, 파티원 모집, 모임 찾기, 취미 모임, 소모임, 파티룸 동행, 보드게임 모임, 번개 모임',
    canonical: `${site}/together`, og: { image: ogImage(site, PAGE_IMG.together.img) }, jsonld: [bc.ld, faqJsonLd(faqs)], body,
  }));
}
