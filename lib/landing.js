// 검색어 맞춤 화면: 모임(테마)·시설 안내, 비교표, 답변형 요약, 지역+모임 조합
// 원칙: 가격·곳수는 등록 공간의 실제 값만 계산해 쓰고, 공간이 적은 조합은 화면을 만들지 않는다.
import { all, regionUrl } from './db.js';
import { esc, won, parseJSON } from './util.js';
import { LIVE_SQL, LIVE_PARAMS } from './page.js';
import { SAMPLE_HOST_ID, josa } from './seo.js';

export const COMBO_MIN = 4;

/* ---------- 모임별 안내 ---------- */
// kw: 검색어로 쓰는 이름, pick: 고르는 기준, flow: 당일 흐름, ready: 준비물, faq, links
export const THEME_GUIDES = {
  birthday: { kw: '생일파티', desc: '케이크와 풍선을 준비할 시간, 사진 찍을 벽, 음식 놓을 테이블이 있는지가 생일파티 장소를 가르는 기준이에요.',
    pick: ['주인공보다 먼저 들어가 꾸밀 시간이 있는지 입실 시각을 확인하세요.', '사진을 찍을 밝은 벽이나 포토존이 한 곳은 있어야 해요.', '케이크를 넣을 냉장고 칸과 초를 켜도 되는지 물어보세요.', '노래방 기기가 있으면 식사 뒤 시간이 비지 않아요.'],
    flow: ['입실 후 30분: 가랜드와 풍선을 한쪽 벽에 모아 달기', '주인공 도착: 불을 끄고 케이크 입장, 사진', '식사와 선물 전달', '노래방이나 보드게임, 마지막 20분은 정리'],
    ready: ['케이크·초·라이터', '가랜드와 풍선, 마스킹 테이프', '일회용 접시·컵·포크', '종량제 봉투'],
    faq: [['생일파티 파티룸은 몇 시간을 빌리면 되나요?', '꾸미기와 정리까지 넣으면 4~5시간이 무난해요. 낮 타임 하나면 식사와 사진, 게임까지 할 수 있고, 밤새 놀 계획이면 밤 타임이나 올나잇을 고르세요.'], ['풍선이나 장식을 붙여도 되나요?', '대부분 괜찮지만 벽지가 상하지 않는 테이프를 써야 해요. 천장에 붙이는 헬륨 풍선, 폭죽, 스프레이는 금지인 곳이 많으니 이용 규칙을 먼저 보세요.']],
    links: [['/magazine/birthday-partyroom-guide', '생일파티 파티룸 고르기'], ['/magazine/surprise-party-plan', '깜짝 파티 준비 순서'], ['/magazine/cake-size-by-people', '케이크 호수별 인원'], ['/magazine/partyroom-decoration-basics', '30분에 끝내는 꾸미기']] },
  'bridal-shower': { kw: '브라이덜샤워', desc: '브라이덜샤워는 사진이 남는 모임이라 채광과 배경이 먼저예요. 낮 시간대, 밝은 벽, 옷 갈아입을 자리를 함께 보세요.',
    pick: ['낮 타임에 창으로 빛이 들어오는 층과 방향인지 확인하세요.', '배경이 될 흰 벽이나 커튼이 있는지 사진으로 살펴보세요.', '전신 거울과 옷 갈아입을 공간이 있으면 편해요.', '4~8명이 많으니 기준 인원이 맞는 작은 공간이 실속 있어요.'],
    flow: ['꾸미기 40분: 꽃과 풍선을 배경 벽에 모으기', '해가 좋을 때 단체·개인 사진 먼저', '케이크와 브런치', '편지 읽기나 신부 퀴즈, 정리'],
    ready: ['드레스코드에 맞춘 옷과 소품', '꽃다발·머리띠·어깨띠', '삼각대와 블루투스 리모컨', '손으로 집어 먹기 쉬운 음식'],
    faq: [['브라이덜샤워는 낮과 밤 중 언제가 좋나요?', '자연광으로 찍는 사진이 중요하다면 낮 타임이 좋아요. 밤에는 조명 색에 따라 피부색이 달라 보일 수 있으니 조명 사진을 미리 받아 보세요.'], ['꾸미기를 업체에 맡겨도 되나요?', '외부 업체 출입이 되는지, 세팅과 철거 시간도 이용 시간에 들어가는지 호스트에게 먼저 물어보세요.']],
    links: [['/magazine/bridal-shower-partyroom-guide', '브라이덜샤워 파티룸 고르기'], ['/magazine/partyroom-photo-spots', '파티룸에서 사진 잘 나오는 법'], ['/magazine/baby-shower-guide', '베이비샤워 준비']] },
  'year-end': { kw: '송년회·단체모임', desc: '인원이 많은 송년회, 신년회, 회식은 좌석 수와 귀가 교통이 핵심이에요. 최대 인원이 아니라 앉을 수 있는 자리로 확인하세요.',
    pick: ['다 같이 앉을 테이블과 의자가 몇 개인지 숫자로 물어보세요.', '기준 인원을 넘는 사람 수만큼 추가 요금을 더해 총액으로 비교하세요.', '역에서 걸어서 갈 수 있고 막차 시간에 맞는 위치가 좋아요.', '마이크와 스피커가 있으면 진행이 쉬워져요.'],
    flow: ['도착과 음료 20분', '인사와 한 해 돌아보기', '식사', '시상식이나 팀 게임, 단체 사진, 정리'],
    ready: ['명찰이나 자리표', '배달·출장 음식 예약 확인', '시상 상품', '정산할 계좌 안내'],
    faq: [['송년회 파티룸은 언제 예약해야 하나요?', '12월 금·토 저녁은 가장 먼저 차요. 인원이 확정되지 않았어도 날짜부터 잡고, 늦었다면 평일이나 낮 타임을 함께 보세요.'], ['회사 모임인데 증빙을 받을 수 있나요?', '세금계산서나 현금영수증 발행은 공간마다 달라요. 예약 전에 호스트에게 가능 여부와 필요한 정보를 확인하세요.']],
    links: [['/magazine/year-end-party-partyroom-guide', '송년회 파티룸 예약 가이드'], ['/magazine/new-year-gathering-partyroom', '신년회 장소 고르기'], ['/magazine/reunion-partyroom-guide', '20명 넘는 모임 장소'], ['/magazine/treasurer-guide', '총무 역할과 정산']] },
  workshop: { kw: '워크숍', desc: '워크숍과 팀 모임은 화면, 책상, 인터넷이 먼저예요. 회의가 끝난 뒤 바로 식사와 놀이로 이어질 수 있는 게 파티룸의 장점이에요.',
    pick: ['빔프로젝터나 TV에 노트북을 연결할 케이블 종류를 확인하세요.', '전원이 자리마다 닿는지, 멀티탭이 있는지 물어보세요.', '평일 낮은 요금이 낮은 편이라 회의와 잘 맞아요.', '주변에 식당이나 배달이 되는지 함께 보세요.'],
    flow: ['장비 연결과 자리 배치 20분', '회의·발표', '쉬는 시간과 식사', '팀 게임이나 회고, 정리'],
    ready: ['HDMI 어댑터와 노트북 충전기', '포스트잇·펜', '간식과 음료', '행사 순서표'],
    faq: [['파티룸에서 회의나 워크숍을 해도 되나요?', '네, 많이 써요. 다만 책상보다 소파 위주인 공간도 있으니 사진으로 좌석 형태를 보고, 화면 연결이 되는지 확인하세요.'], ['평일 낮에도 빌릴 수 있나요?', '대부분 가능해요. 평일 낮 타임이 가장 싼 시간대인 경우가 많아 예산을 줄이기 좋아요.']],
    links: [['/magazine/workshop-partyroom-guide', '워크숍 장소로 파티룸 고르기'], ['/magazine/icebreaking-for-first-meeting', '어색함 푸는 첫 30분'], ['/games', '팀 게임 고르기']] },
  'all-night': { kw: '올나잇', desc: '밤새 머무는 모임은 퇴실 시각, 누울 자리, 밤 소음 규칙 세 가지를 확인하면 실패가 적어요.',
    pick: ['퇴실이 다음 날 몇 시인지 시각으로 확인하세요. 같은 "밤 타임"도 공간마다 달라요.', '누울 수 있는 자리와 침구가 몇 명분인지 물어보세요.', '밤 10시 이후 소리 제한이 있는지 확인하세요.', '근처에 24시간 편의점이 있으면 든든해요.'],
    flow: ['저녁 식사와 게임', '밤 10시 이후에는 영화나 보드게임으로', '교대로 눈 붙이기', '아침 정리 30분, 두고 가는 물건 확인'],
    ready: ['편한 옷과 양말', '세면도구와 수건', '충전기', '아침에 먹을 간단한 음식'],
    faq: [['올나잇 파티룸은 잠을 자도 되나요?', '쉬어 갈 수는 있지만 숙박업소가 아니라 침구가 없는 곳이 많아요. 소파나 매트가 있는지, 담요를 가져가야 하는지 확인하세요.'], ['미성년자도 밤새 이용할 수 있나요?', '밤 시간 이용은 제한하는 공간이 많고 보호자 동의나 동반을 요구하기도 해요. 예약 전에 나이를 알리고 확인받으세요.']],
    links: [['/magazine/allnight-partyroom-tips', '올나잇 파티룸 이용 팁'], ['/magazine/partyroom-noise-manners', '밤 10시 이후 소음 매너'], ['/games/mafia', '밤에 하기 좋은 마피아']] },
  game: { kw: '게임', desc: '게임이 목적이라면 기기 이름과 컨트롤러 수를 먼저 확인하세요. 같은 "게임 완비"라도 보드게임만 있는 곳과 PC까지 있는 곳은 달라요.',
    pick: ['콘솔 기종과 컨트롤러 개수를 물어보세요.', '게임용 PC가 있다면 몇 대인지, 본인 계정이 필요한지 확인하세요.', '보드게임은 인원에 맞는 종류가 있는지 목록을 받아 보세요.', 'TV 크기와 좌석 배치도 재미를 좌우해요.'],
    flow: ['몸풀기 보드게임 30분', '팀을 나눠 콘솔·PC 대항전', '식사하며 쉬기', '마지막 판과 벌칙, 정리'],
    ready: ['게임 계정과 비밀번호', '하고 싶은 보드게임 한두 개', '손에 묻지 않는 간식', '점수판(휴대폰으로 충분해요)'],
    faq: [['게임 파티룸은 PC방이나 보드게임카페와 무엇이 다른가요?', '공간을 우리끼리만 쓰고 음식 반입이 비교적 자유로워요. 대신 직원이 게임을 설명해 주지는 않으니 규칙을 미리 알아 두면 좋아요.'], ['내 게임 계정으로 접속해도 되나요?', '가능한 곳이 많지만 끝나고 반드시 로그아웃하세요. 설치된 게임은 공간마다 다르니 하고 싶은 게임 이름을 대고 물어보는 게 정확해요.']],
    links: [['/games', '파티게임 규칙 모음'], ['/room', 'TV와 폰으로 하는 게임'], ['/play', '팀 나누기·점수판 도구'], ['/magazine/partyroom-games-no-prep', '준비물 없는 게임 12가지']] },
  kids: { kw: '키즈파티', desc: '아이들이 모이는 날에는 안전과 동선이 먼저예요. 층수, 계단, 모서리, 화장실 위치를 사진으로 확인하세요.',
    pick: ['계단·복층 난간·창문 잠금을 확인하세요.', '신발을 벗는 바닥인지, 매트가 있는지 물어보세요.', '화장실이 공간 안에 있으면 훨씬 편해요.', '유모차가 들어올 엘리베이터와 주차를 확인하세요.'],
    flow: ['보호자 먼저 도착해 위험한 물건 치우기', '도착 놀이와 간식', '케이크와 사진', '짧은 게임 두세 개, 2시간 안에 마무리'],
    ready: ['물티슈와 여벌 옷', '모서리 보호대', '알레르기 확인한 간식', '구급 밴드'],
    faq: [['아이 생일파티는 몇 시간이 적당한가요?', '어린아이는 두 시간이 지나면 지치기 쉬워요. 낮 타임을 빌려 앞뒤로 준비와 정리 시간을 두는 게 편해요.'], ['아이도 인원에 포함되나요?', '포함하는 곳과 일정 나이 아래를 빼 주는 곳이 있어요. 아이 수와 나이를 함께 알리고 총액을 확인하세요.']],
    links: [['/magazine/kids-party-partyroom-guide', '키즈 생일파티 고르는 법'], ['/magazine/small-dol-party-guide', '소규모 돌잔치 준비'], ['/magazine/family-gathering-partyroom', '가족 모임 챙길 것']] },
  rooftop: { kw: '루프탑', desc: '루프탑은 날씨와 이용 시간 규칙이 전부예요. 비나 추위에 대신 쓸 실내가 있는지 함께 확인하세요.',
    pick: ['옥상을 우리만 쓰는지, 다른 층과 함께 쓰는지 물어보세요.', '야외는 밤 몇 시까지 쓸 수 있는지 확인하세요.', '비가 오면 실내에서 모일 자리가 충분한지 보세요.', '고기 굽기 같은 야외 취사가 되는지는 따로 물어봐야 해요.'],
    flow: ['해 지기 한 시간 전에 입실해 사진', '야외에서 식사', '소리 제한 시간이 되면 실내로', '야외 쓰레기부터 정리'],
    ready: ['무릎 담요와 겉옷', '벌레 기피제(여름)', '바람에 날리지 않는 접시', '휴대용 조명'],
    faq: [['겨울에도 루프탑 파티룸을 쓸 수 있나요?', '야외는 짧게 사진만 찍고 실내에서 머무는 방식이 좋아요. 난로나 천막이 있는지는 공간마다 달라요.'], ['루프탑에서 고기를 구워도 되나요?', '냄새와 화재 위험 때문에 금지인 곳이 많아요. 전용 그릴이 있거나 허용한다고 적힌 곳만 가능해요.']],
    links: [['/magazine/partyroom-noise-manners', '소음과 이웃 매너'], ['/magazine/rainy-day-indoor-plans', '비 올 때 실내 대안'], ['/magazine/partyroom-photo-spots', '사진 잘 나오는 법']] },
  photo: { kw: '촬영', desc: '촬영이 목적이라면 창 방향, 천장 높이, 콘센트 위치를 확인하세요. 상업 촬영은 요금과 규칙이 다를 수 있어요.',
    pick: ['촬영 목적과 인원, 장비를 예약 전에 알리세요.', '원하는 시간대의 실제 사진을 받아 보세요.', '가구를 옮겨도 되는지, 원래대로 돌려놓는 범위를 확인하세요.', '조명을 여러 개 쓰면 전기 용량을 물어보세요.'],
    flow: ['장비 반입과 배치', '자연광 컷 먼저', '조명 컷', '가구 원위치와 사진 확인'],
    ready: ['삼각대·조명·연장선', '배경지와 집게', '여벌 의상', '촬영 동의가 필요한 사람 확인'],
    faq: [['파티룸에서 상업 촬영을 해도 되나요?', '가능한 곳이 있지만 별도 요금이나 사전 동의가 필요한 경우가 많아요. 용도를 밝히고 허락을 받은 뒤 예약하세요.'], ['유튜브나 라이브 방송도 되나요?', '인터넷 속도와 주변 소음을 확인해야 해요. 와이파이만 믿지 말고 휴대폰 테더링도 준비하세요.']],
    links: [['/magazine/partyroom-photo-shoot-rental', '촬영용으로 파티룸 빌리기'], ['/magazine/partyroom-photo-spots', '사진 잘 나오는 자리']] },
};
/** 검색할 때 쓰는 짧은 지역 이름: 수원시 → 수원 */
export const shortRegion = (r) => (r.level !== 'area' && r.name.length > 2 && /[가-힣]시$/.test(r.name) ? r.name.slice(0, -1) : r.name);
export const themeKw = (t) => (THEME_GUIDES[t.slug] || {}).kw || t.name;

