// 다른 회사를 사고, 하나로 만들고, 되판다. 순수 함수, DOM 없음. 회사 이름과 글은 data/targets.js.
import { TARGETS, FLAWS, MERGE, MERGE_END } from '../data/targets.js';
import * as co from './company.js';
import { tierOf } from './rules.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mon = (s) => s.year * 12 + s.month - 1;
const no = (why) => ({ ok: false, why });
const man = (v) => Math.round(v / 1e4) * 1e4;
// 앞의 세 자리만 남긴다. 흥정하는 값은 대략으로 부른다.
export const tidy = (v) => { const u = 10 ** Math.max(4, Math.floor(Math.log10(Math.max(1, v))) - 2); return Math.round(v / u) * u; };
const T = new Map(TARGETS.map((t) => [t.id, t]));
const mine = (s, o = {}) => (o.second ? s.company2 : s.company);
export const MAX_SUBS = 4;
const SLOT = '이번 달 활동 칸을 다 썼습니다.';
export const targetOf = (id) => T.get(id);
const subRevOf = (s, x) => x.rev * co.marketMult(x.industry, s.year) / (x.market || 1);
const MARGIN = { going: 0.06, good: 0.15, mid: 0.1, bad: 0.03 };
// 사 온 회사들의 이번 달 매출과 비용. 품은 회사의 매출과 비용에 더해진다.
export function subTotals(s, c) { let rev = 0, cost = 0; for (const x of c.subs ?? []) { const r = subRevOf(s, x); rev += r; cost += r * (1 - (MARGIN[x.done ?? 'going'])); } return { rev, cost }; }

