// 청춘 콘텐츠(사용자 지시 2026-11-09): 풋풋한 마음 장면, 다른 학교 만남, 학교 행사 달력, 친구 무리, 동아리, 회귀자 장난.
// 본문 규칙: 금액·능력치 숫자·구간 숫자를 쓰지 않는다. 학생 연애 글은 손잡기까지만 쓴다.
import * as crush from '../src/crush.js';
import { bump } from '../src/bonds.js';
import { CRUSH_ARCS, DAYS } from './crush_arcs.js';

const E = (id, title, when, text, rest = {}) => ({ id, title, when, text, ...rest });
const pick = (label, result, effect, when) => ({ label, result, ...(effect ? { effect } : {}), ...(when ? { when } : {}) });
const live = (label, effect = {}) => ({ label, result: null, resultOf: (s) => s.crush?.last ?? null, effect: { stats: {}, ...effect } });

// ───────── 친구 무리 ─────────
const GROUP = { 청솔중: ['c01', 'c06', 'c11', 'c02', 'c05'], 한빛사립고: ['c09', 'c11', 'c07', 'c37'], 푸른여고: ['c02', 'c04', 'c40', 'c39'], 한빛과학고: ['c16', 'c19', 'c43', 'c44'], 새길특성화고: ['c01', 'c06', 'c20', 'c24'] };
export const groupOf = (s) => GROUP[crush.ownSchool(s)] ?? [];
const names = (s) => groupOf(s).map(crush.nameOf);
const list = (s) => { const n = names(s); return n.length > 1 ? `${n.slice(0, -1).join(', ')}, ${n[n.length - 1]}` : n[0] ?? '친구들'; };
const nth = (s, i) => names(s)[i % Math.max(1, names(s).length)] ?? '친구';
const cheer = (n) => (s) => { for (const id of groupOf(s)) bump(s, id, n); };
const G = (id, title, when, textOf, choices) => E(id, title, when, '친구들과 있었던 일.', { textOf, choices });

// ───────── 풋풋한 마음 장면(달마다 생길 수 있다) ─────────
const ask = (kind) => ({ test: (s) => !!crush.pendingOf(s, kind) });
const CR = (kind, title, choices) => E(`cr_${kind}`, title, ask(kind), '마음이 쓰이는 일이 생겼다.', { once: false, place: 'classroom', textOf: (s) => crush.sceneText(s, kind), choices: choices.map((label, i) => live(label, { run: (s) => crush.resolve(s, kind, i) })) });

// 그 아이만의 이야기(data/crush_arcs.js)와 계절 장면(data/crush_days.js)
const ARC_EVENTS = Object.entries(CRUSH_ARCS).flatMap(([id, list]) => list.map(([title, bg, text, choices], n) => E(`ca_${id}_${n + 1}`, title, { stage: '고등', test: (s) => { const d = crush.arcDue(s); return d?.id === id && d.n === n; } }, text,
  { who: id, bg: [bg], choices: choices.map(([label], i) => live(label, { run: (s) => crush.arcPick(s, id, n, i) })) })));
const DAY_EVENTS = DAYS.map(([year, month, title, bg, text, choices]) => E(`cd_${year}_${month}`, title, { year, month, stage: '고등', test: (s) => !!crush.dearOf(s) }, '마음이 쓰이는 아이와 있었던 일.', {
  bg: [bg], whoOf: (s) => crush.dearOf(s), textOf: (s) => { const id = crush.dearOf(s); return id ? crush.spoken(id, text(crush.nameOf(id), crush.isFar(s, id))) : '마음이 쓰이는 아이가 있었는데, 오늘은 보이지 않는다.'; },
  choices: choices.map(([label, result, v]) => live(label, { run: (s) => { const id = crush.dearOf(s); s.crush.last = id ? crush.spoken(id, result(crush.nameOf(id))) : '그날은 별일 없이 지나갔다.'; if (id) crush.feel(s, id, v); } })) }));

// ───────── 다른 학교 사람과 엮이기 ─────────
const metLine = (s, route, none) => {
  const id = crush.meetNear(s, route);
  s.crush.last = id ? crush.firstSceneOf(id) : none;
};
const OTHER_WORD = (s) => crush.otherSchool(s) ?? '다른 학교';
const FEST = (y, stage) => E(`yo_fest_visit_${y}`, '축제에 온 다른 학교 아이들', { year: y, month: 10, stage },
  '축제 날, 다른 학교 교복을 입은 아이들이 교문으로 들어왔다.', {
    place: 'hall',
    textOf: (s) => `축제 날 오후, 교문으로 ${OTHER_WORD(s)} 교복을 입은 아이들이 우르르 들어왔다. 우리 반 부스 앞에도 줄이 생겼다. 친구들이 괜히 머리를 매만지기 시작했다.`,
    choices: [
      live('부스에 온 아이에게 먼저 말을 건다', { stats: { 매력: 1 }, run: (s) => metLine(s, '축제', '말을 걸어 봤지만 다들 친구들과 금방 다른 부스로 가 버렸다. 그래도 다음 축제가 기다려졌다.') }),
      pick('부스 일에 집중한다', '손님을 열심히 받았다. 우리 반 부스가 제일 먼저 재료를 다 팔았다.', { stats: { 인맥: 1 } }),
    ] });
