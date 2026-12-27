// 회사의 팀, 팀장, 팀원 공채, 교육. 순수 함수, DOM 없음. 팀 표는 data/teams.js.
import { TEAMS, CREW_MAX } from '../data/teams.js';
import * as co from './company.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const no = (why) => ({ ok: false, why });
const SLOT = '이번 달 활동 칸을 다 썼습니다.';
const mine = (s, o = {}) => (o.second ? s.company2 : s.company);
const HALF = 0.5; // 가만히 두면 채워지는 자리. 그 위로는 직접 뽑아야 한다.
export const PLUS_MAX = 3, HEAD_PAY = 1.1, ALL_GAP = 6;

export function init(c) { // 예전 저장도 여기서 채운다
  if (!c || c.crew) return c;
  c.crew = Object.fromEntries(TEAMS[c.industry].map((t) => [t.id, HALF])); c.crewSkill = 30; c.trainAt = null; return c;
}
export const teamsOf = (c) => TEAMS[c.industry];
export const openTeams = (c) => teamsOf(c).filter((t) => t.from <= c.stage);
export const teamById = (c, id) => teamsOf(c).find((t) => t.id === id);
export const nameOf = (m) => co.hireById(m.id)?.이름 ?? '직원';
const roleOf = (m) => co.hireById(m.id)?.직군;
// 정해 준 팀, 없으면 직군에 맞는 팀, 그 팀이 아직 없으면 첫 팀
export function teamOf(c, m) {
  const open = openTeams(c); return (open.find((t) => t.id === m.team) ?? open.find((t) => t.roles.includes(roleOf(m))) ?? open[0]).id;
}
export const membersOf = (c, id) => c.staff.filter((m) => teamOf(c, m) === id);
export const headOf = (c, id) => c.staff.find((m) => m.head && teamOf(c, m) === id) ?? null;
export const fits = (c, m, id) => !!teamById(c, id)?.roles.includes(roleOf(m));

// ---------- 팀의 힘 (0~1) ----------
const NEED = [3, 5, 8, 12, 16];
export function power(s, c, id) {
  init(c); const t = teamById(c, id); if (!t || t.from > c.stage) return null;
  const list = membersOf(c, id), h = headOf(c, id), worth = (m) => co.gradeOf(s, m).실력구간 * (fits(c, m, id) ? 1 : 0.55) * (m.learn ? 0.7 : 1);
  const crew = (c.crew[id] ?? HALF) * (0.7 + 0.6 * c.crewSkill / 100), people = clamp(list.reduce((a, m) => a + worth(m), 0) / NEED[c.stage - 1], 0, 1), lead = h ? clamp(worth(h) / 5 * 0.6 + (h.lead ?? 0) / 100 * 0.4, 0, 1) : 0;
  return clamp(0.35 * crew + 0.4 * people + 0.25 * lead, 0, 1);
}
export const WORD = ['비어 있음', '버티는 중', '제 몫을 함', '든든함', '최고의 팀'];
export const wordOf = (v) => WORD[v < 0.12 ? 0 : v < 0.3 ? 1 : v < 0.5 ? 2 : v < 0.72 ? 3 : 4];
const BASE = 0.25; // 아무것도 하지 않은 팀의 힘. 이보다 세면 이득, 약하면 손해다.
const edge = (s, c, id) => { const v = power(s, c, id); return v == null ? 0 : v - BASE; };
export function effects(s, c) {
  init(c);
  return { sell: 1 + 0.2 * edge(s, c, 'sell'), goods: 1 - 0.25 * edge(s, c, 'run'), make: 1.2 * edge(s, c, 'make'), grow: 1 + 0.8 * edge(s, c, 'grow'), rep: 0.5 * edge(s, c, 'people'), stay: 0.12 * edge(s, c, 'people'), office: 1 - 0.12 * edge(s, c, 'money') };
}

