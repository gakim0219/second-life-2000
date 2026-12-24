// 어른의 연애가 달마다 이어지게 하는 엔진. 순수 함수, DOM 없음. 이야기는 data/events_love.js·events_couple.js, 데이트 장면은 data/date_scenes.js.
// 연애의 규칙(누가 후보인지, 고백, 결혼)은 love.js가 정하고 여기서는 그 위에 이야기 조건·효과·이름 자리와 데이트 장면을 얹는다.
import * as love from './love.js';
import { onCond, onEffect, onTokens, inRange, mon, roll } from './tokens.js';
import { inArmy } from './school.js';
import { openRift } from './meets.js';
import DATE_SCENES from '../data/date_scenes.js';

const clamp = (v) => Math.max(0, Math.min(100, v));
const hash = (t) => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
// 상대의 생일 달. 사람마다 정해져 있다.
export const birthMonthOf = (id) => (hash(id) % 12) + 1;
const sinceOf = (P) => (P?.since ? P.since.year * 12 + P.since.month - 1 : null);
const wedOf = (P) => (P?.married ? P.married.year * 12 + (P.married.month ?? 1) - 1 : null);
const free = (s) => !s.partner && love.isAdult(s) && !(s.love?.reopenAt && mon(s) < s.love.reopenAt);
// 마음이 가는 사람: 알고 지내는 사람 가운데 호감이 가장 높은 한 명. 연인이 있으면 없다.
export function crushOf(s) {
  if (!free(s)) return null;
  const top = Object.entries(s.love?.people ?? {}).filter(([id]) => love.personOf(id)).sort((a, b) => b[1].호감 - a[1].호감 || (a[0] < b[0] ? -1 : 1))[0];
  return top ? { id: top[0], name: love.personOf(top[0]).이름, e: top[1] } : null;
}
// 이번 달에 우연히 마주칠 사람. 같은 달에는 언제나 같은 사람이다.
let memo = { key: '', id: null };
export function meetOf(s) {
  if (!free(s) || inArmy(s)) return null;
  const key = `${s.seed}/${s.year}/${s.month}/${Math.floor(s.stats.매력)}/${Math.floor(s.stats.인맥)}/${Object.keys(s.love.people).join()}/${Object.keys(s.love.closed).length}`;
  if (memo.key !== key) { const l = love.strangers(s); memo = { key, id: l.length ? l[Math.floor(roll(s, 'stranger') * l.length)].id : null }; }
  return memo.id ? { id: memo.id, name: love.personOf(memo.id).이름 } : null;
}
const exOf = (s) => (s.love?.last && love.personOf(s.love.last.id) ? s.love.last : null);
const kidOf = (s) => s.partner?.자녀?.[0] ?? null;
const kidAge = (s, c) => Math.floor((mon(s) - (c.태어남.year * 12 + c.태어남.month - 1)) / 12);

