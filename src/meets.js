// 어른이 된 뒤 사람과 보내는 시간: 함께하기(밥·커피·술·나들이…), 다툼과 화해, 함께 가는 여행. 순수 함수, DOM 없음.
// 글은 data/meet_scenes.js·trip_scenes.js·events_people.js. 연인과의 데이트는 romance.js가 맡고, 다툼과 여행은 여기서 함께 다룬다.
import { stageOf, raise, addStress } from './rules.js';
import { inArmy, enrolled, isVacation, nextSchool } from './school.js';
import { bump, bondOf, knows } from './bonds.js';
import { canAppear } from './cast.js';
import { onCond, onEffect, onTokens, inRange, mon, roll, josa } from './tokens.js';
import * as love from './love.js';
import { mateOf as teammate } from './job.js';
import { personOf as netPerson } from './network.js';
import { abroadOf } from './away.js';
import SCENES from '../data/meet_scenes.js';
import { PLACES, TRIPS } from '../data/trip_scenes.js';
import { GAINS } from '../data/trip_gains.js';
import { ASKS } from '../data/trip_asks.js';
import * as inv from './invest.js';
import { avgRank } from './parents.js';
import { krNum } from './num.js';

const no = (why) => ({ ok: false, why });
const hash = (t) => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const clamp = (v) => Math.max(0, Math.min(100, v));
const PARENTS = ['아버지', '어머니'], KIN = [...PARENTS, '미영', '부모님'];
export const isOpen = (s) => ['대학', '사회인'].includes(stageOf(s));
const away = (s) => inArmy(s) && s.army?.out !== mon(s);
let NAMES = {};
export const setNames = (map) => { NAMES = { ...(map ?? {}) }; };
export const nameOf = (id) => NAMES[id] ?? love.personOf(id)?.이름 ?? teammate(id)?.name ?? netPerson(id)?.이름 ?? id;
export const init = (s) => { s.rift ??= {}; s.meetup ??= {}; s.meetSeen ??= {}; s.trips ??= []; if (s.plead?.ok) oldYes(s); return s; };
// 약속이 생기기 전에 받아 둔 허락은 다음 방학 약속으로 바꾼다.
function oldYes(s) { const p = placeOf(s.plead.ok), w = p && ageKey(s) !== 'a' && inTerm(s) ? promiseMonth(s) : null; s.plead = null; if (w && !s.plan && (!p.months || p.months.includes(w.month))) s.plan = { place: p.id, ids: [...PARENTS], at: w.at }; }
export const say = (text, id, name = nameOf(id)) => String(text).replace(/\{n(?::([^}]+))?\}/g, (_, pair) => (pair ? josa(name, pair) : name));

