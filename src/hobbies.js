// 취미: 초등학생 때부터 2026년까지 스스로 골라서 한다. 레벨이 오르면 활동이 하나씩 더 열린다. 순수 함수, DOM 없음.
// 자료는 data/hobby_scenes.js. 상태 s.hobbies = { list: { id: { exp, lv, from, since, n, at, m, gear, prize } }, seen, met, memo, club }.
import { raise, addStress } from './rules.js';
import { inArmy } from './school.js';
import { bumpSmall, bondOf } from './bonds.js';
import { abroadOf } from './away.js';
import { mon, roll } from './tokens.js';
import * as love from './love.js';
import { groupOf, nameOf, say, judge, warm } from './meets.js';
import { canNetwork, meetByNetwork } from './network.js';
import { SCENES } from '../data/hobby_scenes.js';
import { TIPS, PER } from '../data/hobby_tips.js';
import { GAMES } from './minigames.js';
import { TH, LEVELS, AGES, WAIT, ageOfHobby, capOf, hobbyOf, init, of, levelOf, start, addExp } from './hobby_level.js';

export { HOBBIES } from '../data/hobby_scenes.js';
export * from './hobby_level.js';
const no = (why) => ({ ok: false, why });
const KIN = ['아버지', '어머니', '미영'], PARENTS = KIN.slice(0, 2);
export const MONTH_MAX = 2, REPLAY = 60, CLUB_GAP = 3, PRIZE_GAP = 6, PARENT_PAY = 50000;
const goodOf = (s, H) => H.goods.find((g) => s.shop?.hobby?.[g] != null);
export const geared = (s, id) => !!(of(s, id)?.gear || goodOf(s, hobbyOf(id)));
// [3,4,5,6,9,10,11] → '3~6, 9~11'
const span = (l) => l.reduce((r, m) => { const e = r.at(-1); if (e && e[1] === m - 1) e[1] = m; else r.push([m, m]); return r; }, []).map(([x, y]) => (x === y ? x : `${x}~${y}`)).join(', ');
const busy = (s) => inArmy(s) && s.army?.out !== mon(s);
const plague = (s) => { const t = s.year * 100 + s.month; return t >= 202003 && t <= 202204; };

