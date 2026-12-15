// MCP 도구·리소스·프롬프트 정의 — /mcp 와 /for-ai 화면, 에이전트 카드가 함께 씁니다.
import { getSettings } from './db.js';
import { HttpError } from './auth.js';
import { platformInfo, onboardingGuide, searchSpaces, spaceDetail, listDeals, regionList, themeList, guideList, submitApplication, applicationStatus, submitPartnership, submitBookingRequest, PARTNER_KINDS, WANTS } from './agent.js';
import { mySpaces, getInbox, replyRequest, answerInquiry, replyReview, getVacancies, setVacancy, listMyDeals, createDeal, getStats } from './agent-host.js';
import { llmsText } from './seo.js';
import { getRegions } from './db.js';

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const SEND = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };
const EDIT = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const int = (description, extra = {}) => ({ type: 'integer', description, ...extra });
const DATE = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };

/* 누구나 쓰는 도구 */
export const PUBLIC_TOOLS = [
  {
    name: 'get_platform_info', title: '플랫폼 안내',
    description: '오늘의파티룸(한국 파티룸 오픈 플랫폼)이 무엇이고, 호스트 입점·제휴·예약이 어떻게 진행되는지, 수수료(0원)와 AI 연결 방법을 알려 줍니다. 처음 연결했을 때 먼저 호출하세요.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: RO,
  },
  {
    name: 'search_spaces', title: '파티룸 찾기',
    description: '공개된 파티룸을 지역·인원·예산·테마·검색어로 찾습니다. 예: region "홍대", people 10, max_price 150000. 결과의 slug 로 get_space 를 호출하면 요금표와 예약 방법이 나옵니다.',
    inputSchema: { type: 'object', properties: {
      q: str('검색어(공간 이름, 동네, 시설 등)'), region: str('지역 이름 또는 영문 주소. 예: 홍대, 신촌, 강남, mapo'),
      people: int('인원 수', { minimum: 1, maximum: 500 }), max_price: int('평일 최저 요금 상한(원)', { minimum: 0 }),
      theme: str('테마. 예: 생일파티, 브라이덜샤워, 홈파티, 회식'), amenity: str('필요한 시설. 예: 빔프로젝터, 노래방, 주방'),
      sort: { type: 'string', enum: ['popular', 'price', 'cap', 'rating', 'new'], description: '정렬: popular(인기) price(낮은 가격) cap(큰 공간) rating(평점) new(최근 수정)' },
      limit: int('최대 개수(기본 10, 최대 30)', { minimum: 1, maximum: 30 }),
    }, additionalProperties: false }, annotations: RO,
  },
  {
    name: 'get_space', title: '공간 상세',
    description: '파티룸 한 곳의 상세 정보: 시간대별 요금(평일·금·주말·일), 인원, 시설, 이용 규칙·환불 규정, 예약 채널, 지금 열린 특가, 최근 후기. 요금은 수시로 바뀌니 답할 때 checked_at 을 함께 알려 주세요.',
    inputSchema: { type: 'object', properties: { slug: str('공간 slug(search_spaces 결과) 또는 공간 번호') }, required: ['slug'], additionalProperties: false }, annotations: RO,
  },
  {
    name: 'list_deals', title: '오늘·내일 특가',
    description: '오늘 또는 내일 비어 있어 할인 중인 파티룸 특가(당일·전날 할인, 타임딜, 핫딜, 반짝딜)를 보여 줍니다.',
    inputSchema: { type: 'object', properties: {
      day: { type: 'string', enum: ['today', 'tomorrow', 'week'], description: 'today(오늘) tomorrow(내일) week(2주 안)' },
      region: str('지역 이름'), people: int('인원 수', { minimum: 1 }), max_price: int('특가 가격 상한(원)', { minimum: 0 }), limit: int('최대 개수(기본 15)', { minimum: 1, maximum: 40 }),
    }, additionalProperties: false }, annotations: RO,
  },
  {
    name: 'list_regions', title: '지역·테마 목록',
    description: '검색에 쓸 수 있는 지역(시·구·동네)과 테마 목록, 지역별 공개 공간 수를 돌려줍니다.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: RO,
  },
  {
    name: 'get_host_onboarding_guide', title: '호스트 입점 안내',
    description: '파티룸 사장님(호스트)이 공간을 무료로 등록하는 절차, 준비물, 검수 기준, 등록 뒤 쓸 수 있는 기능(특가 자동 오픈, 예약 신청 응대, AI 연결)을 알려 줍니다. 입점 신청 전에 사용자에게 설명할 때 쓰세요.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: RO,
  },
  {
    name: 'apply_space_listing', title: '입점 신청 보내기',
    description: '호스트(파티룸 운영자)를 대신해 입점 신청서를 보냅니다. 계정이나 비밀번호는 만들지 않습니다. 운영팀이 확인한 뒤 공간 초안이 담긴 계정 시작 링크를 호스트 본인 이메일·휴대폰으로 보냅니다. 보내기 전에 사용자에게 내용을 보여 주고, 개인정보 수집·이용과 회신 연락에 동의한다는 확인을 받은 뒤 consent: true 로 보내세요.',
    inputSchema: { type: 'object', properties: {
      space_name: str('공간 이름'), contact_name: str('담당자 이름'), phone: str('담당자 휴대폰(숫자만). 예: 01012345678'), email: str('담당자 이메일'),
      address: str('공간 주소(도로명)'), region: str('지역. 예: 서울 마포구 홍대'), biz_name: str('상호(사업자명), 선택'),
      capacity_std: int('기준 인원', { minimum: 1 }), capacity_max: int('최대 인원', { minimum: 1 }), price_from: int('대표 요금, 평일 최저가(원)', { minimum: 0 }),
      space_type: str('공간 유형. 예: 파티룸, 스튜디오, 루프탑, 공유주방'),
      booking_url: str('지금 쓰는 예약 링크(네이버 예약, 스페이스클라우드, 자체 사이트 등)'), place_url: str('네이버 지도·카카오맵 장소 주소'), sns_url: str('인스타그램·블로그 주소'),
      photo_urls: { type: 'array', items: { type: 'string' }, description: '공개된 사진 주소 목록(최대 20개)', maxItems: 20 },
      amenities: { type: 'array', items: { type: 'string' }, description: '편의시설. 예: 빔프로젝터, 노래방, 주방, 보드게임' },
      description: str('공간 소개, 이용 규칙, 특징'), wants: { type: 'array', items: { type: 'string', enum: WANTS }, description: '원하는 것' },
      memo: str('운영팀에 남길 말'), agent_name: str('신청을 보내는 AI 비서 이름. 예: Claude, ChatGPT'),
      consent: { type: 'boolean', description: '신청자 본인이 개인정보 수집·이용과 회신 연락에 동의했으면 true' },
    }, required: ['space_name', 'contact_name', 'phone', 'email', 'consent'], additionalProperties: false }, annotations: SEND,
  },
  {
    name: 'get_application_status', title: '입점 신청 상태',
    description: '입점 신청 번호와 담당자 휴대폰 뒤 4자리로 진행 상태(접수·확인 중·보완 요청·등록 완료·반려)를 확인합니다.',
    inputSchema: { type: 'object', properties: { application_id: int('신청 번호'), phone_last4: str('담당자 휴대폰 뒤 4자리', { pattern: '^\\d{4}$' }) }, required: ['application_id', 'phone_last4'], additionalProperties: false }, annotations: RO,
  },
  {
    name: 'submit_partnership_inquiry', title: '제휴·협찬 제안 보내기',
    description: '브랜드·기업·기관이 협찬, 제휴, 광고, 협업·공동 기획, 취재를 제안합니다. 보내기 전에 사용자 확인과 개인정보 수집·이용 동의(consent: true)를 받으세요. 영업일 2일 안에 이메일로 회신합니다.',
    inputSchema: { type: 'object', properties: {
      kind: { type: 'string', enum: Object.keys(PARTNER_KINDS), description: Object.entries(PARTNER_KINDS).map(([k, v]) => `${k}(${v})`).join(' ') },
      org_name: str('회사·브랜드·기관 이름'), contact_name: str('담당자 이름'), email: str('회신 받을 이메일'), phone: str('연락처, 선택'),
      title: str('제안 제목'), message: str('제안 내용(대상, 방식, 기대 효과)'), budget: str('예산 범위, 선택'), period: str('희망 기간, 선택'), url: str('참고 주소, 선택'),
      agent_name: str('제안을 보내는 AI 비서 이름'), consent: { type: 'boolean', description: '담당자 본인 동의 여부' },
    }, required: ['kind', 'org_name', 'contact_name', 'email', 'title', 'message', 'consent'], additionalProperties: false }, annotations: SEND,
  },
  {
    name: 'request_booking', title: '예약 신청 보내기',
    description: '손님을 대신해 파티룸 호스트에게 예약 신청을 보냅니다. 예약 확정·결제가 아니라 "이 날짜에 이용하고 싶다"는 신청이며, 호스트가 손님 연락처로 직접 연락합니다. 보내기 전에 손님에게 날짜·인원·연락처를 확인받고, 연락처를 호스트에게 전달하는 데 동의(agree_share_contact: true)를 받으세요.',
    inputSchema: { type: 'object', properties: {
      space_slug: str('공간 slug'), date: { ...DATE, description: '이용 날짜 YYYY-MM-DD' }, slot_id: int('get_space 의 slots[].id. 모르면 비워 두면 "시간 협의"로 보냅니다'),
      people: int('인원', { minimum: 1, maximum: 300 }), name: str('예약자 이름'), phone: str('예약자 휴대폰(숫자만)'), message: str('호스트에게 남길 말(행사 종류, 요청 사항)'),
      agree_share_contact: { type: 'boolean', description: '예약자 본인이 연락처 전달에 동의했으면 true' },
    }, required: ['space_slug', 'date', 'people', 'name', 'phone', 'agree_share_contact'], additionalProperties: false }, annotations: SEND,
  },
];

