// 군 복무: 계급, 남은 달, 월급, 부대에서 할 일, 휴가. 순수 함수, DOM 없음. 설계: design/19.
import { raise } from './rules.js';
import { inArmy, onPass } from './school.js';
import { onMonth as coreOnMonth } from './core.js';
import { addActions } from './activities.js';
import { bump } from './bonds.js';
import * as invest from './invest.js';
import { mon, roll } from './tokens.js';

const no = (why) => ({ ok: false, why });
const at = (y, m) => y * 12 + m - 1;
export const RANKS = ['이병', '일병', '상병', '병장'];
const FROM = [0, 5, 11, 18]; // 복무 몇 달째에 그 계급이 되는가
// 병사 봉급표(공무원보수규정). 2008~2010년은 그대로였다.
const PAY = { 2009: [73500, 79500, 88000, 97500], 2010: [73500, 79500, 88000, 97500], 2011: [78300, 84700, 93700, 103800], 2012: [81500, 88200, 97500, 108000] };
const payOf = (y, r) => (PAY[y] ?? PAY[y < 2009 ? 2009 : 2012])[r];
const LEAVES = [4, 9, 14, 19]; // 정기 휴가가 나오는 달
export const PRAISE = 40; // 믿음이 이만큼 쌓일 때마다 포상 휴가증 한 장

const enlisted = (s) => (s.flags.입대한달 ? s.flags.입대한달 - 1 : s.flags['군입대:2009'] ? at(2009, 3) : s.school?.대학 === 'NIT' ? at(2010, 6) : at(2010, 3));
const ends = (s, since) => (s.flags['군입대:고졸'] ? Math.max(at(2011, 12), since + 21) : s.flags['군입대:2009'] ? at(2010, 12) : s.school?.대학 === 'NIT' ? at(2012, 3) : at(2011, 12));
export function init(s) { const a = (s.army ??= {}); a.since ??= enlisted(s); a.pass ??= 0; a.given ??= []; a.trust ??= 0; a.praise ??= 0; a.did ??= {}; return a; }
export const rankOf = (months) => FROM.reduce((r, m, i) => (months >= m ? i : r), 0);
export function view(s) {
  if (!inArmy(s)) return null;
  const a = init(s), served = Math.max(0, mon(s) - a.since), end = ends(s, a.since), r = rankOf(served);
  const next = LEAVES.find((m) => m > served && !a.given.includes(m)), up = FROM.find((m) => m > served);
  const when = (m) => (m == null || a.since + m >= end ? null : `${Math.floor((a.since + m) / 12)}년 ${((a.since + m) % 12) + 1}월`);
  return { rank: RANKS[r], nextRank: when(up) ? { name: RANKS[r + 1], at: when(up) } : null, nextLeave: when(next), r, served, total: Math.max(1, end - a.since), left: Math.max(0, end - mon(s)), pass: a.pass, out: a.out === mon(s), trust: Math.floor(a.trust % PRAISE), need: PRAISE, pay: payOf(s.year, r) };
}

