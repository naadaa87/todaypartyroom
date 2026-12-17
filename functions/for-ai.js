// /for-ai — AI 비서·에이전트 연결 안내 (사람이 읽는 화면, 마크다운 사본은 /for-ai.md)
import { pageCtx } from '../lib/page.js';
import { layout, breadcrumbs, faqHtml, faqJsonLd, orgJsonLd } from '../lib/html.js';
import { html, esc } from '../lib/util.js';
import { PUBLIC_TOOLS, HOST_TOOLS } from '../lib/mcp-tools.js';
import { agentLinks, MCP_VERSIONS } from '../lib/agent.js';
import { PAGE_IMG, pageFigure, ogImage } from '../lib/media.js';

export const copyBox = (v, label = '복사') => `<div class="code-box"><code>${esc(v)}</code><button type="button" class="code-copy" data-copy="${esc(v)}">${label}</button></div>`;

export async function onRequestGet(context) {
  const p = await pageCtx(context);
  const { settings, site } = p;
  const L = agentLinks(site);
  const name = settings.site_name;
  const bc = breadcrumbs([{ name: '홈', href: '/' }, { name: 'AI 비서 연결', href: '/for-ai' }], site);
  const prompts = [
    ['호스트', '입점 신청', `오늘의파티룸(${site})에 우리 파티룸 입점 신청해 줘. 필요한 정보는 하나씩 물어봐 주고, 보내기 전에 신청서 내용을 보여 줘.`],
    ['호스트', '신청 상태 확인', '오늘의파티룸 입점 신청 번호 ○○번이 지금 어떤 상태인지 확인해 줘. 휴대폰 뒤 4자리는 ○○○○이야.'],
    ['호스트 · 개인 키', '공실·특가', '내일 저녁 타임이 비었어. 비어 있음으로 표시하고, 20% 전날 특가로 열어 줘. 올리기 전에 한 번 보여 줘.'],
    ['호스트 · 개인 키', '응대', '답 안 한 예약 신청이랑 문의 보여 줘. 토요일 신청은 가능하다고 답하고, 주차 문의에는 건물 지하 2시간 무료라고 답해 줘.'],
    ['브랜드·기업', '제휴 제안', `오늘의파티룸에 파티 용품 협찬을 제안하고 싶어. 제안서에 들어갈 내용을 같이 정리해서 보내 줘.`],
    ['손님', '파티룸 찾기', '이번 주 토요일 홍대에서 12명 생일파티 할 파티룸 찾아 줘. 1인당 2만 원 안쪽이면 좋겠어. 특가 있는 곳 먼저.'],
  ];
  const toolRow = (t) => `<tr><td><code>${esc(t.name)}</code></td><td>${esc(t.title)}</td><td>${esc(t.description.split('. ')[0].replace(/\.$/, ''))}.</td></tr>`;
  const faqs = [
    { q: 'AI 비서가 대신 입점 신청을 해도 되나요?', a: '됩니다. 공간 정보와 담당자 연락처를 담아 신청서만 보내고, 계정이나 비밀번호는 만들지 않습니다. 운영팀이 확인한 뒤 공간 초안이 담긴 계정 시작 링크를 호스트 본인에게 보내고, 비밀번호는 호스트가 그 링크에서 직접 정합니다.' },
    { q: '어떤 AI 비서에서 쓸 수 있나요?', a: `원격 MCP 서버(Streamable HTTP)를 연결할 수 있는 AI 비서라면 어디서든 쓸 수 있습니다. Claude와 ChatGPT의 커넥터 설정, MCP를 지원하는 업무용 에이전트 도구에 ${site}/mcp 를 넣으면 됩니다. MCP를 지원하지 않는 곳에서는 공개 API(${site}/openapi.json)를 쓰면 됩니다.` },
    { q: '호스트 개인 연결 키는 안전한가요?', a: '키는 만들 때 한 번만 보여 주고, 서버에는 원래 값을 남기지 않습니다. 읽기 전용과 읽기+쓰기 중에서 고를 수 있고, 호스트센터에서 언제든 해지할 수 있습니다. 키로는 비밀번호 변경이나 공간 삭제를 할 수 없습니다.' },
    { q: '예약 신청을 보내면 예약이 확정되나요?', a: '아닙니다. 예약 신청은 호스트에게 날짜·인원·연락처를 전하는 것까지입니다. 확정과 결제는 호스트가 손님 연락처로 직접 안내합니다.' },
    { q: '비용이 드나요?', a: '들지 않습니다. MCP 서버와 공개 API, 입점 신청, 호스트 AI 연결 모두 무료입니다. 등록비·노출비·예약 수수료도 0원입니다.' },
  ];
  const body = `
<section class="ai-hero"><div class="wrap">${bc.html}
  <p class="ai-k">FOR AI · 에이전트 연결</p>
  <h1>AI 비서에게 말하면<br><em>입점부터 특가까지</em> 끝납니다</h1>
  <p class="ai-lead">${esc(name)}은 AI 비서가 바로 읽고 신청할 수 있게 열어 둔 파티룸 플랫폼입니다. 파티룸 사장님은 입점 신청과 공실·특가 관리를, 브랜드는 제휴·협찬 제안을, 손님은 파티룸 찾기와 예약 신청을 AI 비서에게 맡길 수 있습니다.</p>
  <div class="ai-url"><span>MCP 서버 주소</span>${copyBox(L.mcp, '주소 복사')}</div>
  <div class="ai-cta"><a class="btn btn-p btn-lg" href="#connect">연결 방법 보기</a><a class="btn btn-o btn-lg" href="/host/apply">직접 입점 신청</a></div>
  <ul class="ai-facts"><li><b>${PUBLIC_TOOLS.length}개</b><span>누구나 쓰는 도구</span></li><li><b>${HOST_TOOLS.length}개</b><span>호스트 전용 도구</span></li><li><b>0원</b><span>연결·등록·수수료</span></li><li><b>${MCP_VERSIONS[0]}</b><span>MCP 최신 규격 지원</span></li></ul>
  ${pageFigure(PAGE_IMG.forAi.img, PAGE_IMG.forAi.alt)}
</div></section>

<section class="sec"><div class="wrap">
  <h2 class="ai-h">누가, 무엇을 맡길 수 있나요</h2>
  <div class="ai-who">
    <article><span class="ai-tag">파티룸 사장님</span><h3>입점 신청, 공실·특가, 손님 응대</h3><p>"우리 파티룸 등록해 줘" 한마디면 AI가 필요한 정보를 묻고 신청서를 보냅니다. 등록 뒤 개인 연결 키를 걸어 두면 빈 시간 표시, 특가 게시, 예약 신청 답변까지 말로 처리합니다.</p><a href="/host/apply">입점 신청 화면 ›</a></article>
    <article><span class="ai-tag">브랜드·기업·기관</span><h3>협찬, 제휴, 광고, 협업 제안</h3><p>파티를 준비하는 손님과 공간을 운영하는 호스트를 함께 만나는 자리입니다. AI 비서가 제안 내용을 정리해 보내면 영업일 2일 안에 담당자 이메일로 답합니다.</p><a href="/partners">제휴·협찬 안내 ›</a></article>
    <article><span class="ai-tag">손님</span><h3>파티룸 찾기, 특가 확인, 예약 신청</h3><p>지역·날짜·인원·예산만 말하면 조건에 맞는 공간과 오늘·내일 특가를 비교해 줍니다. 마음에 드는 곳이 있으면 동의를 받은 뒤 호스트에게 예약 신청을 보냅니다.</p><a href="/spaces">파티룸 찾기 ›</a></article>
  </div>
</div></section>

<section class="sec ai-band" id="connect"><div class="wrap">
  <h2 class="ai-h">연결하기</h2>
  <div class="ai-steps">
    <div><b>Claude</b><p>설정의 커넥터 메뉴에서 사용자 지정 커넥터를 추가하고 MCP 서버 주소를 붙여 넣습니다. 인증은 필요 없습니다.</p></div>
    <div><b>ChatGPT</b><p>설정에서 개발자 모드를 켠 뒤 새 커넥터(앱)를 만들고 같은 주소를 넣습니다. 요금제나 버전에 따라 메뉴 이름이 조금 다를 수 있습니다.</p></div>
    <div><b>그 밖의 AI 비서·에이전트</b><p>원격 MCP(Streamable HTTP)를 지원하면 같은 주소로 연결됩니다. MCP가 없으면 공개 API 문서(OpenAPI)를 불러와 쓰면 됩니다.</p></div>
  </div>
  <div class="ai-two">
    <div class="ai-card"><h3>누구나 쓰는 주소</h3>${copyBox(L.mcp)}<p class="mini">파티룸 검색, 특가, 입점 신청, 제휴 제안, 예약 신청</p></div>
    <div class="ai-card"><h3>호스트 개인 주소</h3>${copyBox(`${site}/mcp/k/연결키`)}<p class="mini"><a href="/host/app#ai">호스트센터 → AI 연결</a>에서 키를 만들면 완성된 주소가 나옵니다. 내 공간 조회, 공실 표시, 특가 게시, 응대 도구가 추가됩니다.</p></div>
  </div>
</div></section>

<section class="sec"><div class="wrap">
  <h2 class="ai-h">이렇게 말해 보세요</h2>
  <div class="ai-prompts">${prompts.map(([who, t, text]) => `<div class="ai-prompt"><div class="ai-pt"><span class="ai-tag">${esc(who)}</span><b>${esc(t)}</b></div><p>${esc(text)}</p><button type="button" class="code-copy" data-copy="${esc(text)}">문장 복사</button></div>`).join('')}</div>
</div></section>

<section class="sec"><div class="wrap">
  <h2 class="ai-h">도구 목록</h2>
  <div class="ai-tbl-w"><table class="ai-tbl"><thead><tr><th>도구</th><th>이름</th><th>하는 일</th></tr></thead><tbody>${PUBLIC_TOOLS.map(toolRow).join('')}</tbody></table></div>
  <h3 class="ai-h3">호스트 개인 키로 연결하면 추가되는 도구</h3>
  <div class="ai-tbl-w"><table class="ai-tbl"><thead><tr><th>도구</th><th>이름</th><th>하는 일</th></tr></thead><tbody>${HOST_TOOLS.map(toolRow).join('')}</tbody></table></div>
</div></section>

<section class="sec ai-band"><div class="wrap">
  <h2 class="ai-h">개발자·에이전트용 주소</h2>
  <ul class="ai-links">
    <li><span>공개 API</span><div><a href="/api/v1">${esc(L.api_base)}</a></div></li>
    <li><span>OpenAPI 문서</span><div><a href="/openapi.json">${esc(L.openapi)}</a></div></li>
    <li><span>에이전트 카드</span><div><a href="/.well-known/agent-card.json">${esc(L.agent_card)}</a></div></li>
    <li><span>API 카탈로그</span><div><a href="/.well-known/api-catalog">${esc(L.api_catalog)}</a></div></li>
    <li><span>MCP 서버 카드</span><div><a href="/.well-known/mcp/server-card.json">${esc(L.mcp_server_card)}</a></div></li>
    <li><span>사이트 요약</span><div><a href="/llms.txt">${esc(L.llms_txt)}</a> · <a href="/llms-full.txt">전체</a> · <a href="/for-ai.md">이 화면(마크다운)</a></div></li>
    <li><span>사이트 검색</span><div><a href="/.well-known/search?q=${encodeURIComponent('홍대')}">${esc(site)}/.well-known/search?q=홍대</a></div></li>
    <li><span>피드</span><div><a href="/feeds/spaces.json">새 공간(JSON)</a> · <a href="/feeds/deals.json">특가(JSON)</a> · <a href="/rss.xml">RSS</a></div></li>
  </ul>
  <h3 class="ai-h3">호출 예시</h3>
  <pre class="ai-pre"><code>curl "${esc(site)}/api/v1/spaces?region=${encodeURIComponent('홍대')}&amp;people=10"

curl -X POST ${esc(site)}/mcp \\
  -H "content-type: application/json" \\
  -H "accept: application/json, text/event-stream" \\
  -H "MCP-Protocol-Version: ${MCP_VERSIONS[0]}" \\
  -H "Mcp-Method: tools/call" -H "Mcp-Name: list_deals" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_deals","arguments":{"day":"today"},"_meta":{"io.modelcontextprotocol/protocolVersion":"${MCP_VERSIONS[0]}"}}}'</code></pre>
  <p class="mini">조회는 IP당 분당 120회, 신청은 분당 30회까지 받습니다. 2025년 규격(initialize 방식) 클라이언트도 그대로 연결됩니다.</p>
</div></section>

<section class="sec"><div class="wrap narrow">
  <h2 class="ai-h">AI 비서가 지키는 원칙</h2>
  <ul class="checks">
    <li><b>보내기 전에 확인</b> — 입점 신청, 제휴 제안, 예약 신청은 사용자에게 내용을 보여 주고 동의를 받은 뒤에만 보냅니다.</li>
    <li><b>비밀번호는 사람이</b> — AI는 계정을 만들거나 비밀번호를 받지 않습니다. 호스트 계정은 운영팀 확인 뒤 호스트 본인이 직접 엽니다.</li>
    <li><b>결제는 호스트 채널에서</b> — 이 플랫폼은 결제를 받지 않습니다. 예약 신청은 확정이 아닙니다.</li>
    <li><b>최신 값으로 답하기</b> — 요금과 빈 시간은 자주 바뀝니다. 답할 때 확인 시각을 함께 알려 주세요.</li>
  </ul>
  ${faqHtml(faqs)}
</div></section>`;
  return html(layout({
    settings, regions: p.regions, region: p.region, site,
    title: `AI 비서 연결 — MCP 서버·공개 API·입점 신청 | ${name}`,
    description: `${name}을 Claude·ChatGPT 같은 AI 비서에 연결하세요. MCP 서버와 공개 API로 파티룸 검색, 특가 확인, 호스트 무료 입점 신청, 제휴·협찬 제안, 예약 신청을 AI가 대신 처리합니다.`,
    canonical: `${site}/for-ai`, og: { image: ogImage(site, PAGE_IMG.forAi.img) }, bodyClass: 'pg-ai',
    extraHead: `<link rel="alternate" type="text/markdown" href="${site}/for-ai.md">`,
    jsonld: [bc.ld, orgJsonLd(settings, site), faqJsonLd(faqs),
      { '@context': 'https://schema.org', '@type': 'WebAPI', name: `${name} 공개 API·MCP 서버`, description: '한국 파티룸 검색, 오늘·내일 특가, 호스트 입점 신청, 제휴·협찬 제안, 예약 신청', url: `${site}/for-ai`, documentation: `${site}/openapi.json`, termsOfService: `${site}/terms`, provider: { '@type': 'Organization', name, url: site }, potentialAction: [{ '@type': 'ConsumeAction', target: `${site}/mcp` }, { '@type': 'ConsumeAction', target: `${site}/api/v1` }] }],
    body,
  }));
}