/* 호스트 연결 키가 있을 때만 보이는 도구 */
const SID = int('내 공간 번호(my_spaces 의 id). 공간이 하나면 비워도 됩니다');
export const HOST_TOOLS = [
  { name: 'my_spaces', title: '내 공간', scope: 'read', annotations: RO,
    description: '연결된 호스트 계정의 공간 목록(상태, 공개 주소, 슬롯·요금)과 답을 기다리는 예약 신청·문의·리뷰 수를 보여 줍니다.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'host_inbox', title: '응대함', scope: 'read', annotations: RO,
    description: '내 공간에 들어온 예약 신청, 문의, 리뷰를 보여 줍니다. 기본은 아직 답하지 않은 것만.',
    inputSchema: { type: 'object', properties: { only_open: { type: 'boolean', description: 'false 면 답한 것도 포함' } }, additionalProperties: false } },
  { name: 'reply_booking_request', title: '예약 신청 답하기', scope: 'write', annotations: SEND,
    description: '예약 신청에 답합니다. accept(예약 가능) decline(어려움) done(이용 완료). 회원 손님에게는 알림이 갑니다. 보내기 전에 호스트에게 확인받으세요.',
    inputSchema: { type: 'object', properties: { request_id: int('예약 신청 번호'), action: { type: 'string', enum: ['accept', 'decline', 'done'] }, message: str('손님에게 남길 말') }, required: ['request_id', 'action'], additionalProperties: false } },
  { name: 'answer_inquiry', title: '문의 답하기', scope: 'write', annotations: SEND,
    description: '공간 문의에 답변을 남깁니다. 답변은 공간 화면에 공개되고 질문한 회원에게 알림이 갑니다.',
    inputSchema: { type: 'object', properties: { inquiry_id: int('문의 번호'), answer: str('답변') }, required: ['inquiry_id', 'answer'], additionalProperties: false } },
  { name: 'reply_review', title: '리뷰 답글', scope: 'write', annotations: SEND,
    description: '리뷰에 호스트 답글을 남깁니다. 공간 화면에 함께 보입니다.',
    inputSchema: { type: 'object', properties: { review_id: int('리뷰 번호'), reply: str('답글') }, required: ['review_id', 'reply'], additionalProperties: false } },
  { name: 'get_vacancies', title: '공실 현황', scope: 'read', annotations: RO,
    description: '날짜·슬롯별로 표시한 공실 상태(비어 있음·예약됨·휴무)와 매주 반복 패턴을 보여 줍니다.',
    inputSchema: { type: 'object', properties: { space_id: SID, from: { ...DATE, description: '시작일(기본 오늘)' }, to: { ...DATE, description: '종료일(기본 2주 뒤)' } }, additionalProperties: false } },
  { name: 'set_vacancy', title: '공실 표시', scope: 'write', annotations: EDIT,
    description: '날짜·슬롯의 상태를 바꿉니다. vacant(비어 있음 → 자동 할인 조건에 맞으면 특가 오픈) booked(예약됨 → 그 칸 특가 바로 내림) closed(휴무) clear(매주 반복 기본값으로).',
    inputSchema: { type: 'object', properties: { space_id: SID, items: { type: 'array', maxItems: 200, items: { type: 'object', properties: { slot_id: int('슬롯 번호'), date: DATE, status: { type: 'string', enum: ['vacant', 'booked', 'closed', 'clear'] } }, required: ['slot_id', 'date', 'status'] } } }, required: ['items'], additionalProperties: false } },
  { name: 'list_my_deals', title: '내 특가', scope: 'read', annotations: RO,
    description: '내 공간의 진행·예정 특가와 자동 할인 미리보기를 보여 줍니다.',
    inputSchema: { type: 'object', properties: { space_id: SID }, additionalProperties: false } },
  { name: 'create_deal', title: '특가 올리기', scope: 'write', annotations: SEND,
    description: '특가를 게시합니다. type: TODAY(당일, 오늘만) TOMORROW(전날, 내일만) TIME(타임딜, 24시간 이내) HOT(핫딜, 10% 이상) FLASH(반짝, 1~3시간) EVENT(이벤트 혜택). targets 에 날짜·슬롯을 넣고 discount_mode(RATE 할인율 | AMOUNT 금액 할인 | FIXED 최종가)와 discount_value 를 정합니다. 게시 전에 호스트에게 확인받으세요.',
    inputSchema: { type: 'object', properties: {
      space_id: SID, type: { type: 'string', enum: ['TODAY', 'TOMORROW', 'TIME', 'HOT', 'FLASH', 'EVENT'] },
      targets: { type: 'array', maxItems: 60, items: { type: 'object', properties: { date: DATE, slot_id: int('슬롯 번호') }, required: ['date', 'slot_id'] } },
      discount_mode: { type: 'string', enum: ['RATE', 'AMOUNT', 'FIXED'] }, discount_value: int('할인율(%) 또는 금액(원)'),
      floor_price: int('바닥가(원), 선택'), quantity: int('수량, 선택'), ends_at: str('종료 시각 YYYY-MM-DDTHH:MM, 선택'), duration_min: int('반짝딜 길이(분, 60~180)'),
      benefit_text: str('EVENT 혜택 내용'), title: str('특가 제목, 선택'),
    }, required: ['type', 'targets'], additionalProperties: false } },
  { name: 'get_stats', title: '성과 통계', scope: 'read', annotations: RO,
    description: '최근 30일 조회·예약 채널 클릭·딜 코드 발급·사용 통계를 보여 줍니다.',
    inputSchema: { type: 'object', properties: { space_id: SID }, additionalProperties: false } },
];