const TRIP = E('yo_trip_meet_06', '수학여행지에서', { year: 2006, month: 10, stage: '고등' },
  '수학여행 숙소에는 다른 학교도 함께 묵었다.', {
    textOf: (s) => `수학여행 이틀째 밤, 숙소 앞마당에 다른 학교 학생들도 나와 있었다. ${s.sex === '남' ? '매화여고' : '한빛사립고'} 아이들이 같은 숙소에 묵는다고 했다. 선생님들이 서로 눈치를 보며 순찰을 돌았다.`,
    choices: [
      live('앞마당 벤치에 앉아 있는다', { stress: -4, run: (s) => { s.flags.수학여행중 = true; metLine(s, '수학여행', '별만 실컷 보다 들어왔다. 친구가 너는 왜 맨날 하늘만 보냐고 놀렸다.'); } }),
      pick('방에서 친구들과 게임을 한다', '베개 싸움 끝에 선생님에게 들켰다. 다 같이 복도에 나가 벌을 섰다. 그것마저 웃겼다.', { stats: { 인맥: 1 }, stress: -5, run: (s) => { s.flags.수학여행중 = true; } }),
    ] });
const INTRO = (y, m) => E(`yo_intro_${y}`, '친구의 소개', { year: y, month: m, stage: '고등', test: (s) => groupOf(s).some((id) => (s.bonds?.[id] ?? 0) >= 20) },
  '친구가 누군가를 데려오겠다고 했다.', {
    textOf: (s) => `${nth(s, 0)}이(가) 점심시간에 다가와 말했다. "내 사촌이 ${s.sex === '남' ? '매화여고' : '한빛사립고'} 다니는데, 너 얘기 했더니 한번 보고 싶대. 주말에 분식집 어때?"`,
    choices: [
      live('나가 본다', { stats: { 인맥: 1 }, run: (s) => metLine(s, '친구 소개', '나갔더니 사촌이 갑자기 학원이 생겼다며 오지 않았다. 친구와 둘이 떡볶이만 먹었다.') }),
      pick('부끄러워서 사양한다', '친구가 아쉽다며 혀를 찼다. 다음에 또 기회가 있겠지.'),
    ] });

