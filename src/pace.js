// 이야기 배분. 대학과 어른이 된 뒤에는 정해진 달의 이야기가 드물어서, 모아 둔 이야기(pool)에서 달마다 한두 개를 골라 준다.
// 이벤트 칸: pool 갈래 이름(여럿이면 배열), w 무게(기본 1), every 되풀이 간격(달, 없으면 한 번), months 나올 달,
//           arc [이어지는 이야기 이름, 순서], gap 앞 순서 뒤 쉬는 달(기본 3), per 'job'이면 직장을 옮길 때마다 새로 센다.
import { stageOf } from './rules.js';
import { inArmy } from './school.js';
import { poolEvents, poolAll, eventById } from './events.js';
import { roll, mon } from './tokens.js';

export function init(s) { const p = (s.pace ??= {}); p.last ??= {}; p.arc ??= {}; p.quiet ??= 0; return p; }
// 지금 살고 있는 갈래. 화면 이름과 활동 목록도 이것을 본다.
export function laneOf(s) {
  if (inArmy(s) && !s.job?.now?.service) return '군대';
  if (stageOf(s) === '대학') return '대학';
  if (stageOf(s) !== '사회인') return stageOf(s);
  if (s.job?.now) return '직장';
  if (s.grad?.on) return '대학원';
  if (s.free?.on) return '프리랜서';
  if (s.company) return '창업';
  return '구직';
}
export function lanesOf(s) {
  const lane = laneOf(s);
  if (lane === '군대') return [['군대', 1]];
  if (lane === '대학') return [[s.school?.대학 ?? '대학', 3], ['대학', 2]];
  if (stageOf(s) !== '사회인') return [];
  return [[lane, 3], ['일상', 2]];
}
const PER_JOB = 36;
const seqOf = (s, e) => (e.per === 'job' ? `#${s.job?.seq ?? 0}` : '');
const arcKey = (s, e) => `${e.arc[0]}${seqOf(s, e)}`;
// 학교를 떠나기까지 남은 달. 남자는 입대가 먼저 온다. 대학이 아니면 null.
export function schoolLeft(s) {
  if (stageOf(s) !== '대학' || inArmy(s)) return null;
  const u = s.school?.대학, now = mon(s), grad = s.graduateYear * 12 + (u === 'NIT' ? 5 : 1);
  if (s.sex !== '남' || s.flags.군입대) return grad - now;
  return Math.min(grad, u === '신라전문대' ? 2009 * 12 + 2 : u === 'NIT' ? 2010 * 12 + 5 : 2010 * 12 + 2) - now;
}
const arcLen = new Map(); // 이어지는 이야기마다 다 보는 데 드는 달
const spanOf = (lane, name) => { const k = `${lane}/${name}`; if (!arcLen.has(k)) { const gaps = {}; for (const e of poolAll(lane)) if (e.arc?.[0] === name && e.arc[1] > 1) gaps[e.arc[1]] = Math.min(gaps[e.arc[1]] ?? 99, e.gap ?? 3); arcLen.set(k, Object.values(gaps).reduce((a, b) => a + b, 0)); } return arcLen.get(k); };
export function candidates(s, lane) {
  const p = init(s), now = mon(s), left = ['일상', '군대', '연애', '소비', '사람'].includes(lane) ? null : schoolLeft(s);
  return poolEvents(s, lane).filter((e) => {
    if (s.queue.includes(e.id)) return false;
    if (e.months && !e.months.includes(s.month)) return false;
    const last = p.last[e.id + seqOf(s, e)];
    if (last != null && (!e.every || now - last < e.every)) return false;
    if (e.per === 'job' && now - (p.last[e.id] ?? -99) < (e.arc?.[1] > 1 ? 24 : PER_JOB)) return false; // 회사를 옮겨도 같은 이야기는 세 해 안에 다시 시작하지 않는다
    if (e.arc) {
      const a = p.arc[arcKey(s, e)], step = a?.step ?? 0;
      if (step !== e.arc[1] - 1) return false;
      if (step === 0 && left != null && left <= spanOf(lane, e.arc[0])) return false; // 끝까지 볼 달이 모자라면 시작하지 않는다
      if (step > 0 && now - a.at < (e.gap ?? 3)) return false;
    }
    return true;
  });
}
function pickOne(s, tag) {
  const lanes = lanesOf(s).map(([lane, w]) => [candidates(s, lane), w]).filter(([l]) => l.length);
  if (!lanes.length) return null;
  let r = roll(s, `lane${tag}`) * lanes.reduce((a, [, w]) => a + w, 0), list = lanes[0][0];
  for (const [l, w] of lanes) { list = l; r -= w; if (r <= 0) break; }
  // 이미 시작한 이어지는 이야기가 먼저 나온다. 한 번 나온 적 있는 이야기는 뒤로 밀린다.
  // 곧 끝나는 시대의 이야기는 앞으로 당긴다.
  const left = schoolLeft(s), now = s.year * 100 + s.month, soon = (e) => (e.when?.to ? e.when.to - now < 100 : e.when?.year === s.year);
  const p = init(s), weight = (e) => (e.w ?? 1) * (e.arc && e.arc[1] > 1 ? (left != null && left <= 14 ? 9 : 3) : 1) * (soon(e) ? 2.5 : 1) * (p.last[e.id + seqOf(s, e)] != null ? (s.year > 2026 ? 0.05 : 0.3) : 1);
  let x = roll(s, `pick${tag}`) * list.reduce((a, e) => a + weight(e), 0);
  for (const e of list) { x -= weight(e); if (x <= 0) return e; }
  return list[list.length - 1];
}
// 뽑아 놓고 보지 못한 이야기의 기록을 되돌린다. 이어지는 이야기는 한 편을 건너뛰지 않는다.
function undraw(s, e) {
  const p = init(s); delete p.last[e.id + seqOf(s, e)]; if (e.per === 'job') delete p.last[e.id];
  if (e.arc) { if (e.arc[1] > 1) p.arc[arcKey(s, e)] = { step: e.arc[1] - 1, at: mon(s) }; else delete p.arc[arcKey(s, e)]; }
}
// 길을 떠날 때 부른다. ids: 뽑기가 아니라 엔진이 넣은 장면 가운데 함께 치울 것
export function dropStories(s, lane, ids = []) {
  s.queue = s.queue.filter((id) => {
    if (ids.includes(id)) return false;
    const e = eventById(id); if (![e?.pool].flat().includes(lane)) return true;
    undraw(s, e); return false;
  });
}
// 조건이 맞는 미룬 이야기를 치운다(처지가 바뀌어 더는 맞지 않을 때).
export function dropWhere(s, test) { s.queue = s.queue.filter((id) => { const e = eventById(id); if (!e?.pool || !test(e)) return true; undraw(s, e); return false; }); }
// 일과 따로 도는 생활: 연애와 소비, 친구. 일 이야기가 하나 나온 달에도 따로 뽑는다.
function drawLife(s) {
  if (inArmy(s) || s.queue.filter((id) => eventById(id)?.choices?.length).length >= 3) return null;
  if (roll(s, 'life') >= (s.partner ? 0.68 : 0.6)) return null;
  const lanes = [['연애', s.partner ? 3 : 2.5], ['소비', 1.6], ['사람', 1.8]].map(([l, w]) => [candidates(s, l), w]).filter(([l]) => l.length); if (!lanes.length) return null;
  let r = roll(s, 'lifeLane') * lanes.reduce((a, [, w]) => a + w, 0), list = lanes[0][0]; for (const [l, w] of lanes) { list = l; r -= w; if (r <= 0) break; }
  const p = init(s), weight = (e) => (e.w ?? 1) * (e.months ? 3 : 1) * (e.arc && e.arc[1] > 1 ? 3 : 1) * (p.last[e.id] != null ? (s.year > 2026 ? 0.05 : 0.3) : 1);
  let x = roll(s, 'lifePick') * list.reduce((a, e) => a + weight(e), 0); for (const e of list) { x -= weight(e); if (x <= 0) return e; } return list.at(-1);
}
// 회사를 접고 새로 차리면 앞 회사에서 이어지던 이야기는 거기서 끝난다.
function freshBiz(s, p) {
  const b = s.company; if (!b) return; const key = `${b.name}#${b.founded.year}.${b.founded.month}`;
  if (p.biz && p.biz !== key) {
    for (const e of poolAll('창업')) if (e.arc) { delete p.arc[e.arc[0]]; delete p.last[e.id]; delete s.tok?.[e.id]; }
    for (const k of Object.keys(s.flags)) if (k.startsWith('bz_')) delete s.flags[k];
  }
  p.biz = key;
}
// 사는 곳이 바뀌는 장면. 이 장면을 보기 전에는 아직 앞 생활에 있으므로 그달에는 이야기를 뽑지 않는다.
const moves = (id) => [eventById(id)?.effect?.set].flat().some((f) => ['군입대', '전역', '편입생'].includes(f));
// 달마다 core가 정해진 이야기를 넣은 뒤에 부른다. 새로 넣은 id 목록을 돌려준다.
export function draw(s) {
  const st = stageOf(s);
  if (s.ended || s.quiet || !['대학', '사회인'].includes(st)) return []; // quiet: 한 계절씩 보낼 때 건너뛰는 달. 가벼운 이야기는 뽑지 않는다
  const p = init(s); freshBiz(s, p); if (s.queue.some(moves)) return [];
  const had = s.queue.filter((id) => eventById(id)?.choices?.length).length;
  let want = had >= 2 ? 0 : had === 1 ? (roll(s, 'more') < 0.3 ? 1 : 0) : p.quiet > 0 || roll(s, 'draw') < (st === '대학' ? 0.95 : 0.85) ? 1 : 0;
  if (want && st === '대학' && roll(s, 'twice') < 0.4) want += 1;
  const out = [];
  for (let i = 0; i < want; i++) {
    const e = pickOne(s, i); if (!e) break;
    p.last[e.id + seqOf(s, e)] = mon(s); if (e.per === 'job') p.last[e.id] = mon(s);
    if (e.arc) p.arc[arcKey(s, e)] = { step: e.arc[1], at: mon(s) };
    s.queue.push(e.id); out.push(e.id);
  }
  const life = drawLife(s);
  if (life) { p.last[life.id] = mon(s); if (life.arc) p.arc[arcKey(s, life)] = { step: life.arc[1], at: mon(s) }; s.queue.push(life.id); out.push(life.id); }
  p.quiet = had + out.length ? 0 : p.quiet + 1;
  return out;
}
