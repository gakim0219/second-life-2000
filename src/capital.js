// 회사에 닥치는 일, 상장, 주가, 배당, 주주총회. 순수 함수, DOM 없음. 글과 값은 data/biz_turns.js.
import { TURNS, IPO, FIRST_DAY, AGM, RAID, RAIDERS } from '../data/biz_turns.js';
import * as co from './company.js';
import * as invest from './invest.js';
import { tierOf } from './rules.js';
import { oddsWord } from './events.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mon = (s) => s.year * 12 + s.month - 1;
const no = (why) => ({ ok: false, why });
const slotOf = (s, c) => (s.company2 === c ? 2 : 1);
const byKey = (s, k) => (String(k) === '2' ? s.company2 : s.company);
const lim = (v) => clamp(v, 0, 100);
export const give = (s, label, amount, key = null) => { if (invest.isLoaded()) invest.addMoney(s, label, amount, key); else s.cash += Math.round(amount); };
export const chanceOf = (s, st) => clamp(0.3 + 0.09 * tierOf(s.stats[st]), 0.3, 0.9);
const DIV_NET = 0.846; // 배당 소득세를 뗀 몫

// ---------- 고른 결과를 회사에 적용 ----------
export function applyOutcome(s, c, o) {
  if (o.rev && o.months) c.wind = { rev: o.rev, left: o.months };
  if (o.cash) { const v = Math.round(o.cash * Math.max(c.avgRev, co.BASE[c.stage - 1] * 0.3)); c.cash += v; c.earned = (c.earned ?? 0) + v; }
  if (o.p) c.p = lim(c.p + o.p);
  if (o.rep) c.rep = lim(c.rep + o.rep);
  if (o.care) { c.care += o.care; c.careYear += o.care; }
  if (o.mood && c.stock) c.stock.mood = clamp(c.stock.mood + o.mood, -0.6, 0.6);
}
const roll = (s, ch, tag) => (ch.st ? (co.rnd(s, tag) < chanceOf(s, ch.st) ? ch.win : ch.lose) : ch);
const view = (s, list, extra = () => ({})) => list.map((ch) => ({ label: ch.label, ok: true, ...(ch.st ? { st: ch.st, odds: oddsWord(chanceOf(s, ch.st)) } : {}), ...extra(ch) }));

// ---------- 닥치는 일 ----------
const turnOf = (id) => TURNS.find((t) => t.id === id);
function maybeTurn(s, c) {
  if (c.turn || c.crisis || c.retired || c.ipo) return;
  const born = c.founded.year * 12 + c.founded.month - 1, last = c.turnAt ?? born + 4;
  if (mon(s) - last < 7 || co.rnd(s, `turn${slotOf(s, c)}`) > 0.17) return;
  c.turnSeen ??= []; let pool = TURNS.filter((t) => !c.turnSeen.includes(t.id)); if (!pool.length) { c.turnSeen = c.turnSeen.slice(-3); pool = TURNS.filter((t) => !c.turnSeen.includes(t.id)); }
  const t = pool[Math.floor(co.rnd(s, `which${slotOf(s, c)}`) * pool.length)];
  c.turn = { id: t.id, at: mon(s) }; c.turnAt = mon(s); c.turnSeen.push(t.id);
}
function resolveTurn(s, c, i) {
  const t = turnOf(c.turn.id), ch = t.choices[i] ?? t.choices[t.idle], o = roll(s, ch, `t${t.id}`);
  c.turn = null; applyOutcome(s, c, o); return o.text;
}

// ---------- 상장 준비 ----------
export function ipoReady(s, c) {
  if (c.listed) return no('이미 상장했습니다.'); if (c.stage < 4) return no('4단계부터 상장할 수 있습니다.');
  if (c.profitYears < 3) return no(`3년 연속 흑자가 필요합니다. 지금 ${c.profitYears}년째입니다.`); return { ok: true };
}
export function startIpo(s, opts = {}) {
  const c = opts.second ? s.company2 : s.company; if (!c) return no('회사가 없습니다.');
  const r = ipoReady(s, c); if (!r.ok) return r; if (c.ipo) return no('이미 준비하고 있습니다.');
  if (s.used >= s.capacity) return no('이번 달 활동 칸을 다 썼습니다.');
  s.used += 1; c.ipo = { step: 'books', next: mon(s) + 1, score: 0, open: false };
  s.log.push(`${c.name}의 상장 준비를 시작했습니다.`); return { ok: true, text: '상장 준비를 시작했습니다. 다음 달부터 회계사들이 장부를 봅니다.' };
}
const NEXT = { books: 'tour', tour: 'price' };
export const IPO_STEPS = ['books', 'tour', 'price'];
export const IPO_NAMES = { books: '장부 점검', tour: '투자자 만나기', price: '첫 값 정하기', day: '상장 첫날' };
function resolveIpo(s, c, i, env) {
  const step = c.ipo.step;
  if (step === 'day') { c.ipo = null; return ''; }
  const ch = IPO[step].choices[i] ?? IPO[step].choices[0], o = roll(s, ch, `ipo${step}`);
  c.ipo.score += o.add ?? 0;
  if (step !== 'price') { c.ipo.step = NEXT[step]; c.ipo.open = false; c.ipo.next = mon(s) + 2; return o.text; }
  const r = co.goPublic(s, { second: s.company2 === c, price: ch.price, force: true });
  if (!r.ok) { c.ipo = null; return r.why; }
  const t = trend(s, env), want = c.ipo.score * 0.05 + t * 0.6 + (1 - ch.price) * 1.3 + (co.rnd(s, 'day1') - 0.5) * 0.45, up = clamp(want, -0.32, 1);
  const k = up > 0.12 ? 'hot' : up < -0.04 ? 'cold' : 'calm';
  c.stock.price = tick(c.stock.price * (1 + up)); c.stock.hist = [c.stock.start, c.stock.price]; c.stock.mood = up * 0.25;
  c.ipo = { step: 'day', open: true, kind: k };
  return o.text;
}
const trend = (s, env) => { const f = env?.index; if (!f) return 0; const a = f(s.year, s.month), b = f(s.year - 1, s.month); return a > 0 && b > 0 ? clamp(a / b - 1, -0.4, 0.5) : 0; };

