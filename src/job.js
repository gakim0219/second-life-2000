// 직장: 채용 공고, 지원과 면접, 월급, 맡은 일, 평가와 승진, 이직과 퇴사. 순수 함수, DOM 없음. 설계: design/14, design/19.
import { tierOf, stageOf, raise, addStress, tiredDrag } from './rules.js';
import { inArmy, holidaysOf } from './school.js';
import { onMonth as coreOnMonth } from './core.js';
import { addActions } from './activities.js';
import * as invest from './invest.js';
import { hires, hireById, gradeAt } from './company.js';
import { dropStories } from './pace.js';
import { personOf as dateOf } from './love.js';
import { COMPANIES, companyById, DEPTS } from '../data/companies.js';
import { TASKS } from '../data/work_tasks.js';
import { QUESTIONS } from '../data/interview.js';
import { onTokens, onCond, onEffect, inRange, roll, mon } from './tokens.js';

const 만 = 10000;
const no = (why) => ({ ok: false, why });
const clamp = (v, a = 0, b = 100) => Math.min(b, Math.max(a, v));
const up = (s, k, b) => raise(s, k, b);

// ───────── 표 (금액은 2012년 값, 해마다 2.5%씩 오른다) ─────────
export const TIERS = [
  { n: 1, name: '작은 회사', base: 2400 * 만, slots: 3, bonus: 0, gift: 0, law52: 202107 },
  { n: 2, name: '중견기업', base: 2900 * 만, slots: 4, bonus: 0.5, gift: 0.3, law52: 202001 },
  { n: 3, name: '대기업·공기업·금융사', base: 3800 * 만, slots: 4, bonus: 1.5, gift: 0.5, law52: 201807 },
  { n: 4, name: '상위 대기업·외국계·전문직', base: 5100 * 만, slots: 5, bonus: 2, gift: 0.5, law52: 201807 },
  { n: 5, name: '세계적 기업', base: 7600 * 만, slots: 5, bonus: 3, gift: 0.5, law52: 201807 },
];
export const RANKS = ['사원', '대리', '과장', '차장', '부장', '임원'];
const TRACK_RANKS = { 공공: ['9급', '8급', '7급', '6급', '5급', '국장'], 교수: ['강사', '조교수', '부교수', '정교수', '학과장', '학장'], 연구: ['연구원', '전임연구원', '선임연구원', '책임연구원', '실장', '원장'] };
export const rankName = (track, r) => (TRACK_RANKS[track] ?? RANKS)[clamp(r, 0, 5)];
const RANK_PAY = [1, 1.35, 1.65, 1.88, 2.2, 3.6]; // 경총 직급별 임금 조사 비율, 임원은 게임 값
const RANK_MONTHS = [36, 36, 48, 48, 60]; // 다음 직급까지 채워야 하는 달
const RANK_STAT = [76, 101, 126, 151, 176]; // 주로 쓰는 능력
const RANK_NET = [0, 51, 101, 126, 151]; // 인맥
export const GRADES = [['S', 88], ['A', 74], ['B', 52], ['C', -Infinity]];
const RAISE = { S: 0.08, A: 0.05, B: 0.03, C: 0 };
const BONUS = { S: 1.5, A: 1, B: 0.6, C: 0 };
export const yearFactor = (y) => 1.025 ** (y - 2012);
const toMan = (v) => Math.round(v / 만) * 만;
export const salaryFor = (tier, rank, year) => toMan(TIERS[tier - 1].base * RANK_PAY[rank] * yearFactor(year));
// 4대 보험과 세금을 뗀 비율
const NET = [[2000, 0.905], [3000, 0.895], [4000, 0.87], [5000, 0.85], [6000, 0.835], [8000, 0.81], [10000, 0.785], [15000, 0.725], [20000, 0.685], [40000, 0.62]];
export const netRate = (salary) => { const v = salary / 만; if (v <= NET[0][0]) return NET[0][1]; for (let i = 1; i < NET.length; i++) if (v <= NET[i][0]) { const [a, x] = NET[i - 1], [b, y] = NET[i]; return x + ((y - x) * (v - a)) / (b - a); } return NET.at(-1)[1]; };
export const netMonthly = (salary) => Math.round((salary * netRate(salary)) / 12 / 1000) * 1000;

export function init(s) {
  const j = (s.job ??= {});
  j.now ??= null; j.seq ??= 0; j.past ??= []; j.prep ??= { 서류: 0, 면접: 0, 자격: 0 }; j.applied ??= []; j.offers ??= []; j.next ??= null; j.exp ??= 0; j.alumni ??= {}; j.card ??= {}; j.used ??= {}; j.fails ??= 0; if (j.now) j.now.tone ??= '무난';
  return j;
}
const pay = (s, label, amount) => { if (invest.isLoaded()) invest.addMoney(s, label, amount, 'salary'); else s.cash += Math.round(amount); };
const queue = (s, id, card) => { init(s).card[id] = card ?? {}; if (!s.queue.includes(id)) s.queue.push(id); };
export const employed = (s) => !!s.job?.now;
export const locked = (s) => (s.job?.now?.lock ?? 0) > mon(s); // 산업기능요원으로 묶여 있는 동안
// 끝낸 의뢰를 넘긴다. 받을 돈(owed)이 되고 평판과 단골이 쌓인다. closing: 일을 접으며 넘기는 것은 떼이지 않는다.
export function handOver(s, j, closing = false) {
  const f = s.free; f.jobs = f.jobs.filter((x) => x !== j); f.done += 1; f.regular[j.client] = (f.regular[j.client] ?? 0) + 1;
  f.rep = clamp(f.rep + (1.6 + j.good * 0.8 + (j.rush ? 0.6 : 0)) * (1 - f.rep / 106) ** 2);
  const stuck = !closing && !j.regular && roll(s, `st${j.id}`) < 0.1; f.owed.push({ id: j.id, client: j.client, label: j.label, pay: j.pay, at: mon(s) + (stuck ? 99 : 1), stuck, from: mon(s) });
  if (stuck) queue(s, 'fr_stuck', { client: j.client, label: j.label });
}
// 끝낸 일은 넘기고, 못 끝낸 일은 의뢰인에게 돌려준다.
export function clearGigs(s, tail = '의뢰인에게 돌려주었습니다.') {
  const f = s.free; for (const j of [...f.jobs]) if (j.did >= j.need) handOver(s, j, true);
  if (f.jobs.length) s.log.push(`맡고 있던 일 ${f.jobs.length}건은 ${tail}`); f.jobs = []; f.offers = [];
}
// 프리랜서 일을 닫는다. 받을 돈은 남는다.
export function endFree(s) { if (!s.free?.on) return; clearGigs(s); s.free.on = false; dropStories(s, '프리랜서', ['fr_start', 'fr_lost']); }
// 정해 둔 입사를 거둔다. 진로를 바꾸거나 졸업이 늦어지거나 입대할 때도 쓴다.
export function cancelNext(s) {
  const j = init(s); if (!j.next) return no('정해 둔 회사가 없습니다.');
  const name = j.next.name; j.next = null; delete s.flags.취업확정;
  return { ok: true, text: `${name}에 전화해 가지 못하게 됐다고 했다. 담당자는 알겠다고 짧게 답했다.` };
}
const track = (co) => companyById(co)?.track ?? null;
export const rankOf = (s) => (s.job?.now ? s.job.now.title ?? rankName(track(s.job.now.co), s.job.now.rank) : null);
// 임원 다음의 자리(2027년 이후): 대표이사 또는 고문. 연봉과 일의 무게가 바뀐다.
export function retitle(s, title) { const n = s.job?.now; if (!n) return no('다니는 회사가 없습니다.'); const was = n.title; n.title = title; n.rankSince = mon(s); n.salary = toMan(title === '고문' ? n.salary * (was ? 0.4 : 0.6) : n.salary * 1.5); s.flags[`자리:${title}`] = true; return { ok: true }; }