// ───────── 누구와 무엇을 ─────────
const teamKey = (s, id) => (s.job?.now ? ['boss', 'peer', 'junior'].find((k) => s.job.now.team?.[k] === id) ?? null : null);
// 친구 f, 여동생 s, 부모님 p, 어른 t, 직장 사람 w. 연인·배우자와 끝난 사람은 만남 화면이 맡는다.
export function groupOf(s, id) {
  if (s.partner?.id === id || s.love?.closed?.[id] || s.love?.people?.[id]) return null;
  if (PARENTS.includes(id)) return 'p';
  if (id === '미영') return 's';
  if (teamKey(s, id)) return 'w';
  if (!knows(s, id) || id === '부모님') return null;
  if (/^c\d/.test(id)) return canAppear(id, stageOf(s)) ? 'f' : null;
  return /^[a-z]+\d/.test(id) && !love.personOf(id) ? 't' : null;
}
export const ACTS = {
  식사: { icon: '🍚', cost: 20000, g: 'fsptw' }, 커피: { icon: '☕', cost: 8000, g: 'fstw' }, '술 한잔': { icon: '🍶', cost: 40000, g: 'fw' },
  운동: { icon: '🏸', cost: 15000, g: 'f' }, 노래방: { icon: '🎤', cost: 20000, g: 'fs' }, 나들이: { icon: '🌳', cost: 50000, g: 'fsp' }, '고민 나누기': { icon: '💬', cost: 0, g: 'fspw' },
};
// 겪어 보면 아는 성격. 성격 글이 있으면 거기서 읽고, 없으면 사람마다 정해져 있다.
export const TEMPER = { 무던: '웬만한 일은 웃고 넘긴다', 솔직: '돌려 말하는 것을 싫어한다', 섬세: '작은 말도 오래 기억한다', 장난: '심각한 자리를 못 견딘다' };
export function temperOf(id) {
  const t = love.personOf(id)?.성격 ?? '';
  if (/장난|농담|웃음이 많|유쾌/.test(t)) return '장난'; if (/솔직|직설|할 말|돌려 말/.test(t)) return '솔직'; if (/섬세|조용|예민|수줍|낯을/.test(t)) return '섬세'; if (/무던|느긋|털털|온화/.test(t)) return '무던';
  return Object.keys(TEMPER)[hash(`t${id}`) % 4];
}
const countOf = (s, id) => (s.meetup?.[id]?.at === mon(s) ? s.meetup[id].n : 0);
export const MONTH_MAX = 2;
export function canMeet(s, id, act) {
  const A = ACTS[act], g = groupOf(s, id);
  if (!A || !g || !A.g.includes(g)) return no('함께할 수 없는 일입니다.');
  if (!isOpen(s) || s.ended) return no('어른이 된 뒤에 열립니다.');
  if (away(s)) return no('복무 중에는 휴가 때만 만날 수 있습니다.');
  if (abroadOf(s, id)) return no('지금은 멀리 있어 만날 수 없습니다.');
  if (s.rift?.[id]) return no('다툰 뒤라 서먹합니다.');
  if (countOf(s, id) >= MONTH_MAX) return no('이번 달에는 충분히 만났습니다.');
  if (s.used >= s.capacity) return no('이번 달 활동 칸을 다 썼습니다.');
  if (A.cost > Math.max(0, s.cash)) return no('돈이 모자랍니다.');
  return { ok: true, cost: A.cost };
}
export const options = (s, id) => { const g = groupOf(s, id); return g && isOpen(s) ? Object.entries(ACTS).filter(([act, A]) => A.g.includes(g) && SCENES.some((d) => d.act === act && d.g.includes(g) && timely(s, d))).map(([act, A]) => ({ act, icon: A.icon, cost: A.cost, ...canMeet(s, id, act) })) : []; };
const ymd = (s) => s.year * 100 + s.month;
const timely = (s, d) => (!d.from || ymd(s) >= d.from) && (!d.to || ymd(s) <= d.to) && (!d.months || d.months.includes(s.month));
// 덜 본 장면부터 고른다. 같은 달 같은 사람이면 같은 장면이다.
function fresh(s, list, seen, tag) {
  if (!list.length) return null;
  const n = (d) => seen.filter((x) => x === d.id).length, low = Math.min(...list.map(n)), l = list.filter((d) => n(d) === low);
  return l[Math.floor(roll(s, tag) * l.length)];
}
export function sceneFor(s, id, act) {
  init(s); const g = groupOf(s, id);
  const list = SCENES.filter((d) => d.act === act && d.g.includes(g) && timely(s, d) && (!d.only || d.only === id));
  // 다른 친구와 본 장면도 뒤로 민다.
  const d = fresh(s, list, s.meetSeen[g] ?? [], `meet${id}${act}${countOf(s, id)}`);
  return d && { ...d, title: say(d.title, id), text: say(d.text, id), choices: d.c.map((c) => say(c[0], id)) };
}
// 사이를 올리고 내린다. 직장 사람은 회사 안의 사이, 연인은 호감이다.
export function warm(s, id, n) {
  const k = teamKey(s, id), P = s.partner;
  if (P?.id === id) { if (P.married) P.사이 = clamp((P.사이 ?? 80) + n); else P.호감 = clamp(P.호감 + n); if (n > 0) P.마지막 = mon(s); return; }
  if (k) s.job.now.rel[k] = clamp(s.job.now.rel[k] + n * 1.2);
  if (!k || knows(s, id)) bump(s, id, n);
}
const FEEL = { good: ['{n:과/와} 한 뼘 더 가까워졌다.', '{n:이/가} 다음에 또 보자고 먼저 말했다.'], ok: ['{n:과/와} 편한 시간을 보냈다.', '헤어지고 나서 마음이 조금 가벼웠다.'], flat: ['{n:은/는} 별말이 없었다.'], bad: ['{n}의 표정이 굳었다.'] };
// 선택: [글, 결과, 값(-1~2), { t: 잘 맞는 성격, x: 안 맞는 성격, rift: 다툼 까닭, st: 능력, cash }]
export function judge(id, c) { const T = temperOf(id), x = c[3] ?? {}; return Math.max(-1, Math.min(2, c[2] + (x.t?.includes(T) ? 1 : 0) - (x.x?.includes(T) ? 1 : 0))); }
const KEYS = { '-1': 'bad', 0: 'flat', 1: 'ok', 2: 'good' };
export function meet(s, id, act, sceneId, i) {
  const can = canMeet(s, id, act); if (!can.ok) return can;
  const d = SCENES.find((x) => x.id === sceneId), c = d?.c[i]; if (!c) return no('없는 선택입니다.');
  const g = groupOf(s, id), n = countOf(s, id), v = judge(id, c), x = c[3] ?? {};
  s.used += 1; s.cash -= can.cost + Math.min(x.cash ?? 0, Math.max(0, s.cash - can.cost));
  s.meetup[id] = { at: mon(s), n: n + 1 };
  const seen = (s.meetSeen[g] ??= []); seen.push(d.id); if (seen.length > 120) seen.shift();
  warm(s, id, [-4, 1, 3, 5][v + 1] * (n ? 0.5 : 1));
  raise(s, x.st ?? '인맥', 0.4); addStress(s, v < 0 ? 3 : -4);
  const rift = v < 0 && x.rift ? openRift(s, id, x.rift) : null;
  const f = FEEL[KEYS[v]];
  return { ok: true, result: KEYS[v], scene: say(c[1], id), text: rift ? say(WHY[x.rift].text, id) : say(f[Math.floor(roll(s, `f${id}${s.used}`) * f.length)], id), rift: !!rift };
}

