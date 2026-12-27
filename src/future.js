// 기억이 끝난 뒤(2026-11~)의 시세와 경기. 인생마다 다른 값(s.seed)으로 만들어 실제 자료 뒤에 이어 붙인다. 순수 함수, DOM 없음.
// - 실제 회사는 망하거나 멈추지 않는다. 시장과 함께 오르내리다가 제 흐름으로 돌아온다(사용자 승인 2026-12-27). 새로 나오는 회사는 모두 지어낸 이름이다.
// - 큰 하락(crises)은 몇 해에 한 번 온다. 앞서 거품이 끼고, 뒤에 천천히 돌아온다.
export const LAST_REAL = 2026; // 실제 자료가 있는 마지막 해
export const MADE_UNTIL = 2070; // 시세를 미리 만들어 두는 해
export const LIFE_ENDS = [2026, 2040]; // 결말이 오는 해. 앞의 것은 첫 번째 결말이다.
export const endYear = (s) => s?.lifeEnd ?? LIFE_ENDS[0];
export const nextEnd = (s) => LIFE_ENDS.find((y) => y > endYear(s)) ?? null;

export const hash = (str) => { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rng = (str) => { let a = Math.floor(hash(str) * 4294967296); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const bell = (r) => Math.max(-2.6, Math.min(2.6, Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())));

// ---------- 인생마다 다른 앞날 ----------
export const THEMES = [
  { key: '로봇', re: /로봇|자동화|기계/ }, { key: '바이오', re: /바이오|제약|의료|헬스/ }, { key: '반도체', re: /반도체|전자부품/ }, { key: '우주항공', re: /우주|항공|방산/ },
  { key: '에너지', re: /에너지|전력|원자력|태양광|풍력|정유/ }, { key: '전지', re: /2차전지|전지|배터리/ }, { key: '콘텐츠', re: /게임|엔터|미디어|콘텐츠/ }, { key: '소프트웨어', re: /소프트웨어|인터넷|플랫폼|IT/ },
];
const plans = new Map();
// 큰 하락의 때와 깊이, 이끄는 업종. 달은 2026-10 뒤로 몇 번째 달인지(1 = 2026-11)로 센다.
export function planOfSeed(seed) {
  const k = String(seed ?? 1); if (plans.has(k)) return plans.get(k);
  const crises = []; let at = 26 + Math.floor(hash(`${k}:c0`) * 40);
  for (let i = 0; at < 540; i++) {
    const fall = 5 + Math.floor(hash(`${k}:f${i}`) * 9), back = 18 + Math.floor(hash(`${k}:b${i}`) * 24);
    crises.push({ at, fall, back, deep: 0.36 + hash(`${k}:d${i}`) * 0.26, heat: 0.1 + hash(`${k}:h${i}`) * 0.2 });
    at += fall + back + 30 + Math.floor(hash(`${k}:g${i}`) * 48);
  }
  const themes = [], left = [...THEMES.keys()];
  for (let i = 0; i < 9; i++) { const j = Math.floor(hash(`${k}:t${i}`) * left.length); themes.push({ from: i * 60 + 3, to: (i + 1) * 60, theme: left.splice(j, 1)[0] }); if (!left.length) left.push(...THEMES.keys()); }
  const v = { crises, themes }; plans.set(k, v); if (plans.size > 6) plans.delete(plans.keys().next().value); return v;
}
// 하락의 모양: 앞 열여덟 달의 거품, 떨어지는 달들, 돌아오는 달들. 로그 값.
function shape(c, t) {
  const d = t - c.at;
  if (d < -18 || d > c.fall + c.back) return 0;
  if (d <= 0) return c.heat * (d + 18) / 18;
  if (d <= c.fall) return c.heat - (c.heat + c.deep) * (d / c.fall);
  return -c.deep * (1 - (d - c.fall) / c.back);
}
export const crisisAt = (seed, t) => { const c = planOfSeed(seed).crises.find((x) => t > x.at && t <= x.at + x.fall + x.back); return c ? { ...c, falling: t <= c.at + c.fall, month: t - c.at } : null; };
export const themeAt = (seed, t) => { const x = planOfSeed(seed).themes.find((v) => t >= v.from && t <= v.to); return x ? { ...x, ...THEMES[x.theme] } : null; };
// 시장이 제 흐름에서 벗어난 만큼(로그). [0]은 지금(2026-10) 값.
function swing(seed, tag, n, sd) {
  const r = rng(`${seed}:${tag}`), out = [0]; let u = 0; const P = planOfSeed(seed).crises, base = P.reduce((a, c) => a + shape(c, 0), 0);
  for (let t = 1; t <= n; t++) { u = u * 0.92 + bell(r) * sd; out.push(u + P.reduce((a, c) => a + shape(c, t), 0) - base); }
  return out;
}
const wander = (r, n, keep, sd) => { const out = [0]; let u = 0; for (let t = 1; t <= n; t++) { u = u * keep + bell(r) * sd; out.push(u); } return out; };

// ---------- 지어낸 새 회사 ----------
export const NEWCOMERS = [
  ['f01', '새봄로보틱스', '로봇', 9, 18200], ['f02', '누리궤도', '우주항공', 22, 31500], ['f03', '온담케어', '돌봄', 34, 12400], ['f04', '빛샘에너지', '에너지', 47, 26800], ['f05', '마루퀀텀랩', '소프트웨어', 58, 44100],
  ['f06', '푸른텃밭', '식품', 71, 9800], ['f07', '달무리게임즈', '게임', 84, 21700], ['f08', '늘봄바이오', '바이오', 97, 38600], ['f09', '바람길모빌리티', '항공', 113, 17300], ['f10', '한그루소재', '소재', 129, 23900],
];
function newcomers(m, seed, n) {
  for (const [id, name, sector, at, price] of NEWCOMERS) {
    const r = rng(`${seed}:${id}`), fails = hash(`${seed}:${id}:x`) < 0.3, life = 40 + Math.floor(hash(`${seed}:${id}:l`) * 50), F = m.swingKr, idio = wander(r, n, 0.985, 0.09), up = 0.002 + hash(`${seed}:${id}:u`) * 0.012;
    const last = fails ? Math.min(n, at + life) : n, series = Array(m.n + n).fill(null);
    for (let t = at; t <= last; t++) { const age = t - at, sink = fails ? -2.6 * Math.max(0, (age - life * 0.55) / (life * 0.45)) ** 1.6 : 0; series[m.n - 1 + t] = Math.max(50, Math.round(price * Math.exp(up * age + 1.1 * (F[t] - F[at]) + idio[t] - idio[at] + sink) / 10) * 10); }
    m.assets.set(id, { id, name, notes: '', oldNames: [], alias: [], names: null, delisted: fails, merged: null, shares: 24000000, sharesEst: true, ticker: '', market: 'KOSDAQ', marketNext: null, marketFrom: null, sector, cat: '국내주식', ccy: 'KRW', scale: null, series, first: m.n - 1 + at, last: m.n - 1 + last, future: true });
    (m.cats.국내주식 ??= []).push(id);
  }
}

// ---------- 이어 붙이기 ----------
const neat = (v, like) => (v >= 1000 && Number.isInteger(like) ? Math.round(v) : Number(v.toPrecision(6)));
const lastOf = (arr) => { for (let j = arr.length - 1; j >= 0; j--) if (arr[j] != null) return arr[j]; return null; };
const grow = (base, n, f) => { const v0 = lastOf(base), pad = [...base]; if (v0 == null) return pad.concat(Array(n).fill(null)); for (let t = 1; t <= n; t++) pad.push(neat(v0 * Math.exp(f(t)), v0)); return pad; };
let now = { seed: null, rate: null };
export const currentSeed = () => now.seed;
// m: invest가 만든 시세 묶음. 처음 부를 때 원래 자료(base)를 남겨 두고, seed가 바뀌면 원래 자료에서 다시 만든다.
export function extend(m, seed) {
  const n = (MADE_UNTIL - m.y0) * 12 + (12 - m.m0) - (m.n - 1);
  m.base ??= { x: m.x, macro: { ...m.macro }, rates: { ...m.rates }, fx: { ...m.fx }, assets: new Map([...m.assets].map(([id, a]) => [id, { series: a.series, last: a.last }])) };
  for (const [id] of NEWCOMERS) if (m.assets.get(id)?.future) { m.assets.delete(id); m.cats.국내주식 = m.cats.국내주식.filter((x) => x !== id); }
  m.x = [...m.base.x]; for (let t = 1; t <= n; t++) { const k = m.m0 - 1 + m.n - 1 + t; m.x.push(`${m.y0 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`); }
  const kr = swing(seed, 'kr', n, 0.032), us = swing(seed, 'us', n, 0.027), P = planOfSeed(seed); m.swingKr = kr;
  // 금리: 두 해에 한 번쯤 방향이 바뀌고, 큰 하락 때는 내린다.
  const r0 = lastOf(m.base.rates.kr_base_rate ?? []) ?? 3, path = [r0]; { const r = rng(`${seed}:rate`); let u = r0; for (let t = 1; t <= n; t++) { const c = crisisAt(seed, t), goal = c ? 1.25 : 2.6 + Math.sin((t / 41 + hash(`${seed}:rp`)) * Math.PI * 2) * 0.9; if (t % 3 === 0 && Math.abs(goal - u) > 0.3 && r() < 0.62) u += goal > u ? 0.25 : -0.25; path.push(Math.max(0.5, u)); } }
  m.rates = {}; for (const [id, arr] of Object.entries(m.base.rates)) m.rates[id] = /^fx_/.test(id) || !arr ? arr : arr.concat(Array.from({ length: n }, (_, k) => { const v = lastOf(arr); return v == null ? null : +Math.max(0.2, id === 'kr_base_rate' ? path[k + 1] : v + (path[k + 1] - r0) * (/^us_/.test(id) ? 0.7 : 0.9)).toFixed(3); }));
  const FX = (id) => wander(rng(`${seed}:fx:${id}`), n, 0.96, 0.02), won = wander(rng(`${seed}:won`), n, 0.97, 0.017);
  m.fx = {}; for (const [id, arr] of Object.entries(m.base.fx)) { const own = FX(id); m.fx[id] = grow(arr, n, (t) => won[t] - kr[t] * 0.18 + (id === 'usd' ? 0 : own[t])); }
  const usd = m.fx.usd, usd0 = usd?.[m.n - 1];
  m.macro = {}; for (const [id, arr] of Object.entries(m.base.macro)) {
    const own = wander(rng(`${seed}:mc:${id}`), n, 0.95, 0.03);
    m.macro[id] = id === 'usdkrw' && usd ? arr.concat(usd.slice(m.n).map((v) => +(v * lastOf(arr) / usd0).toFixed(2))) : /^(us10y|us5y|us13w)$/.test(id) ? arr.concat(path.slice(1).map((v) => +Math.max(0.3, lastOf(arr) + (v - r0) * 0.7).toFixed(3)))
      : /^kos/.test(id) ? grow(arr, n, (t) => 0.0042 * t + kr[t] * (id === 'kosdaq' ? 1.15 : 1) + (id === 'kosdaq' ? own[t] * 0.4 : 0)) : /^(sp500|nasdaq|dow|es|nq|nikkei|stoxx50|dax|ftse|hsi|shanghai)$/.test(id) ? grow(arr, n, (t) => 0.0048 * t + us[t] * (/nasdaq|nq/.test(id) ? 1.2 : 0.9) + own[t] * 0.4) : grow(arr, n, (t) => 0.0018 * t + own[t]);
  }
  for (const [id, a] of m.assets) {
    const b = m.base.assets.get(id); if (!b) continue; a.series = b.series; a.last = b.last;
    if (b.last < m.n - 1) { a.series = b.series; continue; } // 자료 안에서 이미 끝난 종목은 그대로 둔다
    a.last = m.n - 1 + n;
    if (a.cat === '외화') { a.series = m.fx[id.slice(3)] ?? b.series; continue; }
    if (a.cat === '선물') { a.series = m.macro.kospi200; continue; }
    const r = rng(`${seed}:${id}`), h = hash(`${seed}:${id}:g`), sec = `${a.sector ?? ''} ${a.name}`;
    let beta = 1, drift = 0.0036, F = kr, sd = 0.055, keep = 0.955;
    if (a.cat === '해외주식') { F = us; drift = 0.0044; sd = 0.05; }
    else if (a.cat === '코인') { F = us; beta = 1.7; drift = 0.003; sd = 0.13; keep = 0.94; }
    else if (a.cat === '채권') { beta = -0.08; drift = 0.0022; sd = 0.006; }
    else if (a.cat === 'ETF') { F = a.ccy === 'KRW' && !/미국|해외/.test(sec) ? kr : us; sd = /지수/.test(sec) ? 0.004 : 0.02; drift = 0.0044; if (/인버스/.test(sec)) { beta = /2X|곱버스/.test(sec) ? -1.8 : -1; drift = -0.006; } else if (/레버리지/.test(sec)) { beta = 1.8; drift = 0.006; } else if (/원자재/.test(sec)) { beta = 0.1; drift = 0.0022; sd = 0.03; } }
    else if (['부동산', '해외부동산', '토지'].includes(a.cat)) { beta = 0.22; drift = 0.0021; sd = 0.007; keep = 0.985; }
    const flat = /지수|채권/.test(sec) || beta < 0, tilt = flat ? 0 : (h - 0.5) * (a.cat === '코인' ? 0.006 : ['부동산', '해외부동산', '토지'].includes(a.cat) ? 0.0014 : 0.005), own = wander(r, n, keep, sd);
    const mine = ['국내주식', '해외주식'].includes(a.cat) ? P.themes.filter((x) => THEMES[x.theme].re.test(sec)) : [];
    a.series = grow(b.series, n, (t) => (drift + tilt) * t + beta * F[t] + own[t] + mine.reduce((v, x) => v + 0.009 * Math.max(0, Math.min(t, x.to) - x.from) - 0.004 * Math.max(0, Math.min(t - x.to, 60)), 0));
  }
  m.N = m.n + n; newcomers(m, seed, n); m.seed = seed; now = { seed, rate: path }; return m;
}

// ---------- 다른 모듈이 쓰는 앞날의 값 ----------
const tOf = (year, month) => (year - 2026) * 12 + month - 10;
export const baseRateIn = (year) => now.rate?.[Math.max(0, tOf(year, 1))] ?? 2.5;
// 업종마다 손님이 드는 정도. 해마다 천천히 바뀐다.
export function bizMarket(industry, year) { const k = `${now.seed ?? 1}:${industry}`, c = crisisAt(now.seed, tOf(year, 6)); return +Math.max(0.6, Math.min(1.5, 1.08 + 0.22 * Math.sin(((year - 2026) / (5 + hash(`${k}p`) * 4) + hash(k)) * Math.PI * 2) + (hash(`${k}:${year}`) - 0.5) * 0.12 - (c ? 0.18 : 0))).toFixed(2); }

// ---------- 신문 ----------
// 시장 기사. 앞날의 실제 회사 이름은 쓰지 않는다. year·month는 그 달, pct는 코스피 한 달 변화(%).
const HEAD = {
  crash: ['증시 급락, 투자자들 하루 종일 전화기를 놓지 못했다', '연일 내리는 주가, 객장에 다시 사람이 모였다'], fall: ['바닥을 묻는 질문에 전문가들 답이 갈렸다', '빚을 내 산 사람들부터 팔기 시작했다', '문을 닫는 가게가 늘고 빈 상가가 많아졌다'],
  turn: ['증시, 오랜만에 웃었다. 아직 믿지 않는 사람이 많다', '긴 하락이 멈췄다는 조심스러운 진단'], heat: ['처음 주식을 산다는 사람이 크게 늘었다', '너무 올랐다는 말이 나온 지 여러 달, 주가는 더 올랐다'],
  up: ['증시 크게 올라, 이번 달 새 기록', '외국인이 돌아왔다. 증시 활짝'], down: ['증시 크게 내려, 관망하는 투자자 늘어', '차익을 챙기는 매물에 주가 뒷걸음'],
  rateUp: ['한국은행, 기준금리를 올렸다'], rateDown: ['한국은행, 기준금리를 내렸다'],
};
export function marketNews(s, pct) {
  const t = tOf(s.year, s.month); if (t < 1) return [];
  const pick = (k) => HEAD[k][Math.floor(hash(`${s.seed}:${k}:${t}`) * HEAD[k].length)], out = [], c = crisisAt(s.seed, t), soon = planOfSeed(s.seed).crises.find((x) => t > x.at - 10 && t <= x.at), T = themeAt(s.seed, t);
  if (c?.month === 1) out.push([pick('crash'), '증시']); else if (c?.falling && t % 2 === 0) out.push([pick('fall'), '경제']); else if (c && c.month === c.fall + 2) out.push([pick('turn'), '증시']); else if (soon && t % 3 === 0) out.push([pick('heat'), '증시']);
  else if (pct >= 7) out.push([pick('up'), '증시']); else if (pct <= -7) out.push([pick('down'), '증시']);
  const a = now.rate?.[t - 1], b = now.rate?.[t]; if (a != null && b != null && a !== b) out.push([pick(b > a ? 'rateUp' : 'rateDown'), '경제']);
  if (T && t === T.from + 2) out.push([`${T.key} 업종에 돈이 몰린다. 다음 차례라는 말이 돈다`, '증시']);
  for (const [, name, sector, at] of NEWCOMERS) if (t === at) out.push([`${name} 증시 입성, ${sector} 새 얼굴`, '증시']);
  return out.slice(0, 3).map(([text, section]) => ({ text, section, tag: 'OK', date: null, source: null }));
}
// 지능으로 짐작하는 반년 앞의 방향. 기억이 아니라서 틀릴 수 있다. 구간이 높을수록 자주 맞는다.
const HIT = [0, 0.54, 0.58, 0.62, 0.66, 0.7, 0.74];
export function guess(m, seed, id, i, tier) {
  const a = m.assets.get(id); if (!a || tier < 2 || i < m.n - 1 || i < a.first || i + 6 > a.last) return null;
  const p = a.series[i], q = a.series[i + 6]; if (!(p > 0) || !(q > 0)) return null;
  const right = hash(`${seed}:guess:${id}:${Math.floor(i / 3)}`) < HIT[tier - 1], up = (q > p) === right;
  return { dir: up ? 'up' : 'down', sure: HIT[tier - 1], text: `${tier >= 6 ? '따져 볼수록' : tier >= 4 ? '여러모로 보아' : '왠지'} 반년 안에 ${up ? '오를' : '내릴'} 가능성이 ${tier >= 5 ? '꽤 ' : '조금 더 '}커 보인다. 틀릴 수도 있다.` };
}