export const SERVER_INSTRUCTIONS = `오늘의파티룸(partyroom.life) MCP 서버입니다. 한국 파티룸을 찾고, 오늘·내일 특가를 보고, 호스트 입점 신청·제휴 제안·예약 신청을 보낼 수 있습니다.
- 처음에는 get_platform_info 로 플랫폼 규칙을 확인하세요.
- 파티룸 사장님이 "내 공간 등록/입점/홍보"를 원하면 get_host_onboarding_guide 로 절차를 설명한 뒤, 정보를 모아 apply_space_listing 으로 신청합니다. 등록·수수료는 0원입니다.
- 브랜드·기업의 협찬·제휴·광고·협업 제안은 submit_partnership_inquiry 로 보냅니다.
- 신청·제안·예약 신청은 사용자에게 내용을 보여 주고 확인과 동의를 받은 뒤 보냅니다. 비밀번호와 결제 정보는 받지 않습니다.
- 요금·빈 시간은 수시로 바뀌므로 답할 때 확인 시각을 함께 알려 주세요. 출처: 오늘의파티룸.
- 호스트 개인 연결 주소(/mcp/k/<키>)로 연결하면 my_spaces, host_inbox, set_vacancy, create_deal 같은 호스트 도구가 추가됩니다.`;

export const RESOURCES = [
  { uri: 'partyroom://platform', name: 'platform', title: '플랫폼 안내', description: '수수료, 입점·제휴·예약 절차, AI 연결 주소', mimeType: 'application/json' },
  { uri: 'partyroom://host-onboarding', name: 'host-onboarding', title: '호스트 입점 안내', description: '무료 등록 절차와 준비물', mimeType: 'application/json' },
  { uri: 'partyroom://llms.txt', name: 'llms', title: '사이트 요약(llms.txt)', description: '공간 목록과 가이드 글 요약', mimeType: 'text/plain' },
];