// ---------- 이름 없는 팀원 ----------
export const crewMax = (c) => CREW_MAX[c.stage - 1];
export const crewOf = (c, id) => Math.round((init(c).crew[id] ?? HALF) * crewMax(c));
export const crewTotal = (c) => openTeams(init(c)).reduce((a, t) => a + crewOf(c, t.id), 0);
export function crewRate(c) { const l = openTeams(init(c)); return 0.96 + 0.08 * l.reduce((a, t) => a + (c.crew[t.id] ?? HALF), 0) / l.length; } // 사람을 채울수록 인건비가 는다. 절반이면 1배
const crewStep = (c) => Math.max(1, Math.round(crewMax(c) * 0.25));
const unit = (c) => co.BASE[c.stage - 1];
export function recruitInfo(s, c, id) {
  const t = teamById(c, id); if (!t || t.from > c.stage) return no(`${t?.from ?? 1}단계부터 생기는 팀입니다.`);
  const room = crewMax(c) - crewOf(c, id), n = Math.min(crewStep(c), room); if (n <= 0) return no('자리가 모두 찼습니다.');
  const cost = Math.round(unit(c) * 0.25 * n / crewMax(c) / 1e4) * 1e4;
  if (s.used >= s.capacity) return { ...no(SLOT), n, cost }; if (c.cash < cost) return { ...no('회사 돈이 모자랍니다.'), n, cost };
  return { ok: true, n, cost };
}
export function recruit(s, id, opts = {}) {
  const c = mine(s, opts); if (!c) return no('회사가 없습니다.'); const r = recruitInfo(s, init(c), id); if (!r.ok) return r;
  s.used += 1; pay(c, r.cost); c.crew[id] = clamp((crewOf(c, id) + r.n) / crewMax(c), 0, 1); c.crewSkill = Math.max(10, c.crewSkill - 1.5);
  return { ok: true, ...r, text: `${teamById(c, id).name}에 새 사람 ${r.n}명이 들어왔습니다.` };
}
const pay = (c, v) => { c.cash -= v; c.earned = (c.earned ?? 0) - v; };
// 단계가 오르면 자리가 늘어 비율이 내려간다. 다니던 사람은 그대로다.
export function onPromote(c) { init(c); const k = CREW_MAX[c.stage - 2] / CREW_MAX[c.stage - 1]; for (const id in c.crew) c.crew[id] = Math.max(0.25, c.crew[id] * k); }

// ---------- 배치와 팀장 ----------
const member = (c, id) => c?.staff.find((m) => m.id === id);
export function move(s, id, team, opts = {}) {
  const c = mine(s, opts), m = member(c, id), t = c && teamById(c, team); if (!m) return no('우리 직원이 아닙니다.');
  if (!t || t.from > c.stage) return no('아직 없는 팀입니다.'); if (teamOf(c, m) === team) return no('이미 그 팀에 있습니다.');
  if (m.head) unseat(m); m.team = team; return { ok: true, text: `${nameOf(m)} 직원이 ${t.name}으로 자리를 옮겼습니다.` };
}
function unseat(m) { m.head = false; m.salary = Math.round(m.salary / HEAD_PAY / 1e4) * 1e4; }
export function appoint(s, id, opts = {}) {
  const c = mine(s, opts), m = member(c, id); if (!m) return no('우리 직원이 아닙니다.'); if (m.head) return no('이미 팀장입니다.');
  const team = teamOf(c, m), old = headOf(c, team); if (old) { unseat(old); old.hurt = true; }
  m.team = team; m.head = true; m.hurt = false; m.salary = Math.round(m.salary * HEAD_PAY / 1e4) * 1e4;
  return { ok: true, old: old ? nameOf(old) : null, text: `${nameOf(m)} 직원이 ${teamById(c, team).name}의 팀장이 됐습니다.${old ? ` ${nameOf(old)} 직원은 팀원으로 돌아갔습니다.` : ''}` };
}
export function dismiss(s, id, opts = {}) {
  const m = member(mine(s, opts), id); if (!m?.head) return no('팀장이 아닙니다.'); unseat(m); m.hurt = true; return { ok: true, text: `${nameOf(m)} 직원이 팀장 자리에서 내려왔습니다. 조금 서운해 보입니다.` };
}