// ---------- 찾기 ----------
export function dealReady(s, c) {
  if (c.stage < 3) return no('3단계부터 다른 회사를 살 수 있습니다.'); if (c.retired) return no('물러난 뒤에는 새 회사를 사지 않습니다.');
  if (c.crisis || c.cash < 0) return no('회사 돈부터 채워야 합니다.'); if ((c.subs ?? []).length >= MAX_SUBS) return no('더 품기에는 회사가 벅찹니다.');
  if (c.dealAt != null && mon(s) - c.dealAt < 12) return no(`인수한 회사부터 챙겨야 합니다. ${12 - (mon(s) - c.dealAt)}달 뒤에 다시 살 수 있습니다.`);
  return { ok: true };
}
// 반년마다 바뀌는 세 곳. 같은 업종 한 곳이 먼저 온다.
export function shortlist(s, opts = {}) {
  const c = mine(s, opts); if (!c || c.stage < 3) return [];
  const salt = Math.floor(mon(s) / 6); if (c.market?.salt === salt) return c.market.list;
  const had = new Set([...(s.companyMeta?.bought ?? []), ...(s.company?.subs ?? []).map((x) => x.id), ...(s.company2?.subs ?? []).map((x) => x.id)]);
  const keep = (c.market?.list ?? []).filter((x) => x.state === 'agreed'); // 값이 맞은 곳은 목록이 바뀌어도 남는다
  const r = (id, k) => co.rndAt(s, salt, `${id}${k}`), all = TARGETS.filter((t) => !had.has(t.id) && !keep.some((x) => x.id === t.id)).sort((a, b) => r(a.id, 'o') - r(b.id, 'o'));
  const same = all.find((t) => t.industry === c.industry), list = [same, ...all.filter((t) => t !== same)].filter(Boolean).slice(0, 3 - keep.length);
  const own = Math.max(co.BASE[c.stage - 1] * 0.5, c.avgRev - subTotals(s, c).rev), flaws = Object.keys(FLAWS);
  c.market = { salt, list: [...keep, ...list.map((t) => {
    const rev = tidy(own * (0.1 + 0.4 * r(t.id, 'size'))), ask = tidy(rev * 12 * co.INDUSTRIES[t.industry].mult * (0.85 + 0.45 * r(t.id, 'ask')));
    return { id: t.id, rev, ask, flaw: r(t.id, 'flaw') < 0.55 ? flaws[Math.floor(r(t.id, 'which') * flaws.length)] : null, floor: 0.8 + 0.22 * r(t.id, 'floor'), rounds: 0, state: 'open', seen: false, found: null, say: null };
  })] };
  return c.market.list;
}
const pick = (s, c, id) => (c?.market?.list ?? []).find((x) => x.id === id);
const start = (s, opts) => { const c = mine(s, opts); if (!c) return no('회사가 없습니다.'); const r = dealReady(s, c); return r.ok ? { ok: true, c } : r; };
export const feeOf = (x) => tidy(x.ask * 0.015);
// 속까지 들여다본다. 못 찾을 수도 있다. 지능과 재무·법무 직원이 도움이 된다.
export function inspect(s, id, opts = {}) {
  const g = start(s, opts); if (!g.ok) return g; const c = g.c, x = pick(s, c, id); if (!x || x.state === 'gone') return no('이미 다른 곳으로 갔습니다.');
  if (x.seen) return no('이미 살펴봤습니다.'); if (s.used >= s.capacity) return no(SLOT); if (c.cash < feeOf(x)) return no('회사 돈이 모자랍니다.');
  s.used += 1; c.cash -= feeOf(x); c.earned = (c.earned ?? 0) - feeOf(x); x.seen = true;
  const eye = 0.3 + 0.06 * tierOf(s.stats.지능) + 0.06 * (Math.max(co.teamLevel(s, c, '재무·회계'), co.teamLevel(s, c, '법무')) - 1);
  if (x.flaw && co.rnd(s, `eye${id}`) < eye) x.found = x.flaw;
  return { ok: true, found: x.found, text: x.said = x.found ? FLAWS[x.found].found : '장부와 계약서를 끝까지 봤다. 이상한 곳은 보이지 않았다. 못 본 것이 있을 수도 있다.' };
}
export const BIDS = [{ label: '많이 깎는다', at: 0.75 }, { label: '조금 깎는다', at: 0.88 }, { label: '부르는 값', at: 1 }];
const floorOf = (s, x) => x.floor - (x.found ? 0.14 : 0) - 0.012 * (tierOf(s.stats.인맥) - 1);
// 값을 부른다. 받아들이거나, 다시 부르거나, 자리를 뜬다.
export function bid(s, id, at, opts = {}) {
  const g = start(s, opts); if (!g.ok) return g; const c = g.c, x = pick(s, c, id); if (!x || x.state === 'gone') return no('이미 다른 곳으로 갔습니다.');
  if (x.state === 'agreed') return no('이미 값이 맞았습니다.'); if (s.used >= s.capacity) return no(SLOT);
  if (!(at > 0) || at > 1) return no('값을 다시 확인해 주세요.');
  s.used += 1; x.rounds += 1; const f = floorOf(s, x), name = T.get(id).name;
  if (at >= Math.min(1, f)) { x.state = 'agreed'; x.price = tidy(x.ask * at); return { ok: true, state: 'agreed', text: x.said = `${name} 사장이 한참 창밖을 보다가 손을 내밀었다. 값이 맞았다.` }; }
  if (at < f - 0.2 || x.rounds >= 3) { x.state = 'gone'; return { ok: true, state: 'gone', text: x.said = x.rounds >= 3 ? `${name} 사장이 서류를 덮었다. 다른 사람과 이야기하겠다고 한다.` : `${name} 사장이 차를 다 마시지 않고 일어났다. 값을 듣고 마음이 상한 것 같다.` }; }
  x.say = Math.min(1, Math.round((f + (1 - f) * (x.rounds === 1 ? 0.45 : 0.1)) * 100) / 100);
  return { ok: true, state: 'counter', text: x.said = `${name} 사장이 고개를 젓고 다른 숫자를 적어 밀어 놓았다.` };
}
const debtOf = (c) => c.loans.reduce((a, l) => a + l.principal, 0);
export function buyOptions(s, id, opts = {}) {
  const c = mine(s, opts), x = c && pick(s, c, id); if (!x || x.state !== 'agreed') return [];
  const half = tidy(x.price / 2), room = Math.max(0, 9 * c.avgRev - debtOf(c));
  return [{ key: '현금', label: '회사 돈으로 산다', cash: x.price, loan: 0, ok: c.cash >= x.price, why: '회사 돈이 모자랍니다.' },
    { key: '대출', label: '절반은 빌려서 산다', cash: x.price - half, loan: half, ok: c.cash >= x.price - half && room >= half, why: c.cash < x.price - half ? '회사 돈이 모자랍니다.' : '은행이 더 빌려주지 않습니다.' }];
}
export function buy(s, id, key, opts = {}) {
  const g = start(s, opts); if (!g.ok) return g; const c = g.c, x = pick(s, c, id), o = buyOptions(s, id, opts).find((v) => v.key === key);
  if (!o) return no('먼저 값을 맞춰야 합니다.'); if (!o.ok) return no(o.why);
  const t = T.get(id); c.cash -= o.cash; if (o.loan) c.loans.push({ principal: o.loan, rate: co.rateNow(s) + 0.03 });
  (c.subs ??= []).push({ id, name: t.name, industry: t.industry, mood: t.mood, rev: x.rev, market: co.marketMult(t.industry, s.year), paid: x.price, at: mon(s), sync: 48 + (t.industry === c.industry ? 8 : 0), flaw: x.flaw, known: !!x.found, style: null, seen: [], open: 'style', done: null });
  (s.companyMeta.bought ??= []).push(id); c.dealAt = mon(s); c.market.list = c.market.list.filter((v) => v !== x);
  s.log.push(`${c.name}이(가) ${t.name}을(를) 인수했습니다.`);
  return { ok: true, name: t.name, price: x.price, text: `${t.name}의 열쇠를 건네받았다. 이제 두 회사를 하나로 만들 차례다.` };
}
export const subPrice = (s, x) => tidy(subRevOf(s, x) * 12 * co.INDUSTRIES[x.industry].mult * (x.done === 'good' ? 1.05 : x.done === 'mid' ? 0.85 : 0.6));
export function sellSub(s, id, opts = {}) {
  const c = mine(s, opts), x = c?.subs?.find((v) => v.id === id); if (!x) return no('없는 회사입니다.'); if (!x.done) return no('합치는 일이 끝난 뒤에 팔 수 있습니다.');
  const price = subPrice(s, x); c.cash += price; c.earned = (c.earned ?? 0) + price - x.paid; c.subs = c.subs.filter((v) => v !== x);
  s.log.push(`${x.name}을(를) 다른 회사에 넘겼습니다.`); return { ok: true, price, name: x.name };
}