// ───────── 행사 달력(있던 이야기에 없는 날만) ─────────
const ROUTINE = [
  E('yo_m_seat_03', '새 학기 짝꿍 (중2)', { year: 2003, month: 3, stage: '중학' },
    '중2 첫날, 담임 선생님이 제비뽑기로 짝을 정했다. 쪽지를 펴기 전에 반 전체가 숨을 죽였다. 누군가는 소리를 질렀고 누군가는 책상에 엎드렸다.',
    { choices: [pick('누가 짝이 되든 먼저 인사한다', '먼저 이름을 불렀더니 짝이 어색하게 웃었다. 일주일 뒤에는 지우개를 빌려 쓰는 사이가 됐다.', { stats: { 인맥: 1 } }), pick('조용히 창밖을 본다', '창밖으로 벚꽃이 날렸다. 새 학기가 또 시작됐다.')] }),
  E('yo_m_picnic_03', '봄 소풍 (중2)', { year: 2003, month: 4, stage: '중학' },
    '봄 소풍으로 놀이공원에 갔다. 반마다 줄을 서서 입장했다. 엄마가 싸 준 김밥 도시락이 가방 안에서 흔들렸다.',
    { choices: [pick('친구들과 무서운 놀이기구만 탄다', '하루 종일 소리를 질러 목이 쉬었다. 사진 속 우리 얼굴이 전부 일그러져 있었다.', { stats: { 체력: 1 }, stress: -6 }), pick('벤치에서 도시락을 나눠 먹는다', '친구들 김밥을 하나씩 바꿔 먹었다. 집집마다 김밥 맛이 달랐다.', { stats: { 인맥: 1 }, stress: -4 })] }),
  E('yo_m_sports_03', '체육대회 (중2)', { year: 2003, month: 5, stage: '중학' },
    '체육대회 날, 반 티셔츠를 맞춰 입었다. 마지막 종목은 반 대항 계주다. 우리 반은 지금 두 번째다.',
    { choices: [pick('계주 마지막 주자로 나선다', '바통을 받는 순간 아무 소리도 들리지 않았다. 결승선에 들어오자 반 아이들이 몰려와 나를 들어 올렸다.', { stats: { 체력: 1 }, fame: 2 }), pick('응원단장을 맡는다', '목이 터져라 구호를 외쳤다. 다음 날 목소리가 나오지 않았다.', { stats: { 인맥: 1 } })] }),
  E('yo_m_xmas_02', '중학교 첫 크리스마스', { year: 2002, month: 12, stage: '중학' },
    '크리스마스이브, 반 친구들이 누구 집에서 모이자고 했다. 케이크 하나에 촛불을 꽂고 캐럴을 틀었다. 누군가 몰래 마니또 선물을 준비해 왔다.',
    { choices: [pick('마니또 선물을 준비해 간다', '내 마니또가 선물을 열고 깜짝 놀랐다. 일 년 내내 내가 챙겨 준 걸 몰랐다고 했다.', { stats: { 인맥: 1 }, stress: -5 }), pick('집에서 가족과 보낸다', '아빠가 사 온 통닭을 먹으며 특집 방송을 봤다.', { stress: -4 })] }),
  E('yo_m_valentine_04', '밸런타인데이 (중2 겨울)', { year: 2004, month: 2, stage: '중학' },
    '밸런타인데이 아침, 교실 사물함마다 초콜릿 상자가 숨겨져 있었다. 누가 누구에게 줬는지 쉬는 시간마다 소문이 돌았다.',
    { choices: [pick('친구들에게 초콜릿을 돌린다', '반 친구들에게 작은 초콜릿을 하나씩 돌렸다. 의리 초콜릿이라고 크게 써 붙였다.', { stats: { 인맥: 1 } }), pick('모르는 척한다', '모르는 척했지만 하루 종일 사물함을 몇 번이나 열어 봤다.')] }),
  E('yo_m_white_04', '화이트데이 (중3 봄)', { year: 2004, month: 3, stage: '중학' },
    '화이트데이, 문방구 앞에 사탕 바구니가 줄지어 있었다. 남자애들이 쭈뼛거리며 가게 안을 들락거렸다.',
    { choices: [pick('사탕 바구니를 구경한다', '바구니 하나를 들었다 놓았다 했다. 문방구 아저씨가 웃으며 지켜봤다.', { stress: -2 }), pick('그냥 집으로 간다', '집에 가는 길에 사탕을 든 친구를 셋이나 만났다.')] }),
  E('yo_h_retreat_05', '고1 수련회', { year: 2005, month: 8, stage: '고등' },
    '여름 수련회에 갔다. 첫날 밤 캠프파이어 앞에서 조교가 촛불을 하나씩 나눠 주었다. 부모님께 편지를 쓰는 시간이 오자 여기저기서 훌쩍이는 소리가 났다.',
    { choices: [pick('편지를 진심으로 쓴다', '두 번째 인생이라 쓸 말이 더 많았다. 편지를 다 쓰고 한참 촛불만 봤다.', { stress: -6, stats: { 인맥: 1 } }), pick('장기자랑에 나간다', '무대에서 춤을 췄다. 다음 날 아침 식당에서 처음 보는 아이들이 인사했다.', { stats: { 매력: 1 }, fame: 2 })] }),
  E('yo_h_xmas_05', '크리스마스 (고1)', { year: 2005, month: 12, stage: '고등' },
    '크리스마스이브, 거리마다 캐럴이 흘렀다. 친구들과 번화가에 나갔다가 사람에 밀려 걸음을 옮기기도 힘들었다.',
    { choices: [pick('친구들과 거리를 걷는다', '붕어빵을 하나씩 들고 사람 구경을 했다. 트리 앞에서 다 같이 사진을 찍었다.', { stats: { 인맥: 1 }, stress: -5 }), pick('독서실에서 보낸다', '독서실 창밖으로 눈이 내렸다. 그래도 문제는 잘 풀렸다.', { study: 3 })] }),
  E('yo_h_seat_06', '고2 반 배정', { year: 2006, month: 3, stage: '고등' },
    '고2 반 배정 명단이 붙었다. 문과와 이과로 갈리면서 친한 친구 몇이 다른 층으로 갔다. 새 교실 냄새가 낯설다.',
    { choices: [pick('새 반 아이들에게 먼저 말을 건다', '쉬는 시간마다 자리를 옮겨 다니며 인사했다. 일주일 만에 반 이름을 다 외웠다.', { stats: { 인맥: 1 } }), pick('옛 반 친구들을 찾아간다', '점심시간마다 다른 층에 놀러 갔다. 계단을 오르내리느라 다리가 뻐근했다.', { stats: { 체력: 1 } })] }),
  E('yo_h_valentine_06', '밸런타인데이 (고1 겨울)', { year: 2006, month: 2, stage: '고등' },
    '밸런타인데이, 학교 앞 문구점에는 직접 만든 초콜릿 재료가 동이 났다. 교실 뒤에서 누가 받았는지 세는 아이도 있었다.',
    { choices: [pick('친구들과 초콜릿을 나눠 먹는다', '받은 사람도 못 받은 사람도 같이 나눠 먹었다. 그게 제일 맛있었다.', { stats: { 인맥: 1 } }), pick('독서실로 간다', '독서실 자판기 앞에서 초콜릿 우유를 하나 뽑았다.')] }),
  E('yo_h_sports_06', '체육대회 (고2)', { year: 2006, month: 5, stage: '고등' },
    '고2 체육대회, 반 대항 줄다리기가 결승까지 올라갔다. 손바닥이 벌겋게 달아올랐다. 마지막 판이 남았다.',
    { choices: [pick('맨 앞에서 줄을 잡는다', '이를 악물고 버텼다. 휘슬이 울리자 우리 반이 한꺼번에 뒤로 넘어졌다. 이겼다.', { stats: { 체력: 1 }, fame: 1 }), pick('응원석에서 구호를 맞춘다', '구호에 맞춰 발을 굴렀다. 운동장이 울렸다.', { stats: { 인맥: 1 } })] }),
  E('yo_h_xmas_06', '크리스마스 (고2)', { year: 2006, month: 12, stage: '고등' },
    '고2 크리스마스, 내년이면 고3이다. 친구들과 모여 롤링페이퍼를 돌렸다. 마지막 칸에는 다들 내년에도 같이 있자고 적었다.',
    { choices: [pick('한 사람씩 정성껏 적는다', '친구마다 기억나는 일을 하나씩 적었다. 몇 년 뒤 다시 읽으면 웃을 것 같다.', { stats: { 인맥: 1 }, stress: -4 }), pick('짧게 쓰고 케이크를 자른다', '케이크가 제일 먼저 사라졌다.', { stress: -3 })] }),
  E('yo_h_sports_07', '마지막 체육대회 (고3)', { year: 2007, month: 5, stage: '고등' },
    '고3 마지막 체육대회다. 다들 문제집을 들고 나왔지만 계주가 시작되자 하나둘 내려놓았다.',
    { choices: [pick('계주에 나간다', '숨이 턱 끝까지 찼다. 결승선에서 친구들이 고3 맞냐며 웃었다.', { stats: { 체력: 1 }, stress: -6 }), pick('스탠드에서 문제집을 푼다', '함성 사이로 문제를 몇 개 풀었다. 그래도 마지막 바퀴는 일어나서 봤다.', { study: 2 })] }),
  E('yo_h_fest_07', '마지막 축제 (고3)', { year: 2007, month: 10, stage: '고등' },
    '고3은 축제 무대에 서지 않는다. 후배들 공연을 구경하러 강당 뒷자리에 앉았다. 작년 우리 무대가 떠올랐다.',
    { choices: [pick('후배들에게 소리 높여 응원한다', '목이 쉬도록 응원했다. 공연이 끝나고 후배가 달려와 고맙다고 했다.', { stats: { 인맥: 1 }, stress: -5 }), pick('잠깐 보고 독서실로 간다', '한 곡만 듣고 일어났다. 계단을 내려가는데 함성이 들렸다.', { study: 2 })] }),
];

