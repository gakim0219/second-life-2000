// 대학원: 석사 2년, 박사 4년. 논문을 쌓고 심사를 받는다. 순수 함수, DOM 없음. 설계: design/19.
import { endYear } from './future.js';
import { stageOf, tierOf, raise } from './rules.js';
import { inArmy } from './school.js';
import { onMonth as coreOnMonth } from './core.js';
import { addActions } from './activities.js';
import * as invest from './invest.js';
import { pickPerson, AGE, mateOf, gradMonth, init as jobInit, employed, cancelNext as cancelJob, endFree } from './job.js';
import { dropStories } from './pace.js';
import { onTokens, onCond, onEffect, inRange, roll, mon } from './tokens.js';

const 만 = 10000;
const no = (why) => ({ ok: false, why });
const LOCK = no;
const clamp = (v, a = 0, b = 100) => Math.min(b, Math.max(a, v));
export const DEGREE = {
  석사: { months: 24, need: 100, papers: 0, stipend: 70 * 만, tuition: 380 * 만, slots: 3 },
  박사: { months: 48, need: 100, papers: 2, stipend: 130 * 만, tuition: 420 * 만, slots: 4 },
};
export function init(s) {
  const g = (s.grad ??= {});
  g.on ??= false; g.degrees ??= []; g.papers ??= 0; g.next ??= null; g.thesis ??= 0; g.paper ??= 0; g.trust ??= 40; g.lab ??= 40; g.team ??= {}; g.late ??= 0;
  return g;
}
const pay = (s, label, amount, key = null) => { if (invest.isLoaded()) invest.addMoney(s, label, amount, key); else s.cash += Math.round(amount); };
const queue = (s, id, card) => { jobInit(s).card[id] = card ?? {}; if (!s.queue.includes(id)) s.queue.push(id); };

