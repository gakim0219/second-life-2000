// 졸업 이후의 뼈대 장면. 진로 선택과 졸업(태산대·신라전문대), 고졸 취업자의 군 복무, 직장·대학원·프리랜서 엔진이 직접 띄우는 결과 장면.
// manual이 붙은 장면은 달력으로 나오지 않고 src/job.js, grad.js, free.js가 큐에 넣는다. 카드 내용은 s.job.card[id]에 있다.

import { enrolled } from '../src/school.js';
import { companyById } from './companies.js';

const card = (s, id) => s.job?.card?.[id] ?? {};
const last = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
const j = (w, a, b) => `${w}${last(w) ? a : b}`;
const SILLA = '신라전문대', TAESAN = '태산대';
const isShop = (s) => !!companyById(s.job?.now?.co)?.shop; // 주방, 미용실, 공장처럼 책상이 없는 일터
const DRAFT_FIELDS = ['제조', '식품', 'IT', '게임']; // 산업기능요원을 둘 수 있는 업종
const designated = (s) => !!s.job?.now && s.job.now.tier <= 2 && DRAFT_FIELDS.includes(companyById(s.job.now.co)?.field);
const majorOf = (s) => Object.keys(s.flags).find((f) => f.startsWith('전공:'))?.slice(3);
const draftDay = (s) => (s.year < 2010 ? '2010년 봄으로' : s.year === 2010 ? (s.month < 3 ? '올봄으로' : '다음 달로') : '돌아오는 3월로'); // cr_army_in_v가 열리는 때와 같다
// 휴가 나온 날 집에서 하는 일: 전공에 따라 다르다
const LEAVE = {
  조리: '휴가를 나왔다. 집 부엌에서 직접 저녁을 차렸다. 손이 굳은 줄 알았는데 칼질은 그대로였다. 아버지가 밥을 두 그릇 드셨다.',
  미용: '휴가를 나왔다. 식탁 의자에 보자기를 두르고 어머니 앞머리를 다듬었다. 가위 쥐는 손가락에 굳은살이 새로 생겨 있었다. 다 자르기도 전에 아버지가 다음 차례라며 줄을 섰다.',
  패션: '휴가를 나왔다. 재봉틀을 꺼내 아버지 바지 단을 줄였다. 부대에서 이름표를 하도 달아서 바느질이 더 빨라졌다. 어머니가 장롱에서 바지를 세 벌 더 들고 나왔다.',
};
// 승진하지 못한 까닭: 엔진이 알려 준 항목을 윗사람의 말로 옮긴다
const MISS = {
  '근무 기간': '아직 햇수가 덜 찼어요.', '평가 점수': '지난해 해 놓은 일이 조금 모자랐어요.', '팀의 신뢰': '팀에서 일을 맡기기 망설이는 사람이 있었어요.',
  인맥: '다른 부서에 아는 사람이 너무 적어요.', 지능: '까다로운 일을 혼자 풀어낸 적이 아직 없어요.', 체력: '바쁜 철이 끝날 때마다 먼저 지치더군요.', 매력: '사람들 앞에서 말할 때 목소리가 작아져요.',
};
const LATE = {
  '학위 논문': '{prof:이/가} 원고를 넘기다 말고 덮는다. "한 학기 더 합시다. 급하게 쓴 논문은 십 년 뒤에도 부끄럽습니다."',
  '지도교수의 믿음': '{prof:은/는} 원고보다 달력을 먼저 편다. "이번 학기에 저를 몇 번 찾아왔지요? 한 학기 더 보면서 이야기합시다."',
  '학술지에 실린 글': '{prof:이/가} 학교 규정집을 펴서 한 줄을 짚는다. "학술지에 실린 논문이 모자랍니다. 이건 제가 도장을 찍어 줘도 안 돼요. 한 학기 더 합시다."',
};
const at4 = (s) => s.month === 12 && s.year === s.graduateYear - 1; // 졸업 전 마지막 12월