// ───────── 다툼과 화해 ─────────
// 누구 탓에 가까운가: me 나, you 상대, both 둘 다
export const WHY = {
  말: { fault: 'me', label: '무심코 한 말', text: '{n:은/는} 먼저 일어섰다. 내가 한 말이 자꾸 귀에 남는다.' },
  약속: { fault: 'you', label: '어긴 약속', text: '{n:과/와} 약속 때문에 다퉜다. 돌아오는 길이 길었다.' },
  돈: { fault: 'both', label: '돈 이야기', text: '{n:과/와} 돈 이야기 끝에 서먹해졌다.' },
  비밀: { fault: 'you', label: '새어 나간 비밀', text: '{n:에게/에게} 한 말을 다른 사람이 알고 있었다. 먼저 연락하고 싶지 않다.' },
  무심: { fault: 'me', label: '챙기지 못한 날', text: '{n:은/는} 괜찮다고 했다. 괜찮지 않은 목소리였다.' },
  여행: { fault: 'both', label: '여행에서 쌓인 것', text: '여행에서 돌아온 뒤 {n:과/와} 연락이 없다.' },
  생각: { fault: 'both', label: '서로 다른 생각', text: '{n:과/와} 끝까지 같은 말만 되풀이했다. 둘 다 지쳤다.' },
};
export function openRift(s, id, why) {
  init(s); if (s.rift[id] || !WHY[why] || KIN.includes(id) && why === '비밀') return null;
  s.rift[id] = { at: mon(s), why, tries: 0, last: null }; if (s.promises) s.promises = s.promises.filter((p) => p.id !== id);
  return s.rift[id];
}
export const riftOf = (s, id) => s.rift?.[id] ?? null;
export function riftLine(s, id) {
  const r = riftOf(s, id); if (!r) return null; const m = mon(s) - r.at;
  return `${WHY[r.why].label} 때문에 서먹하다. ${m <= 0 ? '이번 달에 다퉜다.' : `다툰 지 ${m}달이 지났다.`}${r.tries ? ' 한 번 손을 내밀었지만 아직 풀리지 않았다.' : ''}`;
}
export const MENDS = {
  사과: { label: '먼저 사과한다', sub: '내 잘못부터 말한다', slot: 1, cost: 0, me: 0.3, you: -0.1, both: 0.1, t: '무던' },
  대화: { label: '마음을 차분히 말한다', sub: '무엇이 서운했는지 꺼낸다', slot: 1, cost: 0, me: -0.1, you: 0.25, both: 0.15, t: '솔직' },
  음식: { label: '좋아하는 것을 사 들고 간다', sub: '말보다 손이 먼저', slot: 1, cost: 30000, me: 0.1, you: 0.05, both: 0.2, t: '장난' },
  편지: { label: '긴 글을 써서 보낸다', sub: '칸을 쓰지 않는다', slot: 0, cost: 0, me: 0.1, you: 0.05, both: 0, t: '섬세' },
};
const MENDED = {
  사과: '변명을 빼고 미안하다는 말만 했다. {n:은/는} 한참 있다가 자기도 미안했다고 했다. 둘 다 숨을 크게 쉬었다.',
  대화: '탓하지 않으려고 문장을 골라 가며 말했다. {n:이/가} 끝까지 들었다. 몰랐다는 말이 거짓 같지 않았다.',
  음식: '봉지를 내밀자 {n:이/가} 이걸 아직 기억하느냐고 물었다. 다 먹을 때쯤에는 다툰 까닭이 우스워졌다.',
  편지: '세 번을 고쳐 써서 보냈다. 이틀 뒤에 온 답은 짧았다. 그래도 끝에 다음에 보자고 적혀 있었다.',
};
const MISSED = {
  사과: '미안하다고 했지만 {n:은/는} 무엇이 미안하냐고 되물었다. 대답이 늦었다.', 대화: '차분히 말하려 했는데 목소리가 먼저 올라갔다. {n:도/도} 할 말이 많았다. 오늘은 여기까지다.',
  음식: '문 앞에 봉지만 두고 왔다. {n:은/는} 잘 먹었다는 말만 보냈다. 아직은 거기까지다.', 편지: '읽었다는 표시만 남았다. 답은 오지 않았다. 달력을 한 장 넘기고 다시 써 보기로 했다.',
};
export function mendOptions(s, id) {
  const r = riftOf(s, id); if (!r) return [];
  return Object.entries(MENDS).map(([key, M]) => ({ key, label: M.label, sub: M.sub, slot: M.slot, cost: M.cost, ...(r.last === mon(s) ? no('이번 달에는 이미 손을 내밀었습니다.') : away(s) && M.slot ? no('휴가 때 만나서 할 수 있습니다.') : abroadOf(s, id) && M.slot ? no('멀리 있어 만날 수 없습니다.') : M.slot && s.used >= s.capacity ? no('이번 달 활동 칸을 다 썼습니다.') : M.cost > Math.max(0, s.cash) ? no('돈이 모자랍니다.') : { ok: true }) }));
}
export function mendChance(s, id, key) {
  const r = riftOf(s, id), M = MENDS[key], m = mon(s) - r.at;
  return Math.max(0.1, Math.min(0.95, 0.45 + M[WHY[r.why].fault] + (temperOf(id) === M.t ? 0.2 : 0) + (m === 0 ? -0.15 : m <= 3 ? 0.1 : m > 6 ? -0.1 : 0) + Math.min(0.3, r.tries * 0.12) + (KIN.includes(id) ? 0.2 : 0)));
}
function settle(s, id, n) { delete s.rift[id]; warm(s, id, n); if (s.partner?.id === id && s.partner.나쁜 > 0) s.partner.나쁜 -= 1; }
export function mend(s, id, key) {
  const o = mendOptions(s, id).find((x) => x.key === key); if (!o) return no('다툰 일이 없습니다.'); if (!o.ok) return o;
  const r = s.rift[id], won = roll(s, `mend${id}${key}${r.tries}`) < mendChance(s, id, key);
  s.used += o.slot; s.cash -= o.cost; r.last = mon(s); r.tries += 1;
  if (won) { settle(s, id, 6); raise(s, '인맥', 0.8); addStress(s, -7); return { ok: true, won, text: say(MENDED[key], id) }; }
  addStress(s, 2); return { ok: true, won, text: say(MISSED[key], id) };
}
// 다툰 채로 달이 지나면 멀어진다. 가족은 밥상에서, 연인은 흐지부지 풀린다.
function riftMonth(s) {
  for (const [id, r] of Object.entries(s.rift)) {
    const m = mon(s) - r.at, mate = s.partner?.id === id, line = (t) => (s.log ??= []).push(say(t, id));
    if (!mate && !KIN.includes(id) && !knows(s, id) && !teamKey(s, id)) { delete s.rift[id]; continue; } // 헤어졌거나 회사를 떠났다
    if (KIN.includes(id)) { if (m >= 3) { settle(s, id, 0); line('{n:은/는} 아무 일도 없었다는 듯 반찬 이야기를 꺼냈다. 서먹함이 밥상에서 풀렸다.'); } continue; }
    if (mate) { warm(s, id, -3); if (m >= 4) { delete s.rift[id]; line('{n:과/와} 다툰 일은 흐지부지 지나갔다. 풀린 것은 아니다.'); } continue; }
    if (WHY[r.why].fault !== 'me' && m >= 2 && roll(s, `come${id}`) < 0.2) { settle(s, id, 3); line('{n:이/가} 먼저 연락해 왔다. 미안하다는 말 대신 밥 먹었느냐고 물었다.'); continue; }
    if (m && m % 6 === 0) warm(s, id, -4);
    if (m >= 24) { delete s.rift[id]; const v = bondOf(s, id); if (v > 9 && !teamKey(s, id)) s.bonds[id] = 9; line('{n:과/와} 끝내 풀지 못했다. 이제는 무엇 때문이었는지도 흐릿하다.'); }
  }
}