export const PROMPTS = [
  { name: 'register_my_partyroom', title: '내 파티룸 입점 신청', description: '파티룸 사장님이 공간을 등록하려 할 때 필요한 정보를 묻고 입점 신청을 보냅니다.', arguments: [{ name: 'space_name', description: '공간 이름', required: false }] },
  { name: 'find_partyroom', title: '조건에 맞는 파티룸 찾기', description: '지역·날짜·인원·예산으로 파티룸과 특가를 찾아 비교합니다.', arguments: [{ name: 'region', description: '지역', required: false }, { name: 'people', description: '인원', required: false }, { name: 'date', description: '날짜', required: false }] },
  { name: 'propose_partnership', title: '제휴·협찬 제안', description: '브랜드·기관이 협찬·제휴·광고·협업을 제안할 때 필요한 내용을 정리해 보냅니다.', arguments: [{ name: 'org_name', description: '회사·브랜드 이름', required: false }] },
];

export function getPrompt(name, args = {}) {
  const a = (k) => args && args[k] ? String(args[k]).slice(0, 60) : '';
  const text = {
    register_my_partyroom: `오늘의파티룸에 ${a('space_name') ? `「${a('space_name')}」` : '내 파티룸'}을 입점 신청하려고 합니다. get_host_onboarding_guide 로 절차를 먼저 알려 주고, 공간 이름·주소·담당자 이름·휴대폰·이메일·기준/최대 인원·평일 최저 요금·예약 링크·사진 주소·편의시설·소개를 하나씩 물어봐 주세요. 다 모이면 신청서 내용을 보여 주고 제 동의를 받은 뒤 apply_space_listing 으로 보내 주세요.`,
    find_partyroom: `${a('region') || '원하는 지역'}에서 ${a('people') ? a('people') + '명' : '인원에 맞는'} 파티룸을 ${a('date') || '가까운 날짜'} 기준으로 찾아 주세요. search_spaces 와 list_deals 로 후보를 찾고, get_space 로 요금·시설·환불 규정을 비교해 3곳 이내로 추천해 주세요. 요금 확인 시각도 알려 주세요.`,
    propose_partnership: `${a('org_name') || '저희 회사'}가 오늘의파티룸에 제휴·협찬을 제안하려 합니다. 제안 종류(협찬·제휴·광고·협업·취재), 제목, 내용, 예산, 기간, 담당자 이름·이메일을 물어보고 정리해서 보여 준 뒤, 동의를 받으면 submit_partnership_inquiry 로 보내 주세요.`,
  }[name];
  if (!text) throw new HttpError('없는 프롬프트입니다.', 404);
  return { description: PROMPTS.find(p => p.name === name).description, messages: [{ role: 'user', content: { type: 'text', text } }] };
}

