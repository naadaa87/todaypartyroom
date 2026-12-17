// 사이트 곳곳에 쓰는 분위기 사진(브랜드 이미지) 모음
// 실제 등록 공간 사진이 아니므로 공간 카드·상세에는 쓰지 않고, 배너·테마·가이드 표지·안내 화면에만 씁니다.
import { esc } from './util.js';

export const BRAND = '/assets/brand/';

/** 파일 이름 → 주소. size 's'는 카드용 작은 사진(640px) */
export const brandSrc = (name, size = '') => `${BRAND}${name}${size === 's' ? '-s' : ''}.webp`;

/** <img> 한 장. 카드에는 size:'s', 큰 배너에는 기본 크기 */
export function brandImg(name, alt = '', { size = '', cls = '', lazy = true, w = 1200, h = 800 } = {}) {
  if (!name) return '';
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
];
export function ideasFor(month, n = 10) {
  const inSeason = IDEAS.filter(i => i.m.includes(month));
  const rest = IDEAS.filter(i => !i.m.includes(month) && !i.m.length);
  return [...inSeason, ...rest].slice(0, n);
}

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
  play: { img: 'idea-arcade', alt: '포켓볼과 오락기가 있는 게임 라운지' },
  games: { img: 'idea-mystery', alt: '단서 봉투가 놓인 추리 게임 테이블' },
  room: { img: 'theme-game', alt: '보드게임이 놓인 테이블' },
  live: { img: 'theme-all-night', alt: '밤의 라운지' },
  together: { img: 'idea-brunch', alt: '네 사람이 둘러앉은 브런치 모임' },
  prep: { img: 'guide-prep', alt: '파티 준비물이 담긴 상자' },
};

/** 공유 미리보기(og:image)용 JPG 주소 */
export const ogImage = (site, name) => (name ? `${site}${BRAND}og/${name}.jpg` : undefined);