// when.love 칸: 값은 참/거짓 또는 [최소, 최대]
//  single 혼자, some 마음 가는 사람이 있음, heart 그 사람의 호감, meet 우연히 마주칠 사람이 있음,
//  months 사귄 달(결혼 전), wed 결혼한 달 수, like 연인의 호감 또는 부부 사이, bday 상대 생일 달, anniv 결혼기념일이 있는 달, ex 헤어진 지 몇 달, kid 첫아이 나이, nokid 아이 없음
export function loveCond(s, c) {
  if (!love.isAdult(s) || !s.love) return false;
  const P = s.partner, now = mon(s);
  if (c.single != null && free(s) !== c.single) return false;
  if (c.some != null && !!crushOf(s) !== c.some) return false;
  if (c.heart && !(crushOf(s) && inRange(crushOf(s).e.호감, c.heart))) return false;
  if (c.meet && !meetOf(s)) return false;
  if (c.months && !(P && !P.married && love.personOf(P.id) && inRange(now - (sinceOf(P) ?? now), c.months))) return false;
  if (c.wed && !(P?.married && love.personOf(P.id) && inRange(now - wedOf(P), c.wed))) return false;
  if (c.like && !(P && inRange(P.married ? P.사이 ?? 80 : P.호감, c.like))) return false;
  if (c.anniv && !(P?.married && (P.married.month ?? 1) === s.month && now > wedOf(P))) return false;
  if (c.bday && !(P && birthMonthOf(P.id) === s.month)) return false;
  if (c.ex && !(exOf(s) && inRange(now - exOf(s).at, c.ex))) return false;
  if (c.kid && !(kidOf(s) && inRange(kidAge(s, kidOf(s)), c.kid))) return false;
  if (c.nokid && (P?.자녀?.length ?? 0) > 0) return false;
  return true;
}
// effect.love 칸: like 연인·배우자, crush 마음 가는 사람, meet 우연히 만난 사람과 아는 사이가 됨(처음 호감), end 헤어짐, back 헤어진 사람과 다시 연락
export function loveEffect(s, f) {
  const P = s.partner, now = mon(s);
  if (f.like && P) { if (P.married) P.사이 = clamp((P.사이 ?? 80) + f.like); else P.호감 = clamp(P.호감 + f.like); if (f.like > 0) P.마지막 = now; }
  if (f.crush) { const c = crushOf(s); if (c) { c.e.호감 = clamp(c.e.호감 + f.crush); if (f.crush > 0) c.e.마지막 = now; } }
  if (f.meet) { const m = meetOf(s); if (m) s.love.people[m.id] = { 호감: f.meet, 처음: now, 마지막: now, 길: '우연' }; }
  if (f.end && P && !P.married) love.part(s, f.end);
  if (f.back) { const x = exOf(s); if (x && free(s)) { delete s.love.closed[x.id]; s.love.people[x.id] = { 호감: 46, 처음: now, 마지막: now, 길: '다시' }; s.love.last = null; } }
}
// ───────── 데이트 장면 ─────────
// 장면: { id, act, title, text, from?, to?, months?, bg?, c: [[선택, 결과, 맞는 성향[], 안 맞는 성향[]]] }
const ym = (s) => s.year * 100 + s.month;
export function dateScene(s, id, act) {
  const p = love.personOf(id), e = s.partner?.id === id ? s.partner : s.love.people[id]; if (!p || !e) return null;
  const seen = (s.love.dates ??= {})[id] ?? [], wed = !!(s.partner?.id === id && s.partner.married);
  const list = DATE_SCENES.filter((d) => d.act === act && (!d.from || ym(s) >= d.from) && (!d.to || ym(s) <= d.to) && (!d.months || d.months.includes(s.month)) && (d.wed == null || d.wed === wed));
  if (!list.length) return null;
  const times = (d) => seen.filter((x) => x === d.id).length, low = Math.min(...list.map(times)), fresh = list.filter((d) => times(d) === low);
  const d = fresh[Math.floor(roll(s, `date${id}${act}${e.횟수 ?? 0}`) * fresh.length)];
  return { ...d, text: love.arcText(s, p, d.text), choices: d.c.map(([label]) => love.arcText(s, p, label)) };
}
export function dateWith(s, id, act, sceneId, i) {
  const d = DATE_SCENES.find((x) => x.id === sceneId), c = d?.c[i], p = love.personOf(id); if (!c || !p) return love.date(s, id, act);
  const arc = love.arcOf(p), fit = (c[2] ?? []).includes(arc) ? 1 : (c[3] ?? []).includes(arc) ? -1 : 0;
  if (s.rift?.[id]) return { ok: false, why: '다툰 뒤라 서먹합니다. 먼저 풀어야 합니다.' };
  const r = love.date(s, id, act, { fit }); if (!r.ok) return r;
  if (r.result === 'bad' && s.partner?.id === id) { r.rift = !!openRift(s, id, fit < 0 ? '말' : '무심'); }
  const seen = ((s.love.dates ??= {})[id] ??= []); seen.push(d.id); if (seen.length > 60) seen.shift();
  return { ...r, scene: love.arcText(s, p, c[1]), fit };
}

export function link() {
  onCond('love', loveCond); onEffect('love', loveEffect);
  onTokens('love', (s) => {
    if (!s.love) return null; const P = s.partner, lover = P && love.personOf(P.id) ? { id: P.id, name: P.이름 } : null, x = exOf(s), k = kidOf(s);
    // 이름 자리는 쓰일 때만 찾는다(우연히 만날 사람을 고르는 일이 무겁다).
    return { lover, get crush() { const c = crushOf(s); return c && { id: c.id, name: c.name }; }, get meet() { return meetOf(s); }, ex: x && { id: x.id, name: x.이름 }, kid: k && { name: k.이름 } };
  });
}
// 홈의 할 일
export function todos(s) {
  const out = [], P = s.partner; if (!s.love || !love.isAdult(s) || inArmy(s) || !P || !love.personOf(P.id)) return out;
  const met = P.마지막 === mon(s), bday = birthMonthOf(P.id) === s.month;
  if (s.rift?.[P.id]) return out; // 다툰 동안의 할 일은 meets.js가 낸다
  if (bday && s.love.gifted?.[P.id] !== mon(s)) out.push({ tag: '생일', title: `이번 달은 ${P.이름}의 생일`, sub: '선물을 골라 건넨다 · 선물가게', hot: true, screen: 'shop', params: { tab: '선물가게' } });
  out.push({ tag: P.married ? '부부' : '연애', title: `${P.이름}과(와) 시간 보내기`, sub: met ? '이번 달에 함께했다' : '아직 이번 달에 만나지 않았다', done: met, screen: 'love' });
  return out;
}