// ---------- 주식 ----------
export const tick = (p) => { const u = p < 5000 ? 5 : p < 20000 ? 10 : p < 50000 ? 50 : p < 200000 ? 100 : 500; return Math.max(100, Math.round(p / u) * u); };
// value: 회사 전체 값(새 돈이 들어오기 전), raise: 새 주식(전체의 15%)을 팔아 받은 돈
export function makeStock(s, value, raise) {
  const whole = Math.max(1e8, raise > 0 ? raise / 0.15 : value), shares = Math.max(1000, Math.round(whole / 2e4 / 1000) * 1000), start = tick(whole / shares);
  return { shares, price: start, start, hist: [start], mood: 0, at: mon(s), soldAt: null, raidAt: null };
}
export const capOf = (c) => (c.stock ? c.stock.price * c.stock.shares : null);
function movePrice(s, c, env) {
  const k = c.stock; k.mood *= 0.86;
  const fair = Math.max(100, co.rawValue(s, c) / k.shares) * Math.exp(k.mood), f = env?.index;
  let m = 0; if (f) { const a = f(s.year, s.month), b = s.month === 1 ? f(s.year - 1, 12) : f(s.year, s.month - 1); if (a > 0 && b > 0) m = Math.log(a / b); }
  const tag = `px${slotOf(s, c)}`, noise = (co.rnd(s, tag) + co.rnd(s, `${tag}b`) + co.rnd(s, `${tag}c`) - 1.5) * 0.13;
  k.price = tick(k.price * Math.exp(clamp(0.16 * Math.log(fair / k.price) + 0.8 * m + noise, -0.4, 0.4)));
  k.hist.push(k.price); if (k.hist.length > 60) k.hist.shift();
}
const LOCK = 6;
export function stakeInfo(s, c) {
  if (!c?.stock) return no('상장한 뒤에 팔 수 있습니다.');
  const wait = Math.max(LOCK - (mon(s) - c.stock.at), c.stock.soldAt != null ? 6 - (mon(s) - c.stock.soldAt) : 0);
  if (wait > 0) return no(`${wait}달 뒤에 팔 수 있습니다.`); if (c.equity <= 5) return no('더 팔 주식이 없습니다.');
  return { ok: true, pct: 5, amount: Math.round(capOf(c) * 0.05 * 0.95 * 0.78) }; // 한꺼번에 파는 값(5% 싸게)에서 양도세를 뗀 돈
}
export function sellStake(s, opts = {}) {
  const c = opts.second ? s.company2 : s.company, r = stakeInfo(s, c); if (!r.ok) return r;
  c.equity -= r.pct; c.stock.soldAt = mon(s); c.stock.mood = clamp(c.stock.mood - 0.05, -0.6, 0.6);
  give(s, `${c.name} 주식을 판 돈`, r.amount); s.log.push(`${c.name} 주식을 조금 팔았습니다.`); return { ok: true, ...r };
}

// ---------- 주주총회 ----------
function agmKind(c) { const h = c.stock.hist, a = h.at(-1), b = h.at(-13) ?? h[0], r = a / b - 1; return r > 0.12 ? 'up' : r < -0.15 ? 'down' : 'flat'; }
export const payable = (c) => Math.max(0, Math.min(c.lastProfit ?? 0, c.cash * 0.6));
function resolveAgm(s, c, i) {
  const ch = AGM[c.agm.kind].choices[i] ?? AGM[c.agm.kind].choices[1]; c.agm = null; applyOutcome(s, c, ch);
  if (ch.div) {
    const all = Math.round(payable(c) * ch.div), mine = Math.round(all * c.equity / 100 * DIV_NET);
    if (all > 0) { c.cash -= all; c.earned = (c.earned ?? 0) - all; c.lastDiv = { year: s.year, all, mine }; give(s, `${c.name} 배당`, mine, 'dividends'); }
  }
  if (ch.buy) {
    const k = c.stock, n = Math.min(Math.floor(k.shares * ch.buy), Math.floor(Math.max(0, c.cash) * 0.3 / k.price));
    if (n > 0) { c.cash -= n * k.price; c.earned = (c.earned ?? 0) - n * k.price; c.equity = Math.min(100, c.equity * k.shares / (k.shares - n)); k.shares -= n; }
  }
  return ch.text;
}