/* ---------- 시설별 화면(/with/…) ---------- */
export const FACILITIES = [
  { slug: 'large', cap: 20, name: '대형 파티룸', short: '대형(20명 이상)', ans: '20명 이상 들어가는', img: 'idea-reunion',
    lead: '20명 넘게 모이는 송년회, 동창회, 동호회, 회사 행사를 위한 넓은 파티룸이에요. 최대 인원 20명 이상인 공간만 모았어요.',
    tips: ['최대 인원은 들어갈 수 있는 한도예요. 앉을 자리가 몇 개인지 따로 물어보세요.', '기준 인원을 넘는 사람 수만큼 추가 요금을 더해 총액으로 비교하세요.', '화장실이 공간 안에 있는지, 몇 칸인지 확인하세요.', '음식과 짐을 옮길 엘리베이터가 있으면 훨씬 편해요.'],
    faq: [['대형 파티룸은 몇 명부터 대형인가요?', '정해진 기준은 없지만 오늘의파티룸에서는 최대 20명 이상 들어가는 곳을 대형으로 모아 보여 드려요. 30명, 40명까지 되는 공간도 있어요.'], ['인원이 정확하지 않으면 어떻게 예약하나요?', '예상 인원의 최댓값으로 가능한지 먼저 확인하고, 추가 요금을 언제까지 확정하면 되는지 호스트에게 물어보세요.']], link: ['/magazine/large-group-partyroom', '20명 이상 단체 파티룸 고르기'] },
  { slug: 'bbq', am: '바베큐', name: '바베큐 파티룸', short: '바베큐', ans: '바베큐를 할 수 있는', img: 'space-skewer',
    lead: '테라스나 루프탑의 숯불, 실내 전기그릴로 고기를 구워 먹을 수 있는 파티룸이에요. 멀리 나가지 않아도 도심에서 바베큐 파티를 할 수 있어요.',
    tips: ['숯불인지 전기그릴인지, 야외인지 실내인지 확인하세요.', '그릴과 숯은 대여료와 별도인 곳이 많아요. 세트 가격과 포함된 물품을 물어보세요.', '야외 바베큐는 비나 강풍에 못 쓸 수 있으니 대안을 정해 두세요.', '예약할 때 미리 신청해야 하는 곳이 있어요. 당일 추가가 되는지 확인하세요.'],
    faq: [['바베큐 이용료는 따로 내나요?', '대부분 그릴과 숯을 세트로 따로 받아요. 금액과 구성은 공간마다 다르니 공간 소개를 보고 호스트에게 확인하세요.'], ['비가 와도 바베큐를 할 수 있나요?', '실내 전기그릴이나 지붕이 있는 테라스는 가능한 곳이 있어요. 지붕 없는 옥상은 비가 오면 어려운 경우가 많아요.'], ['고기와 채소는 가져가야 하나요?', '네, 재료는 직접 준비하는 곳이 대부분이에요. 집게와 가위, 접시가 있는지 미리 물어보세요.']], link: ['/magazine/bbq-partyroom-guide', '바베큐 되는 파티룸 고르는 법'] },
  { slug: 'karaoke', am: '노래방', name: '노래방 있는 파티룸', short: '노래방', img: 'space-disco',
    lead: '따로 노래방에 갈 필요 없이 한 공간에서 식사하고 노래까지 부를 수 있는 파티룸이에요.',
    tips: ['반주기 종류와 신곡 업데이트 여부를 물어보세요. TV로 유튜브 반주를 쓰는 곳도 있어요.', '밤 10시 이후에 마이크 사용을 막는 곳이 있어요. 노래가 목적이면 저녁 앞 시간에 부르세요.', '지하층이나 방음 공사를 한 공간이 늦은 시간에 유리해요.', '마이크 개수와 건전지 여유분을 확인하세요.'],
    faq: [['파티룸 노래방은 추가 요금이 있나요?', '대부분 대여료에 들어 있지만 따로 받는 곳도 있어요. 공간 상세의 시설 안내와 요금표를 확인하고, 적혀 있지 않으면 호스트에게 물어보세요.'], ['밤늦게까지 노래를 불러도 되나요?', '공간마다 소리 제한 시간이 달라요. 주택가에 있거나 창이 많은 공간은 밤 10시 전후로 제한하는 경우가 많아요.']], link: ['/magazine/karaoke-partyroom-guide', '노래방 있는 파티룸 고르는 법'] },
  { slug: 'projector', am: '빔프로젝터', name: '빔프로젝터 파티룸', short: '빔프로젝터', img: 'space-spaceship',
    lead: '영화, 스포츠 경기, 공연 실황, 발표까지 큰 화면으로 함께 볼 수 있는 파티룸이에요.',
    tips: ['HDMI로 연결하는지, 무선 미러링이 되는지 확인하세요.', 'OTT는 보통 내 계정으로 접속해요. 끝나면 꼭 로그아웃하세요.', '낮에는 화면이 흐릴 수 있어요. 암막 커튼이 있는지 물어보세요.', '소리가 어디서 나오는지(본체, 스피커)도 중요해요.'],
    faq: [['빔프로젝터로 넷플릭스를 볼 수 있나요?', '대부분 본인 계정으로 접속해 볼 수 있어요. 기기와 연결 방식에 따라 화면이 막히는 경우도 있으니 되는지 미리 물어보세요.'], ['낮에도 잘 보이나요?', '밝은 낮에는 흐리게 보여요. 암막이 되는 공간이거나 TV가 함께 있는 곳을 고르세요.']], link: ['/magazine/watch-party-partyroom', '함께 보는 모임 준비하기'] },
  { slug: 'console', am: '콘솔게임', name: '플스·스위치 있는 파티룸', short: '콘솔 게임기', img: 'theme-game',
    lead: '플레이스테이션이나 닌텐도 스위치 같은 콘솔 게임기가 준비된 파티룸이에요.',
    tips: ['기종과 컨트롤러 수를 확인하세요. 네 명이 동시에 하려면 네 개가 필요해요.', '설치된 게임 목록을 받아 보세요.', '온라인 대전은 계정이나 이용권이 필요할 수 있어요.', '인원이 많다면 팀을 나눠 돌아가며 하는 순서를 정하세요.'],
    faq: [['게임 타이틀은 가져가야 하나요?', '기본 게임이 설치된 곳이 많지만 종류가 달라요. 하고 싶은 게임이 정해져 있으면 그 이름으로 물어보는 게 정확해요.'], ['컨트롤러가 모자라면 어떻게 하나요?', '가지고 있는 컨트롤러를 가져가 연결해도 되는지 호스트에게 물어보세요.']], link: ['/games', '여럿이 하는 파티게임 보기'] },
  { slug: 'gaming-pc', am: '게임용 PC', name: '게임용 PC 있는 파티룸', short: '게임용 PC', img: 'idea-arcade',
    lead: '친구들과 한 방에서 PC 게임을 할 수 있는 파티룸이에요. PC방과 달리 우리끼리만 쓰고 쉬는 공간이 함께 있어요.',
    tips: ['PC가 몇 대인지 먼저 확인하세요. 인원수만큼 있는 곳은 드물어요.', '하려는 게임이 설치돼 있는지, 새로 설치해도 되는지 물어보세요.', '헤드셋과 마우스는 손에 익은 것을 가져가면 편해요.', '계정은 끝나고 로그아웃하고 저장된 비밀번호를 지우세요.'],
    faq: [['PC방 대신 파티룸을 빌리면 무엇이 좋은가요?', '큰 소리로 떠들어도 되고, 음식과 보드게임, 노래방까지 한곳에서 이어서 즐길 수 있어요. 대신 PC 대수가 정해져 있어 돌아가며 써야 할 수 있어요.'], ['노트북을 가져가도 되나요?', '대부분 괜찮아요. 전원 자리와 인터넷 속도를 물어보고 멀티탭을 챙기세요.']], link: ['/theme/game', '게임하기 좋은 파티룸 보기'] },
  { slug: 'parking', am: '주차', name: '주차되는 파티룸', short: '주차', img: 'space-greenhouse',
    lead: '차를 가져가는 모임을 위해 건물이나 바로 옆에 주차할 수 있는 파티룸을 모았어요. 무료인지 유료인지, 몇 대까지인지는 공간마다 달라요.',
    tips: ['몇 대까지 되는지 숫자로 확인하세요. 한 대만 되는 곳이 많아요.', '차량번호를 미리 등록해야 무료인 곳이 있어요.', '밤을 넘긴다면 야간권이나 하루 최대 요금을 계산하세요.', '술자리가 있다면 대중교통을 먼저 생각하세요.'],
    faq: [['파티룸 주차는 무료인가요?', '무료인 곳, 정해진 시간만 무료인 곳, 유료인 곳이 섞여 있어요. 아래 표의 공간 이름을 누르면 주차 안내를 볼 수 있어요.'], ['여러 대를 가져가도 되나요?', '건물 주차는 한두 대로 정해진 곳이 많아요. 나머지는 근처 공영주차장을 미리 찾아 두세요.']], link: ['/magazine/how-to-choose-partyroom', '예약 전에 확인할 아홉 가지'] },
  { slug: 'pet', am: '반려동물 동반', name: '반려동물 동반 파티룸', short: '반려동물 동반', img: 'idea-pet',
    lead: '강아지와 함께 갈 수 있는 파티룸이에요. 반려견 생일이나 반려인 모임 장소로 찾아보세요.',
    tips: ['마릿수와 몸무게 제한, 추가 요금이나 보증금을 확인하세요.', '배변 패드와 돌돌이, 탈취제를 챙기세요.', '미끄러운 바닥이면 매트를 깔아 주세요.', '다른 집 개와 처음 만난다면 밖에서 먼저 인사시키세요.'],
    faq: [['반려동물 동반 추가 요금이 있나요?', '마리당 요금이나 보증금을 받는 곳이 있어요. 예약할 때 종류와 마릿수를 알리고 총액을 확인하세요.'], ['고양이도 데려갈 수 있나요?', '규칙이 강아지 기준으로 적힌 곳이 많아요. 고양이는 따로 물어보고, 문이 열릴 때 나가지 않게 이동장을 준비하세요.']], link: ['/magazine/pet-friendly-partyroom', '반려동물과 갈 때 확인할 것'] },
  { slug: 'kitchen', am: '주방', name: '취사되는 파티룸', short: '주방', img: 'space-kitchen',
    lead: '간단한 요리를 하거나 사 온 음식을 데워 먹을 수 있는 주방이 있는 파티룸이에요.',
    tips: ['인덕션인지 가스인지, 화구가 몇 개인지 확인하세요.', '냄비와 접시가 인원만큼 있는지 물어보세요.', '고기나 생선처럼 냄새가 강한 요리는 금지인 곳이 많아요.', '설거지와 음식물 쓰레기 처리까지 퇴실 전에 끝내야 해요.'],
    faq: [['파티룸에서 고기를 구워 먹어도 되나요?', '냄새와 연기 때문에 제한하는 곳이 많아요. 전골이나 밀키트처럼 냄새가 덜한 메뉴가 안전해요.'], ['식기는 갖춰져 있나요?', '기본 식기가 있는 곳이 많지만 수량이 달라요. 인원이 많으면 일회용 접시와 컵을 챙기세요.']], link: ['/magazine/partyroom-food-and-drinks', '취사·배달·주류 확인 순서'] },
];
export const facilityOf = (slug) => FACILITIES.find(f => f.slug === slug) || null;