// ───────── 진로 선택: 네 학교가 함께 쓴다 ─────────
export const careerText = (s, base) => (s.job?.next ? `${s.job.next.name} 합격 통지서가 책상 서랍에 들어 있다. ${base}` : s.company ? `${s.company.name ?? '내 회사'} 일로 전화가 두 번 울렸다. ${base}` : base);
const DROP = ['창업', '대학원', '태산대 3학년으로 편입', '프리랜서', '한 해 더']; // 고르면 합격해 둔 회사에 못 가는 길
const fixedJob = (c) => (DROP.includes(c.label) ? { ...c, labelOf: (s) => (s.job?.next ? `${c.label} (${s.job.next.name} 합격은 포기한다)` : c.label) } : c);
export const careerChoices = (again = false) => [
  { label: '취업', effect: { stats: {}, set: ['진로:취업'] }, result: '취업정보실 문을 열고 공고를 한 장씩 넘겼다. 일상 화면의 취업 준비에서 원서를 낼 수 있다.',
    resultOf: (s) => (s.job?.next ? `${s.job.next.name}에 가기로 마음을 굳혔다. 출근 첫날 입을 옷을 미리 다려 두었다.` : s.company ? `공고를 한 장씩 넘겨 보았다. ${s.company.name ?? '내 회사'} 문을 닫아야 다른 회사에 들어갈 수 있다. 공고는 접어서 책 사이에 끼웠다.` : '취업정보실 문을 열고 공고를 한 장씩 넘겼다. 일상 화면의 취업 준비에서 원서를 낼 수 있다.') },
  { label: '창업', effect: { stats: {}, set: ['진로:창업'], run: (s) => { if (s.job?.next) { s.job.next = null; delete s.flags.취업확정; } } }, result: '노트에 적어 둔 아이디어 중 가장 오래 남은 것을 골랐다. 첫 달 월세부터 계산했다. 졸업하면 일자리 화면의 다른 길에서 회사를 세울 수 있다.',
    resultOf: (s) => (s.company ? `${s.company.name ?? '내 회사'} 일은 이미 굴러가고 있다. 졸업하면 회사 일에 온종일 매달리기로 했다.` : '노트에 적어 둔 아이디어 중 가장 오래 남은 것을 골랐다. 첫 달 월세부터 계산했다. 졸업하면 일자리 화면의 다른 길에서 회사를 세울 수 있다.') },
  { label: '대학원', when: { tier: { 지능: 3 }, notSchool: SILLA, grad: { can: '석사' } }, effect: { stats: {}, set: ['진로:대학원'], grad: { enter: '석사' } }, result: '지도교수에게 추천서를 부탁하러 연구실 문을 두드렸다.' },
  { label: '태산대 3학년으로 편입', when: { tier: { 지능: 2 }, school: SILLA, notFlag: '편입합격' }, effect: { stats: {}, set: ['편입합격', '진로:편입'], run: (s) => { s.graduateYear += 2; } }, result: '겨울 내내 편입 시험 문제집을 풀었다. 2월, 합격자 명단에 이름이 있었다.' },
  { label: '프리랜서', effect: { stats: {}, set: ['진로:프리랜서'], free: { start: true } }, result: '맡을 수 있는 일을 종이 한 장에 적어 보았다. 출근 시간이 없는 대신 마감이 매달 온다. 졸업하면 작업실이 열린다.',
    resultOf: (s) => (s.company ? `혼자 맡을 수 있는 일을 종이 한 장에 적어 보았다. ${s.company.name ?? '내 회사'} 일을 정리하기 전에는 시작할 수 없다.` : '맡을 수 있는 일을 종이 한 장에 적어 보았다. 출근 시간이 없는 대신 마감이 매달 온다. 졸업하면 작업실이 열린다.') },
  ...(again ? [] : [{ label: '한 해 더', effect: { stats: {}, set: ['진로:1년더'], run: (s) => { s.graduateYear += 1; } }, result: '휴학 신청서를 냈다. 한 해 더 준비하기로 했다.' }]),
].map(fixedJob);
const notUni = ['한성국립대', 'NIT'];
const careers = [
  { id: 'cr_career_t', title: '진로 선택', when: { test: (s) => at4(s) && !s.flags['진로:1년더'] && !s.flags.편입합격, notSchool: [...notUni, SILLA], stage: '대학' },
    text: '4학년 겨울이다. 학과 사무실에서 진로 조사표를 나눠 준다. 취업, 창업, 대학원, 프리랜서, 한 해 더. 볼펜을 쥔 동기들이 서로의 종이를 곁눈질한다.' },
  { id: 'cr_career_s', title: '진로 선택', when: { test: (s) => at4(s) && !s.flags['진로:1년더'] && !s.flags.편입합격, school: SILLA, notSchool: [...notUni, TAESAN], stage: '대학' },
    text: '2학년 겨울이다. 실습실 칠판에 진로 면담 시간표가 붙었다. 담임 교수가 묻는다. "취업이야, 가게야, 공부를 더 할 거야? 아무거나 말고 하나만 골라 봐."' },
  { id: 'cr_career_t2', title: '진로 선택', when: { test: (s) => at4(s) && !!s.flags.편입합격, school: TAESAN, stage: '대학' },
    text: '편입하고 두 번째 겨울이다. 같은 강의실에 앉았던 사람들이 하나씩 갈 곳을 정했다. 학과 사무실에서 진로 조사표를 다시 받았다. 이번에는 빈칸으로 낼 수 없다.' },
  { id: 'cr_career_x', title: '다시 고르는 진로', when: { test: (s) => at4(s) && !!s.flags['진로:1년더'], stage: '대학' },
    text: '한 해를 더 쓴 겨울이다. 지난해와 같은 진로 조사표가 책상에 놓였다. 학과 조교가 말없이 볼펜을 내민다. 이번에는 다음 해로 미루는 칸이 없다.', again: true },
].map(({ again, ...e }) => ({ ...e, textOf: (s) => careerText(s, e.text), choices: careerChoices(again) }));