const did = (s, k) => { const a = init(s); if (a.did.at !== mon(s)) a.did = { at: mon(s) }; return a.did[k] ?? 0; };
const mark = (s, k) => { did(s, k); s.army.did[k] = (s.army.did[k] ?? 0) + 1; };
const trust = (s, n) => { const a = init(s); a.trust += n; if (Math.floor(a.trust / PRAISE) > a.praise) { a.praise += 1; a.pass += 1; s.log.push('성실하게 지낸 것이 눈에 띄어 포상 휴가증을 받았습니다.'); } };
const say = (s, k, list) => list[Math.floor(roll(s, `ar${k}${s.used}`) * list.length)];
const limit = (k, n, why) => (s) => (did(s, k) >= n ? no(why) : null);
export const ARMY_ACTIONS = [
  { id: 'ar_mate', at: 'room', label: '동기와 이야기하기', stress: -2, run: (s) => { raise(s, '인맥', 1.4); return say(s, 'm', ['동기와 침상에 걸터앉아 전역하면 먹을 것을 하나씩 말했다. 열여섯 번째에서 겹쳤다.', '청소를 마치고 동기와 자판기 커피를 나눠 마셨다. 한 모금씩 세어 가며 마셨다.', '동기가 집에서 온 편지를 소리 내어 읽어 주었다. 사투리까지 흉내 냈다.']); } },
  { id: 'ar_read', at: 'room', label: '생활관 책 읽기', stress: 1, run: (s) => { raise(s, '지능', s.flags['군대:독서'] ? 1.9 : 1.4); return say(s, 'r', ['불 끄기 전까지 책장을 넘겼다. 접힌 자리가 나보다 먼저 읽은 사람을 알려 주었다.', '연등을 신청하고 두 시간을 더 읽었다. 마지막 장에서 불이 꺼졌다.', '영어 단어장을 바지 주머니에 넣고 다녔다. 땀에 젖어 표지 색이 묻어났다.']); } },
  { id: 'ar_call', at: 'room', label: '집에 전화하기', stress: -4, req: limit('call', 1, '이번 달에는 집에 전화했습니다.'), run: (s) => { mark(s, 'call'); raise(s, '매력', 1); bump(s, '부모님', 2); return say(s, 'c', ['공중전화 줄을 이십 분 섰다. 어머니는 밥 먹었느냐고 두 번 물었다.', '아버지가 받았다. 별일 없다는 말을 서로 세 번씩 했다.', '동생이 먼저 받아 학교 이야기를 쏟아 냈다. 전화 카드가 거기서 끝났다.']); } },
  { id: 'ar_shop', at: 'room', label: '매점에서 한턱내기', stress: -6, cost: 8000, req: limit('shop', 2, '이번 달에는 충분히 갔습니다.'), run: (s) => { mark(s, 'shop'); raise(s, '인맥', 0.9); return '냉동 만두를 네 봉지 돌렸다. 김이 빠지기 전에 접시가 비었다.'; } },
  { id: 'ar_guard', gives: ['포상 휴가'], at: 'guard', label: '경계 근무 바꿔 서 주기', stress: 3, run: (s) => { raise(s, '체력', 1); raise(s, '인맥', 0.5); trust(s, 5); return say(s, 'g', ['새벽 두 시 근무를 대신 섰다. 발가락을 꼼지락거리며 산 너머 불빛을 세었다.', '비 오는 날 근무를 바꿔 주었다. 돌아오니 침상 위에 마른 양말이 놓여 있었다.']); } },
  { id: 'ar_lead', gives: ['포상 휴가'], at: 'guard', label: '분대 근무표 짜기', stress: 2, show: (s) => !!s.flags['군대:분대장'], req: limit('lead', 2, '이번 달 근무표는 다 짰습니다.'), run: (s) => { mark(s, 'lead'); raise(s, '인맥', 1.6); trust(s, 6); return '여덟 명의 이름을 옮겨 적으며 누가 지난 주말에 못 쉬었는지 보았다. 내 이름을 맨 먼저 새벽에 넣었다.'; } },
  { id: 'ar_work', gives: ['포상 휴가'], at: 'yard', label: '작업 나가기', stress: 3, run: (s) => { raise(s, '체력', 1.4); trust(s, 4); return say(s, 'w', ['배수로를 삽으로 다시 팠다. 저녁에는 밥그릇이 두 번 비었다.', '연병장 끝까지 낙엽을 쓸었다. 돌아보니 바람이 반을 되돌려 놓았다.', '창고 지붕에 비닐을 덮었다. 내려올 때 사다리 칸을 세는 버릇이 생겼다.']); } },
  { id: 'ar_fit', at: 'yard', label: '체력 검정 준비', stress: 4, run: (s) => { raise(s, '체력', 1.9); return say(s, 'f', ['삼 킬로미터를 뛰었다. 마지막 바퀴에서 앞사람 등을 따라잡았다.', '턱걸이를 하나 더 했다. 하나 더 하는 데 삼 주가 걸렸다.']); } },
  { id: 'ar_cook', gives: ['포상 휴가'], at: 'yard', label: '취사장 새벽 당번', stress: 3, show: (s) => !!s.flags['군대:취사'], run: (s) => { raise(s, '매력', 1.4); raise(s, '체력', 0.6); trust(s, 3); return '새벽 네 시 반, 쌀 두 포대를 씻었다. 국을 두 번 푼 사람이 열한 명이었다.'; } },
  { id: 'ar_leave', at: 'gate', label: '휴가 나가기', stress: -25, req: (s) => (init(s).pass <= 0 ? no(`휴가증이 없습니다.${view(s)?.nextLeave ? ` 다음 정기 휴가는 ${view(s).nextLeave}입니다.` : ''}`) : onPass(s) ? no('이번 달에는 이미 다녀왔습니다.') : null), run: (s) => { const a = init(s); a.pass -= 1; a.out = mon(s); raise(s, '매력', 1.5); raise(s, '인맥', 1); bump(s, '부모님', 3); return say(s, 'l', ['집에 오니 밥상에 고기가 세 접시였다. 첫날은 잠만 잤고 이튿날부터 사람을 만났다.', '군복을 벗고 옷장에서 옷을 꺼냈다. 어깨가 끼고 허리가 남았다.', '버스 창밖 간판이 몇 개 바뀌어 있었다. 바뀐 것부터 하나씩 들어가 보았다.']); } },
].map((a) => ({ group: '학교', kind: 'army', army: true, ...a, show: (s) => inArmy(s) && (a.show?.(s) ?? true) }));

export function onMonth(s) {
  if (s.ended || !inArmy(s)) return s;
  const a = init(s), n = mon(s) - a.since, r = rankOf(n);
  if (invest.isLoaded()) invest.addMoney(s, '병사 월급', payOf(s.year, r), null); else s.cash += payOf(s.year, r);
  if (n > 0 && FROM.includes(n)) s.log.push(`${RANKS[r]}으로 진급했습니다.`);
  if (LEAVES.includes(n) && !a.given.includes(n)) { a.given.push(n); a.pass += 1; s.log.push('정기 휴가증이 나왔습니다. 부대에서 휴가를 쓸 수 있습니다.'); }
  return s;
}
export const todos = (s) => { const v = view(s); if (!v) return []; return [...(v.pass > 0 && !v.out ? [{ tag: '휴가', title: `휴가증 ${v.pass}장`, sub: '부대에서 쓴다', hot: v.left <= 2, warn: v.left <= 1 ? '휴가증이 남았습니다. 전역하면 쓸 수 없습니다.' : null }] : []), ...(v.out ? [{ tag: '휴가', title: '이번 달은 휴가를 나왔다', sub: '사람들을 만날 수 있다' }] : [])]; };
export function install() { addActions(ARMY_ACTIONS); coreOnMonth(onMonth); }