// ───────── 친구 무리 이야기 ─────────
const FRIENDS = [
  G('yo_g_name_02', '우리 무리 이름', { year: 2002, month: 4, stage: '중학' }, (s) => `점심시간, ${list(s)}과(와) 늘 같은 자리에 모였다. ${nth(s, 0)}이(가) 우리도 이름이 있어야 한다며 공책을 펼쳤다. 후보가 열 개나 나왔다.`,
    [pick('제일 웃긴 이름에 표를 던진다', '결국 제일 유치한 이름으로 정했다. 다들 창피하다면서 공책 표지에 크게 적었다.', { run: cheer(4), stats: { 인맥: 1 } }), pick('멋있는 이름을 밀어붙인다', '멋있는 이름은 하루 만에 아무도 안 불렀다. 그래도 그날 엄청 웃었다.', { run: cheer(2) })]),
  G('yo_g_buddy_02', '밤의 대화방', { year: 2002, month: 7, stage: '중학' }, (s) => `방학 밤, 버디버디 대화방에 ${list(s)}이(가) 다 모였다. 자정이 넘도록 쪽지와 이모티콘이 오갔다. 엄마가 방문을 두드렸다.`,
    [pick('조금만 더 이야기한다', '새벽까지 이야기하다 아침에 늦잠을 잤다. 대화 내용은 하나도 기억나지 않는데 즐거웠다.', { run: cheer(3), stress: -4 }), pick('인사하고 컴퓨터를 끈다', '먼저 나간다고 했더니 다들 배신자라고 했다. 내일 또 하면 된다.', { stress: -2 })]),
  G('yo_g_birthday_02', '생일 파티', { year: 2002, month: 9, stage: '중학' }, (s) => `${nth(s, 1)}의 생일이다. 다 같이 돈을 모아 학교 앞 분식집에서 파티를 열었다. 초코파이에 초를 꽂았다.`,
    [pick('롤링페이퍼를 준비한다', '롤링페이퍼를 받은 친구가 한참 아무 말도 못 했다. 그러다 고맙다며 크게 웃었다.', { run: cheer(4), stats: { 인맥: 1 } }), pick('노래를 크게 불러 준다', '분식집 사장님까지 박수를 쳤다.', { run: cheer(3), stats: { 매력: 1 } })]),
  G('yo_g_fight_03', '무리의 싸움', { year: 2003, month: 6, stage: '중학' }, (s) => `${nth(s, 0)}과(와) ${nth(s, 2)}이(가) 크게 다퉜다. 별것 아닌 오해였는데 서로 말을 안 한 지 일주일째다. 점심시간 자리가 어색하게 둘로 갈렸다.`,
    [pick('둘을 불러 화해시킨다', '분식집에 둘을 앉혀 놓고 오해를 풀었다. 처음엔 눈도 안 마주치더니 떡볶이를 다 먹을 때쯤엔 둘이 웃고 있었다.', { run: cheer(5), stats: { 인맥: 1 } }), pick('시간이 해결하게 둔다', '한 달쯤 지나 둘은 아무 일 없었던 듯 다시 붙어 다녔다. 그 한 달은 꽤 길었다.', { run: cheer(1) })]),
  G('yo_g_secret_03', '비밀', { year: 2003, month: 11, stage: '중학' }, (s) => `하굣길, ${nth(s, 3)}이(가) 조용히 따라와 말했다. "나 요즘 좋아하는 애 생겼어. 너한테만 말하는 거야." 얼굴이 새빨갰다.`,
    [pick('끝까지 비밀을 지킨다', '아무에게도 말하지 않았다. 몇 주 뒤 친구가 고맙다며 음료수를 사 줬다.', { run: (s) => bump(s, groupOf(s)[3] ?? groupOf(s)[0], 6), stats: { 인맥: 1 } }), pick('도와줄 방법을 같이 고민한다', '쪽지 문구를 같이 고쳐 줬다. 결과는 친구만 안다.', { run: (s) => bump(s, groupOf(s)[3] ?? groupOf(s)[0], 4) })]),
  G('yo_g_home_04', '친구네 사정', { year: 2004, month: 6, stage: '중학' }, (s) => `${nth(s, 4)}이(가) 요즘 말이 없다. 점심도 자주 거른다. 알고 보니 집안 사정으로 이사를 가야 할지도 모른다고 했다.`,
    [pick('도시락을 나눠 먹자고 한다', '점심마다 반찬을 조금씩 나눴다. 친구가 처음으로 속 얘기를 털어놓았다. 다행히 이사는 가지 않게 됐다.', { run: cheer(4), stats: { 인맥: 1 } }), pick('모르는 척 평소처럼 대한다', '평소처럼 장난을 걸었다. 친구는 그게 제일 고마웠다고 나중에 말했다.', { run: cheer(3) })]),
  G('yo_g_photo_05', '졸업 사진', { year: 2005, month: 2, stage: '중학' }, (s) => `중학교 졸업식 날, ${list(s)}과(와) 교문 앞에 섰다. 고등학교가 갈리는 친구도 있다. 누군가 사진기를 들고 하나 둘 셋을 외쳤다.`,
    [pick('다 같이 바보 표정을 짓는다', '사진이 나왔다. 다들 일부러 이상한 표정을 지었다. 평생 꺼내 볼 사진이 됐다.', { run: cheer(4), stress: -4 }), pick('어깨동무하고 웃는다', '어깨동무를 하고 크게 웃었다. 사진 속 우리는 생각보다 어렸다.', { run: cheer(4) })]),
  G('yo_g_new_05', '새 무리', { year: 2005, month: 4, stage: '고등' }, (s) => `고등학교에 와서도 점심시간마다 같은 얼굴이 모였다. ${list(s)}. 누가 먼저랄 것도 없이 매점 앞이 우리 자리가 됐다.`,
    [pick('매점 빵을 쏜다', '빵 몇 개에 다들 영원한 의리를 약속했다.', { run: cheer(4), cash: -5000, stats: { 인맥: 1 } }), pick('농구 한 판 하자고 한다', '점심시간 내내 코트를 뛰었다. 땀 냄새 때문에 오후 수업 내내 창문을 열어 뒀다.', { run: cheer(3), stats: { 체력: 1 } })]),
  G('yo_g_pc_05', 'PC방 밤샘', { year: 2005, month: 7, stage: '고등' }, (s) => `방학 첫날, ${nth(s, 0)}이(가) PC방 밤샘을 하자고 했다. 부모님께는 독서실에 간다고 했다는 친구도 있었다.`,
    [pick('같이 간다', '새벽까지 같은 게임을 했다. 아침 해를 보며 컵라면을 먹었다. 집에 가서 하루 종일 잤다.', { run: cheer(4), stress: -6 }), pick('나는 집에 간다', '집에 가는 길에 무리 대화방이 계속 울렸다. 내일 무용담을 들어야겠다.', { stress: -1 })]),
  G('yo_g_fight_06', '고2의 다툼', { year: 2006, month: 4, stage: '고등' }, (s) => `문과와 이과로 갈리면서 ${nth(s, 1)}과(와) 사이가 서먹해졌다. 복도에서 마주쳐도 고개만 까딱한다.`,
    [pick('먼저 매점 가자고 한다', '빵 하나 사 들고 계단에 앉았다. 그동안 서운했던 걸 털어놓으니 별것 아니었다.', { run: (s) => bump(s, groupOf(s)[1] ?? groupOf(s)[0], 6), stats: { 인맥: 1 } }), pick('서로 바쁜 시기라고 생각한다', '그래도 생일에는 문자를 보냈다. 답장이 바로 왔다.', { run: (s) => bump(s, groupOf(s)[1] ?? groupOf(s)[0], 2) })]),
  G('yo_g_rolling_07', '고3 롤링페이퍼', { year: 2007, month: 10, stage: '고등' }, (s) => `수능을 한 달 앞두고 ${list(s)}이(가) 서로에게 응원 롤링페이퍼를 돌렸다. 맨 위에 크게 적었다. "다 같이 웃으면서 졸업하기."`,
    [pick('친구마다 긴 응원을 적는다', '한 명 한 명 떠올리며 적었다. 다 쓰고 나니 손목이 아팠다.', { run: cheer(4), stress: -5 }), pick('짧고 굵게 쓴다', '"수능 대박" 네 글자만 크게 적었다. 다들 너답다고 했다.', { run: cheer(2), stress: -3 })]),
  G('yo_g_photo_08', '고등학교 졸업 사진', { year: 2008, month: 2, stage: '고등' }, (s) => `고등학교 졸업식, 꽃다발을 든 ${list(s)}과(와) 마지막으로 교복을 입고 섰다. 내일부터는 각자 다른 곳으로 간다.`,
    [pick('평생 보자고 약속한다', '새끼손가락을 걸었다. 몇 년 뒤 동창회에서 이 사진을 다시 꺼내 볼 것이다.', { run: cheer(5), stress: -5 }), pick('웃으면서 헤어진다', '손을 흔들며 각자의 길로 갔다. 서운하지만 홀가분했다.', { run: cheer(3) })]),
];