/* ---------- 비교표 · 답변형 요약 ---------- */
const real = (list) => list.filter(s => s.host_id !== SAMPLE_HOST_ID);
const median = (a) => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : Math.round((b[m - 1] + b[m]) / 2 / 100) * 100) : 0; };
const AM_SHOW = ['노래방', '빔프로젝터', '콘솔게임', '게임용 PC', '루프탑', '주방', '주차', '반려동물 동반'];
export function compareTable(label, spaces, limit = 15) {
  const list = real(spaces).slice(0, limit);
  if (list.length < 2) return '';
  return `<div class="sec-h"><h2>${esc(label)} 요금·인원 비교표</h2></div><div class="tbl-scroll"><table class="tbl cmp-tbl"><caption>등록된 요금표 기준. 평일·주말 모두 가장 싼 시간대의 기본 요금이에요.</caption><thead><tr><th scope="col">공간</th><th scope="col">동네</th><th scope="col">인원(기준~최대)</th><th scope="col">평일</th><th scope="col">주말</th><th scope="col">눈에 띄는 시설</th></tr></thead><tbody>${list.map(s => { const am = parseJSON(s.amenities_json, []); return `<tr><th scope="row"><a href="/space/${esc(s.slug)}">${esc(s.name)}</a></th><td>${esc(s.region_name || '')}</td><td>${s.capacity_std}~${s.capacity_max}명</td><td>${s.min_price ? `${won(s.min_price)}~` : '문의'}</td><td>${s.min_weekend ? `${won(s.min_weekend)}~` : '문의'}</td><td>${esc(AM_SHOW.filter(a => am.includes(a)).slice(0, 4).join(' · ') || '-')}</td></tr>`; }).join('')}</tbody></table></div>`;
}
/** 첫머리에 놓는 한 문단 답: 검색 결과 요약과 AI 답변이 그대로 가져가기 좋은 형태 */
export function answerText(label, spaces) {
  const list = real(spaces); if (!list.length) return '';
  const wk = list.filter(s => s.min_price), we = list.filter(s => s.min_weekend);
  const cheap = [...wk].sort((a, b) => a.min_price - b.min_price)[0];
  const big = [...list].sort((a, b) => b.capacity_max - a.capacity_max)[0];
  const n = (k) => list.filter(s => parseJSON(s.amenities_json, []).includes(k)).length;
  const out = [`${label} 파티룸은 오늘의파티룸에 ${list.length}곳이 등록돼 있어요.`];
  if (wk.length > 1) out.push(`가장 싼 시간대 기본 요금은 평일 ${won(Math.min(...wk.map(s => s.min_price)))}~${won(Math.max(...wk.map(s => s.min_price)))}${we.length > 1 ? `, 주말 ${won(Math.min(...we.map(s => s.min_weekend)))}~${won(Math.max(...we.map(s => s.min_weekend)))}` : ''}이에요.`);
  if (cheap && wk.length > 1) out.push(`평일 요금이 가장 낮은 곳은 ${cheap.name}(${won(cheap.min_price)}부터)${big.id !== cheap.id ? `, 가장 많은 인원이 들어가는 곳은 ${big.name}(최대 ${big.capacity_max}명)` : ''}이에요.`);
  const f = [['노래방', n('노래방')], ['주차', n('주차')], ['주방', n('주방')]].filter(x => x[1]);
  if (f.length && list.length > 2) out.push(`시설로 보면 ${f.map(([k, v]) => `${k} ${v}곳`).join(', ')}이 있어요.`);
  return out.join(' ');
}
export const answerBox = (label, spaces) => { const t = answerText(label, spaces); return t ? `<div class="answer"><p>${esc(t)}</p></div>` : ''; };

