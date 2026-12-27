// 이달의 회의, 성장 투자, 매출에서 받는 내 몫. 순수 함수, DOM 없음. 글과 값은 data/meeting.js.
import { SEASON, CLIMATE, ERA, LATER, TWISTS, POLICIES } from '../data/meeting.js';
import * as co from './company.js';
import * as teams from './teams.js';
import { tierOf } from './rules.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const no = (why) => ({ ok: false, why });
const mon = (s) => s.year * 12 + s.month - 1;
const mine = (s, o = {}) => (o.second ? s.company2 : s.company);
const at = (v, g) => (Array.isArray(v) ? v[g] : v ?? 0);

// ---------- 이달의 상황 ----------
export function situation(s, c, m = mon(s), env = co.env()) {
  const year = Math.floor(m / 12), month = m % 12 + 1, r = (tag) => co.rndAt(s, m, `${c.industry}${tag}`), mult = co.marketMult(c.industry, year, env);
  let mood = SEASON[c.industry][month - 1] * 0.7 + (mult - 1.05) * 2.2 + (r('sky') - 0.5) * 0.9;
  if (c.industry === '투자자문사' && env.index) { const a = env.index(year, month), p = Math.floor((m - 3) / 12), b = env.index(p, (m - 3) % 12 + 1); if (a > 0 && b > 0) mood = (a / b - 1) * 14; }
  const climate = mood > 0.45 ? 'hot' : mood < -0.45 ? 'cold' : 'calm';
  let w = r('twist') * TWISTS.reduce((a, t) => a + t.w, 0); const twist = TWISTS.find((t) => (w -= t.w) < 0) ?? TWISTS[0];
  const era = ERA[c.industry].find(([a, b]) => year >= a && year <= b)?.[2] ?? LATER[mult > 1.12 ? 'hot' : mult < 0.92 ? 'cold' : 'calm'];
  return { year, month, climate, twist: twist.id, texts: [era, CLIMATE[c.industry][climate], twist.text].filter(Boolean) };
}
const fitOf = (p, sit) => (p.fit?.[sit.climate] ?? 0) + (p.fit?.[sit.twist] ?? 0);
// 방침 셋과 하던 대로. 셋 가운데 하나는 늘 상황에 어울린다.
export function options(s, c, m = mon(s)) {
  const sit = situation(s, c, m), ids = Object.keys(POLICIES).filter((id) => id !== 'keep' && (!POLICIES[id].need || POLICIES[id].need === sit.twist));
  const rank = [...ids].sort((a, b) => fitOf(POLICIES[b], sit) - fitOf(POLICIES[a], sit)), best = rank[0];
  const rest = rank.slice(1).map((id) => [id, co.rndAt(s, m, `opt${id}`)]).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([id]) => id);
  const list = [best, ...rest].map((id) => [id, co.rndAt(s, m, `ord${id}`)]).sort((a, b) => a[1] - b[1]).map(([id]) => id);
  return [...list, 'keep'].map((id) => { const p = POLICIES[id]; return { id, label: p.label, aim: p.aim, team: p.team ? teams.teamById(c, p.team) : null, open: !p.team || teams.teamById(c, p.team).from <= c.stage }; });
}
export function choose(s, id, opts = {}) {
  const c = mine(s, opts); if (!c) return no('회사가 없습니다.'); if (c.retired) return no('회의는 새 대표가 이끕니다.');
  if (!options(s, c).some((o) => o.id === id)) return no('이번 달에 고를 수 없는 방침입니다.'); c.plan = { id, at: mon(s) }; return { ok: true };
}
export const planOf = (s, c) => (c.plan?.at === mon(s) ? c.plan.id : null);
// 지난달에 고른 방침의 결과. 달이 넘어간 뒤에 불린다.
export function settle(s, c) {
  const m = mon(s) - 1, id = c.plan?.at === m ? c.plan.id : 'keep', p = POLICIES[id], sit = situation(s, c, m); c.plan = null;
  if (id === 'keep' || c.retired) { c.report = { at: mon(s), id: 'keep', grade: 1, rev: 0, grow: 0, text: p.text[1] }; return { rev: 1, cost: 0, scale: 0 }; }
  const pw = teams.power(s, c, p.team) ?? 0.15, st = Math.max(tierOf(s.stats.지능), tierOf(s.stats.매력)), v = 0.6 + fitOf(p, sit) * 0.7 + (pw - 0.3) * 1.4 + (st - 3) * 0.06 + (co.rndAt(s, m, `luck${id}`) - 0.5) * 1.9;
  const g = v < 0.35 ? 0 : v < 1.25 ? 1 : v < 2.25 ? 2 : 3, k = [1, 1, 0.8, 0.6, 0.4][c.stage - 1], scale = at(p.scale, g) * k;
  if (p.p) c.p = clamp(c.p + at(p.p, g), 0, co.capP(s, c)); if (p.rep) c.rep = clamp(c.rep + at(p.rep, g), 0, 100); if (at(p.care, g)) { c.care += 1; c.careYear += 1; } if (p.xp) for (const x of c.staff) teams.learn(s, x, at(p.xp, g));
  const grow = Math.sign(at(p.scale, g)) || (at(p.p, g) > 1 || at(p.xp, g) > 2 ? 1 : 0), rev = at(p.rev, g);
  c.report = { at: mon(s), id, grade: g, rev, grow: grow > 0 ? (g >= 3 ? 2 : 1) : grow, save: at(p.cost, g) < 0, text: p.text[g] };
  return { rev: 1 + rev, cost: at(p.cost, g), scale };
}