// ───────── 학력과 조건 ─────────
export const gradMonth = (s) => s.graduateYear * 12 + (s.school?.대학 === 'NIT' ? 6 : 2); // 사회인이 되는 첫 달
export function eduOf(s) {
  const d = s.grad?.degrees ?? [];
  if (d.includes('박사')) return '박사'; if (d.includes('석사')) return '석사';
  return !s.school?.대학 || s.flags?.고졸취업 ? '고졸' : s.school.대학 === '신라전문대' ? '전문대' : '4년제';
}
const HONORS = ['수상', 'IOI출전', '코딩입상', '연구과제', '기능입상'];
const EDU_LV = { 고졸: 0, 전문대: 1, '4년제': 2, 석사: 3, 박사: 4 };
const topPast = (s) => Math.max(0, s.job?.now?.tier ?? 0, ...(s.job?.past ?? []).map((p) => p.tier));
// 공고의 조건을 줄마다 { text, ok }로 돌려준다. 화면은 그대로 그린다.
export function needsOf(s, co, dept) {
  init(s);
  const t = co.tier, out = [], main = DEPTS[dept].st, v = (k) => Math.floor(s.stats[k]), edu = EDU_LV[eduOf(s)], exp = s.job.exp;
  const either = (min, floor) => (main === '지능' ? out.push({ text: `지능 ${min} · 지금 ${v('지능')}`, ok: v('지능') >= min }) : out.push({ text: `지능 ${min} 또는 ${main} ${min} · 지금 ${v('지능')}, ${v(main)}`, ok: v('지능') >= min || (v(main) >= min && v('지능') >= floor) }));
  if (t === 2) either(51, 0); if (t === 3) either(101, 51); if (t === 4) either(151, 101); if (t === 5) either(176, 151);
  if (co.track === '교수') { out.push({ text: '박사 학위', ok: edu >= 4 }, { text: `논문 ${t === 4 ? 4 : 2}편 · 지금 ${s.grad?.papers ?? 0}편`, ok: (s.grad?.papers ?? 0) >= (t === 4 ? 4 : 2) }); return out; }
  if (co.track === '연구') { out.push({ text: '석사 학위', ok: edu >= 3 }); return out; }
  if (co.exam) out.push({ text: `자격·시험 공부 60 · 지금 ${Math.floor(s.job.prep.자격)}`, ok: s.job.prep.자격 >= 60 });
  if (t === 3 && !co.shop) out.push({ text: '4년제 졸업 또는 경력 3년', ok: edu >= 2 || exp >= 36 });
  if (t === 4) out.push({ text: '경력 3년, 수상 기록, 석사 중 하나', ok: exp >= 36 || edu >= 3 || HONORS.some((f) => s.flags[f]) });
  if (t === 5) out.push({ text: 'NIT 졸업, 박사, 큰 회사 경력 5년 중 하나', ok: s.school?.대학 === 'NIT' || edu >= 4 || (exp >= 60 && topPast(s) >= 4) });
  return out;
}