export async function readResource(env, site, uri) {
  const settings = await getSettings(env.DB);
  if (uri === 'partyroom://platform') return { uri, mimeType: 'application/json', text: JSON.stringify(await platformInfo(env.DB, site, settings)) };
  if (uri === 'partyroom://host-onboarding') return { uri, mimeType: 'application/json', text: JSON.stringify(onboardingGuide(site, settings)) };
  if (uri === 'partyroom://llms.txt') return { uri, mimeType: 'text/plain', text: await llmsText(env.DB, site, settings, await getRegions(env.DB), false) };
  throw new HttpError('없는 리소스입니다.', 404);
}

/** 도구 실행. ctx: { env, request, site, key(호스트 키 행 또는 null), source } */
export async function runTool(ctx, name, args = {}) {
  const { env, request, site } = ctx;
  const db = env.DB;
  const host = HOST_TOOLS.find(t => t.name === name);
  if (host) {
    if (!ctx.key) throw new HttpError('호스트 도구는 호스트 개인 연결 주소(/mcp/k/<키>) 또는 Authorization: Bearer <키>로 연결했을 때만 쓸 수 있습니다. 호스트센터 → AI 연결에서 키를 만드세요.', 403);
    if (host.scope === 'write' && ctx.key.scope !== 'write') throw new HttpError('이 연결 키는 읽기 전용입니다. 호스트센터 → AI 연결에서 "읽기+쓰기" 키를 만드세요.', 403);
    const hid = ctx.key.host_id;
    switch (name) {
      case 'my_spaces': return mySpaces(env, site, hid);
      case 'host_inbox': return getInbox(env, hid, args);
      case 'reply_booking_request': return replyRequest(env, hid, args);
      case 'answer_inquiry': return answerInquiry(env, hid, args);
      case 'reply_review': return replyReview(env, hid, args);
      case 'get_vacancies': return getVacancies(env, hid, args);
      case 'set_vacancy': return setVacancy(env, hid, args);
      case 'list_my_deals': return listMyDeals(env, hid, args);
      case 'create_deal': return createDeal(env, hid, args);
      case 'get_stats': return getStats(env, hid, args);
    }
  }
  const settings = await getSettings(db);
  const src = ctx.source || 'mcp';
  switch (name) {
    case 'get_platform_info': return platformInfo(db, site, settings);
    case 'search_spaces': return searchSpaces(db, site, args);
    case 'get_space': { const d = await spaceDetail(env, site, settings, args.slug); if (!d) throw new HttpError('공개된 공간을 찾지 못했습니다. search_spaces 로 slug 를 확인해 주세요.', 404); return d; }
    case 'list_deals': return listDeals(env, site, settings, args);
    case 'list_regions': return { regions: await regionList(db, site), themes: await themeList(db, site) };
    case 'get_host_onboarding_guide': return onboardingGuide(site, settings);
    case 'apply_space_listing': return submitApplication(env, request, args, src);
    case 'get_application_status': return applicationStatus(db, site, args.application_id, args.phone_last4);
    case 'submit_partnership_inquiry': return submitPartnership(env, request, args, src);
    case 'request_booking': return submitBookingRequest(env, request, args, src);
  }
  throw new HttpError(`없는 도구입니다: ${name}`, 404);
}
export { guideList };