// ---------- 교육 ----------
export const COURSES = { skill: { name: '실무 교육', months: 3, does: '맡은 일의 실력이 오릅니다.' }, lead: { name: '리더 교육', months: 3, does: '팀장이 됐을 때 팀이 더 잘 움직입니다.' } };
export function trainInfo(s, c, id, kind) {
  const m = member(c, id), k = COURSES[kind]; if (!m || !k) return no('없는 선택입니다.'); const g = co.gradeOf(s, m), cost = Math.round(co.salaryOf(g.등급, s.year) / 8 / 1e4) * 1e4;
  if (m.learn) return { ...no(`교육 중입니다. ${m.learn.left}달 남았습니다.`), cost };
  if (kind === 'skill' && (g.실력구간 >= 5 || (m.plus ?? 0) >= PLUS_MAX)) return { ...no('더 배울 것이 없습니다.'), cost }; if (kind === 'lead' && (m.lead ?? 0) >= 100) return { ...no('더 배울 것이 없습니다.'), cost };
  if (s.used >= s.capacity) return { ...no(SLOT), cost }; if (c.cash < cost) return { ...no('회사 돈이 모자랍니다.'), cost }; return { ok: true, cost };
}
export function train(s, id, kind, opts = {}) {
  const c = mine(s, opts); if (!c) return no('회사가 없습니다.'); const r = trainInfo(s, init(c), id, kind); if (!r.ok) return r;
  const m = member(c, id); s.used += 1; pay(c, r.cost); m.learn = { kind, left: COURSES[kind].months }; return { ok: true, ...r, text: `${nameOf(m)} 직원이 ${COURSES[kind].name}을 시작했습니다.` };
}
export function trainAllInfo(s, c) {
  init(c); const cost = Math.round(Math.max(c.avgRev, unit(c) * 0.3) * 0.12 / 1e4) * 1e4, now = s.year * 12 + s.month - 1, wait = c.trainAt == null ? 0 : ALL_GAP - (now - c.trainAt);
  if (wait > 0) return { ...no(`${wait}달 뒤에 다시 할 수 있습니다.`), cost }; if (s.used >= s.capacity) return { ...no(SLOT), cost }; if (c.cash < cost) return { ...no('회사 돈이 모자랍니다.'), cost }; return { ok: true, cost };
}
export function trainAll(s, opts = {}) {
  const c = mine(s, opts); if (!c) return no('회사가 없습니다.'); const r = trainAllInfo(s, c); if (!r.ok) return r;
  s.used += 1; pay(c, r.cost); c.trainAt = s.year * 12 + s.month - 1; c.crewSkill = clamp(c.crewSkill + 14, 0, 100); c.rep = clamp(c.rep + 2, 0, 100); c.care += 1; c.careYear += 1;
  const up = c.staff.filter((m) => { m.lead = clamp((m.lead ?? 0) + 5, 0, 100); return learn(s, m, 14); }).map(nameOf);
  return { ok: true, ...r, up, text: `회사 문을 하루 닫고 다 같이 배웠습니다.${up.length ? ` ${up.join(', ')} 직원의 실력이 올랐습니다.` : ''}` };
}
// 경험이 쌓이면 실력이 한 칸 오른다. 두 칸을 키우면 등급도 오른다.
export function learn(s, m, xp) {
  if ((m.plus ?? 0) >= PLUS_MAX || co.gradeOf(s, m).실력구간 >= 5) return false;
  m.xp = (m.xp ?? 0) + xp; if (m.xp < 100) return false; m.xp -= 100; m.plus = (m.plus ?? 0) + 1; return true;
}

// ---------- 매달 ----------
export function monthly(s, c) {
  init(c); const news = [], open = openTeams(c), care = effects(s, c);
  for (const t of open) { const v = c.crew[t.id] ?? HALF; c.crew[t.id] = v < HALF ? Math.min(HALF, v + 0.06) : v - (v - HALF) * (c.rep >= 65 ? 0.015 : 0.03); }
  c.crewSkill = clamp(c.crewSkill - 0.4 + (c.crewSkill < 30 ? 0.6 : 0), 0, 100); c.rep = clamp(c.rep + care.rep, 0, 100);
  for (const m of c.staff) {
    const h = headOf(c, teamOf(c, m)); let xp = 1.2 + (h && h !== m ? 0.6 + (h.lead ?? 0) / 100 : 0); if (m.head) m.lead = clamp((m.lead ?? 0) + 0.8, 0, 100);
    if (m.learn) { m.learn.left -= 1; if (m.learn.left <= 0) { if (m.learn.kind === 'skill') xp += 36; else m.lead = clamp((m.lead ?? 0) + 28, 0, 100); news.push(`${nameOf(m)} 직원이 ${COURSES[m.learn.kind].name}을 마쳤습니다.`); m.learn = null; } }
    const before = co.gradeOf(s, m).등급; if (learn(s, m, xp)) { const now = co.gradeOf(s, m).등급; news.push(now !== before ? `${nameOf(m)} 직원이 ${now}급으로 컸습니다.` : `${nameOf(m)} 직원의 실력이 올랐습니다.`); }
  }
  return news;
}