// ---------- 경영권 다툼 ----------
function maybeRaid(s, c) {
  const k = c.stock; if (c.raid || c.retired || c.equity >= 34 || mon(s) - (k.raidAt ?? k.at) < 30) return;
  const top = Math.max(...k.hist.slice(-24)); if (k.price > top * 0.8 || co.rnd(s, 'raid') > 0.12) return;
  c.raid = { who: RAIDERS[Math.floor(co.rnd(s, 'raider') * RAIDERS.length)] }; k.raidAt = mon(s);
}
const raidCost = (c) => Math.round(capOf(c) * 0.05);
function resolveRaid(s, c, i) {
  const ch = RAID.choices[i] ?? RAID.choices[2];
  if (ch.own && s.cash < raidCost(c)) return null;
  const who = c.raid.who, o = roll(s, ch, 'vote'); c.raid = null;
  if (ch.own) { give(s, `${c.name} 주식을 산 돈`, -raidCost(c)); c.equity = Math.min(100, c.equity + 5); }
  applyOutcome(s, c, o); if (o.out) { c.retired = true; s.log.push(`${c.name}의 대표 자리에서 밀려났습니다. 주식은 그대로 내 것입니다.`); }
  return o.text.replaceAll('{who}', who);
}

// ---------- 매달 ----------
export function monthly(s, c, env) {
  if (c.wind) { c.wind.left -= 1; if (c.wind.left <= 0) c.wind = null; }
  if (c.turn && mon(s) - c.turn.at >= 1) { const t = turnOf(c.turn.id); s.log.push(`${t.title}: ${resolveTurn(s, c, t.idle)}`); } // 고르지 않고 한 달이 지났다
  if (c.agm && mon(s) - c.agm.at >= 1) resolveAgm(s, c, 1);
  if (c.listed && !c.stock) c.stock = makeStock(s, co.rawValue(s, c), 0); // 예전 저장: 상장만 되어 있고 주가가 없다
  if (c.stock) { movePrice(s, c, env); if (s.month === 3 && mon(s) - c.stock.at >= 6) c.agm = { kind: agmKind(c), at: mon(s) }; maybeRaid(s, c); }
  if (c.ipo && !c.ipo.open && mon(s) >= c.ipo.next) c.ipo.open = true;
  maybeTurn(s, c);
}

// ---------- 장면 ----------
export function scenes(s) {
  const out = [];
  for (const [c, k] of [[s.company, 1], [s.company2, 2]]) {
    if (!c) continue;
    if (c.turn) { const t = turnOf(c.turn.id); out.push({ id: `turn:${k}`, title: t.title, text: t.text, kind: '회사', bg: ['biz-room'], choices: view(s, t.choices) }); }
    if (c.ipo?.open && c.ipo.step !== 'day') { const t = IPO[c.ipo.step]; out.push({ id: `ipo:${k}:${c.ipo.step}`, title: t.title, text: t.text, kind: '회사', bg: t.bg, choices: view(s, t.choices) }); }
    if (c.ipo?.open && c.ipo.step === 'day') { const [title, text] = FIRST_DAY[c.ipo.kind]; out.push({ id: `ipo:${k}:day`, title, text, kind: '회사', bg: ['biz-ipo', 'biz-room'], choices: [{ label: '회사로 돌아간다', ok: true }] }); }
    if (c.agm && c.stock) { const t = AGM[c.agm.kind]; out.push({ id: `agm:${k}`, title: t.title, text: t.text, kind: '회사', bg: ['dc-agm', 'biz-room'], choices: view(s, t.choices) }); }
    if (c.raid && c.stock) out.push({ id: `raid:${k}`, title: RAID.title, text: RAID.text.replaceAll('{who}', c.raid.who), kind: '회사', bg: RAID.bg, choices: view(s, RAID.choices, (ch) => (ch.own ? { cost: raidCost(c), ok: s.cash >= raidCost(c), why: '내 돈이 모자랍니다.' } : {})) });
  }
  return out;
}
export function choose(s, id, i, env) {
  const [kind, k] = id.split(':'), c = byKey(s, k); if (!c) return no('회사가 없습니다.');
  const has = kind === 'turn' ? c.turn : kind === 'ipo' ? c.ipo?.open : kind === 'agm' ? c.agm : kind === 'raid' ? c.raid : null; if (!has) return no('지금 볼 수 있는 장면이 아닙니다.');
  const text = kind === 'turn' ? resolveTurn(s, c, i) : kind === 'ipo' ? resolveIpo(s, c, i, env) : kind === 'agm' ? resolveAgm(s, c, i) : resolveRaid(s, c, i);
  return text == null ? no('내 돈이 모자랍니다.') : { ok: true, text };
}