// ───────── 여행과 모임 ─────────
export { PLACES };
const placeOf = (id) => PLACES.find((p) => p.id === id);
const PLAGUE = [202003, 202205]; // 해외로 나가기 어려웠던 때
export const TRIP_MAX = 3, TRIP_GAP = 3;
// 나이에 따라 달라지는 여행: k 초등·중학(가족과 국내), t 고등(가족과 어디든), a 어른(대학생부터. 친구, 연인, 혼자도 된다).
export const ageKey = (s) => ({ 초등: 'k', 중학: 'k', 고등: 't' })[stageOf(s)] ?? 'a';
const withParent = (ids) => ids.some((id) => PARENTS.includes(id));
// 학기 중에는 못 떠난다. 졸업하고 다음 학교를 기다리는 동안은 괜찮다.
const inTerm = (s) => enrolled(s) && !isVacation(s) && !nextSchool(s)?.done;
export function companions(s) {
  const ok = (id) => !s.rift?.[id] && !abroadOf(s, id), out = [];
  if (ageKey(s) !== 'a') return [...PARENTS, '미영'].filter(ok).map((id) => ({ id, kind: 'k' }));
  if (s.partner && love.personOf(s.partner.id) && ok(s.partner.id)) out.push({ id: s.partner.id, kind: 'l' });
  for (const id of Object.keys(s.bonds ?? {})) if (groupOf(s, id) === 'f' && bondOf(s, id) >= 10 && ok(id)) out.push({ id, kind: 'f', v: bondOf(s, id) });
  out.sort((a, b) => (b.v ?? 999) - (a.v ?? 999));
  return [...out, ...[...PARENTS, '미영'].filter(ok).map((id) => ({ id, kind: 'k' }))];
}
// 고등학교까지는 부모님이 내신다. 대신 내 재산이 어느 만큼 있어야 하고, 부모님을 설득해야 한다. 대학생부터는 내 돈으로 가며 가족 몫까지 낸다. 친구와는 나누어 낸다.
export function tripCost(s, placeId, ids) { const p = placeOf(placeId); if (ageKey(s) !== 'a') return 0; const kin = ids.filter((id) => KIN.includes(id)).length; return p.home ? p.cost : p.cost * (1 + kin); }
// 내 재산: 현금에 투자까지 더하고 빚을 뺀 값
export const worthOf = (s) => { try { return inv.isLoaded() ? inv.netWorth(s) : s.cash; } catch { return s.cash; } };
export const needOf = (placeId) => { const p = placeOf(placeId); return p.abroad ? (p.slots >= 4 ? 2e7 : 3e6) : p.id === 'jeju' ? 5e5 : 0; };
// s.plead = { lost: 거절당한 달, no: 이어서 거절당한 횟수 }, s.plan = { place, ids, at: 떠나는 달 }
// 방학은 드물어서 학기 중에도 미리 말씀드린다. 허락을 받으면 다음 방학으로 약속이 잡히고, 그 달이 되면 저절로 떠난다.
const PLAN_FAR = 6;
const refused = (s) => s.plead?.lost === mon(s);
export function promiseMonth(s) {
  for (let k = 1; k <= PLAN_FAR; k++) { const at = mon(s) + k, f = { ...s, year: Math.floor(at / 12), month: (at % 12) + 1 }; if (ageKey(f) === 'a') return null; if (isVacation(f)) return { at, year: f.year, month: f.month }; }
  return null;
}
export const planOf = (s) => (s.plan ? { ...s.plan, name: placeOf(s.plan.place).name, icon: placeOf(s.plan.place).icon, month: (s.plan.at % 12) + 1, who: s.plan.ids.map(nameOf).join(', ') } : null);
export function cancelPlan(s) { if (!s.plan) return no('잡힌 약속이 없습니다.'); s.plan = null; return { ok: true, text: '여행 약속을 취소했습니다.' }; }
// 약속한 달이 되면 떠난다. 활동 칸은 그 달 몫에서 먼저 나간다.
function keepPlan(s) {
  const p = s.plan; if (!p || p.at > mon(s)) return; s.plan = null; if (p.at !== mon(s) || ageKey(s) === 'a' || s.ended) return;
  const ids = p.ids.filter((id) => companions(s).some((c) => c.id === id)); if (!withParent(ids)) return;
  depart(s, p.place, ids); s.trip.promised = true; s.log.push(`약속한 ${placeOf(p.place).name} 여행을 떠나는 달입니다.`);
}
export const oddsWord = (v) => (v < 0.4 ? '어렵다' : v < 0.65 ? '반반' : '좋다');
export function asks(s, placeId) {
  const p = placeOf(placeId), r = avgRank(s), b = bondOf(s, '부모님'), w = worthOf(s), x = w / Math.max(1e6, needOf(placeId));
  const far = p.abroad ? (p.slots >= 4 ? -0.15 : -0.08) : p.slots === 1 ? 0.15 : p.id === 'jeju' ? 0 : 0.08, again = Math.min(0.3, (s.plead?.no ?? 0) * 0.1); // 거듭 말하면 조금씩 마음이 움직인다
  const base = { grade: r == null ? 0.3 : r <= 3 ? 0.85 : r <= 10 ? 0.65 : r <= 20 ? 0.45 : 0.2, family: 0.4 + Math.max(0, Math.min(1, (b - 75) / 25)) * 0.4, money: x >= 10 ? 0.8 : x >= 3 ? 0.62 : x >= 1 ? 0.45 : 0.25 };
  const sub = { grade: r == null ? '아직 보여 드릴 성적이 없다' : `최근 시험 평균 ${Math.round(r)}등`, family: b >= 90 ? '부모님과 아주 가깝다' : '부모님과 사이가 좋을수록 잘 통한다', money: `내 재산 ${krNum(Math.max(0, w))}원` };
  const low = r == null || r > 20;
  return ['grade', 'family', 'money'].map((key) => { const v = Math.max(0.05, Math.min(0.95, base[key] + far + again)); return { key, label: ASKS[key === 'grade' && low ? 'gradeLow' : key].label, sub: sub[key], p: v, word: oddsWord(v) }; });
}
export function plead(s, placeId, ids, key) {
  const c = canTrip(s, placeId, ids); if (!c.ok) return c; if (!c.ask) return no('부모님께 여쭙지 않아도 됩니다.'); const r = avgRank(s), o = asks(s, placeId).find((a) => a.key === key); if (!o) return no('없는 말입니다.');
  const won = roll(s, `plead${placeId}${key}`) < o.p, say1 = ASKS[key === 'grade' && (r == null || r > 20) ? 'gradeLow' : key][won ? 'yes' : 'no'], who = ids.find((id) => PARENTS.includes(id));
  s.plead = won ? null : { lost: mon(s), no: (s.plead?.no ?? 0) + 1 };
  if (won) { if (c.later) s.plan = { place: placeId, ids: [...ids], at: c.when.at }; else depart(s, placeId, ids); }
  return { ok: true, won, later: !!c.later, month: c.when?.month ?? null, who, text: say(say1[Math.floor(roll(s, 'pleadsay') * say1.length)], who) };
}
export function canTrip(s, placeId, ids = []) {
  const p = placeOf(placeId); if (!p) return no('없는 곳입니다.');
  const age = ageKey(s); if (s.ended || (p.home && age !== 'a')) return no('어른이 된 뒤에 열립니다.'); if (s.trip) return no('이미 떠나 있습니다.'); if (away(s)) return no('복무 중에는 휴가 때만 떠날 수 있습니다.');
  const later = age !== 'a' && inTerm(s); if (!p.home && inTerm(s) && !later) return no('학기 중입니다. 방학에 떠날 수 있습니다.');
  if (age !== 'a' && s.plan) return no(`${placeOf(s.plan.place).name}에 가기로 이미 약속했습니다.`);
  const when = later ? promiseMonth(s) : null, day = when?.at ?? mon(s); if (later && !when) return no('이제 졸업한 뒤에 떠날 수 있습니다.');
  if (later && p.months && !p.months.includes(when.month)) return no(`다음 방학(${when.month}월)에는 갈 수 없는 곳입니다. ${p.months[0]}월부터 ${p.months.at(-1)}월까지 갈 수 있습니다.`);
  if (!later && p.months && !p.months.includes(s.month)) return no(`${p.months[0]}월부터 ${p.months.at(-1)}월까지 갈 수 있습니다.`);
  if (age === 'k' && p.abroad) return no('고등학생이 되면 부모님과 갈 수 있습니다.');
  const need = age === 'a' ? 0 : needOf(placeId), worth = need ? worthOf(s) : 0; if (worth < need) return { ...no(`내 재산이 ${krNum(need)}원은 있어야 합니다. 지금 ${krNum(Math.max(0, worth))}원.`), need };
  if (p.abroad && ymd(s) >= PLAGUE[0] && ymd(s) <= PLAGUE[1]) return no('지금은 나라 밖으로 나가기 어렵습니다.');
  const last = s.trips?.filter((t) => !!placeOf(t.place)?.home === !!p.home).at(-1); if (last && day - last.at < TRIP_GAP) return no(p.home ? '지난 모임이 얼마 안 됐습니다.' : '지난 여행이 얼마 안 됐습니다.');
  if (age !== 'a' && p.abroad) { const far = s.trips?.filter((t) => placeOf(t.place)?.abroad).at(-1); if (far && day - far.at < 12) return no('나라 밖 여행은 한 해에 한 번입니다.'); }
  if (ids.length > TRIP_MAX) return no(`함께 갈 사람은 ${TRIP_MAX}명까지입니다.`); if (p.home && !ids.length) return no('부를 사람을 골라야 합니다.');
  if (ids.some((id) => !companions(s).some((c) => c.id === id))) return no('지금은 함께 갈 수 없는 사람이 있습니다.');
  if (age !== 'a' && !withParent(ids)) return no('부모님과 함께 가야 합니다.');
  if (!later && s.used + p.slots > s.capacity) return no(`활동 칸이 ${p.slots}칸 필요합니다.`);
  if (age !== 'a') { return refused(s) ? no('이번 달에는 거절당했습니다. 다음 달에 다시 말해 봅니다.') : { ok: true, cost: 0, ask: true, later, when }; }
  const cost = tripCost(s, placeId, ids); if (cost > Math.max(0, s.cash)) return { ...no('돈이 모자랍니다.'), cost };
  return { ok: true, cost };
}
// ── 여행에서 얻는 것: 큰 휴식, 여행 경험치, 처음 간 곳의 경험 ──
const REST = [0, 30, 45, 55, 65], REST_HOME = 15, REST_BY = { good: 1, ok: 0.75, bad: 0.3 };
// ── 여권: 가 본 곳마다 도장 하나. s.stamps = { 여행지: { at, ids, line, n } } ──
export const SPOTS = PLACES.filter((p) => !p.home), STAMP_STEPS = [3, 6, 10, 15];
// 도장이 없던 저장은 다녀온 여행에서 만든다. 날짜를 모르는 곳은 at이 null이다.
export function stampsOf(s) {
  if (s.stamps) return s.stamps; const out = {};
  for (const t of s.trips ?? []) { const p = placeOf(t.place); if (!p || p.home) continue; if (out[p.id]) out[p.id].n += 1; else out[p.id] = { at: t.at, ids: t.ids, line: t.line, n: 1 }; }
  for (const id of s.tour?.got ?? []) out[id] ??= { at: null, ids: [], line: null, n: 1 };
  return out;
}
const moreOf = (n) => STAMP_STEPS.filter((v) => n >= v).length * 10;
export function passport(s) {
  const all = stampsOf(s), n = SPOTS.filter((p) => all[p.id]).length;
  return { n, total: SPOTS.length, more: moreOf(n), next: STAMP_STEPS.find((v) => v > n) ?? null,
    list: SPOTS.map((p) => { const x = all[p.id]; return { id: p.id, name: p.name, icon: p.icon, got: !!x, n: x?.n ?? 0, year: x?.at != null ? Math.floor(x.at / 12) : null, month: x?.at != null ? (x.at % 12) + 1 : null, who: x ? x.ids.map(nameOf).join(', ') || (x.at != null ? '혼자' : '') : '', line: x?.line ?? '' }; }) };
}
// 떠나기 전에 보여 주는 것. rest는 즐겁게 다녀왔을 때 풀리는 피곤함이다.
export function tripGain(s, placeId) {
  const p = placeOf(placeId), P = passport(s), first = !p.home && !stampsOf(s)[p.id], g = GAINS[p.id];
  return { rest: p.home ? REST_HOME : Math.round(REST[p.slots] * (1 + P.more / 100)), first, count: P.n + (first ? 1 : 0), total: P.total, title: g?.[0] ?? null, text: g?.[1] ?? null, stats: g ? [g[2], g[3]] : [] };
}
function takeGain(s, p, grade, line) {
  const g = tripGain(s, p.id), was = passport(s).more, before = s.stress, k = first(g) * p.slots; addStress(s, -Math.round(g.rest * REST_BY[grade]));
  const rest = Math.round(before - s.stress); if (p.home) return { ...g, rest, up: null };
  raise(s, g.stats[0], 1.5 * k); raise(s, g.stats[1], 0.75 * k);
  const all = stampsOf(s), old = all[p.id]; s.stamps = { ...all, [p.id]: old ? { ...old, n: old.n + 1 } : { at: s.trip.at, ids: [...s.trip.ids], line, n: 1 } }; delete s.tour;
  const now = passport(s).more; return { ...g, rest, up: now > was ? now : null };
}
const first = (g) => (g.first ? 1 : 1 / 3); // 다시 간 곳에서는 삼분의 일만 는다
const PHASES = ['길', '낮', '밤'];
export const phaseName = (s) => (placeOf(s.trip.place).home ? ['차리는 시간', '한창때', '늦은 밤'] : ['가는 길', '둘째 날', '마지막 밤'])[s.trip.step];
const kindOf = (s, ids) => (!ids.length ? 'a' : ids.some((id) => KIN.includes(id)) ? 'k' : ids.length === 1 && ids[0] === s.partner?.id ? 'l' : 'f');
// 떠난다. 갈 수 있는지는 부르는 쪽에서 본다.
export function depart(s, placeId, ids) { const p = placeOf(placeId); s.used += Math.min(p.slots, Math.max(0, s.capacity - s.used)); s.trip = { place: placeId, ids: [...ids], at: mon(s), step: 0, mood: 0, low: null, kept: null }; }
export function startTrip(s, placeId, ids = []) {
  init(s); const c = canTrip(s, placeId, ids); if (!c.ok) return c; if (c.ask) return no('먼저 부모님을 설득해야 합니다.'); s.cash -= c.cost; depart(s, placeId, ids); return { ok: true };
}
// 지금 펼쳐진 장면. {n}은 그 장면의 중심이 되는 사람이다.
export function tripScene(s) {
  const t = s.trip; if (!t || t.step >= 3) return null; init(s);
  const p = placeOf(t.place), k = kindOf(s, t.ids), seen = s.meetSeen.trip ?? [];
  const all = TRIPS.filter((d) => d.ph === PHASES[t.step] && d.g.includes(k) && !!d.home === !!p.home && timely(s, d) && (!d.at || d.at.includes(p.id)) && (!d.abroad || p.abroad) && (!d.many || t.ids.length > 1) && (d.y ?? 'a').includes(ageKey(s)) && (!d.hob || (s.hobbies?.list?.[d.hob]?.lv ?? 0) >= 3));
  const hob = all.filter((d) => d.hob && !seen.includes(d.id)), own = hob.length ? hob : all.filter((d) => d.at && !seen.includes(d.id)), d = fresh(s, own.length ? own : all, seen, `trip${t.at}${t.step}`);
  const pool = k === 'k' ? t.ids.filter((id) => KIN.includes(id)) : t.ids, who = pool.length ? pool[Math.floor(roll(s, `who${t.at}${t.step}`) * pool.length)] : null; // 가족 여행의 장면은 가족이 중심이다
  return d && { ...d, who, bg: d.bg ?? p.bg, title: say(d.title, who), text: say(d.text, who), choices: d.c.map((c) => say(c[0], who)) };
}
export function tripChoose(s, i) {
  const d = tripScene(s); if (!d) return no('떠나 있지 않습니다.'); const c = TRIPS.find((x) => x.id === d.id).c[i]; if (!c) return no('없는 선택입니다.');
  const t = s.trip, v = d.who ? judge(d.who, c) : c[2], x = c[3] ?? {}, text = say(c[1], d.who);
  t.mood += v; if (v < 0 && d.who) t.low = d.who; if (v > 0) t.kept = text; t.step += 1; raise(s, x.st ?? (d.who ? '인맥' : '매력'), 0.6);
  const seen = (s.meetSeen.trip ??= []); seen.push(d.id); if (seen.length > 120) seen.shift();
  return { ok: true, scene: text, result: KEYS[v], bg: d.bg, title: d.title, who: d.who, done: t.step >= 3 };
}
export function endTrip(s) {
  const t = s.trip; if (!t) return no('떠나 있지 않습니다.'); const p = placeOf(t.place), left = 3 - t.step, mood = t.mood + left, grade = mood >= 4 ? 'good' : mood >= 1 ? 'ok' : 'bad';
  const line = t.kept ?? (p.home ? '치우고 나니 새벽이었다.' : '돌아와서 짐을 풀었다.'), gain = takeGain(s, p, grade, line); // 다녀온 여행에 적기 전에 센다
  s.trip = null; for (const id of t.ids) warm(s, id, { good: 7, ok: 4, bad: -1 }[grade] * (p.home ? 0.6 : 1));
  const rift = grade === 'bad' && t.low ? openRift(s, t.low, '여행') : null, who = t.ids.map(nameOf).join(', ');
  s.trips.push({ at: t.at, place: t.place, ids: t.ids, grade, line }); if (s.trips.length > 40) s.trips.shift();
  const text = { good: p.home ? '다들 신발을 신고도 한참을 문 앞에서 떠들다 갔다.' : '돌아오는 길에 벌써 다음 여행 이야기를 했다.', ok: p.home ? '조용해진 집에 웃음소리가 조금 남았다.' : '피곤했지만 다녀오길 잘했다.', bad: p.home ? '인사가 짧았다. 접시만 많이 남았다.' : '돌아오는 길에는 아무도 말이 없었다.' }[grade];
  return { ok: true, grade, text: rift ? `${text} ${say(KIN.includes(t.low) ? '{n:은/는} 집에 와서도 말수가 적었다.' : WHY.여행.text, t.low)}` : text, who, place: p.name, line, rift: !!rift, gain };
}
export const visited = (s) => new Set(Object.keys(stampsOf(s)));
export const tripAlbum = (s) => [...(s.trips ?? [])].reverse().map((t) => ({ ...t, name: placeOf(t.place)?.name ?? '', bg: placeOf(t.place)?.bg, year: Math.floor(t.at / 12), month: (t.at % 12) + 1, who: t.ids.map(nameOf).join(', ') || '혼자' }));