// ───────── 채용 공고 ─────────
export function canSeek(s) {
  if (s.ended) return no('이야기가 끝났습니다.');
  if (inArmy(s)) return no('복무 중에는 지원할 수 없습니다.');
  if (s.company) return no('내 회사를 운영하는 동안에는 취업할 수 없습니다.');
  if (s.job?.now?.lock > mon(s)) return no('산업기능요원으로 일하는 동안에는 회사를 옮길 수 없습니다.');
  if (s.grad?.on) return no('대학원을 마치거나 연구실을 나온 뒤에 지원할 수 있습니다.');
  const st = stageOf(s);
  if (st === '사회인') return { ok: true };
  if (st === '대학' && mon(s) >= gradMonth(s) - 12) return { ok: true };
  return no('졸업을 한 해 앞둔 때부터 지원할 수 있습니다.');
}
const majorDepts = { 조리: ['조리'], 미용: ['미용'], 패션: ['패션', '디자인'], 디자인: ['디자인', '콘텐츠·영상'], 경영: ['마케팅', '재무·회계', '영업', '인사·총무'], 컴퓨터: ['개발', '데이터·AI', '기획·PM'], 방송: ['콘텐츠·영상', '마케팅'], 체육: ['CS·운영', '영업'], 기계: ['생산·품질'], 회계: ['재무·회계'] };
export const majorOf = (s) => Object.keys(s.flags ?? {}).find((f) => f.startsWith('전공:'))?.slice(3) ?? null;
const wants = (s) => majorDepts[majorOf(s)] ?? [];
// 이달 공고. 같은 달에는 언제나 같다. 큰 회사 신입은 3월과 9월, 경력과 작은 회사는 수시.
export function openings(s) {
  init(s);
  if (!canSeek(s).ok) return [];
  const j = s.job, exp = j.exp, like = wants(s), here = j.now?.co, out = [];
  for (const c of COMPANIES) {
    if (c.id === here || s.year < (c.from ?? 0) || s.year > (c.to ?? 9999)) continue;
    const season = [3, 9].includes(s.month) || (s.year >= 2020 && s.month % 2 === 0);
    const newbie = c.track === '교수' ? [5, 11].includes(s.month) : c.track === '공공' ? s.month === 6 : c.tier >= 3 ? season : roll(s, `op${c.id}`) < (c.tier === 1 ? 0.55 : 0.4);
    const career = exp >= 24 && !c.track && roll(s, `ex${c.id}`) < 0.45;
    if (!career && (!newbie || (exp >= 36 && !c.track && c.tier >= 2))) continue; // 경력이 세 해를 넘으면 신입 공고는 보이지 않는다
    const kind = career ? '경력' : c.track === '교수' ? '초빙' : '신입';
    const mine = j.now?.dept ?? j.past.at(-1)?.dept, near = (d) => d === mine || like.includes(d) || DEPTS[d].st === DEPTS[mine]?.st;
    const pool = c.depts.filter((d) => kind !== '경력' || near(d));
    if (!pool.length) continue;
    const dept = (kind === '경력' ? pool.find((d) => d === mine) : null) ?? pool.find((d) => like.includes(d)) ?? pool[Math.floor(roll(s, `dp${c.id}`) * pool.length)];
    const last = j.now ?? j.past.at(-1), rank = c.track === '교수' ? (last && track(last.co) === '교수' ? Math.max(1, last.rank) : 1) : kind === '경력' ? Math.min(4, careerRank(s)) : 0;
    const table = salaryFor(c.tier, rank, s.year), cur = j.now?.salary ?? 0;
    const salary = kind === '경력' ? toMan(Math.max(table, Math.min(cur * 1.15, table * 1.4))) : table;
    const needs = needsOf(s, c, dept);
    out.push({ id: `${c.id}:${dept}:${kind}`, co: c.id, name: c.name, tier: c.tier, field: c.field, note: c.note, dept, kind, rank, rankName: rankName(c.track, rank), salary, monthly: netMonthly(salary), exam: !!c.exam, needs, ok: needs.every((x) => x.ok), fit: like.includes(dept), chance: chanceOf(s, c, dept) });
  }
  return out.sort((a, b) => b.ok - a.ok || b.fit - a.fit || b.tier - a.tier).slice(0, 12);
}
// 옮길 때의 직급. 지금(마지막) 직급을 이어 간다. 연차를 거의 채웠고, 그 직급의 능력과 인맥을 갖췄고, 마지막 평가가 C가 아니면 한 단계 위로 간다.
function careerRank(s) {
  const j = s.job, last = j.now ?? j.past.at(-1); if (!last) return 0;
  const m = j.now ? mon(s) - j.now.rankSince : last.held ?? 0;
  const r = last.rank, st = DEPTS[last.dept].st, fit = r < 4 && s.stats[st] >= RANK_STAT[r] && s.stats.인맥 >= RANK_NET[r] && last.grades?.at(-1)?.g !== 'C';
  return clamp(r + (fit && m >= RANK_MONTHS[r] * 0.75 ? 1 : 0), 0, 5);
}
const SCHOOL_PLUS = { 한성국립대: 8, NIT: 10, 태산대: 3 };
const DOC_CUT = [30, 45, 55, 62, 68], TALK_CUT = [35, 48, 56, 62, 68];
function docScore(s, c, dept) {
  const p = s.job.prep, gpas = (s.terms ?? []).filter((t) => t.gpa != null).map((t) => t.gpa), gpa = gpas.length ? gpas.reduce((a, b) => a + b, 0) / gpas.length : 3;
  return 46 + (tierOf(s.stats[DEPTS[dept].st]) - Math.min(4, c.tier)) * 8 + p.서류 * 0.25 + p.자격 * 0.12 + (gpa - 3) * 6 + (s.flags.인턴수료 ? 7 : 0) + (HONORS.some((f) => s.flags[f]) ? 5 : 0) + Math.min(18, s.job.exp / 6) + (SCHOOL_PLUS[s.school?.대학] ?? 0) + (wants(s).includes(dept) ? 6 : 0) + Math.min(16, (s.job.fails ?? 0) * 4);
}
export function chanceOf(s, c, dept) { const d = docScore(s, c, dept) - DOC_CUT[c.tier - 1]; return d >= 10 ? '높음' : d >= -4 ? '보통' : '낮음'; }
export const APPLY_MAX = 3;
export const lettersLeft = (s) => Math.max(0, APPLY_MAX - (s.job?.applied ?? []).filter((a) => a.step === '서류' && a.at === mon(s)).length);
export function apply(s, id) {
  init(s);
  const can = canSeek(s); if (!can.ok) return can;
  const o = openings(s).find((x) => x.id === id); if (!o) return no('이미 닫힌 공고입니다.');
  if (s.job.applied.some((a) => a.co === o.co)) return no('이미 지원한 회사입니다.');
  if (lettersLeft(s) <= 0) return no('원서는 한 달에 세 곳까지 씁니다.');
  if (!o.ok) return no(o.needs.find((x) => !x.ok).text);
  if (s.used >= s.capacity) return no('이번 달 활동 칸을 다 썼습니다.');
  s.used += 1; addStress(s, 2); s.job.prep.서류 = clamp(s.job.prep.서류 + 2);
  s.job.applied.push({ id: o.id, co: o.co, name: o.name, tier: o.tier, dept: o.dept, kind: o.kind, rank: o.rank, salary: o.salary, step: '서류', at: mon(s) });
  return { ok: true, text: `${o.name}에 원서를 냈다. 결과는 다음 달에 나온다.` };
}
// ───────── 면접 ─────────
export function interviewOf(s, co) {
  const a = init(s).applied.find((x) => x.co === co && x.step === '면접'); if (!a) return null;
  const n = a.tier <= 2 ? 2 : 3, c = companyById(co);
  const fit = QUESTIONS.filter((q) => (!q.tier || inRange(a.tier, q.tier)) && (!q.dept || q.dept.includes(a.dept)) && (!q.kind || q.kind === a.kind) && (!q.track || q.track === (c?.track ?? '일반')) && (!q.from || s.year >= q.from));
  const list = [], taken = new Set();
  for (let i = 0; i < n && taken.size < fit.length; i++) {
    let k = Math.floor(roll(s, `q${co}${i}`) * fit.length); while (taken.has(k)) k = (k + 1) % fit.length; taken.add(k);
    const q = fit[k];
    list.push({ q: q.q, who: q.who ?? null, a: q.a.map((x, idx) => { if (x.flag && ![x.flag].flat().some((f) => (f.endsWith('*') ? Object.keys(s.flags).some((k) => k.startsWith(f.slice(0, -1)) && s.flags[k]) : s.flags[f]))) return null;  const bad = Object.entries(x.need ?? {}).find(([st, min]) => s.stats[st] < min); return { idx, t: x.t, r: x.r, v: x.v, ok: !bad, why: bad ? `${bad[0]} ${bad[1]} 필요 · 지금 ${Math.floor(s.stats[bad[0]])}` : null, mine: !!x.flag, need: !!x.need }; }).filter(Boolean) });
  }
  return { co, name: a.name, tier: a.tier, dept: a.dept, kind: a.kind, face: mateOf(a.face), picks: a.picks ?? [], questions: list };
}
// 문항 하나에 답한다. 고른 답은 저장되어 나갔다 와도 다음 문항에서 이어진다.
export function answer(s, co, idx) {
  const iv = interviewOf(s, co); if (!iv) return no('이번 달에 볼 면접이 아닙니다.');
  if (s.used >= s.capacity) return no('이번 달 활동 칸을 다 썼습니다.');
  const x = iv.questions[iv.picks.length]?.a.find((v) => v.idx === idx); if (!x) return no('이미 답한 문항입니다.'); if (!x.ok) return no(x.why);
  const a = s.job.applied.find((v) => v.co === co && v.step === '면접'); a.picks = [...iv.picks, idx];
  return { ok: true, r: x.r, last: a.picks.length >= iv.questions.length };
}
// picks: 문항마다 고른 답의 idx. 작은 회사와 중견은 그 자리에서, 큰 회사는 다음 달에 결과가 나온다.
export function interview(s, co, given = null) {
  const iv = interviewOf(s, co); if (!iv) return no('이번 달에 볼 면접이 아닙니다.');
  if (locked(s)) return no('산업기능요원으로 일하는 동안에는 회사를 옮길 수 없습니다.');
  const picks = given ?? iv.picks;
  if (picks.length < iv.questions.length) return no('아직 답하지 않은 질문이 있습니다.');
  if (s.used >= s.capacity) return no('이번 달 활동 칸을 다 썼습니다.');
  const got = iv.questions.reduce((t, q, i) => { const a = q.a.find((x) => x.idx === picks[i]); return t + (a?.ok ? a.v + (a.need ? 0.5 : 0) : 0); }, 0), max = iv.questions.length * 2;
  const a = s.job.applied.find((x) => x.co === co);
  s.used += 1; addStress(s, 4); up(s, '매력', 0.8); s.job.prep.면접 = clamp(s.job.prep.면접 + 6);
  a.score = 34 + Math.min(1.2, got / max) * 38 + Math.min(12, s.job.fails * 4) + s.job.prep.면접 * 0.18 + tierOf(s.stats.매력) * 3 + (roll(s, `iv${co}`) - 0.5) * 12;
  a.step = '결과'; a.at = mon(s);
  if (a.tier <= 2) return { ok: true, got, max, ...settleTalk(s, a) };
  return { ok: true, got, max, done: false, text: '면접장을 나와 물 한 병을 다 마셨다. 결과는 다음 달에 연락한다고 했다.' };
}
function settleTalk(s, a) {
  s.job.applied = s.job.applied.filter((x) => x !== a);
  if (a.score >= TALK_CUT[a.tier - 1]) {
    s.job.fails = 0;
    s.job.offers.push({ co: a.co, name: a.name, tier: a.tier, dept: a.dept, kind: a.kind, rank: a.rank, salary: a.salary, face: a.face ?? null, until: mon(s) + 1 });
    return { done: true, pass: true, text: `${a.name}에서 합격 전화가 왔다. 답은 다음 달까지 주면 된다.` };
  }
  s.job.fails += 1;
  return { done: true, pass: false, text: `${a.name}에서는 다른 사람을 뽑기로 했다고 했다. 무엇을 더듬었는지 수첩에 적어 두었다.` };
}
// ───────── 입사, 이직, 퇴사 ─────────
export function accept(s, co) {
  const j = init(s), o = j.offers.find((x) => x.co === co); if (!o) return no('이미 지난 제안입니다.');
  if (inArmy(s)) return no('복무 중에는 답할 수 없습니다.');
  if (locked(s)) return no('산업기능요원으로 일하는 동안에는 회사를 옮길 수 없습니다.');
  if (s.company) return no('내 회사를 운영하는 동안에는 취업할 수 없습니다.');
  if (s.grad?.on) return no('대학원을 마치거나 연구실을 나온 뒤에 갈 수 있습니다.');
  const at = stageOf(s) === '사회인' ? mon(s) + 1 : Math.max(mon(s) + 1, gradMonth(s));
  if (s.grad?.next && s.grad.next.at <= at) return no('대학원 입학이 정해져 있습니다. 먼저 입학을 포기해야 합니다.');
  j.next = { ...o, at }; j.offers = []; j.applied = []; if (s.free) delete s.free.want; s.flags['진로:취업'] = true; s.flags.취업확정 = true;
  return { ok: true, at, text: `${o.name}에 가기로 했다. ${Math.floor(at / 12)}년 ${(at % 12) + 1}월부터 출근한다.` };
}
export function decline(s, co) { const j = init(s); j.offers = j.offers.filter((x) => x.co !== co); return { ok: true, text: '정중하게 거절 전화를 걸었다. 담당자는 다음에 또 보자고 했다.' }; }
const HIRE_FROM = 2009;
// age: 나보다 몇 살 위(음수면 아래)인지 [최소, 최대]. 맞는 사람이 있으면 분야보다 나이를 먼저 맞춘다. 후배가 아버지뻘로 보이지 않게 한다.
export const AGE = { boss: [4, 24], prof: [12, 40], senior: [1, 8], peer: [-4, 6], junior: [-20, 0] };
export function pickPerson(s, dept, grades, tag, skip, age = null) {
  const d = DEPTS[dept], fields = [dept, ...(d?.alt ?? [])], y = Math.max(HIRE_FROM, s.year);
  const staff = new Set([s.company, s.company2].filter(Boolean).flatMap((c) => c.staff.map((m) => m.id)));
  const all = hires().filter((h) => !skip.has(h.id) && !staff.has(h.id) && h.id !== s.partner?.id && !dateOf(h.id) && y >= h.채용_가능기간[0] && y <= h.채용_가능기간[1]);
  const near = age ? all.filter((h) => { const d = s.birthYear - h.출생연도; return d >= age[0] && d <= age[1]; }) : all;
  const fit = [(h) => fields.includes(h.직군) && grades.includes(gradeAt(h, y).등급), (h) => fields.includes(h.직군), (h) => grades.includes(gradeAt(h, y).등급), () => true];
  for (const [from, f] of [...fit.map((f) => [near, f]), ...fit.map((f) => [all, f])]) {
    const l = from.filter(f); if (l.length) return l[Math.floor(roll(s, tag) * l.length)].id;
  }
  return null;
}
function newTeam(s, dept, seq, rank, face = null) {
  const skip = new Set(Object.keys(s.job.used)), t = {};
  t.boss = face && !skip.has(face) && hireById(face) ? face : pickPerson(s, dept, ['핵심', '임원'], `boss${seq}`, skip, AGE.boss); if (t.boss) skip.add(t.boss);
  t.peer = pickPerson(s, dept, rank >= 2 ? ['실무', '핵심'] : ['초급', '실무'], `peer${seq}`, skip, AGE.peer); if (t.peer) skip.add(t.peer);
  t.junior = rank >= 1 ? pickPerson(s, dept, ['초급'], `jr${seq}`, skip, AGE.junior) : null;
  for (const id of Object.values(t)) if (id) s.job.used[id] = true;
  return t;
}
export function join(s, o) {
  const j = init(s); if (j.now) leave(s, '이직');
  const m = mon(s), last = j.past.at(-1), r0 = o.rank ?? 0; j.seq += 1;
  const carry = o.kind === '경력' && last?.rank === r0 && r0 < 5 ? Math.min(last.held ?? 0, RANK_MONTHS[r0] - 6) : 0; // 같은 직급으로 옮기면 앞 회사에서 쌓은 달을 인정받는다
  j.now = { seq: j.seq, co: o.co, name: o.name, tier: o.tier, dept: o.dept, kind: o.kind ?? '신입', rank: o.rank ?? 0, salary: o.salary, since: m, rankSince: m - carry, carry, perf: 45, sum: 0, cnt: 0, trust: 40, skill: clamp(j.exp / 2, 0, 60), rel: { boss: 40, peer: 40, junior: 40 }, team: newTeam(s, o.dept, j.seq, o.rank ?? 0, o.face), task: null, grades: [], leave: 15, tone: '무난', otRun: 0, miss: 0, bad: 0, did: 0, lock: o.lock ?? 0, service: !!o.service };
  endFree(s);
  s.flags.첫출근 = true; newTask(s);
  queue(s, 'jb_start', { name: o.name, dept: o.dept, rank: rankOf(s), again: j.past.length > 0 });
  return j.now;
}
const OFFICE_SCENES = ['jb_start', 'jb_eval', 'jb_warn', 'jb_hunt', 'jb_service_end'];
// 퇴직금: 한 해 넘게 다녔으면 다닌 햇수만큼의 한 달 치
export const severance = (s) => { const n = s.job?.now; if (!n) return 0; const m = mon(s) - n.since; return m < 12 ? 0 : Math.round((n.salary / 12) * (m / 12) * 0.95 / 1000) * 1000; };
export function leave(s, why = '퇴사', extra = 0) {
  const j = init(s), n = j.now; if (!n) return no('다니는 회사가 없습니다.');
  if (n.lock > mon(s) && why === '퇴사') return no('산업기능요원으로 일하는 동안에는 그만둘 수 없습니다.');
  if (n.lock > mon(s)) { delete s.flags.산업기능; s.flags.현역예정 = true; s.log.push('산업기능요원 복무를 다 채우지 못해 현역으로 가게 됐습니다.'); }
  if (mon(s) > n.since && why !== '진학') { j.exp += 1; pay(s, `${n.name} 마지막 달 월급`, netMonthly(n.salary)); } // 일한 마지막 달의 몫
  dropStories(s, '직장', OFFICE_SCENES); // 남은 회사 이야기는 회사에 두고 온다
  const money = severance(s) + Math.round((n.salary / 12) * extra * 0.95 / 1000) * 1000;
  if (money > 0) pay(s, `${n.name} 퇴직금`, money);
  for (const [k, id] of Object.entries(n.team)) if (id && n.rel[k] >= 50) j.alumni[id] = Math.round(n.rel[k]);
  j.past.push({ co: n.co, name: n.name, tier: n.tier, dept: n.dept, rank: n.rank, rankName: rankOf(s), from: n.since, to: mon(s), held: mon(s) - n.rankSince, why, grades: [...n.grades] });
  j.now = null;
  return { ok: true, money, text: money > 0 ? '사원증을 반납했다. 며칠 뒤 퇴직금이 들어왔다.' : '사원증을 반납했다. 상자 하나에 짐이 다 들어갔다.' };
}
export const quit = (s) => (s.job?.next ? no('이미 옮길 회사가 정해졌습니다.') : leave(s, '퇴사'));

