// 기억이 끝난 뒤(2027~): 나이와 체력, 한 계절씩 보내기. 순수 함수, DOM 없음.
import { LAST_REAL, endYear } from './future.js';
import { nextMonth } from './core.js';
import { inArmy } from './school.js';
import { doAction, listActions } from './activities.js';
import { familyTime, familyPanel } from './family.js';

export const isLater = (s) => s.year > LAST_REAL;
export const ageOf = (s) => s.year - (s.birthYear ?? 1989);
// 몸을 쓴 달에는 체력이 줄지 않는다. 쉬기만 하면 마흔부터 아주 조금씩 준다.
export function monthly(s) {
  const L = (s.later ??= { 체력: s.stats.체력 });
  if (isLater(s) && ageOf(s) >= 40 && s.stats.체력 > 40 && s.stats.체력 <= L.체력 + 0.001) s.stats.체력 = Math.max(40, s.stats.체력 - (0.06 + (ageOf(s) - 40) * 0.005));
  L.체력 = s.stats.체력; return s;
}
// 한 계절씩: 평소처럼 한 달을 보낸다. 맡은 일 먼저, 가족, 몸 쓰는 일, 쉼. 돈이 드는 일은 하지 않는다.
export const canSeason = (s) => isLater(s) && !s.ended && !inArmy(s);
export function usualMonth(s) {
  const act = (ids) => { const a = listActions(s).find((x) => x.ok && !x.route && !x.cost && ids.includes(x.id)); return a ? doAction(s, a.id).ok : false; };
  for (let k = 0; k < 6 && s.used < s.capacity && act(['job_task', 'fr_work', 'gr_lab']); k++);
  if (s.used < s.capacity && familyPanel(s)) familyTime(s);
  if (s.used < s.capacity) act(s.stress > 55 ? ['rest'] : ['exercise']);
  for (let k = 0; k < 8 && s.used < s.capacity; k++) if (!act(s.stress > 25 ? ['rest'] : ['study', 'rest'])) break;
}
// 이번 달과 다음 두 달을 평소처럼 보낸다. 마지막 한 번은 보통처럼 넘긴다(부르는 쪽이 한다).
// 건너뛰는 달에는 가벼운 이야기를 뽑지 않는다. 정해진 일, 가족의 큰일, 세금, 약속이 생기면 그 달 앞에서 멈춘다. 해가 바뀌는 달도 보통처럼 넘긴다.
export function seasonSkip(s, busy = () => false) {
  usualMonth(s); let moved = 0;
  for (let k = 0; k < 2; k++) {
    if (s.month === 12 || (s.month === 11 && s.year === endYear(s)) || busy(s)) break;
    const copy = JSON.stringify(s); s.quiet = true; nextMonth(s); delete s.quiet;
    if (s.ended || s.queue.length || s.cash < 0 || busy(s)) { for (const key of Object.keys(s)) delete s[key]; Object.assign(s, JSON.parse(copy)); break; }
    moved++; usualMonth(s);
  }
  return moved;
}