// ───────── 동아리(고등학교) ─────────
export const HS_CLUBS = { 밴드부: '매력', 방송부: '매력', 농구부: '체력', 댄스부: '체력', 만화부: '지능', 과학반: '지능', 연극부: '인맥', 봉사부: '인맥' };
const clubPick = (name) => pick(`${name}에 들어간다`, `${name} 가입 신청서를 냈다. 첫 모임에서 선배들이 박수로 맞아 주었다.`, { set: ['hs_club', `club:${name}`], run: (s) => { s.club = { name, exp: 0 }; } });
const CLUB_EVENTS = [
  E('yo_club_join_05', '동아리 가입', { year: 2005, month: 3, stage: '고등' },
    '고등학교 첫 달, 복도마다 동아리 홍보 포스터가 붙었다. 점심시간이면 선배들이 교실 문을 열고 들어와 신입생을 불렀다. 동아리를 하면 다른 학교와 하는 연합 모임에도 나갈 수 있다.',
    { choices: [...Object.keys(HS_CLUBS).map(clubPick), pick('동아리는 하지 않는다', '공부에 집중하기로 했다. 그래도 복도에서 들리는 합주 소리가 부러웠다.')] }),
  E('yo_club_first_05', '동아리 첫 무대', { year: 2005, month: 10, stage: '고등', flag: 'hs_club' },
    '축제 주간, 동아리마다 발표가 있다. 신입생도 무대 한쪽을 맡는다.',
    { textOf: (s) => (clubLevel(s) >= 2 ? `${s.club?.name} 발표 날, 선배가 내게 중요한 순서를 맡겼다. 연습한 만큼 손발이 움직였다. 끝나고 선배들이 어깨를 두드렸다.` : `${s.club?.name} 발표 날, 맨 뒷줄에 서서 따라 했다. 아직은 선배들 등만 보인다. 그래도 무대 조명은 뜨거웠다.`),
      choices: [pick('다음엔 앞줄에 서겠다고 다짐한다', '집에 와서 연습 계획을 적었다.', { stats: { 매력: 1 }, run: (s) => { if (s.club) s.club.exp += 2; } }), pick('뒤풀이에서 선배들과 친해진다', '떡볶이를 먹으며 선배들 연애 이야기까지 들었다.', { stats: { 인맥: 1 } })] }),
  E('yo_club_contest_06', '동아리 대회', { year: 2006, month: 7, stage: '고등', flag: 'hs_club' },
    '여름방학, 동아리가 외부 대회에 나가게 됐다.',
    { textOf: (s) => (clubLevel(s) >= 3 ? `${s.club?.name} 대표로 대회 무대에 섰다. 마지막 순서가 끝나자 심사위원 한 명이 고개를 끄덕였다. 장려상을 받았다. 학교 게시판에 이름이 붙었다.` : clubLevel(s) >= 2 ? `${s.club?.name} 대회에 나갔다. 상은 못 받았지만 다른 학교 동아리들과 연락처를 주고받았다.` : `${s.club?.name} 대회를 객석에서 응원했다. 내년에는 저 무대에 서고 싶다.`),
      choices: [pick('다른 학교 동아리와 인사한다', '연합 모임에서 다시 보자며 손을 흔들었다.', { stats: { 인맥: 1 }, run: (s) => { if (clubLevel(s) >= 3) { s.fame += 3; s.flags.club_prize = true; } } }), pick('바로 연습실로 돌아간다', '부족했던 부분을 다시 맞췄다.', { run: (s) => { if (s.club) s.club.exp += 2; if (clubLevel(s) >= 3) { s.fame += 3; s.flags.club_prize = true; } } })] }),
  E('yo_club_junior_07', '동아리 후배', { year: 2007, month: 3, stage: '고등', flag: 'hs_club' },
    '고3이 되자 동아리에서 물러날 때가 됐다. 새로 들어온 후배들이 눈을 반짝이며 나를 봤다.',
    { textOf: (s) => `${s.club?.name} 마지막 모임, 후배들이 롤링페이퍼를 건넸다. "선배 덕분에 들어왔어요." 이제 동아리방 열쇠를 후배에게 넘겨줄 차례다.`,
      choices: [pick('열쇠와 함께 노하우를 적어 준다', '삼 년 동안 적은 연습 노트를 통째로 넘겼다. 후배가 두 손으로 받았다.', { stats: { 인맥: 1 }, stress: -4 }), pick('가끔 놀러 오겠다고 한다', '말은 그렇게 했지만 고3은 바빴다. 그래도 축제 날에는 꼭 가기로 했다.', { stress: -2 })] }),
];
export const clubLevel = (s) => { const x = s.club?.exp ?? 0; return x >= 14 ? 3 : x >= 6 ? 2 : s.club ? 1 : 0; };