// ---------- 성장 투자 ----------
export const INVEST = {
  place: { name: '시설과 매장', does: '규모가 커져 매출의 바탕이 넓어집니다.', k: 1 }, brand: { name: '광고와 이름', does: '반년 동안 매출이 늘고 평판이 좋아집니다.', k: 0.5 }, lab: { name: '연구와 품질', does: '제품력이 달마다 오릅니다.', k: 0.6 },
};
export const SIZES = [{ name: '작게', m: 0.3, f: 1 }, { name: '알맞게', m: 0.8, f: 2.2 }, { name: '크게', m: 1.5, f: 3.6 }];
const MONTHS = 6;
export function investInfo(s, c, kind, size, own) {
  const k = INVEST[kind], z = SIZES[size]; if (!k || !z) return no('없는 선택입니다.');
  const cost = Math.max(1e5, Math.round(Math.max(c.avgRev, co.BASE[c.stage - 1] * 0.3) * z.m * k.k / 1e5) * 1e5);
  if (c.push) return { ...no(`지난 투자가 자리 잡는 중입니다. ${c.push.left}달 남았습니다.`), cost }; if (c.crisis) return { ...no('회사 돈부터 채워야 합니다.'), cost };
  if (own ? s.cash < cost : c.cash < cost) return { ...no(own ? '내 돈이 모자랍니다.' : '회사 돈이 모자랍니다.'), cost };
  const v = Math.max(1, co.worth(s, c)), equity = own && c.equity < 100 ? Math.min(100, (c.equity * v + 100 * cost) / (v + cost)) : c.equity;
  return { ok: true, cost, equity: Math.round(equity * 100) / 100 };
}
// 내 돈으로 넣으면 새 주식을 받아 지분이 는다. 이미 모두 내 회사면 넣은 돈으로 적어 둔다.
export function invest(s, kind, size, own, opts = {}) {
  const c = mine(s, opts); if (!c) return no('회사가 없습니다.'); const r = investInfo(s, c, kind, size, own); if (!r.ok) return r;
  if (own) { s.cash -= r.cost; if (c.equity >= 100) c.paid = (c.paid ?? 0) + r.cost; else { if (c.stock) c.stock.shares = Math.round(c.stock.shares * (1 + r.cost / Math.max(1, co.worth(s, c)))); c.equity = r.equity; } } else { c.cash -= r.cost; c.earned = (c.earned ?? 0) - r.cost; }
  c.push = { kind, size, left: MONTHS }; return { ok: true, ...r, text: `${INVEST[kind].name}에 ${SIZES[size].name} 투자했습니다. 반년에 걸쳐 자리 잡습니다.` };
}
export function pushOf(c) {
  if (!c.push) return { rev: 1, scale: 0, p: 0, rep: 0 }; const f = SIZES[c.push.size].f, k = c.push.kind;
  return { rev: k === 'brand' ? 1 + 0.05 * f : 1, scale: k === 'place' ? 0.011 * f * [1, 1, 0.8, 0.6, 0.4][c.stage - 1] : 0, p: k === 'lab' ? 0.8 * f : 0, rep: k === 'brand' ? 0.4 * f : 0 };
}
export function pushMonth(c) { if (c.push && --c.push.left <= 0) { const n = INVEST[c.push.kind].name; c.push = null; return `${n}에 한 투자가 자리를 잡았습니다.`; } return null; }

// ---------- 매출에서 받는 내 몫 ----------
export const CUTS = [['받지 않는다', 0], ['조금', 0.01], ['보통', 0.02], ['많이', 0.04]];
export const CUT_BASE = 0.02;
export const cutOf = (c, rev, profit, level = c.cut ?? CUT_BASE) => (c.retired && !c.equity ? 0 : Math.round(Math.max(0, Math.min(rev * level * c.equity / 100, profit * 0.5))));
export function setCut(s, v, opts = {}) { const c = mine(s, opts); if (!c) return no('회사가 없습니다.'); if (!CUTS.some(([, x]) => x === v)) return no('없는 선택입니다.'); c.cut = v; return { ok: true }; }
