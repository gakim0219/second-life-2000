// 프리랜서: 달마다 들어오는 의뢰를 골라 맡고, 마감 안에 끝내고, 입금을 기다린다. 순수 함수, DOM 없음. 설계: design/19.
import { stageOf, tierOf, raise, addStress } from './rules.js';
import { inArmy } from './school.js';
import { onMonth as coreOnMonth } from './core.js';
import { addActions } from './activities.js';
import * as invest from './invest.js';
import { majorOf, employed, init as jobInit, gradMonth, cancelNext, endFree, handOver, clearGigs } from './job.js';
import { GIGS, CLIENTS } from '../data/gigs.js';
import { onTokens, onCond, onEffect, inRange, roll, mon } from './tokens.js';

const 만 = 10000;
const no = (why) => ({ ok: false, why });
const clamp = (v, a = 0, b = 100) => Math.min(b, Math.max(a, v));
export const MAX_JOBS = 3, TAX = 0.033, REST = 3; // REST: 접은 뒤 다시 시작할 수 있을 때까지의 달
export const FIELDS = Object.keys(GIGS); // 글, 디자인, 개발, 영상, 요리, 미용, 옷, 강의
const BY_MAJOR = { 조리: '요리', 미용: '미용', 패션: '옷', 경영: '글', 컴퓨터: '개발', 방송: '영상', 체육: '강의', 디자인: '디자인' };
export function init(s) {
  const f = (s.free ??= {});
  f.on ??= false; f.field ??= null; f.rep ??= 10; f.jobs ??= []; f.offers ??= []; f.owed ??= []; f.regular ??= {}; f.done ??= 0; f.late ??= 0; f.earned ??= 0; f.n ??= 0;
  return f;
}
const pay = (s, label, amount) => { if (invest.isLoaded()) invest.addMoney(s, label, amount, 'freelance'); else s.cash += Math.round(amount); };
const queue = (s, id, card) => { jobInit(s).card[id] = card ?? {}; if (!s.queue.includes(id)) s.queue.push(id); };
export const REP = [[0, '막 시작한 사람'], [25, '소개로 일이 오는 사람'], [50, '이름을 아는 사람이 있는 사람'], [75, '일을 골라 받는 사람'], [92, '업계가 아는 이름']];
export const repWord = (v) => REP.findLast(([m]) => v >= m)[1];

export function canStart(s) {
  init(s);
  if (s.ended) return no('이야기가 끝났습니다.');
  if (inArmy(s)) return no('복무 중에는 할 수 없습니다.');
  if (stageOf(s) !== '사회인') return no('학교를 마친 뒤에 시작할 수 있습니다.');
  if (employed(s)) return no('회사를 그만둔 뒤에 시작할 수 있습니다.');
  if (s.grad?.on) return no('대학원을 마친 뒤에 시작할 수 있습니다.');
  if (s.company) return no('내 회사를 운영하는 동안에는 할 수 없습니다.');
  if (s.free.on) return no('이미 하고 있습니다.');
  if (s.free.closed != null && mon(s) - s.free.closed < REST) return no(`접은 지 ${REST}달이 지나야 다시 시작할 수 있습니다.`);
  return { ok: true };
}
export function start(s, field = null) {
  const c = canStart(s); if (!c.ok) return c;
  const f = init(s); f.on = true; f.since = mon(s); f.field = FIELDS.includes(field) ? field : f.field ?? BY_MAJOR[majorOf(s)] ?? (tierOf(s.stats.매력) > tierOf(s.stats.지능) ? '디자인' : '글');
  // 회사에서 하던 일은 평판으로 이어진다.
  if (s.job?.exp >= 24) f.rep = Math.max(f.rep, Math.min(45, 10 + s.job.exp / 6));
  s.flags['진로:프리랜서'] = true; s.flags.프리랜서시작 = true; offers(s);
  if (!f.begun) queue(s, 'fr_start', { field: f.field }); f.begun = true; // 첫 명함은 한 번만 찍는다
  return { ok: true, text: `${f.field} 일을 받기로 했다. 책상 앞에 달력을 붙이고 첫 칸을 비워 두었다.` };
}
export function stop(s) { const f = init(s); if (!f.on) return no('지금은 하고 있지 않습니다.'); if (f.jobs.length) return no('맡은 일을 끝낸 뒤에 접을 수 있습니다.'); if (f.since === mon(s)) return no('이번 달에 막 시작했습니다.'); endFree(s); f.closed = mon(s); return { ok: true, text: '거래처마다 짧은 인사를 남겼다. 달력에는 이제 아무 표시도 없다.' }; }
export const fieldStat = (field) => GIGS[field]?.stat ?? '지능';