// ───────── 회귀자 장난 ─────────
const PRANKS = [
  E('yo_p_wc_02', '월드컵 내기', { year: 2002, month: 5, stage: '중학' },
    '월드컵을 한 달 앞두고 반에서 내기가 붙었다. 우리나라가 어디까지 갈지 매점 빵을 걸었다. 다들 16강만 가도 기적이라고 했다.',
    { choices: [pick('4강까지 간다에 건다', '반 아이들이 배를 잡고 웃었다. 한 달 뒤 그 웃음이 비명으로 바뀌었다. 매점 빵을 한 아름 받았다.', { stats: { 인맥: 1 }, fame: 2, run: (s) => { s.flags.월드컵예언 = true; } }), pick('조용히 16강에 건다', '괜히 튀지 않기로 했다. 그래도 한 달 내내 속으로 웃었다.')] }),
  E('yo_p_cy_03', '미니홈피 먼저 꾸미기', { year: 2003, month: 4, stage: '중학' },
    '아직 반에서 미니홈피를 아는 아이가 거의 없다. 나는 이게 곧 온 나라를 휩쓴다는 걸 안다.',
    { choices: [pick('미니홈피를 먼저 꾸민다', '배경 음악을 깔고 사진첩을 채웠다. 몇 달 뒤 반 아이들이 일촌 신청을 하려고 줄을 섰다. 미니홈피 원조로 통했다.', { stats: { 매력: 1 }, fame: 2 }), pick('그냥 지켜본다', '몇 달 뒤 다들 미니홈피 이야기만 했다. 조금 아쉬웠다.')] }),
  E('yo_p_idol_04', '데뷔 맞히기', { year: 2004, month: 1, stage: '중학' },
    '연말 가요 프로그램을 보던 친구가 시큰둥하게 말했다. "저런 신인 그룹은 금방 사라져." 화면 속 그룹이 몇 년 뒤 어떻게 될지 나는 안다.',
    { choices: [pick('저 그룹 대박 난다고 장담한다', '친구가 코웃음을 쳤다. 일 년 뒤 그 친구가 그 그룹 브로마이드를 사물함에 붙였다.', { stats: { 인맥: 1 } }), pick('말없이 웃는다', '두고 보면 알 일이다.')] }),
  E('yo_p_slang_05', '아직 없는 유행어', { year: 2005, month: 6, stage: '고등' },
    '쉬는 시간에 무심코 말이 튀어나왔다. 이십 년 뒤에나 쓰는 유행어였다. 반 아이들이 일제히 나를 쳐다봤다. "그게 무슨 말이야?"',
    { choices: [pick('뜻을 설명하며 밀어붙인다', '일주일 동안 놀림을 받았다. 그런데 한 달 뒤 반 아이들 절반이 그 말을 쓰고 있었다.', { stats: { 매력: 1 }, fame: 1 }), pick('잘못 말했다고 얼버무린다', '얼굴이 화끈거렸다. 다음부터는 말을 조심하기로 했다.', { stress: 2 })] }),
  E('yo_p_phone_07', '주머니 속 컴퓨터', { year: 2007, month: 1, stage: '고등' },
    '뉴스에서 미국 회사가 화면만 있는 휴대폰을 발표했다고 했다. 친구들은 버튼도 없는 걸 누가 쓰냐며 웃었다.',
    { choices: [pick('곧 다들 저걸로 은행 일까지 한다고 말한다', '친구들이 공상 과학 영화 보냐며 놀렸다. 몇 년 뒤 그 친구들이 제일 먼저 줄을 섰다.', { stats: { 지능: 1 } }), pick('조용히 공책에 적어 둔다', '공책 귀퉁이에 적었다. 언젠가 쓸 일이 있을 것이다.', { stats: { 지능: 1 } })] }),
];