// ───────── 들어가기 ─────────
export function canEnter(s, deg) {
  const g = init(s);
  if (s.ended) return no('이야기가 끝났습니다.');
  if (inArmy(s)) return no('복무 중에는 갈 수 없습니다.');
  if (g.on) return no('이미 다니고 있습니다.');
  if (g.next) return no('이미 합격했습니다.');
  if (g.degrees.includes(deg)) return no('이미 받은 학위입니다.');
  if (s.stats.지능 < 101) return no(`지능 101 필요 · 지금 ${Math.floor(s.stats.지능)}`);
  if (deg === '박사' && !g.degrees.includes('석사')) return no('석사 학위가 있어야 합니다.');
  if (!s.school?.대학 || s.school.대학 === '신라전문대' || s.flags.고졸취업) return no('4년제 졸업장이 있어야 합니다.');
  if (s.job?.now?.lock > mon(s)) return no('산업기능요원으로 일하는 동안에는 갈 수 없습니다.');
  if (s.company) return no('내 회사를 운영하는 동안에는 갈 수 없습니다.');
  return { ok: true };
}
const nextMarch = (m) => { const y = Math.floor(m / 12), x = m % 12; return x < 2 ? y * 12 + 2 : (y + 1) * 12 + 2; };
export function enter(s, deg = '석사') {
  const c = canEnter(s, deg); if (!c.ok) return c;
  const g = init(s), at = stageOf(s) === '사회인' ? nextMarch(mon(s)) : Math.max(mon(s) + 1, gradMonth(s));
  if (at > endYear(s) * 12 + 11) return no(`다음 입학은 ${endYear(s) + 1}년 3월입니다. 그 전에 이야기가 한 번 끝납니다.`);
  g.next = { deg, at }; if (s.job?.next) cancelJob(s); if (s.free) delete s.free.want;
  return { ok: true, at, text: `${deg} 과정 합격 통지를 받았다. ${Math.floor(at / 12)}년 ${(at % 12) + 1}월부터 연구실로 나간다.` };
}
export function cancelNext(s) { const g = init(s); if (!g.next) return no('정해 둔 대학원이 없습니다.'); g.next = null; return { ok: true, text: '입학 포기 확인서를 보냈다. 통지서는 버리지 않고 책 사이에 끼워 두었다.' }; }
// 등록금. 지도교수의 믿음이 두터우면 연구 장학금으로 절반만 낸다.
function tuition(s) {
  const g = s.grad, half = g.trust >= 60, bill = Math.round(DEGREE[g.deg].tuition * (half ? 0.5 : 1));
  const short = s.cash < bill;
  pay(s, '대학원 등록금', -Math.min(Math.max(0, s.cash), bill)); s.log.push(short ? '대학원 등록금이 모자랐습니다. 나머지는 부모님이 보태 주셨습니다.' : half ? '연구 장학금으로 대학원 등록금이 절반만 나왔습니다.' : '대학원 등록금을 냈습니다.');
}
function begin(s) {
  const g = init(s), deg = g.next.deg; g.next = null;
  g.on = true; g.deg = deg; g.since = mon(s); g.thesis = 0; g.paper = 0; g.late = 0; g.did = 0; g.talk = 0;
  if (!g.team.prof) {
    const skip = new Set(Object.keys(jobInit(s).used)), take = (grades, tag, age) => { const id = pickPerson(s, '연구개발', grades, tag, skip, age); if (id) { skip.add(id); s.job.used[id] = true; } return id; };
    g.team = { prof: take(['임원', '핵심'], 'prof', AGE.prof), lab1: take(['실무', '핵심'], 'lab1', AGE.senior), lab2: take(['초급'], 'lab2', AGE.peer) };
  }
  endFree(s); tuition(s);
  Object.assign(jobInit(s), { next: null, applied: [], offers: [] }); // 연구실에 들어가면 진행 중이던 지원은 거둔다
  s.flags['대학원생'] = true;
  queue(s, 'gr_start', { deg, again: g.degrees.length > 0 });
}
export function leaveLab(s, why = '그만둠') {
  const g = init(s); if (!g.on) return no('다니는 대학원이 없습니다.');
  g.on = false; g.quit = why; delete s.flags['대학원생']; dropStories(s, '대학원', ['gr_start', 'gr_defense', 'gr_delay']);
  return { ok: true, text: '연구실 자리를 비웠다. 실험 노트는 두고 나왔다.' };
}
// ───────── 활동 ─────────
const on = (s) => stageOf(s) === '사회인' && !!s.grad?.on && !inArmy(s);
const step = (s, v) => { const g = s.grad; g.thesis = clamp(g.thesis + v); g.did += 1; };
// 지능이 높을수록 논문이 빨리 는다. 석사는 한 달에 두 번쯤, 박사는 더 오래 걸린다.
const pace = (s) => (s.grad.deg === '석사' ? 2.1 : 1.05) * (0.8 + tierOf(s.stats.지능) * 0.1);
export const GRAD_ACTIONS = [
  { id: 'gr_lab', gives: ['학위 논문'], group: '학교', label: '실험과 자료 조사', stress: 3, kind: 'job', at: 'desk', show: on, run: (s) => { raise(s, '지능', 1.5); step(s, pace(s)); return '같은 실험을 세 번 되풀이했다. 세 번째 값이 첫 번째와 같아서 공책에 동그라미를 쳤다.'; } },
  { id: 'gr_write', gives: ['학술지 글', '학위 논문'], group: '학교', label: '논문 쓰기', stress: 4, kind: 'job', at: 'desk', show: on, req: (s) => (s.grad.thesis < 20 ? LOCK(`학위 논문이 20은 쌓여야 씁니다. 지금 ${Math.floor(s.grad.thesis)}입니다.`) : (s.grad.wrote ?? 0) >= 2 ? LOCK('이번 달 원고는 두 번 고쳤습니다. 다음 달에 다시 봅니다.') : null),
    run: (s) => { const g = s.grad; g.wrote = (g.wrote ?? 0) + 1; raise(s, '지능', 1.3); raise(s, '매력', 0.3); step(s, pace(s) * 0.7); g.paper += 5 + tierOf(s.stats.지능); if (g.paper >= 100) { g.paper -= 100; g.papers += 1; s.fame += 2; g.trust = clamp(g.trust + 4); return '투고한 논문이 실렸다. 연구실 사람들이 표지에 이름을 돌아가며 적어 주었다.'; } return '서론을 두 줄 쓰고 한 줄 지웠다. 그래도 어제보다 한 줄이 길다.'; } },
  { id: 'gr_prof', gives: ['지도교수의 믿음', '학위 논문'], group: '학교', label: '지도교수 면담', stress: 2, kind: 'job', at: 'meeting', show: on, req: (s) => (s.grad.talk >= 2 ? LOCK('이번 달 면담은 두 번 다 했습니다.') : null),
    run: (s) => { const g = s.grad; g.talk += 1; raise(s, '인맥', 1); g.trust = clamp(g.trust + 5); step(s, pace(s) * 0.5); return '초고가 빨간 글씨로 돌아왔다. 마지막 장에는 물음표 대신 동그라미가 하나 있었다.'; } },
  { id: 'gr_ta', gives: ['수당 25만원'], group: '학교', label: '조교 일', stress: 2, kind: 'job', at: 'lobby', show: on, req: (s) => (s.grad.ta >= 2 ? LOCK('이번 달 조교 일은 다 했습니다.') : null),
    run: (s) => { const g = s.grad; g.ta = (g.ta ?? 0) + 1; raise(s, '매력', 1); raise(s, '인맥', 0.4); g.did += 1; pay(s, '조교 수당', 25 * 만, 'salary'); return '학부생 답안지를 쌓아 놓고 채점했다. 빈칸에 그림을 그린 학생이 둘 있었다.'; } },
  { id: 'gr_talk', gives: ['학술지 글', '지도교수의 믿음'], group: '학교', label: '학회 발표', stress: 3, cost: 150000, kind: 'job', at: 'meeting', show: on, req: (s) => (![5, 6, 10, 11].includes(s.month) ? LOCK('학회는 5·6월과 10·11월에 열립니다.') : s.grad.thesis < 25 ? LOCK(`학위 논문이 25는 쌓여야 발표합니다. 지금 ${Math.floor(s.grad.thesis)}입니다.`) : s.grad.conf === mon(s) ? LOCK('이번 학회 발표는 했습니다.') : null),
    run: (s) => { const g = s.grad; g.conf = mon(s); raise(s, '매력', 1.4); raise(s, '인맥', 1.4); g.trust = clamp(g.trust + 3); g.paper += 10; return '십 분 발표하고 오 분 질문을 받았다. 모르겠다고 답한 질문을 돌아오는 기차에서 계속 생각했다.'; } },
  { id: 'gr_mates', gives: ['연구실 사이'], group: '학교', label: '연구실 사람들과 야식', stress: -5, cost: 15000, kind: 'job', at: 'pantry', show: on, run: (s) => { const g = s.grad; raise(s, '인맥', 0.9); g.lab = clamp(g.lab + 5); g.did += 1; return '자정에 떡볶이를 시켰다. 실험 장비 돌아가는 소리를 들으며 나눠 먹었다.'; } },
];
// ───────── 심사 ─────────
export function gradView(s) {
  const g = s.grad; if (!g?.on) return null;
  const d = DEGREE[g.deg], m = mon(s) - g.since;
  const rows = [{ label: '다닌 기간', now: m, need: d.months, unit: '달' }, { label: '학위 논문', now: Math.floor(g.thesis), need: d.need }, { label: '지도교수의 믿음', now: Math.floor(g.trust), need: 50 }];
  if (d.papers) rows.push({ label: '학술지에 실린 글', now: g.papers, need: d.papers, unit: '편' });
  for (const r of rows) r.ok = r.now >= r.need;
  return { deg: g.deg, rows, ready: rows.every((r) => r.ok), paper: Math.floor(g.paper), papers: g.papers, lab: Math.round(g.lab), late: g.late };
}
// 다음 심사가 언제인지, 무엇이 모자란지 한 줄로
export function defenseText(s) {
  const g = s.grad, v = gradView(s); if (!v) return '';
  const first = g.since + DEGREE[g.deg].months - 3; let m = Math.max(mon(s) + 1, first); while (![5, 11].includes(m % 12)) m += 1;
  const lack = v.rows.filter((r) => r.label !== '다닌 기간' && !r.ok).map((r) => `${r.label} ${r.now}/${r.need}`);
  return `${Math.floor(m / 12)}년 ${(m % 12) + 1}월에 심사가 열립니다.${lack.length ? ` 그때까지 채울 것: ${lack.join(', ')}. 모자라면 한 학기 밀립니다.` : ' 지금 조건이면 심사를 받을 수 있습니다.'}`;
}
export function finish(s) { // 심사 통과
  const g = s.grad, deg = g.deg; if (!g.on) return; g.on = false; g.degrees.push(deg); delete s.flags['대학원생']; dropStories(s, '대학원', ['gr_delay']);
  s.flags[`학위:${deg}`] = true; s.fame += 3;
}
export const labSlots = (s) => (on(s) ? DEGREE[s.grad.deg].slots : 0);
export function onMonth(s) {
  const g = init(s); if (s.ended) return s;
  if (g.next && s.company) { g.next = null; s.log.push('내 회사를 운영하고 있어 대학원 입학을 포기했습니다.'); }
  if (g.next && mon(s) >= g.next.at && stageOf(s) === '사회인' && !inArmy(s)) {
    if (employed(s)) queue(s, 'gr_leavejob', {}); else begin(s);
    return cut(s);
  }
  if (!on(s)) return s;
  const d = DEGREE[g.deg], m = mon(s) - g.since;
  pay(s, '연구실 인건비', d.stipend * 1.02 ** (s.year - 2012), 'salary');
  if ([3, 9].includes(s.month) && m >= 6) tuition(s); // 첫 학기 몫은 들어갈 때 낸다
  if (!g.did) { g.trust = clamp(g.trust - 4); g.thesis = clamp(g.thesis - 1); }
  g.trust = clamp(g.trust - 0.7); g.did = 0; g.talk = 0; g.ta = 0; g.wrote = 0;
  // 졸업 달(2월, 8월)이 다가오면 심사가 열린다. 준비가 덜 됐으면 한 학기 미뤄진다.
  if ([6, 12].includes(s.month) && m >= d.months - 3) {
    const v = gradView(s), ok = v.rows.every((r) => r.label === '다닌 기간' || r.ok);
    if (ok) queue(s, 'gr_defense', { deg: g.deg }); else { g.late += 1; queue(s, 'gr_delay', { deg: g.deg, miss: v.rows.find((r) => r.label !== '다닌 기간' && !r.ok).label, late: g.late }); }
  }
  return cut(s);
}
const cut = (s) => { const d = labSlots(s); if (d) s.capacity = Math.max(3, s.capacity - d); return s; };
export const labView = (s) => (s.grad ? [['prof', '지도교수', 'trust'], ['lab1', '연구실 선배', 'lab'], ['lab2', '연구실 동기', 'lab']].map(([k, role, rel]) => ({ key: k, role, rel: Math.round(s.grad[rel]), ...mateOf(s.grad.team?.[k]) })).filter((x) => x.id) : []);

