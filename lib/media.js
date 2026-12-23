// 사이트 곳곳에 쓰는 분위기 사진(브랜드 이미지) 모음
// 실제 등록 공간 사진이 아니므로 공간 카드·상세에는 쓰지 않고, 배너·테마·가이드 표지·안내 화면에만 씁니다.
import { esc } from './util.js';

export const BRAND = '/assets/brand/';

/** 파일 이름 → 주소. size 's'는 카드용 작은 사진(640px) */
export const brandSrc = (name, size = '') => `${BRAND}${name}${size === 's' ? '-s' : ''}.webp`;

/** <img> 한 장. 카드에는 size:'s', 큰 배너에는 기본 크기 */
// 가로 1200×800이 아닌 사진의 원본 비율 [가로, 세로]
const DIMS = { 'm-awards': [1080, 1350], 'm-babyshower': [1080, 1350], 'm-dol': [1080, 1350], 'm-farewell': [1080, 1350], 'm-halloween': [1080, 1350], 'm-magic': [1080, 1350], 'm-mocktail': [1080, 1350], 'm-mystery': [1080, 1350], 'm-newyear': [1080, 1350], 'm-reunion': [1080, 1350], 'm-welcome': [1080, 1350], 'm-yut': [1080, 1350], 'm-blocks': [1080, 1080], 'm-bunsik': [1080, 1080], 'm-skewer': [1080, 1080] };
export function brandImg(name, alt = '', { size = '', cls = '', lazy = true, w = 1200, h = 800 } = {}) {
  if (!name) return '';
  if (DIMS[name]) [w, h] = DIMS[name];
  const [W, H] = size === 's' ? [640, Math.round(640 * h / w)] : [w, h];
  return `<img${cls ? ` class="${cls}"` : ''} src="${brandSrc(name, size)}" alt="${esc(alt)}" width="${W}" height="${H}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}>`;
}

/** 안내 화면 머리 사진 (가로로 긴 배너) */
export function pageFigure(name, alt = '', cls = '') {
  if (!name) return '';
  return `<figure class="pg-fig${cls ? ` ${cls}` : ''}">${brandImg(name, alt, { w: 1200, h: name.startsWith('host-') || name.startsWith('guide-') ? 900 : 800 })}</figure>`;
}

/** 첫 화면 배너 (PC·모바일 사진을 따로 씁니다) */
export const HERO_BRAND = {
  dining: { pc: 'hero-dining-pc', m: 'hero-dining-m', alt: '햇살 드는 긴 테이블이 있는 모임 공간', href: '/spaces', h: '누구나 올리고,<br>누구나 찾는 파티룸', p: '등록비·수수료 0원, 오늘 특가까지 한곳에서', main: true },
  cinema: { pc: 'hero-cinema-pc', m: 'hero-cinema-m', alt: '빔프로젝터가 켜진 어두운 라운지', href: '/deals/today', h: '오늘 밤 비는 방,<br>지금 제일 가볍게', p: '당일·전날 예약 할인과 타임딜을 모았어요' },
  birthday: { pc: 'hero-birthday-pc', m: 'hero-birthday-m', alt: '케이크와 풍선으로 꾸민 생일 파티 테이블', href: '/theme/birthday', h: '생일 파티,<br>장소부터 정해 볼까요', p: '인원과 예산에 맞는 생일파티룸 모아 보기' },
  rooftop: { pc: 'hero-rooftop-pc', m: 'hero-rooftop-m', alt: '노을 지는 루프탑 테라스', href: '/theme/rooftop', h: '노을 보며 모이는<br>루프탑 파티룸', p: '탁 트인 테라스와 뷰 맛집만 골랐어요' },
};

/** 테마별 대표 사진 (DB 테마 slug 기준) */
export const THEME_IMG = {
  birthday: { img: 'theme-birthday', sub: '케이크·풍선 세팅' },
  'bridal-shower': { img: 'theme-bridal-shower', sub: '촬영 맛집 공간' },
  'year-end': { img: 'theme-year-end', sub: '긴 테이블 단체석' },
  workshop: { img: 'theme-workshop', sub: '빔·화이트보드' },
  'all-night': { img: 'theme-all-night', sub: '밤새 머무는 방' },
  game: { img: 'theme-game', sub: '보드게임·오락' },
  kids: { img: 'theme-kids', sub: '놀이 공간 완비' },
  rooftop: { img: 'theme-rooftop', sub: '테라스·뷰' },
  photo: { img: 'theme-photo', sub: '셀프 스튜디오' },
};
export const themeImg = (slug) => (THEME_IMG[slug] || {}).img || '';