// ───────── 동창회: 학생 때 마음이 성인 연애로 이어진다 ─────────
const REUNION = (y, age) => E(`yo_reunion_${y}`, `동창회 (${age}살)`, { year: y, month: 12, test: (s) => reunionTarget(s) != null },
  '동창회 연락이 왔다.', {
    textOf: (s) => { const id = reunionTarget(s); const h = s.crush.history[id]; return `연말 동창회가 열렸다. 문을 열고 들어서자 ${crush.nameOf(id)}이(가) 보였다. ${h.best === '사귐' ? '학생 때 처음으로 손을 잡았던 그 아이다.' : '학생 때 마음이 쓰였던 그 아이다.'} 이제는 둘 다 어른이다. ${crush.nameOf(id)}이(가) 먼저 웃으며 손을 흔들었다.`; },
    choices: [
      { label: '옆자리에 앉아 옛날 이야기를 한다', result: null, resultOf: (s) => s.crush?.last ?? null, effect: { stats: { 인맥: 1 }, run: (s) => { const id = reunionTarget(s); s.crush.history[id].reunion = s.year; s.crush.last = reunionHook ? reunionHook(s, id) : `${crush.nameOf(id)}과(와) 연락처를 주고받았다.`; } } },
      { label: '인사만 하고 친구들 자리로 간다', result: '멀리서 잔을 들어 인사했다. 그걸로 충분했다.', effect: { stats: {}, run: (s) => { const id = reunionTarget(s); if (id) s.crush.history[id].reunion = s.year; } } },
    ] });
