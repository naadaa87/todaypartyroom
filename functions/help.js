import { pageCtx } from '../lib/page.js';
import { layout, faqJsonLd } from '../lib/html.js';
import { helpBody, HELP_FAQS } from '../lib/pages-static.js';
import { html } from '../lib/util.js';
export async function onRequestGet(context) {
  const p = await pageCtx(context);
  return html(layout({ settings: p.settings, regions: p.regions, region: p.region, site: p.site, title: `고객센터 — ${p.settings.site_name}`, description: '오늘의파티룸 고객센터. 회원가입, 특가 코드 사용법, 예약 신청과 확정, 취소·환불, 호스트 등록 안내와 신고, 1:1 문의를 한곳에서 해결하세요.', canonical: `${p.site}/help`, jsonld: [faqJsonLd(HELP_FAQS.map(([q, a]) => ({ q, a })))], body: helpBody(p.settings) }));
}