/** 가이드 글 표지 (articles.slug 기준) */
export const ARTICLE_IMG = {
  // 손님용
  'partyroom-price-guide': 'space-diner',
  'how-to-choose-partyroom': 'guide-choose',
  'same-day-partyroom-booking': 'idea-picnic',
  'partyroom-by-group-size': 'guide-seats',
  'partyroom-vs-other-venues': 'idea-hanok',
  'birthday-partyroom-guide': 'theme-birthday',
  'bridal-shower-partyroom-guide': 'theme-bridal-shower',
  'year-end-party-partyroom-guide': 'theme-year-end',
  'kids-party-partyroom-guide': 'theme-kids',
  'allnight-partyroom-tips': 'theme-all-night',
  'partyroom-deposit-and-rules': 'space-rest',
  'partyroom-food-and-drinks': 'space-skewer',
  'partyroom-games-and-program': 'idea-mystery',
  'split-the-bill-partyroom': 'guide-split',
  'party-dday-checklist': 'guide-prep',
  'teen-partyroom-rules': 'space-classroom',
  'hongdae-partyroom-guide': 'space-disco',
  // 호스트용
  'partyroom-host-start-guide': 'host-duo',
  'fill-empty-slots-with-deals': 'idea-ocean',
  'partyroom-free-listing': 'host-setting',
  'partyroom-promotion-guide': 'space-chocolate',
  'partyroom-vacancy-analysis': 'theme-workshop',
  'partyroom-pricing-strategy': 'space-retro-living',
  'partyroom-photo-tips': 'host-record',
  'partyroom-inquiry-response': 'host-booking',
  'partyroom-ai-assistant-for-hosts': 'space-spaceship',
  'partyroom-startup-checklist': 'space-greenhouse',
  'unmanned-partyroom-operation': 'space-kitchen',
  'naver-kakao-map-listing-for-partyroom': 'space-flower-bar',
  // 3차·4차 글
  'what-is-partyroom': 'm-welcome',
  'partyroom-booking-timeline': 'm-lp',
  'partyroom-games-no-prep': 'm-blocks',
  'icebreaking-for-first-meeting': 'm-mocktail',
  'party-timetable-3hours': 'm-onair',
  'party-food-quantity-guide': 'm-bunsik',
  'cake-size-by-people': 'm-pasta',
  'invitation-wording-examples': 'm-book',
  'treasurer-guide': 'm-reunion',
  'surprise-party-plan': 'm-magic',
  'housewarming-vs-partyroom': 'm-skewer',
  'workshop-partyroom-guide': 'idea-teamwork',
  'reunion-partyroom-guide': 'idea-reunion',
  'family-gathering-partyroom': 'm-yut',
  'small-dol-party-guide': 'm-dol',
  'baby-shower-guide': 'm-babyshower',
  'christmas-party-partyroom': 'idea-masquerade',
  'new-year-countdown-party': 'm-newyear',
  'partyroom-decoration-basics': 'm-halloween',
  'partyroom-photo-spots': 'idea-brunch',
  'partyroom-noise-manners': 'm-guitar',
  'partyroom-checkout-cleaning': 'm-farewell',
  'online-party-guide': 'm-racing',
  'phone-connect-games-guide': 'm-pingpong',
  'find-party-members': 'm-mystery',
  'partyroom-for-couples': 'idea-proposal',
  'pet-friendly-partyroom': 'idea-pet',
  'rainy-day-indoor-plans': 'idea-picnic',
  'partyroom-games-kit-for-hosts': 'idea-arcade',
  'partyroom-review-management': 'host-booking',
  'partyroom-seasonal-calendar': 'm-awards',
  'partyroom-rules-notice-template': 'host-record',
  'bbq-partyroom-guide': 'space-skewer',
  'group-dining-reservation-guide': 'space-diner',
  'cafe-rental-guide': 'idea-brunch',
  'restaurant-group-booking-for-hosts': 'host-booking',
  // 5차 글
  'new-year-gathering-partyroom': 'idea-seollal',
  'karaoke-partyroom-guide': 'space-disco',
  'watch-party-partyroom': 'space-spaceship',
  'partyroom-photo-shoot-rental': 'theme-photo',
  'graduation-party-partyroom': 'idea-reunion',
  'large-group-partyroom': 'theme-year-end',
  'fan-gathering-partyroom': 'idea-awards',
  'questions-to-ask-partyroom-host': 'guide-choose',
  'suwon-partyroom-guide': 'space-retro-living',
  'sinchon-partyroom-guide': 'm-lp',
};
/** 표지가 정해지지 않은 글은 분류별 기본 사진 */
export function articleImg(slug, category = '') {
  return ARTICLE_IMG[slug] || (category === 'host' ? 'host-setting' : 'guide-choose');
}