// ---------- 하나로 만들기 ----------
const STYLE = [
  { label: '지금 모습 그대로 둔다', key: '그대로', add: 6, gain: 1.03, text: '문패도 출근 시간도 그대로 두었다. 그쪽 사람들이 조금 마음을 놓은 얼굴이다.' },
  { label: '한 팀씩 천천히 섞는다', key: '천천히', add: 2, gain: 1.15, text: '첫 팀이 층을 옮겼다. 상자마다 이름이 두 개씩 적혀 있다.' },
  { label: '한 번에 합친다', key: '한번에', add: -12, gain: 1.35, text: '하룻밤 사이에 명함이 다 바뀌었다. 자기 자리를 못 찾는 사람이 많다.' },
];
const FIT = { 빠른: { 한번에: 10, 그대로: 0 }, 꼼꼼한: { 천천히: 8, 한번에: -4 }, 식구같은: { 그대로: 8, 한번에: -10 } };
const fill = (x, t) => t.replaceAll('{sub}', x.name);
export function monthly(s, c) {
  for (const x of c.subs ?? []) {
    if (x.done) { x.rev *= x.done === 'bad' ? 0.997 : 1.004; continue; }
    const age = mon(s) - x.at; if (x.open) continue; // 고르기를 기다리는 장면이 있으면 다음으로 넘어가지 않는다
    if (x.flaw && !x.known && age >= 4 && !x.hit) { x.hit = true; const f = FLAWS[x.flaw]; x.rev *= 1 - f.cut; const v = Math.round(x.paid * f.bill); c.cash -= v; c.earned = (c.earned ?? 0) - v; x.sync -= f.cut ? 8 : 3; x.open = 'flaw'; continue; }
    if (x.flaw && x.known && !x.hit) { x.hit = true; const f = FLAWS[x.flaw]; x.rev *= 1 - f.cut * 0.6; c.cash -= Math.round(x.paid * f.bill * 0.5); } // 알고 샀으면 미리 막아 절반쯤만 물린다
    if (age >= [2, 5, 9][x.seen.length]) { const pool = MERGE.filter((m) => !x.seen.includes(m.id) && (!m.mood || m.mood === x.mood)), own = x.seen.length === 1 && pool.find((m) => m.mood), m = own || pool[Math.floor(co.rnd(s, `mg${x.id}`) * pool.length)]; x.seen.push(m.id); x.open = m.id; continue; }
    if (age >= 12) {
      const v = x.sync + (co.rnd(s, `end${x.id}`) - 0.5) * 20; x.done = v >= 66 ? 'good' : v >= 44 ? 'mid' : 'bad';
      const gain = STYLE.find((y) => y.key === x.style)?.gain ?? 1; x.rev *= x.done === 'good' ? gain : x.done === 'mid' ? 1 + (gain - 1) * 0.25 : 0.55;
      c.p = clamp(c.p + (x.done === 'good' ? 6 : x.done === 'bad' ? -5 : 1), 0, 100); c.rep = clamp(c.rep + (x.done === 'good' ? 4 : x.done === 'bad' ? -7 : 0), 0, 100); x.open = 'end';
    }
  }
}
export function scenes(s) {
  const out = [];
  for (const [c, k] of [[s.company, 1], [s.company2, 2]]) for (const x of c?.subs ?? []) {
    if (!x.open) continue; const id = `merge:${k}:${x.id}:${x.open}`, bg = ['biz-room'];
    if (x.open === 'style') out.push({ id, title: '두 회사의 첫 월요일', text: `${x.name} 사람들이 로비에 서 있다. ${x.mood === '빠른' ? '말이 빠르고 벌써 노트북을 열었다' : x.mood === '꼼꼼한' ? '출입증 번호를 하나하나 확인하고 있다' : '서로 짐을 들어 주며 꼭 붙어 있다'}. 어떻게 합칠지 다들 내 입을 보고 있다.`, kind: '회사', bg, choices: STYLE.map((y) => ({ label: y.label, ok: true })) });
    else if (x.open === 'flaw') out.push({ id, title: '아무도 말하지 않은 것', text: FLAWS[x.flaw].later, kind: '회사', bg, choices: [{ label: '수습한다', ok: true }] });
    else if (x.open === 'end') out.push({ id, title: MERGE_END[x.done][0], text: fill(x, MERGE_END[x.done][1]), kind: '회사', bg, choices: [{ label: '다음 일을 한다', ok: true }] });
    else { const m = MERGE.find((v) => v.id === x.open); out.push({ id, title: m.title, text: fill(x, m.text), kind: '회사', bg, choices: m.choices.map((y) => ({ label: y.label, ok: true })) }); }
  }
  return out;
}
export function choose(s, id, i) {
  const [, k, sid] = id.split(':'), c = k === '2' ? s.company2 : s.company, x = c?.subs?.find((v) => v.id === sid); if (!x?.open) return no('지금 볼 수 있는 장면이 아닙니다.');
  const open = x.open; x.open = null;
  if (open === 'style') { const y = STYLE[i] ?? STYLE[1]; x.style = y.key; x.sync += y.add + (FIT[x.mood]?.[y.key] ?? 0); return { ok: true, text: y.text }; }
  if (open === 'flaw' || open === 'end') return { ok: true, text: '' };
  const y = MERGE.find((v) => v.id === open).choices[i] ?? MERGE.find((v) => v.id === open).choices[0]; x.sync += y.add; if (y.cost) { const v = Math.round(x.paid * y.cost); c.cash -= v; c.earned = (c.earned ?? 0) - v; }
  return { ok: true, text: fill(x, y.text) };
}
// 화면에 보일 상태 말. 숫자 대신 느낌만 준다.
export const mixWord = (x) => (x.done ? { good: '한 회사가 됨', mid: '반쯤 섞임', bad: '겉돌고 있음' }[x.done] : x.sync >= 66 ? '잘 섞이는 중' : x.sync >= 48 ? '서로 살피는 중' : '삐걱거리는 중');