// 직접 하기(미니게임). 규칙은 minigames.js. 기록 x.rec = { 활동 레벨: { v, at } }는 활동마다 따로 남는다.
export const recOf = (s, id, lv) => of(s, id)?.rec?.[lv]?.v ?? null;
export const recText = (id, v) => (v == null ? '아직 없음' : GAMES[id].fmt?.(v) ?? `${v}${GAMES[id].unit}`);
export function gameOf(s, id, lv) {
  const G = GAMES[id]; if (!G) return null; const x = of(s, id);
  const ease = Math.min(0.35, ((s.stats[hobbyOf(id).stat] ?? 0) / 200) * 0.25 + (geared(s, id) ? 0.1 : 0));
  return { ...G, id, lv, ease, seed: mon(s) * 97 + (x?.n ?? 0) * 13 + lv, rec: recOf(s, id, lv) };
}
// 취미 지식: 한 번 할 때마다 차례로 하나씩 배운다. 레벨마다 6개씩 열린다. 다 배웠으면 배운 것 하나를 다시 떠올린다. x.tip은 배운 개수.
export const tipsOf = (s, id) => TIPS[id].slice(0, of(s, id)?.tip ?? 0).map(([title, text], i) => ({ title, text, lv: Math.floor(i / PER) + 1 }));
export const tipTotal = (id) => TIPS[id].length;
function learn(s, id) {
  const x = of(s, id), all = TIPS[id], open = Math.min(all.length, levelOf(s, id) * PER), had = x.tip ?? 0, fresh = had < open;
  if (fresh) { x.tip = had + 1; if (x.tip === all.length) (s.log ??= []).push(`${hobbyOf(id).name} 지식 ${all.length}가지를 모두 익혔다.`); }
  const i = fresh ? had : Math.floor(roll(s, `ht${id}${x.n}`) * had), [title, text] = all[i]; return { title, text, lv: Math.floor(i / PER) + 1, fresh, n: x.tip, total: all.length };
}
const PLAYED = {
  fish: ['빈손으로 짐을 쌌다. 물소리는 실컷 들었다.', '손맛을 보고 놓아주었다.', '올리는 순간 옆자리 사람까지 일어섰다.'],
  golf: ['공을 찾아다닌 길이 더 길었다. 덕분에 많이 걸었다.', '마지막 홀에서 감을 잡았다.', '깃대 곁에 선 공을 한참 보았다.'],
  tennis: ['공을 줍는 시간이 길었다. 그래도 땀은 났다.', '공이 오가는 소리가 점점 길어졌다.', '팔이 먼저 공을 찾아갔다.'],
  run: ['걷다 뛰다 했다. 그래도 끝까지 갔다.', '숨과 발이 어느새 같은 박자가 되었다.', '마지막 모퉁이에서 다리가 저절로 나갔다.'],
  swim: ['물을 조금 먹었다. 그래도 벽은 짚었다.', '물이 뒤로 밀리는 느낌이 났다.', '물소리만 들렸다. 벽이 생각보다 빨리 왔다.'],
  cook: ['모양은 이상했지만 다 먹었다.', '간이 맞았다. 다음에는 불을 조금 더 줄이기로 했다.', '접시가 비는 데 오래 걸리지 않았다.'],
  photo: ['거의 하늘만 찍혔다. 하늘은 예뻤다.', '여섯 장 가운데 두 장이 마음에 들었다.', '한 장을 오래 들여다보았다. 그 순간이 그대로 있었다.'],
  draw: ['보고 그린 것과 많이 달랐다. 그래도 내 그림이다.', '색 하나를 고치자 그림이 살아났다.', '붓을 놓고 한 걸음 물러섰다. 더 칠할 곳이 없었다.'],
  music: ['손가락이 자꾸 길을 잃었다. 그래도 끝까지 갔다.', '후렴에서 박자가 맞았다.', '마지막 음이 사라질 때까지 손을 떼지 않았다.'],
};
// 함께 하면 3레벨까지는 서로 겨룬다. 4레벨부터는 곁의 사람이 응원한다.
function versus(s, id, lv, who, value) {
  const G = GAMES[id]; if (!who || lv > 3 || !G.foe) return null;
  const foe = G.foe(lv, roll(s, `hv${id}${lv}${of(s, id).n}${who}`)), d = (value - foe) * (G.low ? -1 : 1);
  return say(`{n:은/는} ${foe === 0 ? '빈손이었다' : `${recText(id, foe)}였다`}. ${d > 0 ? '내가 이겼다.' : d < 0 ? '{n:이/가} 이겼다.' : '비겼다.'}`, who).replace('개였다', '개를 넘겼다');
}