/** 홈 '이런 모임은 어때요' — 모임 아이디어 (계절에 맞는 것부터 보여 줍니다) */
export const IDEAS = [
  { img: 'idea-reunion', t: '오랜만에 한자리, 동창회', s: '20명 넘게 모여도 넉넉한 공간', href: '/theme/year-end', m: [11, 12, 1] },
  { img: 'idea-newyear', t: '자정을 함께 세는 새해 파티', s: '야경 보며 카운트다운', href: '/theme/all-night', m: [12, 1] },
  { img: 'idea-awards', t: '우리끼리 작은 시상식', s: '무대와 조명이 있는 송년 행사', href: '/theme/year-end', m: [12, 1, 2] },
  { img: 'idea-seollal', t: '명절엔 윷놀이 한판', s: '색동 방석 깔고 가족 모임', href: '/theme/game', m: [1, 2, 9, 10] },
  { img: 'idea-picnic', t: '비 와도 괜찮은 실내 소풍', s: '돗자리 펴는 벚꽃 콘셉트', href: '/spaces?q=소풍', m: [3, 4, 5] },
  { img: 'idea-brunch', t: '넷이서 느긋한 주말 브런치', s: '4~6인 소규모 공간', href: '/capacity/6', m: [3, 4, 5, 6, 9, 10] },
  { img: 'idea-pool', t: '실내 수영장 있는 여름 파티', s: '튜브 띄우고 하루 종일', href: '/spaces?q=수영장', m: [6, 7, 8] },
  { img: 'idea-ocean', t: '바다가 보이는 라운지', s: '창밖이 다 하는 모임', href: '/spaces?q=오션뷰', m: [6, 7, 8] },
  { img: 'idea-halloween', t: '가을밤 할로윈 파티', s: '호박 장식과 긴 테이블', href: '/spaces?q=할로윈', m: [9, 10] },
  { img: 'idea-masquerade', t: '드레스코드 있는 가면무도회', s: '콘셉트 파티·촬영', href: '/theme/photo', m: [10, 11, 12] },
  { img: 'idea-proposal', t: '야경 앞 둘만의 프러포즈', s: '2인 대관 공간', href: '/spaces?q=프러포즈', m: [] },
  { img: 'idea-dol', t: '집처럼 차리는 첫돌상', s: '가족끼리 조용한 돌잔치', href: '/spaces?q=돌잔치', m: [] },
  { img: 'idea-babyshower', t: '구름과 별, 베이비샤워', s: '사진이 예쁘게 나오는 방', href: '/theme/bridal-shower', m: [] },
  { img: 'idea-mystery', t: '추리 게임 하는 밤', s: '역할 나눠 범인 찾기', href: '/theme/game', m: [] },
  { img: 'idea-arcade', t: '포켓볼·오락기 게임 나이트', s: '승부욕 있는 친구들과', href: '/theme/game', m: [] },
  { img: 'idea-drawing', t: '친구들과 그림 그리는 오후', s: '원데이 클래스·취미 모임', href: '/theme/workshop', m: [] },
  { img: 'idea-teamwork', t: '팀별로 모이는 워크숍', s: '빔·화이트보드 있는 공간', href: '/theme/workshop', m: [] },
  { img: 'idea-hanok', t: '마당 있는 한옥 다과 모임', s: '좌식 상과 툇마루', href: '/spaces?q=한옥', m: [] },
  { img: 'idea-pet', t: '반려견과 함께하는 잔디 파티', s: '펫 동반 가능한 공간', href: '/spaces?q=반려견', m: [] },
  { img: 'm-pasta', t: '같이 만들어 먹는 파스타 모임', s: '주방 있는 공간에서 요리 파티', href: '/spaces?q=주방', m: [] },
  { img: 'm-lp', t: 'LP 틀어 놓고 수다 떠는 밤', s: '음악 좋은 소규모 모임', href: '/capacity/6', m: [] },
  { img: 'm-book', t: '한 달에 한 번, 책 모임', s: '조용한 낮 타임 공간', href: '/community/meetup', m: [] },
  { img: 'm-guitar', t: '기타 들고 모이는 작은 공연', s: '방음 되는 공간에서', href: '/spaces?q=노래방', m: [] },
  { img: 'm-magic', t: '깜짝 마술이 있는 생일', s: '주인공 몰래 준비하는 파티', href: '/magazine/surprise-party-plan', m: [] },
  { img: 'm-blocks', t: '블록 쌓는 아이들 생일', s: '키즈 공간에서 편하게', href: '/theme/kids', m: [] },
  { img: 'm-bunsik', t: '떡볶이 한 솥, 분식 파티', s: '비 오는 날 실내 모임', href: '/magazine/rainy-day-indoor-plans', m: [] },
];
export function ideasFor(month, n = 10) {
  const inSeason = IDEAS.filter(i => i.m.includes(month));
  const rest = IDEAS.filter(i => !i.m.includes(month) && !i.m.length);
  return [...inSeason, ...rest].slice(0, n);
}