const gradChoices = [
  { label: '가족 사진을 찍는다', effect: { stats: {}, stress: -5 }, result: '아버지가 넥타이를 고쳐 매고 옆에 섰다. 셋째 장에서 어머니가 눈을 감아 한 장을 더 찍었다.' },
  { label: '동기들과 마지막으로 학교를 한 바퀴 돈다', effect: { stats: { 인맥: 1 }, stress: -3 }, result: '늘 앉던 자리를 하나씩 짚고 지나갔다. 매점 아주머니가 음료수를 거저 주셨다.' },
];
const backbone = [
  // ── 졸업 ──
  { id: 'cr_grad_t', title: '졸업식', when: { month: 2, school: TAESAN, stage: '대학', test: (s) => s.year === s.graduateYear && s.school.대학 === TAESAN },
    text: '태산대 졸업식 날이다. 언덕길에 꽃 파는 사람들이 줄지어 섰다. 학사모가 자꾸 뒤로 넘어가서 핀을 두 개 꽂았다. 강당 문이 열리자 더운 공기와 박수 소리가 같이 나왔다.',
    effect: { set: ['졸업', '졸업:태산대'] }, choices: gradChoices },
  { id: 'cr_grad_s', title: '졸업식', when: { month: 2, stage: '대학', test: (s) => s.year === s.graduateYear && s.school.대학 === SILLA },
    text: '신라전문대 졸업식 날이다. 실습복 대신 가운을 입으니 다들 서로를 못 알아본다. 이 년이 이렇게 짧은 줄 몰랐다. 실습실 불은 오늘도 켜져 있다.',
    effect: { set: ['졸업', '졸업:신라전문대'] }, choices: gradChoices },
  { id: 'cr_transfer_in', title: '편입 첫 주', when: { month: 3, flag: '편입합격', stage: '대학', test: (s) => s.school.대학 === SILLA },
    text: '태산대 3학년 강의실에 처음 앉았다. 모두 이미 서로를 안다. 출석부 맨 아래에 내 이름이 손글씨로 적혀 있다.',
    effect: { school: { 대학: TAESAN }, set: ['편입생'] },
    choices: [
      { label: '옆자리 사람에게 먼저 이름을 말한다', effect: { stats: { 인맥: 1 }, stress: -1 }, result: '옆자리 학생이 족보 파일을 보내 주었다. 메일 제목에 웃는 얼굴이 붙어 있었다.' },
      { label: '앞자리에 앉아 수업부터 따라잡는다', effect: { stats: { 지능: 1 }, study: 6 }, result: '모르는 말이 스무 개쯤 나왔다. 저녁에 하나씩 찾아 적었다.' },
    ] },
  // ── 신라전문대 남자: 1학년을 마치고 입대한다 ──
  { id: 'cr_army_in_s', title: '입대', when: { year: 2009, month: 3, sex: '남', school: SILLA, stage: '대학', notFlag: '군입대' },
    text: '1학년을 마치고 휴학계를 냈다. 3월, 머리를 짧게 깎고 훈련소 앞에 섰다. 실습 노트는 비닐에 싸서 책장 맨 위에 올려 두었다. 어머니가 도시락을 쥐여 주고는 뒤돌아 걸으셨다.',
    effect: { set: ['군입대', '군입대:2009'], stress: 5 } },
  { id: 'cr_army_leave_s', title: '휴가 나온 저녁', when: { flag: '군입대:2009', notFlag: '전역', from: 200910, to: 200912 },
    text: '휴가를 나왔다. 군복을 벗기도 전에 밥상이 차려졌다. 어머니가 밥을 세 번 퍼 주었다. 아버지는 텔레비전을 보는 척하면서 언제 들어가느냐고 두 번 물었다.',
    textOf(s) { return LEAVE[majorOf(s)] ?? this.text; }, effect: { stress: -6 } },
  { id: 'cr_army_out_s', title: '전역', when: { from: 201012, flag: '군입대:2009', notFlag: '전역' },
    text: '12월, 위병소를 걸어 나왔다. 버스 창에 비친 얼굴이 조금 낯설다. 학교에 전화하니 3월에 2학년으로 돌아오면 된다고 한다.', effect: { set: ['전역'], stress: -8 } },
  { id: 'cr_army_back_s', title: '복학', when: { year: 2011, month: 3, flag: '군입대:2009', school: SILLA, stage: '대학' },
    text: '두 해 만에 실습실로 돌아왔다. 도구 자리가 바뀌었고 후배들이 존댓말을 쓴다. 책장에서 꺼낸 실습 노트에는 비닐 자국이 남아 있다.',
    choices: [
      { label: '후배들에게 바뀐 것을 물어본다', effect: { stats: { 인맥: 1 }, stress: -1 }, result: '후배가 새 기계 켜는 법을 알려 주었다. 다음 날 음료수를 한 줄 사 갔다.' },
      { label: '늦게까지 남아 손을 푼다', effect: { stats: { 체력: 1 }, study: 5 }, result: '손이 기억하는 것과 잊은 것이 반반이었다. 불을 끄고 나오니 열 시였다.' },
    ] },
  // ── 전공이 비어 있는 사람(옛 저장, 늦은 전과) ──
  { id: 'cr_major_late', title: '비어 있는 전공 칸', when: { stage: '대학', from: 200806, notFlag: '편입생', test: (s) => enrolled(s) && !Object.keys(s.flags).some((f) => f.startsWith('전공:')) && !(s.school.대학 === 'NIT' && s.year * 100 + s.month < 200903) },
    text: '학사 게시판에서 내 이름을 찾았다. 전공 칸이 비어 있다. 창구 직원이 모니터를 돌려 보여 준다. "이번 주 안에 정하셔야 돼요. 다음 주에는 제가 정해야 해서요."',
    choices: [
      { label: '경영', effect: { set: ['전공:경영'], stats: { 인맥: 1 } }, result: '직원이 엔터를 한 번 눌렀다. 그날 저녁에 조별 모임 초대가 두 개 왔다.' },
      { label: '컴퓨터', effect: { set: ['전공:컴퓨터'], stats: { 지능: 1 } }, result: '실습실 자리를 받았다. 앞사람이 두고 간 메모지에는 비밀번호가 아니라 라면 가게 전화번호가 있었다.' },
      { label: '디자인', effect: { set: ['전공:디자인'], stats: { 매력: 1 } }, result: '첫 과제는 자기 이름을 글자 없이 그려 오는 것이었다. 세 장을 버리고 네 장째를 냈다.' },
      { label: '회계', effect: { set: ['전공:회계'], stats: { 지능: 1 } }, result: '첫 시간에 숫자 하나가 안 맞아 삼십 분을 찾았다. 영을 하나 더 친 것이었다. 옆 사람도 같은 줄을 찾고 있었다.' },
    ] },
  // ── 고졸 취업자 ──
  { id: 'cr_service', title: '병역 통지서', when: { from: 200805, to: 201512, sex: '남', flag: '고졸취업', notFlags: ['군입대', '산업기능', '현역예정'] },
    text: '병무청 봉투가 왔다. 입영 날짜를 고르는 종이가 들어 있다. 달력을 펴고 봄에 동그라미를 쳤다.',
    textOf(s) { const n = s.job?.now; if (!n) return this.text;
      return designated(s) ? `병무청 봉투가 왔다. ${n.name} 사장이 봉투를 보더니 의자를 끌어다 앉는다. "우리 회사가 지정업체야. 여기서 서른네 달을 채우면 군대 간 걸로 쳐 줘. 대신 그동안은 다른 데로 못 옮겨."`
        : '병무청 봉투가 왔다. {boss:이/가} 봉투를 보더니 달력을 넘긴다. "우리는 군대 대신 다닐 수 있는 회사가 아니에요. 다녀와요. 자리는 비워 둘게요." 입영 날짜를 고르는 종이가 들어 있다.'; },
    choices: [
      { label: '이 회사에서 산업기능요원으로 일한다', when: { job: { tier: [1, 2], field: DRAFT_FIELDS } }, effect: { set: ['산업기능'], job: { lock: 34 }, stats: { 지능: 1 }, stress: 2 }, result: '서류에 도장을 찍었다. 달력에 서른네 칸을 그려 사물함 안쪽에 붙였다.' },
      { label: '현역으로 다녀오겠다고 한다', effect: { set: ['현역예정'], stats: { 체력: 1 } }, result: '입영일을 봄으로 정했다. 그날부터 저녁마다 동네를 두 바퀴씩 뛰었다.',
        resultOf: (s) => `입영일은 ${draftDay(s)} 정했다. 그날부터 저녁마다 동네를 두 바퀴씩 뛰었다.` },
      { label: '가기 전까지 일을 더 배워 두겠다고 한다', when: { job: { tier: 1 } }, effect: { set: ['현역예정'], stats: { 인맥: 1 }, job: { skill: 6, trust: 3 }, stress: 3 }, result: '입영일을 봄으로 정했다. 남은 달마다 배울 것을 하나씩 적었다. 옆자리 사람이 하나를 더 적어 넣었다.',
        resultOf: (s) => `입영일은 ${draftDay(s)} 정했다. 그때까지 배울 것을 하나씩 적었다. 옆자리 사람이 한 줄을 더 적어 넣었다.` },
      { label: '가기 전까지 실컷 논다', when: { job: { none: true } }, effect: { set: ['현역예정'], stats: {}, stress: -6 }, result: '친구 셋과 바다에 갔다. 셋 다 봉투를 받은 사람이었다. 모래밭에서 군대 이야기는 하지 않기로 했다.' },
    ] },
  { id: 'cr_army_in_v', title: '입대', when: { from: 201003, sex: '남', flag: '현역예정', notFlag: '군입대', test: (s) => s.year === 2010 || s.month === 3 },
    text: '훈련소 앞에 섰다. 어머니가 짧은 머리를 한 번 쓸어 보았다. 아버지는 손을 흔들다 말고 시계를 보았다. 줄이 앞으로 움직였다.',
    textOf(s) { const at = s.month >= 3 && s.month <= 5 ? '봄' : `${s.month}월`; if (!s.job?.now) return `${at}, ${this.text}`;
      return isShop(s) ? `${at}, 일할 때 입던 옷을 사물함에 걸고 훈련소로 갔다. 같이 일하던 사람들이 봉투에 차비를 모아 주었다. 사물함 열쇠는 주머니에 넣고 왔다.` : `${at}, 책상을 치우고 훈련소로 갔다. 같이 일하던 사람들이 봉투에 차비를 모아 주었다. 서랍 열쇠는 주머니에 넣고 왔다.`; }, effect: { set: ['군입대', '군입대:고졸'], stress: 5, run: (s) => { s.flags.입대한달 = s.year * 12 + s.month; } } },
  { id: 'cr_army_out_v', title: '전역', when: { from: 201112, flag: '군입대:고졸', notFlag: '전역', test: (s) => s.year * 12 + s.month >= (s.flags.입대한달 ?? 0) + 21 },
    text: '위병소를 걸어 나왔다. 버스 정류장까지 걷는데 발이 자꾸 앞사람과 맞춰진다. 집에 전화하니 어머니가 저녁에 무엇을 먹고 싶은지부터 물었다.',
    textOf(s) { return s.job?.now ? `${s.month}월, 위병소를 걸어 나왔다. 주머니에서 ${isShop(s) ? '사물함' : '서랍'} 열쇠가 나왔다. 두 해 동안 한 번도 쓰지 않은 열쇠다.` : `${s.month}월, ${this.text}`; }, effect: { set: ['전역'], stress: -8 } },
  { id: 'cr_army_back_v', title: '다시 출근', when: { from: 201201, flag: '군입대:고졸', job: { tier: 1 }, test: (s) => !!s.flags.전역 && s.month <= 3 && s.year * 12 + s.month <= (s.flags.입대한달 ?? 24123) + 26 },
    text: '두 해 만에 일터 문을 열었다. 사물함은 그대로인데 옆자리 사람이 바뀌었다. {boss:이/가} 손을 내민다. "늦지 않았네요. 기계가 하나 새로 들어왔어요."',
    textOf(s) { return isShop(s) ? this.text : '두 해 만에 사무실 문을 열었다. 서랍은 그대로인데 옆자리 사람이 바뀌었다. {boss:이/가} 손을 내민다. "늦지 않았네요. 프로그램을 새로 깔았어요."'; },
    choices: [
      { label: '새로 들어온 것부터 배운다', effect: { stats: { 지능: 1 }, job: { skill: 6 } }, result: '설명서를 집에 가져가 읽었다. 사흘째 되는 날 혼자 돌려 보았다.' },
      { label: '새로 온 사람들과 밥을 먹는다', effect: { stats: { 인맥: 1 }, job: { trust: 5 } }, result: '백반집에서 이름을 외웠다. 셋 중 둘은 군대 이야기를 먼저 꺼냈다.' },
    ] },

  // ── 직장 엔진이 띄우는 장면 ──
  { id: 'jb_start', manual: true, title: '첫 출근', text: '새 회사로 출근한 첫날이다.', effect: { stats: { 인맥: 1 }, stress: 2 },
    textOf: (s) => { const c = card(s, 'jb_start'), n = c.name ?? '회사', shop = isShop(s), small = (s.job?.now?.tier ?? 1) < 2;
      if (c.again) return `${n} 첫 출근 날이다. ${shop ? '새로 받은 옷이 지난번 것보다 몸에 맞는다' : small ? '의자 높이부터 고쳤다' : '새 사원증 사진이 지난번보다 덜 굳어 있다'}. {boss:이/가} 자리를 가리킨다. "경력으로 왔다고 봐주지는 않아요. 점심은 같이 먹읍시다."`;
      if (shop) return `${n} 첫 출근 날이다. 새로 받은 옷의 소매가 한 뼘 길다. {boss:이/가} 내가 설 자리를 가리킨다. "오늘은 어디에 뭐가 있는지만 외워요." 옆에 선 {peer:이/가} 말없이 소매를 두 번 접어 준다.`;
      return `${n} 첫 출근 날이다. ${small ? '컴퓨터를 켜니 앞사람이 쓰던 바탕 화면이 그대로 나온다' : '목에 건 사원증이 자꾸 뒤집힌다'}. {boss:이/가} 책상 하나를 가리킨다. "오늘은 전화만 잘 받아도 됩니다." 옆자리 {peer:이/가} 메모지에 ${small ? '화장실 비밀번호' : '내선 번호'}를 적어 밀어 준다.`; },
    choices: [
      { label: '모르는 것을 수첩에 적는다', effect: { stats: { 지능: 1 }, job: { skill: 4 } }, result: '퇴근할 때 세어 보니 적은 것이 서른 개가 넘었다. 별표는 네 개만 쳤다.' },
      { label: '사람들 이름부터 외운다', effect: { stats: { 인맥: 1 }, job: { peer: 5, trust: 3 } }, result: '자리 배치도를 그리고 이름을 채웠다. 두 사람 이름을 바꿔 불러 다 같이 웃었다.' },
      { label: '가장 먼저 와서 가장 늦게 나간다', effect: { stats: { 체력: 1 }, job: { boss: 5 }, stress: 4 }, result: '아침에 불을 켜고 밤에 불을 껐다. 집에 와서 양말을 벗으니 발뒤꿈치가 까져 있었다.' },
    ] },
  { id: 'jb_result', manual: true, title: '지원 결과', text: '지원한 곳에서 연락이 왔다.',
    textOf: (s) => { const d = card(s, 'jb_result').docs ?? [], names = (l) => l.map((x) => x.name).join(', '), pass = d.filter((x) => x.pass && !x.final), offer = d.filter((x) => x.pass && x.final), miss = d.filter((x) => !x.pass && !x.skip), skip = d.filter((x) => x.skip);
      return [offer.length ? `${names(offer)}에서 합격 전화가 왔다. 답은 다음 달까지 주면 된다.` : '', pass.length ? `${names(pass)} 서류를 통과했다. 이번 달 안에 면접을 봐야 한다.` : '', miss.length ? `${names(miss)}에서는 함께하지 못하게 됐다는 메일이 왔다. ${miss.length > 1 ? '문장이 서로 닮아 있었다.' : '끝까지 읽고 창을 닫았다.'}` : '', skip.length ? `${names(skip)} 면접 날을 그냥 넘겼다. 담당자 번호가 부재중 전화에 남아 있다.` : ''].filter(Boolean).join(' ') || '지원한 곳에서 연락이 왔다.'; },
    choices: [
      { label: '바로 다음 준비를 한다', effect: { stats: { 지능: 1 }, job: { prep: { 서류: 3, 면접: 3 } } }, result: '빈 종이를 반으로 접어 잘한 것과 못한 것을 나눠 적었다.' },
      { label: '하루는 아무것도 하지 않는다', effect: { stats: {}, stress: -5 }, result: '전화기를 뒤집어 놓고 낮잠을 잤다. 일어나니 창밖이 어두웠다. 하루가 다 가 있었다.' },
    ] },
  { id: 'jb_eval', manual: true, title: '새해 인사 발표', text: '새해 첫 달, 지난 한 해의 평가와 인사 발표가 나왔다.',
    textOf: (s) => { const c = card(s, 'jb_eval'), G = { S: '맨 윗줄에 이름이 있었다', A: '잘했다는 말이 두 번 적혀 있었다', B: '무난했다는 말이 적혀 있었다', C: '더 노력해야 한다는 말이 적혀 있었다' }[c.g] ?? '짧은 말이 적혀 있었다';
      const head = `새해 첫 달, {boss:이/가} ${isShop(s) ? '일이 끝난 뒤에 따로' : '회의실로'} 불러 평가지를 내민다. 등급은 ${c.g ?? 'B'}, ${G}.`;
      return `${head} ${c.up ? `게시판에 인사 발표가 붙었다. 오늘부터 ${j(c.rank ?? '대리', '이다', '다')}. {peer:이/가} 명함 새로 찍어야겠다고 어깨를 친다.` : c.miss ? `승진자 명단에 내 이름은 없었다. 까닭을 물으니 {boss:이/가} 볼펜을 내려놓는다. "${MISS[c.miss] ?? '올해는 자리가 적었어요.'} 내년에 다시 봅시다."` : c.bonus ? '성과급이 통장에 들어왔다. 다들 점심 메뉴를 한 단계 올렸다.' : '점심은 평소와 같은 백반집에서 먹었다.'}`; },
    choices: [
      { label: '올해 할 일을 적어 책상에 붙인다', effect: { stats: { 지능: 1 }, job: { perf: 4 } }, result: '세 줄만 적었다. 많이 적으면 안 볼 것 같았다.' },
      { label: '팀 사람들에게 밥을 산다', effect: { stats: { 인맥: 1 }, cash: -120000, job: { peer: 4, trust: 4 } }, result: '고기가 익는 동안 작년에 틀린 이야기를 돌아가며 했다. 제일 크게 틀린 사람에게 첫 점을 주었다.' },
      { label: '왜 이 등급인지 자세히 묻는다', effect: { stats: { 매력: 1 }, job: { boss: 2, skill: 3 } }, result: '{boss:은/는} 한참 생각하더니 세 가지를 꼽았다. 두 가지는 나도 알고 있던 것이었다.' },
    ] },
  { id: 'jb_warn', manual: true, title: '회의실의 물 두 잔', text: '두 해 연속 낮은 평가를 받았다. {boss:이/가} 회의실에 물 두 잔을 놓고 기다린다. "솔직하게 말할게요. 계속 갈지, 다른 자리를 찾을지 이번 달에 정했으면 합니다."',
    choices: [
      { label: '한 해만 더 지켜봐 달라고 한다', effect: { job: { perf: 10, boss: -3 }, stress: 8, stats: { 지능: 1 } }, result: '{boss:은/는} 고개를 끄덕이고 날짜를 적었다. 그날부터 회의에 늦지 않았다.' },
      { label: '위로금을 받고 나온다', effect: { stats: {}, job: { quit: '권고사직', severance: 3 }, stress: -4 }, result: '서류에 이름을 적고 상자 하나를 받았다. 짐은 상자의 반도 차지 않았다.' },
    ] },
  { id: 'jb_hunt', manual: true, title: '모르는 번호', text: '점심시간에 모르는 번호로 전화가 왔다. 다른 회사에서 함께 일하자고 한다.',
    textOf: (s) => { const c = card(s, 'jb_hunt'); return c.name ? `점심시간에 모르는 번호로 전화가 왔다. ${c.name} 인사팀이라고 한다. "${c.dept} ${c.rankName} 자리입니다. 지금 받으시는 것보다는 더 드릴 수 있어요." 복도 끝까지 걸어가 목소리를 낮췄다.` : '점심시간에 모르는 번호로 전화가 왔다. 다른 회사에서 함께 일하자고 한다.'; },
    choices: [
      { label: '옮기겠다고 한다', when: { test: (s) => !s.job?.next }, effect: { stats: {}, run: (s) => { const c = card(s, 'jb_hunt'); if (c.co && s.job.now && !(s.job.now.lock > s.year * 12 + s.month - 1)) s.job.next = { ...c, at: s.year * 12 + s.month }; }, stress: 2 }, result: '다음 달부터 새 회사로 출근한다. 책상 서랍에서 입사 첫 달에 넣어 둔 간식이 나왔다.' },
      { label: '지금 회사에 그대로 말한다', odds: { st: '매력', win: { effect: { stats: { 매력: 1 }, job: { raise: 0.07, boss: -2 } }, result: '{boss:은/는} 하루만 달라고 했다. 다음 날 연봉 계약서를 새로 내밀었다.' }, lose: { effect: { job: { boss: -6 }, stress: 4 }, result: '{boss:은/는} 축하한다고만 했다. 그날부터 회의 초대가 하나 줄었다.' } } },
      { label: '고맙지만 남겠다고 한다', effect: { job: { trust: 3 }, stats: { 인맥: 1 } }, result: '번호는 저장해 두었다. 자리로 돌아오니 커피가 식어 있었다.' },
    ] },
  { id: 'jb_service_end', manual: true, title: '서른네 칸', text: '사물함 안쪽 달력의 마지막 칸을 지웠다. 오늘로 산업기능요원 복무가 끝났다. 병무청 서류는 한 장짜리였다. 이제 다른 회사로 옮겨도 되고 남아도 된다.',
    choices: [
      { label: '남아서 더 배운다', effect: { job: { trust: 6, boss: 5, raise: 0.05 }, stats: { 체력: 1 } }, result: '{boss:이/가} 월급을 다시 계산해 주었다. 사물함 달력은 떼지 않고 두었다.' },
      { label: '이력서를 새로 쓴다', effect: { job: { prep: { 서류: 15 } }, stats: { 지능: 1 } }, result: '경력 칸에 처음으로 적을 것이 생겼다. 햇수를 두 번 세어 보았다.' },
    ] },

  // ── 대학원 ──
  { id: 'gr_start', manual: true, title: '연구실 첫날', text: '연구실 첫 출근 날이다. {prof:이/가} 책 세 권을 책상에 올려놓는다. "다음 주까지 읽고, 모르겠는 것만 가져오세요. 아는 건 궁금하지 않습니다." 창가 자리의 {lab1:이/가} 소리 없이 웃는다.',
    textOf: (s) => (card(s, 'gr_start').again ? '박사 과정 첫날이다. 자리는 그대로인데 이름표의 글자가 바뀌었다. {prof:이/가} 말한다. "이제부터는 제가 답을 모르는 걸 물어보셔야 합니다."' : '연구실 첫 출근 날이다. {prof:이/가} 책 세 권을 책상에 올려놓는다. "다음 주까지 읽고, 모르겠는 것만 가져오세요. 아는 건 궁금하지 않습니다." 창가 자리의 {lab1:이/가} 소리 없이 웃는다.'),
    choices: [
      { label: '답이 없는 질문을 스무 개 적어 간다', when: { grad: { deg: '박사' } }, effect: { stats: { 지능: 1 }, grad: { trust: 6, thesis: 2 }, stress: 4 }, result: '{prof:은/는} 열아홉 개를 지웠다. 남은 하나 옆에 "이걸로 삼 년"이라고 적었다.' },
      { label: '세 권을 다 읽는다', when: { grad: { deg: '석사' } }, effect: { stats: { 지능: 1 }, grad: { trust: 6, thesis: 2 }, stress: 4 }, result: '질문을 열두 개 적어 갔다. {prof:은/는} 그중 하나에만 동그라미를 쳤다.' },
      { label: '연구실 사람들과 점심부터 먹는다', effect: { stats: { 인맥: 1 }, grad: { lab: 8 } }, result: '{lab1:은/는} 교수가 바쁜 요일과 한가한 요일을 알려 주었다. 한가한 요일은 하나였다.' },
    ] },
  { id: 'gr_leavejob', manual: true, title: '합격 통지서와 사원증', text: '대학원 합격 통지서와 사원증을 나란히 놓았다. 3월부터 연구실에 나가려면 회사를 그만둬야 한다.',
    choices: [
      { label: '사직서를 내고 연구실로 간다', effect: { stats: { 지능: 1 }, job: { quit: '진학' }, grad: { begin: true }, stress: 2 }, result: '인수인계 문서를 열두 쪽 썼다. 마지막 쪽에는 내 전화번호를 적었다.' },
      { label: '회사에 남는다', effect: { grad: { cancel: true }, stats: { 인맥: 1 } }, result: '입학 포기 확인서를 보냈다. 통지서는 버리지 않고 책 사이에 끼워 두었다.' },
    ] },
  { id: 'gr_defense', manual: true, title: '학위 심사', text: '심사장에 의자 세 개와 물병 세 개가 놓였다. {prof:이/가} 맨 끝에 앉아 고개를 한 번 끄덕인다. 첫 질문은 첫 쪽 첫 줄에서 나왔다.',
    choices: [
      { label: '한계를 먼저 말하고 결과를 설명한다', effect: { grad: { finish: true }, stats: { 지능: 1, 매력: 1 }, stress: -10 }, result: '복도에서 십오 분을 기다렸다. 문이 열리고 심사위원이 먼저 손을 내밀었다. 통과였다.' },
      { label: '밤새 만든 자료를 차례로 보여 준다', effect: { grad: { finish: true }, stats: { 지능: 2 }, stress: -8 }, result: '스물여덟째 장에서 시간이 끝났다. 심사위원들은 남은 장을 넘겨 보며 도장을 찍었다.' },
    ] },
  { id: 'gr_delay', manual: true, title: '미뤄진 심사', text: '이번 학기 심사 명단에 이름을 올리지 못했다.',
    textOf: (s) => { const c = card(s, 'gr_delay'); return `이번 학기 심사 명단에 이름을 올리지 못했다. ${LATE[c.miss] ?? LATE['학위 논문']}`; },
    choices: [
      { label: '한 학기 더 한다', effect: { grad: { trust: 4, thesis: 6 }, stress: 5, stats: { 지능: 1 } }, result: '목차부터 다시 짰다. {lab2:이/가} 말없이 컵라면을 하나 올려 두고 갔다.' },
      { label: '여기서 그만둔다', effect: { stats: {}, grad: { quit: '중퇴' }, stress: -6 }, result: '연구실 열쇠를 서랍에 넣고 나왔다. 계단을 내려오는 동안 아무 생각도 나지 않았다.' },
    ] },

  // ── 프리랜서 ──
  { id: 'fr_start', manual: true, title: '이름 앞에 아무것도 없는 명함', text: '명함을 새로 찍었다. 회사 이름이 들어갈 자리를 비워 두니 종이가 넓어 보인다. 출근 시간은 없는데 여덟 시에 눈이 떠졌다. 메일함에 의뢰가 몇 건 와 있다.',
    choices: [
      { label: '작업 시간표를 짠다', effect: { stats: { 지능: 1 }, free: { rep: 2 } }, result: '아홉 시부터 여섯 시까지 칸을 나눴다. 점심시간은 세 번 고쳤다.' },
      { label: '아는 사람들에게 소식을 돌린다', effect: { stats: { 인맥: 1 }, free: { rep: 4 } }, result: '축하한다는 답이 열두 통, 일을 맡기겠다는 답이 한 통 왔다.' },
    ] },
  { id: 'fr_stuck', manual: true, title: '들어오지 않은 돈', text: '약속한 날이 지났는데 작업비가 들어오지 않았다.',
    textOf: (s) => { const c = card(s, 'fr_stuck'); return c.client ? `${c.client}의 ${c.label} 작업비가 약속한 날에 들어오지 않았다. 담당자는 결재가 밀렸다고 한다. 통장을 하루에 세 번 열어 본다.` : '약속한 날이 지났는데 작업비가 들어오지 않았다. 담당자는 결재가 밀렸다고 한다.'; },
    choices: [
      { label: '웃으며 다시 날짜를 묻는다', odds: { st: '매력', win: { effect: { stats: { 매력: 1 }, free: { unstick: true } }, result: '다음 달 초에 꼭 넣겠다는 답을 문자로 받아 두었다.' }, lose: { effect: { stress: 4 }, result: '담당자는 알아보겠다고 했다. 알아본 결과는 오지 않았다.' } } },
      { label: '계약서를 붙여 내용증명을 보낸다', effect: { stats: { 지능: 1 }, free: { unstick: true, rep: -1 }, stress: 3 }, result: '우체국에서 도장 세 개를 받았다. 일주일 뒤 입금하겠다는 전화가 왔다.' },
      { label: '조금 더 기다린다', effect: { stats: {}, stress: 2 }, result: '달력에 물음표를 그렸다. 작업실에서 다시 전화할 수 있다.' },
    ] },
  { id: 'fr_lost', manual: true, title: '넘긴 마감', text: '한 달을 더 받고도 마감을 넘겼다.',
    textOf: (s) => { const c = card(s, 'fr_lost'); return `${c.client ? `${c.client}의 ${c.label}, ` : ''}한 달을 더 받고도 마감을 넘겼다. 다른 사람에게 맡겼다는 메일이 왔다. 인사말은 여전히 정중했다.`; },
    choices: [
      { label: '늦은 까닭을 적어 사과한다', effect: { free: { rep: 2 }, stats: { 매력: 1 } }, result: '답장은 짧았다. 다음에 또 보자는 말이 진짜인지는 알 수 없었다.' },
      { label: '일을 줄이기로 한다', effect: { stats: {}, stress: -5 }, result: '달력에 빈칸이 열흘 생겼다. 첫날은 여덟 시에 깨서 할 일이 없었다. 창틀을 닦았다.' },
    ] },
];
export default [...careers, ...backbone];

