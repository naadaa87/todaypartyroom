// 강남역 엑스점프 라운지 (공개 안내 lounge.x-jump.kr 기준, 2026-11 요금)
const pics = (slug, n) => Array.from({ length: n }, (_, i) => `/assets/spaces/${slug}/${String(i + 1).padStart(2, '0')}.webp`);
export const REAL_HOST_3 = { email: 'host-0003@partyroom.local', name: '엑스점프 라운지', phone: '010-2804-2633', kakao: 'https://pf.kakao.com/_nPtxiX' };
const COMMON = {
  venue: 'lounge', address: '서울특별시 강남구 봉은사로18길 71 (역삼동, 에스지아트타워)', region_id: 121,
  parking: '주차 가능 여부는 예약할 때 확인해 주세요.',
  transport: '강남역(2호선·신분당선)과 신논현역(9호선·신분당선)에서 걸어서 약 7분. 건물 1층 Coffee 입구로 들어와 엘리베이터 L층을 이용해 주세요.',
  refund_policy: '결제 후 2시간 안(이용 시작 전): 전액 환불\n이용 7일 전까지: 전액 환불\n3~6일 전: 70% 환불\n2일 전: 50% 환불\n하루 전·당일: 환불 불가\n천재지변 등 불가항력이면 일정 변경 또는 전액 환불',
};
const RULES = '· 주류는 반입할 수 없어요. 다과, 음료, 간단한 식사는 괜찮아요.\n· 라운지 전 구역 금연이에요.\n· 벽에 테이프나 못을 쓸 수 없어요. 현수막은 스탠드를 이용해 주세요.\n· 준비와 정리는 예약한 시간 안에 마쳐 주세요.\n· 책상을 원래 자리로 돌리고 분리수거하면 청소비가 없어요. 청소를 맡기면 5만~10만원이 추가돼요.\n· 공간별 최대 인원을 지켜 주세요. 시설이 망가지면 실비가 청구돼요.\n· 노트북은 직접 가져와 주세요.';
export const REAL_SPACES_3 = [
  { ...COMMON, slug: 'gangnam-xjump-lounge', name: '강남역 엑스점프 라운지 전체 대관',
    intro: '강남역·신논현역 도보 7분 · 약 126평 전체 대관 · 최대 80명',
    description: '강남역과 신논현역에서 걸어서 7분 거리에 있는 약 126평 라운지예요. 홀(최대 60명)과 강의실을 모두 우리만 쓰는 전체 대관으로, 네트워킹 행사, 세미나, 런칭 행사, 회사 송년회처럼 인원이 많은 모임에 맞아요. 기준 40명, 최대 80명까지 이용할 수 있어요.\n\n홀에는 긴 테이블과 라운드 테이블, 초록 가죽 소파 자리가 함께 있어 발표를 듣다가 자연스럽게 이야기 나누기 좋아요. 100인치 모니터 2대와 이동식 모니터 2대, 무선 마이크, 스피커를 쓸 수 있어요. 단체 음료와 다과는 라운지 카페에 부탁할 수 있어요.\n\n■ 요금 안내\n- 표에 적힌 저녁·반나절·종일 요금은 묶음 요금이에요. 반나절은 4시간 기준이고 시작 시각은 예약할 때 정해요.\n- 시간 단위로는 평일 낮 20만원, 평일 저녁 18만원, 주말·공휴일 22만원(1시간, 최소 2시간)이에요.\n- 22시 이후에는 시간당 요금에 30%가 더해져요. 예약은 매일 09시부터 24시까지 할 수 있어요.\n- 모든 요금은 부가세 포함이에요.\n\n■ 함께 있는 공간\n- VIP룸(최대 4명), 촬영·녹음 스튜디오(최대 2명)는 따로 빌릴 수 있어요.\n- 인원이 적다면 같은 곳의 강의실(최대 26명)을 확인해 보세요.\n\n주류는 반입할 수 없는 공간이라, 술자리가 아닌 행사와 모임에 알맞아요.',
    capacity_std: 40, capacity_max: 80, area_m2: 416, floor_info: 'L층 · 엘리베이터 있음',
    amenities: ['대형 모니터', '마이크·스피커', '와이파이', '에어컨', '엘리베이터', '카페', '세미나·강연'], rules: RULES,
    deposit_text: '기준 40명을 넘으면 1인당 시간당 5,000원이 더해져요. 정확한 총액은 예약 화면에서 확인해 주세요.',
    booking_url: 'https://lounge.x-jump.kr/?space=full', photos: pics('gangnam-xjump-lounge', 12), themes: ['workshop', 'year-end'],
    slots: [{ name: '저녁 4시간', start: '18:00', end: '22:00', wk: 650000, fri: 650000, sat: 780000, sun: 780000, base: 40, extra: 0 }, { name: '반나절(4시간)', start: '13:00', end: '17:00', wk: 700000, fri: 700000, sat: 780000, sun: 780000, base: 40, extra: 0 }, { name: '종일', start: '09:00', end: '18:00', wk: 1400000, fri: 1400000, sat: 1550000, sun: 1550000, base: 40, extra: 0 }] },
  { ...COMMON, slug: 'gangnam-xjump-classroom', name: '강남역 엑스점프 라운지 강의실',
    intro: '강남역·신논현역 도보 7분 · 세미나·스터디 강의실 · 최대 26명',
    description: '강남역과 신논현역에서 걸어서 7분, 엑스점프 라운지 안에 있는 강의실이에요. 세미나, 강연, 워크숍, 스터디처럼 화면을 보며 진행하는 모임에 맞고, 이용하는 동안 라운지 카페도 함께 쓸 수 있어요.\n\n■ 고를 수 있는 방\n- 대강의실(57㎡): 1인 책상 20석, 100인치 모니터 2대에 같은 화면을 함께 띄울 수 있어요. 기준 10명이에요.\n- 강의실 통합(70㎡): 유리 폴딩도어를 열어 대강의실과 소강의실을 하나로 써요. 최대 26석, 기준 12명이에요.\n- 소강의실(13㎡): 최대 6명, 시간당 1만 2천원부터라 소그룹 코칭과 스터디에 알맞아요.\n\n■ 요금 안내\n- 표에 적힌 반나절(4시간)과 종일(09~18시)은 묶음 요금이에요. 반나절의 시작 시각은 예약할 때 정해요.\n- 시간 단위로는 대강의실 평일 낮 3만 5천원, 평일 저녁 4만 5천원, 주말·공휴일 5만원이에요. 통합은 4만 2천원, 5만 2천원, 6만원이에요(1시간, 최소 2시간).\n- 22시 이후에는 시간당 요금에 30%가 더해지고, 모든 요금은 부가세 포함이에요.\n\n무선 마이크와 스피커, 와이파이, 책상 콘센트, 정수기를 추가 비용 없이 쓸 수 있어요. 노트북은 직접 가져와 주세요.',
    capacity_std: 10, capacity_max: 26, area_m2: 70, floor_info: 'L층 · 엘리베이터 있음',
    amenities: ['대형 모니터', '마이크·스피커', '와이파이', '에어컨', '엘리베이터', '카페', '세미나·강연'], rules: RULES,
    deposit_text: '기준 인원을 넘으면 1인당 시간당 2,000원이 더해져요. 정확한 총액은 예약 화면에서 확인해 주세요.',
    booking_url: 'https://lounge.x-jump.kr/', photos: pics('gangnam-xjump-classroom', 9), themes: ['workshop'],
    slots: [{ name: '대강의실 반나절', start: '13:00', end: '17:00', wk: 120000, fri: 120000, sat: 170000, sun: 170000, base: 10, extra: 0 }, { name: '대강의실 종일', start: '09:00', end: '18:00', wk: 250000, fri: 250000, sat: 360000, sun: 360000, base: 10, extra: 0 }, { name: '통합 반나절', start: '13:00', end: '17:00', wk: 150000, fri: 150000, sat: 210000, sun: 210000, base: 12, extra: 0 }, { name: '통합 종일', start: '09:00', end: '18:00', wk: 300000, fri: 300000, sat: 430000, sun: 430000, base: 12, extra: 0 }] },
];
// 바베큐가 되는 기존 지점(공간 소개에 바베큐 이용이 적혀 있는 곳)에 시설 표시를 한 번 추가
export const BBQ_SLUGS = ['guro-urban-island', 'hyehwa-naksan-parador', 'hongdae-orange-county', 'dongtan-daily-garden', 'bundang-moonlight-garden', 'suwon-byeolbit', 'wolmido-ocean-terrace', 'uiwang-belluce', 'daejeon-hwayangyeonhwa', 'busan-party-seven-3f', 'busan-party-seven-4f'];
export const BBQ_SQL = [`UPDATE spaces SET amenities_json = json_insert(amenities_json, '$[#]', '바베큐'), updated_at = datetime('now') WHERE slug IN (${BBQ_SLUGS.map(s => `'${s}'`).join(',')}) AND amenities_json NOT LIKE '%"바베큐"%'`];