let reunionHook = null;
// love.js가 연결한다(성인 후보로 올리기). 순환 참조를 피하려고 바깥에서 넣는다.
export const onReunion = (fn) => { reunionHook = fn; };
let canAdult = () => false;
export const setAdultCheck = (fn) => { canAdult = fn; };
function reunionTarget(s) {
  const H = s.crush?.history ?? {};
  const ids = Object.entries(H).filter(([id, h]) => !h.reunion && ['사귐', '썸', '친한 사이'].includes(h.best) && canAdult(s, id)).sort((a, b) => (b[1].best === '사귐') - (a[1].best === '사귐')).map(([id]) => id);
  return ids[0] ?? null;
}

export default [
  CR('첫사랑', '그 아이', ['먼저 인사를 건넨다', '이번에도 멀리서 지켜본다']),
  CR('서운함', '서운한 마음', ['먼저 연락해서 사과한다', '바빴다고 둘러댄다']),
  CR('고백받음', '먼저 온 고백', ['나도 좋다고 대답한다', '아직은 친구로 지내자고 한다']),
  CR('부모님', '부모님이 알았다', ['솔직하게 말씀드린다', '그냥 친구라고 한다']),
  CR('수능', '수능 앞에서', ['수능 끝날 때까지 쉬기로 한다', '끝까지 같이 공부한다']),
  CR('이별', '이별', ['고마웠다고 말한다', '왜냐고 따진다']),
  ...ARC_EVENTS, ...DAY_EVENTS,
  ...[2005, 2006, 2007].map((y) => FEST(y, '고등')), // 중학교 연애는 폐기(사용자 지시 2026-11-09)
  TRIP, INTRO(2005, 9), INTRO(2006, 6), INTRO(2007, 4),
  ...ROUTINE, ...FRIENDS, ...CLUB_EVENTS, ...PRANKS,
  REUNION(2009, 20), REUNION(2014, 25), REUNION(2019, 30),
];