export const bgOf = (s, a) => (ageOfHobby(s) !== 'a' && a.young) || a.bg;
export function companions(s) {
  const ok = (id) => !s.rift?.[id] && !abroadOf(s, id), out = [];
  if (s.partner && love.personOf(s.partner.id) && ok(s.partner.id)) out.push({ id: s.partner.id, kind: 'l' });
  const pals = Object.keys(s.bonds ?? {}).filter((id) => groupOf(s, id) === 'f' && bondOf(s, id) >= 10 && ok(id)).sort((a, b) => bondOf(s, b) - bondOf(s, a)).slice(0, 12);
  return [...out, ...KIN.filter(ok).map((id) => ({ id, kind: 'k' })), ...pals.map((id) => ({ id, kind: 'f' }))];
}
// 어릴 때 부모님과 하면 부모님이 어느 만큼 내 준다. 어른이 되어 가족과 하면 내가 다 낸다. 4레벨부터 곁의 사람은 응원하러 온 것이라 돈이 더 들지 않는다.
export function costOf(s, a, who = null) {
  if (ageOfHobby(s) === 'a') return a.cost * (a.lv <= 3 && KIN.includes(who) ? 2 : 1);
  return Math.max(0, Math.ceil(a.cost / 2000) * 1000 - (PARENTS.includes(who) ? PARENT_PAY : 0));
}
export function canDo(s, id, lv, who = null) {
  const H = hobbyOf(id), a = H?.acts[lv - 1]; if (!a) return no('없는 활동입니다.');
  if (s.ended) return no('이야기가 끝났습니다.'); if (busy(s)) return no('복무 중에는 휴가 때만 할 수 있습니다.');
  if (lv > Math.max(1, levelOf(s, id))) return no(lv > capOf(s) ? `${WAIT[AGES[lv - 3]]}이 되면 열립니다.` : `${lv}레벨에 열립니다.`);
  if (a.months && !a.months.includes(s.month)) return no(`${span(a.months)}월에 열립니다.`);
  if (a.crowd && plague(s)) return no('사람이 모이는 행사가 멈췄습니다.');
  if (who && !companions(s).some((c) => c.id === who)) return no('지금은 함께할 수 없습니다.');
  if (who === '미영' && lv >= 4 && s.year < 2009) return no('미영은 아직 어립니다.');
  if (a.guard && AGES.indexOf(ageOfHobby(s)) <= AGES.indexOf(a.guard) && !PARENTS.includes(who)) return no('부모님과 함께 가야 합니다.');
  const x = of(s, id); if (x?.at === mon(s) && x.m >= MONTH_MAX) return no('이번 달에는 충분히 했습니다.');
  if (s.used + a.slots > s.capacity) return no(a.slots > 1 ? `활동 칸이 ${a.slots}칸 필요합니다.` : '이번 달 활동 칸을 다 썼습니다.');
  const cost = costOf(s, a, who); if (cost > Math.max(0, s.cash)) return { ...no('돈이 모자랍니다.'), cost };
  return { ok: true, cost };
}
// 아직 보지 않은 장면이 있으면 장면을, 없으면 null(짧은 글로 지나간다).
export function sceneFor(s, id, lv, who = null) {
  const b = init(s), age = ageOfHobby(s), l = SCENES.filter((d) => d.hob === id && d.lv === lv && d.g === (who ? 'w' : 'a') && d.y.includes(age) && !(b.seen[d.id] != null && mon(s) - b.seen[d.id] < REPLAY));
  const d = l[Math.floor(roll(s, `hob${id}${lv}`) * l.length)]; if (!d) return null;
  return { ...d, bg: bgOf(s, hobbyOf(id).acts[lv - 1]), title: say(d.title, who), text: say(d.text, who), choices: d.c.map((c) => say(c[0], who)) };
}
const KEY = { '-1': 'bad', 0: 'flat', 1: 'ok', 2: 'good' };
export function doHobby(s, id, lv, who = null, sceneId = null, i = 0, play = null) {
  const can = canDo(s, id, lv, who); if (!can.ok) return can;
  const H = hobbyOf(id), a = H.acts[lv - 1], d = sceneId ? SCENES.find((q) => q.id === sceneId && q.hob === id && q.lv === lv) : null, c = d?.c[i]; if (sceneId && !c) return no('없는 선택입니다.');
  const b = init(s), x = start(s, id), before = levelOf(s, id), now = mon(s), again = x.at === now;
  s.used += a.slots; s.cash -= can.cost; x.m = again ? x.m + 1 : 1; x.at = now; x.n += 1;
  const pts = play && GAMES[id] ? Math.max(0, Math.min(100, Number(play.score) || 0)) : null; // 못해도 평소보다 덜 늘지는 않는다
  const v = pts != null ? (pts >= 80 ? 2 : 1) : c ? (who ? judge(who, c) : c[2]) : 1;
  addExp(s, x, (pts != null ? 1 + pts / 400 : [0.7, 0.85, 1, 1.2][v + 1]) * (again ? 0.6 : 1) * (lv < before ? 0.7 : 1) * (geared(s, id) ? 1.2 : 1) * (['e', 'm'].includes(x.from) && ageOfHobby(s) === 'a' ? 1.15 : 1));
  raise(s, H.stat, 0.2 + 0.3 * a.slots); addStress(s, -(2 + a.slots * 2 + Math.max(0, v)));
  if (who) { const first = b.met[who] !== now, n = first ? 1 + Math.max(0, v) : 0.5; b.met[who] = now; if (s.partner?.id === who) warm(s, who, n); else bumpSmall(s, who, n); }
  const vs = pts != null ? versus(s, id, lv, who, play.value) : null; let record = false;
  if (pts != null && play.value > 0) { const old = recOf(s, id, lv); record = old == null || (GAMES[id].low ? play.value < old : play.value > old); if (record) (x.rec ??= {})[lv] = { v: play.value, at: now }; }
  const line = pts != null ? PLAYED[id][pts >= 80 ? 2 : pts >= 40 ? 1 : 0] : c ? say(c[1], who) : a.lines[Math.floor(roll(s, `hl${id}${lv}${x.n}`) * a.lines.length)];
  if (c) { b.seen[d.id] = now; b.memo.push({ at: now, id, lv, title: say(d.title, who), line, who }); if (b.memo.length > 40) b.memo.shift(); }
  let prize = 0;
  if (lv >= 4 && v >= 1 && (x.prize == null || now - x.prize >= PRIZE_GAP) && roll(s, `hp${id}${x.n}`) < (pts != null ? 0.1 + pts / 250 : v > 1 ? 0.35 : 0.2)) {
    prize = Math.round((lv === 4 ? 100000 + 200000 * roll(s, `hq${id}`) : 300000 + 700000 * roll(s, `hq${id}`)) * (ageOfHobby(s) === 'a' ? 1 : 0.5) / 10000) * 10000; x.prize = now; s.cash += prize;
  }
  const up = x.lv > before && before > 0 ? x.lv : 0; if (x.lv >= 5) s.flags[`취미고수:${id}`] = true;
  if (up) (s.log ??= []).push(`${H.name} ${up}레벨(${LEVELS[up - 1]})이 되었다.`);
  return { ok: true, result: pts != null && pts < 40 ? 'flat' : KEY[v], text: line, detail: play?.detail ?? null, vs, record, game: pts != null, tip: learn(s, id), title: d ? say(d.title, who) : a.label, bg: bgOf(s, a), who, cost: can.cost, prize, pay: H.pay, up, opened: up ? H.acts[up - 1].label : null };
}
// 첫 장비. 중학생부터 산다. 가게에서 같은 물건을 사도 장비로 친다.
export function canGear(s, id) {
  const H = hobbyOf(id); if (!H) return no('없는 취미입니다.'); if (geared(s, id)) return no('이미 장비가 있습니다.');
  if (ageOfHobby(s) === 'e') return no('중학생이 되면 살 수 있습니다.'); if (busy(s) || s.ended) return no('지금은 살 수 없습니다.');
  return H.gear[1] > Math.max(0, s.cash) ? no('돈이 모자랍니다.') : { ok: true, cost: H.gear[1] };
}
export function buyGear(s, id) { const c = canGear(s, id); if (!c.ok) return c; s.cash -= c.cost; start(s, id).gear = true; return { ok: true, text: `${hobbyOf(id).gear[0]}. 이제 내 것이 있다.` }; }
// 동호회: 어른이 되고 3레벨부터. 석 달에 한 번 새 사람을 만난다.
export function canClub(s, id) {
  if (ageOfHobby(s) !== 'a') return no('대학생이나 사회인이 되면 열립니다.'); if (levelOf(s, id) < 3) return no('3레벨에 열립니다.');
  if (busy(s)) return no('복무 중에는 갈 수 없습니다.'); if (plague(s)) return no('모임이 멈췄습니다.');
  const last = s.hobbies.club; if (last != null && mon(s) - last < CLUB_GAP) return no('다음 모임은 아직입니다.');
  return canNetwork(s);
}
export function goClub(s, id) {
  const c = canClub(s, id); if (!c.ok) return c; const r = meetByNetwork(s); if (!r.ok) return r;
  init(s).club = mon(s); addExp(s, of(s, id), 0.5); return { ...r, text: `${hobbyOf(id).name} 동호회 모임에 나갔다. ${r.person ? r.text : '새 얼굴은 없었지만 이야기가 길어졌다.'}` };
}
export function monthly(s) {
  for (const [id, x] of Object.entries(s.hobbies?.list ?? {})) {
    const lv = levelOf(s, id), H = hobbyOf(id); if (!H) continue;
    if (lv > x.lv) (s.log ??= []).push(`${H.name}: 이제 '${H.acts[lv - 1].label}'도 할 수 있다.`);
    x.lv = lv; if (lv >= 5) s.flags[`취미고수:${id}`] = true;
  }
}
// 화면에 보일 것
export function view(s, id) {
  const H = hobbyOf(id), x = of(s, id), lv = levelOf(s, id), cap = capOf(s), next = TH[lv], full = lv >= 5;
  const pct = full ? 100 : !x ? 0 : Math.round(Math.min(1, (x.exp - TH[lv - 1]) / (next - TH[lv - 1])) * 100);
  return { ...H, lv, word: lv ? LEVELS[lv - 1] : '아직 안 해 봄', pct, waiting: !full && lv === cap && !!x && x.exp >= next ? `${WAIT[AGES[cap - 2]]}이 되면 다음 활동이 열린다.` : null, n: x?.n ?? 0, geared: geared(s, id), full };
}
export const memoOf = (s, id) => [...(s.hobbies?.memo ?? [])].filter((m) => m.id === id).reverse().map((m) => ({ ...m, year: Math.floor(m.at / 12), month: (m.at % 12) + 1, whoName: m.who ? nameOf(m.who) : '혼자' }));