// ───────── 이야기와 이어 주기 ─────────
// 이번 달 이야기에 나올 친구 한 명. 달이 바뀔 때까지 같은 사람이다.
export function palOf(s) {
  if (!isOpen(s) || away(s)) return null; const now = mon(s);
  if (s.pal?.at === now) return s.pal.id ? { id: s.pal.id, name: nameOf(s.pal.id) } : null;
  const l = Object.keys(s.bonds ?? {}).filter((id) => groupOf(s, id) === 'f' && bondOf(s, id) >= 10 && !abroadOf(s, id) && !s.rift?.[id]).sort((a, b) => bondOf(s, b) - bondOf(s, a) || (a < b ? -1 : 1)).slice(0, 12);
  s.pal = { at: now, id: l.length ? l[Math.floor(roll(s, 'pal') ** 1.4 * l.length)] : null };
  return s.pal.id ? { id: s.pal.id, name: nameOf(s.pal.id) } : null;
}
// 다툰 친구 가운데 가장 오래된 한 명
export function foeOf(s) { const x = Object.entries(s.rift ?? {}).filter(([id]) => groupOf(s, id) === 'f').sort((a, b) => a[1].at - b[1].at)[0]; return x ? { id: x[0], name: nameOf(x[0]), r: x[1] } : null; }
export function monthly(s) { init(s); if (s.trip) endTrip(s); keepPlan(s); riftMonth(s); }
export function link() {
  onTokens('people', (s) => ({ get pal() { return s.bonds ? palOf(s) : null; }, get foe() { const f = s.rift && foeOf(s); return f ? { id: f.id, name: f.name } : null; } }));
  onCond('pal', (s, c) => { const p = palOf(s); return !!p && inRange(bondOf(s, p.id), c); }); // 친구가 있고 사이가 [최소, 최대]
  onCond('foe', (s, c) => { const f = foeOf(s); if (!f) return false; if (c.fault && WHY[f.r.why].fault !== c.fault) return false; return inRange(mon(s) - f.r.at, c.months ?? 1); });
  // effect.pal: { bond, rift }, effect.foe: { mend, bond }
  onEffect('pal', (s, f) => { const p = palOf(s); if (!p) return; if (f.bond) bump(s, p.id, f.bond); if (f.rift) openRift(s, p.id, f.rift); });
  onEffect('foe', (s, f) => { const x = foeOf(s); if (!x) return; if (f.mend) settle(s, x.id, 5); if (f.bond) bump(s, x.id, f.bond); });
}
export function todos(s) {
  if (!isOpen(s) || inArmy(s)) return []; const out = [];
  if (s.trip) out.push({ tag: '여행', title: `${placeOf(s.trip.place).name}에 와 있다`, sub: '이어서 본다', hot: true, screen: 'trip' });
  for (const [id, r] of Object.entries(s.rift ?? {}).slice(0, 2)) out.push({ tag: '다툼', title: `${nameOf(id)}과(와) 서먹하다`, sub: r.last === mon(s) ? '이번 달에는 손을 내밀었다' : `${WHY[r.why].label} · 먼저 연락해 볼까`, done: r.last === mon(s), screen: s.partner?.id === id ? 'love' : 'person', params: { id } });
  return out;
}