export function themeGuideHtml(t, label) {
  const g = THEME_GUIDES[t.slug]; if (!g) return '';
  const li = (a) => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  return `<section class="sec"><div class="wrap"><div class="sec-h"><h2>${esc(label || g.kw)} 장소, 이렇게 고르세요</h2></div>
  <div class="ag-grid"><div class="ag-card"><h3>고르는 기준</h3>${li(g.pick)}</div><div class="ag-card"><h3>당일 흐름</h3><ol>${g.flow.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div><div class="ag-card"><h3>챙길 것</h3>${li(g.ready)}</div></div>
  <p class="muted ag-more">${g.links.map(([h, n]) => `<a href="${h}">${esc(n)}</a>`).join(' · ')}</p></div></section>`;
}
export const themeFaq = (t) => (THEME_GUIDES[t.slug] ? THEME_GUIDES[t.slug].faq.map(([q, a]) => ({ q, a })) : []);

/* ---------- 지역 + 모임 조합 ---------- */
/** 등록 공간이 COMBO_MIN 곳 이상인 (지역, 모임) 조합. 하위 지역 하나가 전부 차지하면 하위 지역만 남긴다. */
export async function loadCombos(db, regions) {
  const rows = await all(db, `SELECT s.region_id AS r, st.theme_id AS t, COUNT(*) AS n FROM spaces s JOIN space_themes st ON st.space_id = s.id WHERE ${LIVE_SQL} AND s.host_id != ${SAMPLE_HOST_ID} GROUP BY s.region_id, st.theme_id`, LIVE_PARAMS());
  const sum = new Map();
  for (const x of rows) for (let cur = regions.byId.get(x.r); cur; cur = cur.parent_id ? regions.byId.get(cur.parent_id) : null) { const k = `${cur.id}|${x.t}`; sum.set(k, (sum.get(k) || 0) + x.n); }
  const out = [];
  for (const [k, n] of sum) {
    if (n < COMBO_MIN) continue;
    const [rid, tid] = k.split('|').map(Number); const region = regions.byId.get(rid);
    if ((region.children || []).some(c => sum.get(`${c.id}|${tid}`) === n)) continue;
    out.push({ region, themeId: tid, n });
  }
  // 동네 하나가 구·시 전체와 거의 같은 목록이면(70% 이상) 겹치는 동네 화면은 만들지 않는다
  return out.filter(c => !(c.region.level === 'area' && out.some(o => o.themeId === c.themeId && o.region.id === c.region.parent_id && c.n >= o.n * 0.7)));
}
export const comboUrl = (regions, region, theme) => `${regionUrl(regions, region)}/${theme.slug}`;

export const withObj = (w) => `${w}${josa(w, '이', '가')}`;
export { median, real };