// ───────── 달마다의 일 ─────────
export function newTask(s) {
  const n = s.job.now, list = TASKS[n.dept] ?? TASKS.공통, last = n.lastTask ?? [];
  const fresh = list.filter((t) => !last.includes(t.id) && (!t.months || t.months.includes(s.month)) && (!t.rank || inRange(n.rank, t.rank)));
  const from = fresh.length ? fresh : list, t = from[Math.floor(roll(s, `task${n.seq}`) * from.length)];
  const need = clamp((t.need ?? 2) + 1 + (n.rank >= 3 ? 1 : 0) + (n.tier >= 4 ? 1 : 0) - (n.skill >= 60 ? 1 : 0), 1, 6);
  n.task = { id: t.id, need, did: 0 }; n.lastTask = [t.id, ...last].slice(0, Math.min(4, list.length - 1));
  return n.task;
}
export function taskInfo(s) { const n = s.job?.now; if (!n?.task) return null; const t = [...(TASKS[n.dept] ?? []), ...TASKS.공통].find((x) => x.id === n.task.id); return t ? { ...t, end: t.done, need: n.task.need, did: n.task.did, done: n.task.did >= n.task.need } : null; }
const remoteAt = (s, n) => { const t = s.year * 100 + s.month; return t >= 202003 && t <= 202204 && n.tier >= 2 && !companyById(n.co)?.shop && !['생산·품질', '물류·구매', '행정', '교수'].includes(n.dept); };
const law52At = (s, n) => s.year * 100 + s.month >= TIERS[n.tier - 1].law52;
export const isRemote = (s) => !!s.job?.now && remoteAt(s, s.job.now);
export const law52 = (s) => !!s.job?.now && law52At(s, s.job.now);
// 회사에 나가는 데 쓰는 칸. 주 52시간제와 재택근무 때 줄어든다.
// 공고(o)에도 같은 계산을 쓴다: { co, tier, dept }
export const slotsAt = (s, n) => Math.max(2, TIERS[n.tier - 1].slots - (law52At(s, n) ? 1 : 0) - (remoteAt(s, n) ? 1 : 0) + Math.min(TONES[n.tone ?? '무난'].slot, law52At(s, n) ? 1 : 9));
export const jobSlots = (s) => (s.job?.now ? Math.max(2, slotsAt(s, s.job.now) - (s.job.now.title === '고문' ? 2 : 0)) : 0);
// 근무 태도: 한 번 정하면 바꿀 때까지 달마다 그대로 간다. slot은 출근 칸에 더하는 값이다.
export const TONES = {
  무난: { slot: 0, perf: 1.5, stress: 15, text: '정해진 만큼 일한다' },
  야근: { slot: 2, perf: 6, stress: 25, peer: -1, text: '늦게까지 남아 더 챙긴다' },
  사람: { slot: 0, perf: 0, stress: 16, boss: 1.5, peer: 2, junior: 2, trust: 1.5, text: '옆 사람 일을 먼저 챙긴다' },
  칼퇴: { slot: -1, perf: -2.5, stress: 7, boss: -1, text: '여섯 시에 가방을 든다' },
};
// 한 달 출근의 피로. 직급이 오를수록 무겁고, 재택근무 때는 가볍다.
export const workLoad = (s, tone = s.job.now.tone) => (TONES[tone].stress + Math.min(6, s.job.now.rank) + (s.job.now.title === '대표이사' ? 3 : 0)) * (s.job.now.title === '고문' ? 0.4 : 1) * (isRemote(s) ? 0.7 : 1);
export function setTone(s, tone) { const n = s.job?.now; if (!n || !TONES[tone]) return no('다니는 회사가 없습니다.'); n.tone = tone; return { ok: true, text: `다음 달부터 이렇게 일한다. ${TONES[tone].text}.` }; }
function toneMonth(s) { // 달을 넘길 때 태도의 몫. 야근이 다섯 달 넘게 이어지면 성과가 잘 안 오른다.
  const n = s.job.now, t = TONES[n.tone]; n.otRun = n.tone === '야근' ? (n.otRun ?? 0) + 1 : 0;
  n.perf = clamp(n.perf + (n.otRun >= 5 ? t.perf * 0.3 : t.perf)); n.trust = clamp(n.trust + (t.trust ?? 0)); addStress(s, workLoad(s));
  for (const k of ['boss', 'peer', 'junior']) if (t[k]) n.rel[k] = clamp(n.rel[k] + t[k]);
}
const dayWork = (s, v, tr = 0) => { const n = s.job.now; n.perf = clamp(n.perf + v); n.trust = clamp(n.trust + tr); n.did += 1; };
const on = (s) => stageOf(s) === '사회인' && employed(s) && !inArmy(s);
const seeking = (s) => canSeek(s).ok && !employed(s) && !s.job?.next && (stageOf(s) !== '사회인' || (!s.grad?.on && !s.free?.on));
const LOCK = (why) => ({ ok: false, why });
const monthly = (s, key, max, why) => ((s.job.now[key] ?? 0) >= max ? LOCK(why) : null);
// 맡은 일의 결과: 맞는 능력, 업무 실력, 그달의 운으로 갈린다.
const QUALITY = [
  { min: 0.92, word: '팀에서 이야기됨', perf: 10, trust: 3, boss: 3, text: ['다음 회의에서 다른 팀이 이 일을 예로 들었다.', '윗사람이 이 자료를 그대로 위에 올렸다.', '점심 줄에서 모르는 사람이 잘 봤다고 말했다.'] },
  { min: 0.66, word: '좋음', perf: 7.5, trust: 2, boss: 2, text: ['고칠 곳이 한 군데뿐이었다.', '수고했다는 말이 평소보다 길었다.', '다음에도 맡아 달라는 말을 들었다.'] },
  { min: 0.36, word: '무난함', perf: 5, trust: 1, boss: 1, text: ['별말 없이 넘어갔다.', '도장이 찍혀 돌아왔다.', '정해진 날에 맞춰 끝났다.'] },
  { min: -1, word: '아쉬움', perf: 2.5, trust: 0, boss: 0, text: ['빠진 숫자를 나중에 다른 사람이 찾아냈다.', '두 번 다시 고쳐 냈다.', '다들 말은 안 했지만 회의가 일찍 끝났다.'] },
];
// 가게, 공장, 주방처럼 몸으로 하는 부서에서 쓰는 말
const FLOOR_TEXT = {
  '팀에서 이야기됨': ['다음 날 아침 조회에서 이름이 불렸다.', '손님이 누가 한 거냐고 물었다.', '옆 조에서 어떻게 했는지 보러 왔다.'], 좋음: ['다시 손댈 곳이 없었다.', '윗사람이 한 번 더 들여다보고 고개를 끄덕였다.', '다음에도 이렇게 하라는 말을 들었다.'],
  무난함: ['별말 없이 다음 일로 넘어갔다.', '늘 하던 만큼은 나왔다.', '정해진 시간에 맞춰 끝났다.'], 아쉬움: ['한 군데를 다시 해야 했다.', '하나를 빠뜨려 되돌아갔다.', '윗사람이 말없이 마무리를 고쳐 놓았다.'],
};
const FLOOR = ['조리', '미용', '패션', '생산·품질', '물류·구매', 'CS·운영'];
function quality(s) { const n = s.job.now, r = roll(s, `ql${n.seq}`), v = tierOf(s.stats[DEPTS[n.dept].st]) * 0.09 + n.skill / 400 + r * 0.6 - n.rank * 0.03 - tiredDrag(s), q = QUALITY.find((x) => v >= x.min); const l = FLOOR.includes(n.dept) ? FLOOR_TEXT[q.word] : q.text; return { ...q, text: l[Math.floor(roll(s, `qt${n.seq}`) * l.length)] }; }
export const JOB_ACTIONS = [
  { id: 'job_task', gives: ['성과', '윗사람과의 사이'], group: '학교', label: '맡은 일 하기', stress: 3, kind: 'job', at: 'desk', show: on, req: (s) => (taskInfo(s)?.done ? LOCK('이번 달에 맡은 일은 끝냈습니다.') : null),
    run: (s) => { const n = s.job.now, d = DEPTS[n.dept], t = taskInfo(s); up(s, d.st, 1.4); n.task.did += 1; n.skill = clamp(n.skill + 0.6); const end = n.task.did >= n.task.need; if (!end) { dayWork(s, 0.8); return t.step; } const q = quality(s); dayWork(s, q.perf, q.trust); n.rel.boss = clamp(n.rel.boss + q.boss); n.lastWork = q.word; return `${t.end} ${q.text}`; } },
  { id: 'job_idea', gives: ['성과'], group: '학교', label: '개선안 써서 올리기', stress: 3, kind: 'job', at: 'meeting', show: (s) => on(s) && s.job.now.rank >= 1, req: (s) => monthly(s, 'idea', 1, '개선안은 한 달에 하나씩 올립니다.'),
    run: (s) => { const n = s.job.now; n.idea = 1; up(s, '지능', 1.3); up(s, '매력', 0.4); const ok = roll(s, `idea${n.seq}`) < 0.35 + tierOf(s.stats.지능) * 0.09; dayWork(s, ok ? 7 : 2, ok ? 2 : 0); return ok ? '회의에서 내 안이 통과됐다. 다음 주부터 그대로 해 보기로 했다.' : '자료는 돌려받았지만 표 한 장은 남겨 두자는 말을 들었다.'; } },
  { id: 'job_boss', gives: ['윗사람과의 사이'], group: '학교', label: '윗사람과 점심', stress: 2, kind: 'job', at: 'meeting', show: on, req: (s) => monthly(s, 'lunch', 2, '이번 달에는 충분히 만났습니다.'),
    run: (s) => { const n = s.job.now; n.lunch = (n.lunch ?? 0) + 1; up(s, '인맥', 1.2); n.rel.boss = clamp(n.rel.boss + 5); dayWork(s, 1); return '점심을 먹으며 요즘 맡은 일을 이야기했다. 다음 분기 계획을 먼저 들었다.'; } },
  { id: 'job_peer', gives: ['팀의 신뢰', '동료와의 사이'], group: '학교', label: '동료 챙기기', stress: -2, kind: 'job', at: 'pantry', show: on, req: (s) => monthly(s, 'peerN', 3, '이번 달에는 서로 바빠 더 만날 틈이 없습니다.'),
    run: (s) => { const n = s.job.now; n.peerN = (n.peerN ?? 0) + 1; up(s, '인맥', 1); up(s, '매력', 0.4); n.rel.peer = clamp(n.rel.peer + 4); dayWork(s, 1, 3); return '커피를 두 잔 뽑아 옆자리에 하나를 놓았다. 막힌 일을 같이 들여다봤다.'; } },
  { id: 'job_dinner', gives: ['팀의 신뢰'], group: '학교', label: '회식 가기', stress: 1, kind: 'job', at: 'lobby', show: (s) => on(s) && !(s.year * 100 + s.month >= 202003 && s.year * 100 + s.month <= 202204), req: (s) => monthly(s, 'dinner', 1, '회식은 한 달에 한 번입니다.'),
    run: (s) => { const n = s.job.now; n.dinner = 1; up(s, '인맥', 1.4); n.rel.boss = clamp(n.rel.boss + 2); n.rel.peer = clamp(n.rel.peer + 2); dayWork(s, 1, 4); return s.year >= 2018 ? '일곱 시에 모여 아홉 시에 헤어졌다. 요즘 회식은 일 차에서 끝난다.' : '고깃집에서 시작해 노래방까지 갔다. 다음 날 아침 다들 목이 쉬어 있었다.'; } },
  { id: 'job_junior', gives: ['팀의 신뢰', '후배와의 사이'], group: '학교', label: '후배 가르치기', stress: 1, kind: 'job', at: 'desk', show: (s) => on(s) && !!s.job.now.team.junior, req: (s) => monthly(s, 'juniorN', 3, '한꺼번에 더 가르치면 후배가 따라오지 못합니다.'),
    run: (s) => { const n = s.job.now; n.juniorN = (n.juniorN ?? 0) + 1; up(s, '지능', 0.8); up(s, '매력', 0.7); n.rel.junior = clamp(n.rel.junior + 5); dayWork(s, 1.5, 3); return '후배의 서류를 같이 고쳤다. 왜 그렇게 쓰는지까지 설명하느라 한 시간이 갔다.'; } },
  { id: 'job_skill', gives: ['업무 실력'], group: '학교', label: '업무 공부와 자격증', stress: 3, kind: 'job', at: 'lobby', show: on,
    run: (s) => { const n = s.job.now; up(s, '지능', 1.3); n.skill = clamp(n.skill + 4); s.job.prep.자격 = clamp(s.job.prep.자격 + 5); return '퇴근길에 책을 폈다. 회사에서 쓰는 말의 뜻을 이제야 제대로 알았다.'; } },
  { id: 'job_leave', group: '학교', label: '연차 쓰고 쉬기', stress: -35, kind: 'job', at: 'lobby', show: on, req: (s) => (s.job.now.leave <= 0 ? LOCK('올해 연차를 다 썼습니다.') : null),
    run: (s) => { s.job.now.leave -= 3; up(s, '체력', 0.8); return '연차를 붙여 사흘을 쉬었다. 평일 낮의 동네는 조용했다.'; } },
  // 졸업반과 구직 중
  { id: 'prep_doc', gives: ['자기소개서'], group: '학교', label: '자기소개서 쓰기', stress: 2, kind: 'job', at: 'lab', show: seeking, run: (s) => { init(s); s.job.prep.서류 = clamp(s.job.prep.서류 + 9); up(s, '지능', 0.9); return '있었던 일을 짧게 적고, 배운 점은 한 줄로 줄였다. 다섯 번 고치니 읽을 만하다.'; } },
  { id: 'prep_talk', gives: ['면접 연습'], group: '학교', label: '모의 면접', stress: 2, kind: 'job', at: 'lab', show: seeking, run: (s) => { init(s); s.job.prep.면접 = clamp(s.job.prep.면접 + 9); up(s, '매력', 1); return '스터디 사람들과 돌아가며 면접관을 맡았다. 말끝을 흐리는 버릇을 들켰다.'; } },
  { id: 'prep_cert', gives: ['자격증과 어학'], group: '학교', label: '자격증과 어학 공부', stress: 3, kind: 'job', at: 'lab', show: (s) => seeking(s), run: (s) => { init(s); s.job.prep.자격 = clamp(s.job.prep.자격 + 7); up(s, '지능', 1.1); return '기출문제를 시간을 재고 풀었다. 틀린 문제만 다시 묶었다.'; } },
];
// ───────── 평가와 승진 ─────────
export const gradeFor = (v) => GRADES.find(([, min]) => v >= min)[0];
const promoCut = (n) => Math.max(GRADES[2][1], 58 + n.rank * 2 - Math.min(15, (n.miss ?? 0) * 5)); // 떨어진 해마다 문턱이 조금 낮아지지만, C 평가로는 오르지 못한다
const withBoss = (n, v) => v + (n.rel.boss - 50) * 0.1; // 평가에는 윗사람과의 사이도 들어간다
export function promoView(s) {
  const n = s.job?.now; if (!n || n.rank >= 5) return null;
  const d = DEPTS[n.dept], since = mon(s) - n.rankSince, credit = n.grades.filter((g) => g.at >= n.rankSince).reduce((a, g) => a + (g.g === 'S' ? 6 : g.g === 'A' ? 3 : 0), 0), needM = RANK_MONTHS[n.rank];
  const rows = [{ label: '근무 기간', now: since + credit, need: needM, unit: '달', note: [n.carry && n.rankSince + n.carry === n.since ? `앞 회사 경력 ${n.carry}달 인정` : null, credit ? `좋은 평가로 ${credit}달 앞당김` : null].filter(Boolean).join(' · ') || null }, { label: d.st, now: Math.floor(s.stats[d.st]), need: d.st === '인맥' ? Math.max(RANK_STAT[n.rank], RANK_NET[n.rank]) : RANK_STAT[n.rank] }, { label: '평가 점수', note: '올해 성과와 윗사람과의 사이로 정해진다', now: Math.floor(withBoss(n, n.cnt ? (n.sum + n.perf) / (n.cnt + 1) : n.perf)), need: promoCut(n) }];
  if (RANK_NET[n.rank] && d.st !== '인맥') rows.push({ label: '인맥', now: Math.floor(s.stats.인맥), need: RANK_NET[n.rank] });
  if (n.rank >= 2) rows.push({ label: '팀의 신뢰', now: Math.round(n.trust), need: 45 + n.rank * 5 });
  for (const r of rows) r.ok = r.now >= r.need;
  return { next: rankName(track(n.co), n.rank + 1), rows, ok: rows.every((r) => r.ok) };
}
export function promote(s) {
  const n = s.job.now; if (!n || n.rank >= 5) return false;
  n.rank += 1; n.rankSince = mon(s); n.miss = 0; n.salary = toMan(Math.max(n.salary * 1.08, salaryFor(n.tier, n.rank, s.year)));
  if (!n.team.junior) { n.team.junior = pickPerson(s, n.dept, ['초급'], `jr${n.seq}x${n.rank}`, new Set(Object.keys(s.job.used)), AGE.junior); if (n.team.junior) { s.job.used[n.team.junior] = true; n.rel.junior = 40; } }
  s.flags[`승진:${RANKS[n.rank]}`] = true;
  return true;
}
function review(s) { // 새해 첫 달: 지난해 평가, 성과급, 연봉, 승진
  const n = s.job.now; if (n.cnt < 3) { n.sum = 0; n.cnt = 0; return; }
  const avg = withBoss(n, n.sum / n.cnt), g = gradeFor(avg), before = n.salary;
  const bonus = Math.round((n.salary / 12) * TIERS[n.tier - 1].bonus * BONUS[g] * 0.8 / 1000) * 1000;
  n.grades.push({ y: s.year - 1, g, at: mon(s) - 1 }); n.bad = g === 'C' ? n.bad + 1 : 0;
  if (bonus > 0) pay(s, `${n.name} 성과급`, bonus);
  // 근무 기간 줄은 이번 평가의 앞당김까지 넣고, 성과 줄은 한 해 평균으로 다시 본다.
  const v2 = promoView(s), rows = (v2?.rows ?? []).map((r) => (r.label === '평가 점수' ? { ...r, now: Math.floor(avg), ok: Math.floor(avg) >= r.need && g !== 'C' } : r)), up1 = !!v2 && rows.every((r) => r.ok);
  n.salary = toMan(n.salary * (1 + RAISE[g]));
  const old = rankOf(s), due = !!v2 && v2.rows[0].ok; if (up1) promote(s); else if (due) n.miss += 1;
  n.sum = 0; n.cnt = 0; n.leave = 15 + Math.min(10, Math.floor((mon(s) - n.since) / 24));
  queue(s, 'jb_eval', { g, bonus, before, after: n.salary, up: up1, old, rank: rankOf(s), miss: !up1 ? rows.find((r) => !r.ok)?.label ?? null : null });
  if (n.bad >= 2 && !locked(s)) queue(s, 'jb_warn', {}); // 복무 중에는 내보내지 못한다
}
// ───────── 달 넘김 ─────────
export function onMonth(s) {
  const j = init(s), st = stageOf(s); if (s.ended) return s;
  // 특성화고 취업: 졸업한 3월에 실습하던 곳으로 간다.
  if (s.flags.고졸취업 && st === '사회인' && !j.now && !j.past.length && !j.next && !s.company && !s.companyMeta?.closedAt && !s.companyMeta?.sold) {
    const m = majorOf(s), co = { 조리: 'w105', 패션: 'w109', 회계: 'w107', 미용: 'w106', 디자인: 'w101' }[m] ?? 'w108', c = companyById(co);
    join(s, { co, name: c.name, tier: 1, dept: c.depts[0], kind: '신입', rank: 0, salary: salaryFor(1, 0, s.year) });
    return cut(s);
  }
  if (inArmy(s) && !j.now?.service) { // 복무 중에는 휴직. 답을 기다리던 원서와 합격은 입대하면서 끝난다. 그해 평가도 새로 센다.
    j.applied = []; j.offers = []; j.next = null; if (j.now) { j.now.sum = 0; j.now.cnt = 0; } return s;
  }
  if (j.next && st === '대학' && j.next.at < gradMonth(s)) { s.log.push(`졸업이 늦어져 ${j.next.name} 입사가 취소됐습니다.`); cancelNext(s); }
  // 지원 결과
  const docs = [];
  for (const a of [...j.applied]) {
    if (a.step === '서류' && a.at < mon(s)) {
      const c = companyById(a.co), pass = docScore(s, c, a.dept) + (roll(s, `doc${a.co}`) - 0.5) * 22 >= DOC_CUT[a.tier - 1];
      if (pass) { a.step = '면접'; a.at = mon(s); a.face = pickPerson(s, a.dept, ['핵심', '임원'], `face${a.co}`, new Set(Object.keys(j.used)), AGE.boss); } else { j.applied = j.applied.filter((x) => x !== a); j.fails += 1; }
      docs.push({ name: a.name, pass });
    } else if (a.step === '면접' && a.at < mon(s)) { j.applied = j.applied.filter((x) => x !== a); docs.push({ name: a.name, pass: false, skip: true }); }
    else if (a.step === '결과' && a.at < mon(s)) { const r = settleTalk(s, a); docs.push({ name: a.name, pass: r.pass, final: true }); }
  }
  if (docs.length) queue(s, 'jb_result', { docs });
  for (const o of [...j.offers]) if (o.until < mon(s)) j.offers = j.offers.filter((x) => x !== o);
  if (j.next && mon(s) >= j.next.at && st === '사회인') { const o = j.next; j.next = null; if (!s.company) join(s, o); return cut(s); }
  const n = j.now;
  if (n) {
    if (st !== '사회인') return s;
    if (n.lock && mon(s) >= n.lock) { n.lock = 0; n.service = false; s.flags.복무마침 = true; queue(s, 'jb_service_end', { name: n.name }); }
    j.exp += 1; pay(s, `${n.name} 월급`, netMonthly(n.salary));
    const gift = TIERS[n.tier - 1].gift; if (gift && holidaysOf(s).some((h) => h !== '생일')) pay(s, `${n.name} 명절 상여`, Math.round((n.salary / 12) * gift * 0.9 / 1000) * 1000);
    if (n.task && n.task.did < n.task.need) { n.perf = clamp(n.perf - 4); n.rel.boss = clamp(n.rel.boss - 1); }
    if (!n.did) n.perf = clamp(n.perf - 4);
    toneMonth(s);
    if (s.burnt?.at(-1) === mon(s)) { n.perf = clamp(n.perf - 15); n.trust = clamp(n.trust - 3); } // 번아웃이 온 달
    n.sum += n.perf; n.cnt += 1;
    if (s.month === 1) review(s);
    n.perf = clamp(n.perf - (n.perf - 45) * 0.6); n.trust = clamp(n.trust - 1);
    n.idea = 0; n.lunch = 0; n.dinner = 0; n.peerN = 0; n.juniorN = 0; n.did = 0; newTask(s);
    if (!j.next && !n.lock && mon(s) - n.since >= 18 && n.tier < 5 && n.perf >= 48 && s.stats.인맥 >= 76 && mon(s) - (j.hunted ?? 0) >= 18 && roll(s, 'hunt') < 0.12) hunt(s);
  }
  return cut(s);
}
function hunt(s) { // 먼저 오는 이직 제안: 같은 부서, 한 단계 위까지
  const j = s.job, n = j.now, list = COMPANIES.filter((c) => c.id !== n.co && !c.track && !c.exam && c.depts.includes(n.dept) && (c.tier === n.tier || c.tier === n.tier + 1) && s.year >= (c.from ?? 0) && needsOf(s, c, n.dept).every((x) => x.ok));
  if (!list.length) return; const c = list[Math.floor(roll(s, 'who') * list.length)], rank = careerRank(s);
  j.hunted = mon(s); queue(s, 'jb_hunt', { co: c.id, name: c.name, tier: c.tier, dept: n.dept, kind: '경력', rank, rankName: rankName(c.track, rank), salary: toMan(Math.max(salaryFor(c.tier, rank, s.year), n.salary * 1.15)) });
}
const cut = (s) => { const d = jobSlots(s); if (d) s.capacity = Math.max(3, s.capacity - d); return s; };