// ───────── 의뢰 ─────────
// 달마다 두세 장. 평판이 높으면 큰 일이 섞이고, 단골은 이름을 부르며 다시 온다.
function offers(s) {
  const f = s.free, g = GIGS[f.field], n = 2 + (f.rep >= 50 ? 1 : 0) + (roll(s, 'gn') < 0.35 ? 1 : 0); f.offers = [];
  for (let i = 0; i < n; i++) {
    const open = g.list.filter((x) => (x.rep ?? 0) <= f.rep && (!x.from || s.year >= x.from) && !f.offers.some((o) => o.gig === x.id)); if (!open.length) break;
    const x = open[Math.floor(roll(s, `gig${i}`) * open.length)], known = Object.keys(f.regular).filter((c) => f.regular[c] >= 2);
    const client = known.length && roll(s, `kn${i}`) < 0.4 ? known[Math.floor(roll(s, `kc${i}`) * known.length)] : CLIENTS[Math.floor(roll(s, `cl${i}`) * CLIENTS.length)];
    const rush = roll(s, `ru${i}`) < 0.22, months = Math.max(1, x.months - (rush ? 1 : 0));
    const money = x.pay * 만 * (0.42 + f.rep / 200) * (rush ? 1.35 : 1) * 1.025 ** (s.year - 2012) * (f.regular[client] >= 2 ? 1.1 : 1);
    f.n += 1;
    f.offers.push({ id: f.n, gig: x.id, label: x.label, client, need: x.need, pay: Math.round(money / 만) * 만, months, rush, regular: (f.regular[client] ?? 0) >= 2 });
  }
}
export function take(s, id) {
  const f = init(s), o = f.offers.find((x) => x.id === id); if (!o) return no('이미 지난 의뢰입니다.');
  if (f.jobs.length >= MAX_JOBS) return no('한 번에 세 가지까지 맡을 수 있습니다.');
  f.offers = f.offers.filter((x) => x !== o); f.jobs.push({ ...o, did: 0, due: mon(s) + o.months - 1, good: 0 });
  return { ok: true, text: `${o.client}의 ${o.label}, 하겠다고 답했다. 마감은 ${o.months === 1 ? '이번 달 말' : `${((mon(s) + o.months - 1) % 12) + 1}월 말`}이다.` };
}
export function haggle(s, id) { // 단가를 다시 묻는다. 의뢰마다 한 번.
  const f = init(s), o = f.offers.find((x) => x.id === id); if (!o) return no('이미 지난 의뢰입니다.'); if (o.asked) return no('이 의뢰는 이미 값을 물었습니다.');
  o.asked = true; const p = 0.3 + f.rep / 160 + tierOf(s.stats.매력) * 0.05 + (o.regular ? 0.1 : 0);
  if (roll(s, `hg${o.gig}${o.client}`) < p) { o.pay = Math.round((o.pay * 1.2) / 만) * 만; return { ok: true, text: '견적서를 다시 보냈다. 잠시 뒤 그 값으로 하자는 답이 왔다.' }; }
  if (roll(s, `hx${o.gig}${o.client}`) < 0.3) { f.offers = f.offers.filter((x) => x !== o); return { ok: true, lost: true, text: '값을 올려 불렀더니 답장이 끊겼다. 다른 사람에게 갔다는 말을 나중에 들었다.' }; }
  return { ok: true, text: '예산이 정해져 있다는 답이 왔다. 처음 값 그대로 남아 있다.' };
}
const urgent = (f) => [...f.jobs].filter((j) => j.did < j.need).sort((a, b) => a.due - b.due)[0] ?? null;
const on = (s) => stageOf(s) === '사회인' && !!s.free?.on && !inArmy(s);
const LOCK = no;
export const FREE_ACTIONS = [
  { id: 'fr_work', gives: ['의뢰 진행'], group: '학교', label: '맡은 의뢰 하기', stress: 3, kind: 'job', at: 'desk', show: on, req: (s) => (urgent(s.free) ? null : LOCK('맡은 의뢰가 없습니다. 작업실에서 의뢰를 고릅니다.')),
    run: (s) => { const f = s.free, j = urgent(f), g = GIGS[f.field]; j.did += 1; raise(s, g.stat, 1.4); return j.did >= j.need ? g.doneText : g.stepText; } },
  { id: 'fr_polish', gives: ['마무리'], group: '학교', label: '한 번 더 다듬기', stress: 2, kind: 'job', at: 'desk', show: on, req: (s) => (s.free.jobs.some((j) => j.did >= j.need && j.good < 2) ? null : LOCK('끝낸 일이 있어야 다듬을 수 있습니다.')),
    run: (s) => { const f = s.free, j = f.jobs.find((x) => x.did >= x.need && x.good < 2); j.good += 1; raise(s, GIGS[f.field].stat, 1); return '보내기 전에 처음부터 다시 보았다. 아무도 모를 자리를 두 군데 고쳤다.'; } },
  { id: 'fr_meet', gives: ['평판'], group: '학교', label: '거래처 만나기', stress: 2, cost: 30000, kind: 'job', at: 'meeting', show: on, req: (s) => (s.free.met >= 2 ? LOCK('이번 달에는 충분히 만났습니다.') : null),
    run: (s) => { const f = s.free; f.met = (f.met ?? 0) + 1; raise(s, '인맥', 1.4); f.rep = clamp(f.rep + 0.3); return '커피를 마시며 다음 분기에 필요한 일을 들었다. 명함 뒤에 날짜를 적어 왔다.'; } },
  { id: 'fr_folio', gives: ['평판'], group: '학교', label: '작업물 정리해 올리기', stress: 1, kind: 'job', at: 'desk', show: on, req: (s) => (s.free.folio >= 1 ? LOCK('이번 달에는 이미 올렸습니다.') : null),
    run: (s) => { const f = s.free; f.folio = 1; raise(s, '매력', 1.2); f.rep = clamp(f.rep + 0.2 + Math.min(0.3, f.done / 60)); return '지난 작업을 골라 사진과 짧은 설명을 붙였다. 제일 마음에 드는 것을 맨 위에 두었다.'; } },
  { id: 'fr_call', group: '학교', label: '밀린 돈 달라고 전화하기', stress: 3, kind: 'job', at: 'meeting', show: (s) => on(s) && s.free.owed.some((o) => o.stuck), run: (s) => { const f = s.free, o = f.owed.find((x) => x.stuck); raise(s, '매력', 0.8); if (roll(s, `cal${o.id}${s.used}`) < 0.55 + tierOf(s.stats.매력) * 0.06) { o.stuck = false; o.at = mon(s) + 1; return `${o.client}에서 다음 달 안에 넣겠다고 했다. 통화 시간을 메모해 두었다.`; } return '담당자가 자리를 비웠다고 했다. 언제 돌아오는지는 아무도 모른다고 했다.'; } },
];
// ───────── 달 넘김 ─────────
export const freeSlots = () => 0; // 출근이 없다. 대신 의뢰가 칸을 먹는다.
export function onMonth(s) {
  const f = init(s); if (s.ended) return s;
  // 받을 돈은 일을 접은 뒤에도 들어온다. 3.3%를 떼고 들어온다.
  for (const o of [...f.owed]) if (!o.stuck && o.at <= mon(s)) { f.owed = f.owed.filter((x) => x !== o); const net = Math.round(o.pay * (1 - TAX)); pay(s, `${o.client} 작업비`, net); f.earned += net; }
  // 밀린 지 한 해가 지난 돈은 법원의 지급 명령으로 받는다. 일을 접었어도 마찬가지다.
  for (const o of f.owed) if (o.stuck && mon(s) - (o.from ?? o.at - 99) >= 12) { o.stuck = false; o.at = mon(s) + 1; s.log.push(`${o.client}에서 밀린 작업비를 법원의 지급 명령으로 받게 됐습니다.`); }
  if (s.month === 5 && f.lastYear > 0) { pay(s, '종합소득세 환급', Math.round((f.lastYear * 0.012) / 1000) * 1000); s.log.push('5월 종합소득세를 신고하고 더 낸 세금을 돌려받았습니다.'); }
  if (s.month === 1) { f.lastYear = f.earned; f.earned = 0; }
  if (inArmy(s)) { clearGigs(s, '입대하면서 의뢰인에게 돌려주었습니다.'); return s; }
  if (f.want && stageOf(s) === '사회인' && mon(s) >= gradMonth(s)) { delete f.want; start(s); return s; }
  if (!on(s)) return s;
  for (const j of [...f.jobs]) {
    if (j.did >= j.need) { // 끝낸 일을 넘긴다
      handOver(s, j);
    } else if (j.due < mon(s)) { // 마감을 넘겼다. 한 달은 기다려 준다.
      if (j.over) { f.jobs = f.jobs.filter((x) => x !== j); f.rep = clamp(f.rep - 6); f.late += 1; f.regular[j.client] = 0; queue(s, 'fr_lost', { client: j.client, label: j.label }); } else { j.over = true; f.rep = clamp(f.rep - 2); j.pay = Math.round((j.pay * 0.85) / 만) * 만; addStress(s, 4); s.log.push(`${j.client}의 ${j.label} 마감을 넘겼습니다. 작업비가 깎였습니다.`); }
    }
  }
  f.rep = clamp(f.rep - (f.jobs.length || f.owed.length ? 0.3 : 1)); f.met = 0; f.folio = 0; offers(s);
  return s;
}
export function todos(s) {
  const f = s.free, out = []; if (!on(s)) return out;
  for (const j of f.jobs) out.push({ tag: '마감', title: `${j.client} ${j.label}`, sub: `${j.did}/${j.need}`, done: j.did >= j.need, hot: j.did < j.need && j.due <= mon(s), warn: j.did < j.need && j.due <= mon(s) ? (j.over ? `${j.client} ${j.label} 마감이 이미 지났습니다. 이번 달에도 못 끝내면 일이 취소되고 평판이 떨어집니다.` : `${j.client} ${j.label} 마감이 이번 달입니다. 넘기면 작업비가 깎입니다.`) : null });
  if (!f.jobs.length && f.offers.length) out.push({ tag: '의뢰', title: `새 의뢰 ${f.offers.length}건 보기`, sub: '작업실' });
  return out;
}
export function install() {
  addActions(FREE_ACTIONS);
  onTokens('free', (s) => { const f = s.free; if (!f?.field) return null; const c = urgent(f)?.client ?? Object.entries(f.regular).sort((a, b) => b[1] - a[1])[0]?.[0]; return { kind: { name: `${f.field} 일` }, client: c ? { name: c } : null }; });
  // when.free: { rep, done, months, jobs, field: [...], owed: true }
  onCond('free', (s, c) => {
    const f = s.free; if (!f?.on) return false; if (c.field && !c.field.includes(f.field)) return false; if (c.owed && !f.owed.some((o) => o.stuck)) return false;
    const val = { rep: f.rep, done: f.done, months: mon(s) - f.since, jobs: f.jobs.length };
    for (const k of Object.keys(val)) if (c[k] != null && !inRange(val[k], c[k])) { const min = Array.isArray(c[k]) ? c[k][0] : c[k]; return k === 'rep' && val.rep < min ? `평판 ${min} 필요 · 지금 ${Math.floor(val.rep)}` : false; }
    return true;
  });
  // effect.free: { rep, pay: 만 원(바로 들어온다), start:true(졸업하면 시작), field, stop:true, unstick:true }
  onEffect('free', (s, x) => {
    const f = init(s); if (x.rep) f.rep = clamp(f.rep + x.rep); if (x.pay) pay(s, '작업비', x.pay * 만 * (1 - TAX)); if (x.field) f.field = x.field; if (x.unstick) for (const o of f.owed) if (o.stuck) { o.stuck = false; o.at = mon(s) + 1; }
    if (x.start) { if (stageOf(s) === '사회인') start(s, x.field); else { f.want = true; if (s.job?.next) cancelNext(s); } } if (x.stop) { endFree(s); f.closed = mon(s); }
  });
  coreOnMonth(onMonth);
}
