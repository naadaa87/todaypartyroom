// OpenAPI 3.1 문서 (/openapi.json) — /api/v1 공개 API
import { PARTNER_KINDS, WANTS, AGENT_VERSION } from './agent.js';

const S = (type, description, extra = {}) => ({ type, description, ...extra });
const qp = (name, description, schema = { type: 'string' }) => ({ name, in: 'query', required: false, description, schema });
const ok = (description, ref) => ({ description, content: { 'application/json': { schema: ref ? { $ref: ref } : { type: 'object' } } } });
const errs = { 400: { $ref: '#/components/responses/Error' }, 429: { $ref: '#/components/responses/Error' } };

export function openapiDoc(site, settings) {
  const name = settings.site_name || '오늘의파티룸';
  return {
    openapi: '3.1.0',
    info: {
      title: `${name} 공개 API`, version: AGENT_VERSION,
      summary: '한국 파티룸 검색, 오늘·내일 특가, 호스트 입점 신청, 제휴·협찬 제안, 예약 신청',
      description: `${name}은 누구나 무료로 파티룸을 올리고 찾는 오픈 플랫폼입니다. 이 API는 AI 비서와 외부 서비스가 공간 정보를 조회하고, 사용자를 대신해 입점 신청·제휴 제안·예약 신청을 보낼 수 있게 열어 둔 것입니다.\n\n- 조회는 인증 없이 쓸 수 있습니다(IP당 분당 120회).\n- 신청·제안·예약 신청은 사용자 본인 동의가 있어야 보낼 수 있습니다(consent / agree_share_contact = true, IP당 분당 30회).\n- 비밀번호·결제 정보는 받지 않습니다.\n- MCP 서버: ${site}/mcp (Streamable HTTP)\n- 사람이 읽는 안내: ${site}/for-ai`,
      contact: { name, url: `${site}/for-ai`, email: settings.contact_email || undefined },
      termsOfService: `${site}/terms`,
    },
    servers: [{ url: `${site}/api/v1` }],
    externalDocs: { description: 'AI·에이전트 연결 안내', url: `${site}/for-ai` },
    tags: [{ name: 'discover', description: '조회' }, { name: 'hosts', description: '호스트 입점' }, { name: 'partners', description: '제휴·협찬' }, { name: 'guests', description: '예약 신청' }],
    paths: {
      '/platform': { get: { operationId: 'getPlatformInfo', tags: ['discover'], summary: '플랫폼 안내(수수료, 절차, 연결 주소)', responses: { 200: ok('플랫폼 안내') } } },
      '/spaces': { get: { operationId: 'searchSpaces', tags: ['discover'], summary: '파티룸 찾기', parameters: [qp('q', '검색어'), qp('region', '지역 이름 또는 영문 주소(예: 홍대, mapo)'), qp('people', '인원', { type: 'integer', minimum: 1 }), qp('max_price', '평일 최저 요금 상한(원)', { type: 'integer' }), qp('theme', '테마(예: 생일파티)'), qp('amenity', '시설(예: 빔프로젝터)'), qp('sort', '정렬', { type: 'string', enum: ['popular', 'price', 'cap', 'rating', 'new'] }), qp('limit', '개수(최대 30)', { type: 'integer', maximum: 30 })], responses: { 200: ok('공간 목록', '#/components/schemas/SpaceList'), ...errs } } },
      '/spaces/{slug}': { get: { operationId: 'getSpace', tags: ['discover'], summary: '공간 상세(요금표, 시설, 규칙, 예약 채널, 특가)', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: ok('공간 상세'), 404: { $ref: '#/components/responses/Error' } } } },
      '/deals': { get: { operationId: 'listDeals', tags: ['discover'], summary: '오늘·내일 특가', parameters: [qp('day', '기간', { type: 'string', enum: ['today', 'tomorrow', 'week'] }), qp('region', '지역'), qp('people', '인원', { type: 'integer' }), qp('max_price', '가격 상한', { type: 'integer' }), qp('limit', '개수', { type: 'integer', maximum: 40 })], responses: { 200: ok('특가 목록') } } },
      '/regions': { get: { operationId: 'listRegions', tags: ['discover'], summary: '지역 목록과 공간 수', responses: { 200: ok('지역') } } },
      '/themes': { get: { operationId: 'listThemes', tags: ['discover'], summary: '테마 목록', responses: { 200: ok('테마') } } },
      '/guides': { get: { operationId: 'listGuides', tags: ['discover'], summary: '파티룸 가이드 글', responses: { 200: ok('가이드') } } },
      '/host-onboarding': { get: { operationId: 'getHostOnboardingGuide', tags: ['hosts'], summary: '호스트 무료 입점 절차와 준비물', responses: { 200: ok('입점 안내') } } },
      '/applications': { post: { operationId: 'applySpaceListing', tags: ['hosts'], summary: '입점 신청(계정 없이)', description: '운영팀이 확인한 뒤 공간 초안을 만들고 호스트 본인에게 계정 시작 링크를 보냅니다. 에이전트는 계정·비밀번호를 만들지 않습니다.', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Application' } } } }, responses: { 201: ok('접수됨'), ...errs } } },
      '/applications/{id}': { get: { operationId: 'getApplicationStatus', tags: ['hosts'], summary: '입점 신청 상태', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }, { name: 'last4', in: 'query', required: true, description: '담당자 휴대폰 뒤 4자리', schema: { type: 'string', pattern: '^\\d{4}$' } }], responses: { 200: ok('상태'), 404: { $ref: '#/components/responses/Error' } } } },
      '/partnerships': { post: { operationId: 'submitPartnershipInquiry', tags: ['partners'], summary: '제휴·협찬·광고·협업·취재 제안', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Partnership' } } } }, responses: { 201: ok('접수됨'), ...errs } } },
      '/booking-requests': { post: { operationId: 'requestBooking', tags: ['guests'], summary: '예약 신청(확정·결제 아님)', description: '호스트가 예약자 연락처로 직접 연락합니다.', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingRequest' } } } }, responses: { 201: ok('전달됨'), ...errs, 404: { $ref: '#/components/responses/Error' } } } },
    },
    components: {
      responses: { Error: { description: '오류', content: { 'application/json': { schema: { type: 'object', properties: { ok: { const: false }, error: { type: 'string' } } } } } } },
      schemas: {
        SpaceList: { type: 'object', properties: { count: { type: 'integer' }, spaces: { type: 'array', items: { $ref: '#/components/schemas/SpaceBrief' } } } },
        SpaceBrief: { type: 'object', properties: { slug: S('string', '공간 주소 이름'), name: S('string', '공간 이름'), url: S('string', '공간 화면'), region: S('string', '지역'), capacity: { type: 'object', properties: { standard: { type: 'integer' }, max: { type: 'integer' } } }, price_from_weekday: S('integer', '평일 최저 요금(원)'), rating: S('number', '평점'), amenities: { type: 'array', items: { type: 'string' } } } },
        Application: { type: 'object', required: ['space_name', 'contact_name', 'phone', 'email', 'consent'], properties: {
          space_name: S('string', '공간 이름'), contact_name: S('string', '담당자 이름'), phone: S('string', '휴대폰(숫자만)'), email: S('string', '이메일', { format: 'email' }),
          address: S('string', '주소'), region: S('string', '지역'), biz_name: S('string', '상호'), capacity_std: S('integer', '기준 인원'), capacity_max: S('integer', '최대 인원'), price_from: S('integer', '평일 최저 요금(원)'),
          space_type: S('string', '공간 유형'), booking_url: S('string', '예약 링크', { format: 'uri' }), place_url: S('string', '지도 장소 주소', { format: 'uri' }), sns_url: S('string', 'SNS 주소', { format: 'uri' }),
          photo_urls: { type: 'array', items: { type: 'string', format: 'uri' }, maxItems: 20 }, amenities: { type: 'array', items: { type: 'string' } }, description: S('string', '소개'),
          wants: { type: 'array', items: { type: 'string', enum: WANTS } }, memo: S('string', '메모'), agent_name: S('string', '보내는 AI 비서 이름'), consent: S('boolean', '신청자 본인 동의(필수 true)'),
        } },
        Partnership: { type: 'object', required: ['kind', 'org_name', 'contact_name', 'email', 'title', 'message', 'consent'], properties: {
          kind: { type: 'string', enum: Object.keys(PARTNER_KINDS) }, org_name: S('string', '회사·브랜드'), contact_name: S('string', '담당자'), email: S('string', '이메일', { format: 'email' }), phone: S('string', '연락처'),
          title: S('string', '제목'), message: S('string', '내용'), budget: S('string', '예산'), period: S('string', '기간'), url: S('string', '참고 주소', { format: 'uri' }), agent_name: S('string', 'AI 비서 이름'), consent: S('boolean', '본인 동의(필수 true)'),
        } },
        BookingRequest: { type: 'object', required: ['space_slug', 'date', 'people', 'name', 'phone', 'agree_share_contact'], properties: {
          space_slug: S('string', '공간 slug'), date: S('string', '이용 날짜', { format: 'date' }), slot_id: S('integer', '슬롯 번호(선택)'), people: S('integer', '인원'), name: S('string', '예약자 이름'), phone: S('string', '휴대폰'), message: S('string', '요청 사항'), agree_share_contact: S('boolean', '연락처 전달 동의(필수 true)'),
        } },
      },
    },
  };
}