// ───────── 화면과 할 일 ─────────
export function todos(s) {
  const j = s.job, out = []; if (!j || (inArmy(s) && !j.now?.service)) return out;
  for (const a of j.applied) if (a.step === '면접') out.push({ tag: '면접', title: `${a.name} 면접 보기`, sub: '이번 달 안에', hot: true, warn: `${a.name} 면접을 아직 보지 않았습니다. 넘기면 기회가 사라집니다.` });
  for (const o of j.offers) out.push({ tag: '합격', title: `${o.name}에 답하기`, sub: o.until > mon(s) ? '다음 달까지' : '이번 달까지', hot: true, warn: o.until > mon(s) ? null : `${o.name} 합격에 아직 답하지 않았습니다. 넘기면 합격이 사라집니다.` });
  const t = taskInfo(s); if (t && on(s)) out.push({ tag: '업무', title: t.label, sub: `${t.did}/${t.need}`, done: t.done });
  return out;
}
export const mateOf = (id) => { const h = id ? hireById(id) : null; return h ? { id: h.id, name: h.이름, sex: h.성별, field: h.직군, good: h.특기, weak: h.약점 } : null; };
export const teamView = (s) => { const n = s.job?.now; return n ? [['boss', '윗사람'], ['peer', '옆자리 동료'], ['junior', '후배']].map(([k, role]) => ({ key: k, role, rel: Math.round(n.rel[k]), ...mateOf(n.team[k]) })).filter((x) => x.id) : []; };
export const relWord = (v) => (v >= 80 ? '서로 믿는 사이' : v >= 60 ? '편한 사이' : v >= 35 ? '함께 일하는 사이' : '서먹한 사이');
export const yearsText = (m) => `${Math.floor(m / 12) ? `${Math.floor(m / 12)}년 ` : ''}${m % 12 ? `${m % 12}개월` : ''}`.trim() || '이번 달부터';
// 지금 하는 일 한 줄. 홈, 엔딩, 사람 소개에서 같이 쓴다.
export const jobLine = (s) => { const n = s.job?.now; return n ? `${n.name} ${n.dept} ${rankOf(s)}` : null; };

