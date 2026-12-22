// /contact — 1:1 문의 남기기·내 문의 확인
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs } from '../lib/html.js';
import { html } from '../lib/util.js';
import { currentHost } from '../lib/auth.js';
import { currentUser } from '../lib/members.js';
import { myTickets } from '../lib/support.js';
import { contactBody } from '../lib/support-pages.js';
export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const [host, user] = await Promise.all([currentHost(context).catch(() => null), currentUser(context).catch(() => null)]);
  const mine = await myTickets(p.db, { host, user }).catch(() => []);
  const pre = { c: p.url.searchParams.get('c') || '', s: (p.url.searchParams.get('s') || '').slice(0, 120) };
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: '고객센터', href: '/help' }, { name: '1:1 문의' }], p.site);
  return html(layout({ settings: p.settings, regions: p.regions, region: p.region, site: p.site, title: `1:1 문의 — ${p.settings.site_name}`, description: '오늘의파티룸 1:1 문의. 파티룸 등록과 검수, 예약, 특가 코드, 계정 문의를 남기면 운영팀이 확인해 보통 하루 안에 답변드려요. 문의번호로 답변을 볼 수 있어요.', canonical: `${p.site}/contact`, jsonld: [bc.ld, { '@context': 'https://schema.org', '@type': 'ContactPage', name: '1:1 문의', url: `${p.site}/contact` }], body: contactBody({ settings: p.settings, pre, host, user, mine, bc: bc.html }) }), 200, { 'cache-control': 'private, no-store' });
}
