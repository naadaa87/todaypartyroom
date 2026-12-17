// /about — 서비스 소개 (검색·AI 답변이 인용하기 쉬운 사실 위주)
import { pageCtx, areaCounts } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd, orgJsonLd, hostCta } from '../lib/html.js';
import { one } from '../lib/db.js';
import { html, esc } from '../lib/util.js';
import { PAGE_IMG, pageFigure, ogImage } from '../lib/media.js';

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const counts = await areaCounts(p.db);
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const c = await one(p.db, `SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM posts WHERE status = 'ok') AS posts`);
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '서비스 소개', href: '/about' }], site);
  const faqs = [
    { q: `${settings.site_name}은 어떤 서비스인가요?`, a: `파티룸을 운영하는 누구나 무료로 공간을 올리고, 파티룸을 찾는 누구나 지역·인원·예산으로 찾아볼 수 있는 오픈 플랫폼이에요. 오늘·내일 비어 있는 파티룸의 특가를 한곳에 모아 보여 줘요.` },
    { q: '이용료나 수수료가 있나요?', a: '없어요. 게스트는 무료로 찾아보고, 호스트는 등록·노출·특가 설정까지 무료로 써요. 예약 수수료도 받지 않아요.' },
    { q: '예약과 결제는 어디서 하나요?', a: '예약과 결제는 각 호스트가 쓰는 채널(예약 링크, 전화, 카카오톡)에서 해요. 이 사이트에서는 호스트에게 예약 신청과 문의를 보낼 수 있고, 결제는 받지 않아요.' },
    { q: '올라온 공간은 믿을 수 있나요?', a: '호스트가 올린 공간은 운영팀 검수를 거친 뒤에만 공개돼요. 사실과 다른 정보나 지켜지지 않은 특가는 신고할 수 있고, 반복되면 노출이 제한돼요.' },
  ];
  const body = `<section class="sec sec-top"><div class="wrap narrow about">
    ${bc.html}
    <h1>누구나 올리고, 누구나 찾는 파티룸</h1>
    <p class="lead">${esc(settings.site_name)}은 파티룸을 운영하는 사람과 찾는 사람을 수수료 없이 바로 이어 주는 오픈 플랫폼이에요.</p>
    ${pageFigure(PAGE_IMG.about.img, PAGE_IMG.about.alt)}
    <div class="facts"><div><b>${total}</b><span>공개된 파티룸</span></div><div><b>0원</b><span>등록비·수수료</span></div><div><b>${c.users}</b><span>회원</span></div><div><b>${c.posts}</b><span>커뮤니티 글</span></div></div>
    <h2>파티룸을 찾는 분께</h2>
    <ul class="checks"><li><b>오늘·내일 특가</b> — 비어 있는 시간을 호스트가 직접 할인해 올려요. <a href="/deals/today">오늘 특가</a>, <a href="/deals/tomorrow">내일 특가</a>에서 바로 볼 수 있어요.</li><li><b>조건 검색과 비교</b> — <a href="/spaces">지역·인원·예산·시설</a>로 좁히고, 찜한 공간을 나란히 비교해요.</li><li><b>파티룸 구해요</b> — <a href="/community/wanted">날짜·인원·예산</a>을 올리면 호스트가 먼저 제안해요.</li><li><b>예약 신청과 문의</b> — 공간 화면에서 호스트에게 바로 보내고, 답은 마이에서 확인해요.</li><li><b>파티 도구</b> — <a href="/tools">인당 비용 계산기와 준비 체크리스트</a>를 무료로 써요.</li></ul>
    <h2>파티룸을 운영하는 분께</h2>
    <ul class="checks"><li><b>무료 등록</b> — 기본정보, 사진, 요금, 예약 채널만 넣으면 검수 뒤 바로 공개돼요.</li><li><b>공실 자동 할인</b> — 매주 비는 시간과 할인율을 한 번 정해 두면 전날·당일 특가가 알아서 열려요.</li><li><b>예약 신청·문의 응대함</b> — 들어온 신청과 문의를 호스트센터 한 화면에서 답해요.</li><li><b>쓰던 채널 그대로</b> — 예약과 결제는 지금 쓰는 예약 링크·전화·카카오톡으로 받아요.</li></ul>
    <p><a class="btn btn-p" href="/host">무료로 공간 올리기</a> <a class="btn btn-o" href="/spaces">파티룸 찾기</a></p>
    <h2>함께 만드는 커뮤니티</h2>
    <p>후기와 꿀팁을 남기고 출석하면 활동 점수가 쌓여 등급이 오르고 뱃지를 받아요. 매주 활동 랭킹도 새로 시작돼요. <a href="/community">커뮤니티</a> · <a href="/ranking">랭킹</a></p>
    ${faqHtml(faqs)}
  </div></section>${hostCta(settings)}`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site,
    title: `서비스 소개 — 누구나 올리고 누구나 찾는 무료 파티룸 플랫폼 | ${settings.site_name}`,
    description: `${settings.site_name}은 누구나 무료로 파티룸을 올리고 찾는 오픈 플랫폼이에요. 등록비·수수료 0원, 오늘·내일 특가, 조건 검색, 파티룸 구해요, 커뮤니티까지.`,
    canonical: `${site}/about`, og: { image: ogImage(site, PAGE_IMG.about.img) }, jsonld: [bc.ld, orgJsonLd(settings, site), faqJsonLd(faqs), { '@context': 'https://schema.org', '@type': 'AboutPage', name: `${settings.site_name} 서비스 소개`, url: `${site}/about` }], body,
  }));
}