// ───────── 이야기 연결 ─────────
export function install() {
  addActions(JOB_ACTIONS);
  onTokens('job', (s) => { const n = s.job?.now; if (!n) return s.job?.past?.length ? { oldco: s.job.past.at(-1).name } : null; const p = (k) => { const m = mateOf(n.team[k]); return m ? { id: m.id, name: m.name } : null; }; return { co: { name: n.name }, dept: { name: n.dept }, rank: { name: rankOf(s) }, boss: p('boss'), peer: p('peer'), junior: p('junior'), task: { name: taskInfo(s)?.label }, oldco: { name: s.job.past.at(-1)?.name } }; });
  // when.job: { tier, rank, months, perf, trust, skill, boss, peer, junior: [최소, 최대] 또는 최솟값, dept: [...], field: [...], shop, remote, track, junior있음: hasJunior, none(직장 없음), exp }
  onCond('job', (s, c) => {
    const n = s.job?.now; if (c.none) return !n && (c.exp == null || inRange(s.job?.exp ?? 0, c.exp)); if (!n) return false;
    const co = companyById(n.co), val = { tier: n.tier, rank: n.rank, months: mon(s) - n.since, perf: n.perf, trust: n.trust, skill: n.skill, boss: n.rel.boss, peer: n.rel.peer, junior: n.team.junior ? n.rel.junior : -1, exp: s.job.exp, otRun: n.otRun ?? 0 };
    for (const k of Object.keys(val)) if (c[k] != null && !inRange(val[k], c[k])) { const min = Array.isArray(c[k]) ? c[k][0] : c[k], word = { perf: '성과', trust: '팀의 신뢰', skill: '업무 실력' }[k]; return word && val[k] < min ? `${word} ${min} 필요 · 지금 ${Math.floor(val[k])}` : false; }
    if (c.dept && !c.dept.includes(n.dept)) return false; if (c.field && !c.field.includes(co?.field)) return false;
    if (c.shop != null && !!co?.shop !== c.shop) return false; if (c.remote != null && isRemote(s) !== c.remote) return false;
    if (c.tone && ![c.tone].flat().includes(n.tone)) return false; if (c.track != null && (co?.track ?? '일반') !== c.track) return false; if (c.hasJunior && !n.team.junior) return false; if (c.peers && !n.team.peer) return false;
    return true;
  });
  // effect.job: { perf, trust, skill, boss, peer, junior: 더할 값, raise: 연봉 비율(0.05), promote: true, quit: '이유', pay: 월급 몇 달 치, leave: 연차, prep: { 서류, 면접, 자격 } }
  onEffect('job', (s, f) => {
    const j = init(s), n = j.now; for (const [k, v] of Object.entries(f.prep ?? {})) j.prep[k] = clamp(j.prep[k] + v); if (!n) return;
    for (const k of ['perf', 'trust', 'skill']) if (f[k]) n[k] = clamp(n[k] + f[k]); for (const k of ['boss', 'peer', 'junior']) if (f[k]) n.rel[k] = clamp(n.rel[k] + f[k]);
    if (f.raise) n.salary = toMan(n.salary * (1 + f.raise)); if (f.pay) pay(s, `${n.name} 특별 상여`, Math.round((n.salary / 12) * f.pay * 0.85 / 1000) * 1000); if (f.leave) n.leave = Math.max(0, n.leave + f.leave);
    if (f.promote) promote(s); if (f.tone) n.tone = f.tone; if (f.lock) { n.lock = mon(s) + f.lock; n.service = true; Object.assign(j, { applied: [], offers: [], next: null }); s.queue = s.queue.filter((id) => !['jb_hunt', 'jb_warn'].includes(id)); } if (f.quit) leave(s, f.quit, f.severance ?? 0);
  });
  coreOnMonth(onMonth);
}