/** 파티게임 분류별 사진 */
export const GAME_CAT_IMG = {
  talk: ['m-mocktail', '음료를 앞에 두고 이야기 나누는 친구들'],
  body: ['m-pingpong', '친구들이 지켜보는 가운데 탁구를 치는 모습'],
  quiz: ['m-onair', '방송 스튜디오처럼 꾸민 공간에서 진행하는 모임'],
  ice: ['m-welcome', '환영 장식이 걸린 모임 자리'],
  paper: ['m-book', '테이블에 둘러앉아 책과 종이를 펼친 모임'],
  family: ['m-yut', '윷놀이를 하는 가족 모임'],
};

/** 안내 화면 머리 사진 */
export const PAGE_IMG = {
  host: { img: 'host-duo', alt: '손님맞이를 마친 두 호스트' },
  hostApply: { img: 'host-record', alt: '공간을 사진으로 기록하는 호스트' },
  hostGuide: { img: 'host-booking', alt: '예약을 확인하는 호스트' },
  hostBand: { img: 'host-setting', alt: '손님이 오기 전 테이블을 정리하는 호스트' },
  partners: { img: 'space-chocolate', alt: '초콜릿 아틀리에 콘셉트 공간' },
  forAi: { img: 'space-spaceship', alt: '우주선 라운지 콘셉트 공간' },
  events: { img: 'idea-awards', alt: '무대 조명이 켜진 작은 시상식 공간' },
  about: { img: 'idea-reunion', alt: '여럿이 모여 웃고 있는 연말 모임' },
  magazine: { img: 'guide-prep', alt: '파티 준비물이 담긴 상자' },
  deals: { img: 'space-disco', alt: '조명이 켜진 라운지' },
  play: { img: 'm-pingpong', alt: '친구들이 지켜보는 가운데 탁구를 치는 모습' },
  games: { img: 'm-mystery', alt: '단서 봉투를 열어 보며 추리 게임을 하는 친구들' },
  room: { img: 'm-racing', alt: '화면을 보며 나란히 게임을 하는 두 친구' },
  live: { img: 'm-onair', alt: '헤드폰을 쓰고 마주 앉아 이야기하는 두 사람' },
  together: { img: 'm-bunsik', alt: '비 오는 날 분식을 앞에 두고 웃는 친구들' },
  crew: { img: 'm-skewer', alt: '퇴근길에 모여 음식을 나누는 사람들' },
  meetup: { img: 'm-book', alt: '둘러앉아 책을 읽는 독서 모임' },
  invite: { img: 'm-welcome', alt: '풍선 아래에서 꽃다발을 받으며 웃는 친구' },
  planner: { img: 'guide-prep', alt: '파티 준비물이 담긴 상자' },
  prep: { img: 'm-mocktail', alt: '과일 음료를 함께 만드는 친구들' },
  areas: { img: 'idea-reunion', alt: '여럿이 모여 웃고 있는 모임' },
  glossary: { img: 'guide-prep', alt: '파티 준비물이 담긴 상자' },
  qna: { img: 'm-mocktail', alt: '과일 음료를 함께 만드는 친구들' },
  en: { img: 'idea-reunion', alt: 'Friends laughing together at a party' },
};

/** 공유 미리보기(og:image)용 JPG 주소 */
export const ogImage = (site, name) => (name ? `${site}${BRAND}og/${name}.jpg` : undefined);

/** 초대장 표지 [키, 이름, 사진] */
export const INVITE_COVERS = [
  ['birthday', '생일파티', 'theme-birthday'], ['welcome', '축하·환영', 'm-welcome'], ['yearend', '송년회', 'theme-year-end'], ['newyear', '새해·카운트다운', 'm-newyear'],
  ['bridal', '브라이덜샤워', 'theme-bridal-shower'], ['babyshower', '베이비샤워', 'm-babyshower'], ['dol', '돌잔치', 'm-dol'], ['family', '가족·명절', 'm-yut'],
  ['reunion', '동창회', 'm-reunion'], ['farewell', '감사·송별', 'm-farewell'], ['awards', '시상식·행사', 'm-awards'], ['halloween', '할로윈·콘셉트', 'm-halloween'],
  ['kids', '키즈파티', 'theme-kids'], ['game', '게임 모임', 'm-mystery'], ['rooftop', '루프탑·피크닉', 'theme-rooftop'], ['dinner', '저녁 모임', 'hero-dining-m'],
];
export const inviteCover = (key) => (INVITE_COVERS.find(c => c[0] === key) || INVITE_COVERS[0])[2];