export function install() {
  addActions(GRAD_ACTIONS);
  onTokens('grad', (s) => { const t = s.grad?.team; if (!t?.prof) return null; const p = (k) => { const m = mateOf(t[k]); return m ? { id: m.id, name: m.name } : null; }; return { prof: p('prof'), lab1: p('lab1'), lab2: p('lab2') }; });
  // when.grad: { deg:'석사'|'박사', months, thesis, papers, trust, lab, has:'석사'(학위), can:'석사'(지금 지원할 수 있나, 없으면 까닭을 보여 준다) }
  onCond('grad', (s, c) => {
    const g = s.grad; if (c.can) { const r = canEnter(s, c.can); return r.ok || r.why; } if (c.has) return !!g?.degrees?.includes(c.has); if (!g?.on) return false; if (c.deg && g.deg !== c.deg) return false;
    const val = { months: mon(s) - g.since, thesis: g.thesis, papers: g.papers, trust: g.trust, lab: g.lab };
    for (const k of Object.keys(val)) if (c[k] != null && !inRange(val[k], c[k])) { const min = Array.isArray(c[k]) ? c[k][0] : c[k], word = { thesis: '학위 논문', trust: '지도교수의 믿음', papers: '실린 논문' }[k]; return word && val[k] < min ? `${word} ${min} 필요 · 지금 ${Math.floor(val[k])}` : false; }
    return true;
  });
  // effect.grad: { thesis, trust, lab, paper: 더할 값, enter:'석사'|'박사', finish:true, quit:'이유' }
  onEffect('grad', (s, f) => {
    const g = init(s); if (f.enter) enter(s, f.enter); if (f.begin && g.next) begin(s); if (f.cancel) g.next = null;
    for (const k of ['thesis', 'trust', 'lab']) if (f[k]) g[k] = clamp(g[k] + f[k]); if (f.paper) { g.paper += f.paper; while (g.paper >= 100) { g.paper -= 100; g.papers += 1; } }
    if (f.finish) finish(s); if (f.quit) leaveLab(s, f.quit);
  });
  coreOnMonth(onMonth);
}

