// 상가의 가게들. 산 물건은 집에 남거나(가구·가전), 몸에 걸치거나, 취미가 되거나, 선물 주머니에 들어간다. 순수 함수, DOM 없음.
// 활동 칸은 쓰지 않는다. 대신 같은 달에 여러 번 사도 기분과 능력은 한 번만 오른다. 명품(gear.js)과 전자기기(devices.js)는 자산 화면에 그대로 있다.
import { stageOf, raise } from './rules.js';
import { inArmy } from './school.js';
import { onCond, onEffect, onTokens, inRange, mon, roll } from './tokens.js';
import * as love from './love.js';
import { birthMonthOf } from './romance.js';
import { ITEMS, SHOPS } from '../data/shop_items.js';
export { ITEMS, SHOPS };

const BY = new Map(ITEMS.map((x) => [x.id, x]));
export const itemOf = (id) => BY.get(id) ?? null;
export function init(s) { const p = (s.shop ??= {}); p.own ??= []; p.bag ??= []; p.up ??= {}; p.spent ??= 0; p.last ??= 0; p.bought ??= 0; return p; }
export const isOpen = (s) => ['대학', '사회인'].includes(stageOf(s)) && !(inArmy(s) && !s.job?.now?.service && s.army?.out !== mon(s));
const priceAt = (s, it) => { const v = it.p * 1e4 * 1.02 ** (s.year - 2012), u = v >= 1e6 ? 1e4 : v >= 1e5 ? 1e3 : 1e2; return Math.max(u, Math.round(v / u) * u); };
const inEra = (s, it) => s.year >= (it.from ?? 0) && s.year <= (it.to ?? 9999) && (!it.pet || (it.pet === '모두' ? !!s.pet : s.pet?.kind === it.pet));
// 가게마다 세일하는 달
export function saleOf(s, shop) {
  if (shop === '백화점' && [1, 4, 7, 10].includes(s.month)) return { off: 0.2, label: '정기 세일' };
  if (shop === '온라인몰' && s.month === 11 && s.year >= 2015) return { off: 0.3, label: '11월 할인' };
  if (shop === '가전매장' && s.month === 12) return { off: 0.15, label: '연말 정리' };
  if (shop === '가구점' && [2, 3].includes(s.month)) return { off: 0.15, label: '이사 철 할인' };
  return null;
}
const SHOW = 7;
export const shopsOf = (s) => SHOPS.filter((x) => s.year >= (x.from ?? 0) && (x.id !== '반려동물' || s.pet));
// 이번 달 진열. 같은 달에는 같은 물건이 놓여 있다.
export function stockOf(s, shop) {
  if (!isOpen(s)) return [];
  const used = shop === '중고 장터', online = shop === '온라인몰';
  const pool = ITEMS.filter((it) => inEra(s, it) && (used ? ['집', '취미'].includes(it.kind) && it.p >= 5 : online ? it.net && it.shop !== '반려동물' : it.shop === shop));
  const list = pool.map((it) => [roll(s, `st${shop}${it.id}`), it]).sort((a, b) => a[0] - b[0]).slice(0, SHOW).map(([, it]) => it);
  const sale = saleOf(s, shop), hot = list.length > 3 ? list[Math.floor(roll(s, `hot${shop}`) * list.length)] : null;
  return list.map((it) => {
    const full = priceAt(s, it), off = used ? 0.55 : it === hot ? 0.4 : (sale?.off ?? 0) + (online ? 0.05 : 0), u = full >= 1e6 ? 1e4 : full >= 1e5 ? 1e3 : 1e2, price = Math.max(u, Math.round((full * (1 - off)) / u) * u);
    const dup = it.kind === '집' && has(s, it.id);
    return { it, full, price, off: Math.round(off * 100), tag: used ? '중고' : it === hot ? '오늘의 특가' : sale?.label ?? null, ok: s.cash >= price && !dup, why: dup ? '이미 집에 있다' : s.cash < price ? '돈이 모자랍니다.' : null };
  }).sort((a, b) => a.price - b.price);
}
export const has = (s, id) => init(s).own.some((x) => x.id === id);
export const effectLine = (it) => ({ 집: `집이 편해진다 · 매달 피곤함 -${it.v}`, 옷: '매력 ↑ · 석 달 동안 데이트가 잘 풀린다', 취미: `${it.stat} ↑ · 피곤함 -2`, 먹거리: `피곤함 -${it.v}`, 선물: `선물 주머니에 담는다 · ${it.cat}`, 아이: '아이와 가족이 좋아한다', 반려: `${'반려동물이 좋아한다'} · 피곤함 -${it.v}` }[it.kind]);
export function buy(s, shop, id) {
  const p = init(s), row = stockOf(s, shop).find((x) => x.it.id === id);
  if (!row) return { ok: false, why: '이번 달에는 없는 물건입니다.' }; if (!row.ok) return { ok: false, why: row.why };
  const it = row.it, now = mon(s), before = { ...s.stats }, tired = s.stress; s.cash -= row.price; p.spent += row.price; p.bought += 1;
  const once = (k) => { if (p.up[k] === now) return false; p.up[k] = now; return true; };
  let extra = '';
  if (it.kind === '집') { const bad = shop === '중고 장터' && roll(s, `bad${id}`) < 0.15; p.own.push({ id, at: now, till: now + Math.round((it.life ?? 96) * (shop === '중고 장터' ? (bad ? 0.1 : 0.6) : 1)), used: shop === '중고 장터' || undefined }); extra = bad ? ' 집에 와서 보니 조금 삐걱거린다.' : ''; }
  if (it.kind === '옷') { p.fresh = now + 3; if (once('매력')) raise(s, '매력', it.v ?? 1); }
  if (it.kind === '취미') { if (once(it.stat)) raise(s, it.stat, it.v ?? 1); if (once('쉼')) s.stress = Math.max(0, s.stress - 2); (p.hobby ??= {})[id] = now; }
  if (it.kind === '먹거리' || it.kind === '반려') s.stress = Math.max(0, s.stress - (once(it.kind) ? it.v : 0.5));
  if (it.kind === '아이' && s.partner?.married) { if (once('아이')) { s.partner.사이 = Math.min(100, (s.partner.사이 ?? 80) + 4); s.stress = Math.max(0, s.stress - 2); } }
  if (it.kind === '선물') p.bag.push({ id, at: now, price: row.price });
  const gains = Object.fromEntries(Object.keys(before).filter((k) => s.stats[k] > before[k]).map((k) => [k, s.stats[k] - before[k]]));
  return { ok: true, text: `${it.done ?? it.note}${extra}`, gains, stress: Math.round((s.stress - tired) * 10) / 10, price: row.price };
}
// 쓰던 물건을 판다. 산 지 오래될수록 싸다.
export function resaleOf(s, i) { const x = init(s).own[i], it = x && itemOf(x.id); if (!it) return 0; const k = Math.max(0, (x.till - mon(s)) / (it.life ?? 96)); return Math.round((priceAt(s, it) * 0.45 * k) / 1000) * 1000; }
export function sell(s, i) { const p = init(s), x = p.own[i]; if (!x) return { ok: false, why: '없는 물건입니다.' }; const v = resaleOf(s, i); s.cash += v; p.own.splice(i, 1); const n = itemOf(x.id).name; return { ok: true, text: v ? `${n}, 동네 사람이 와서 가져갔다.` : `${n}, 스티커를 붙여 내놓았다.`, got: v }; }
// 집의 편안함. 아무리 채워도 매달 피곤함이 4까지만 덜어진다.
export const COMFORT_MAX = 4;
export const comfortOf = (s) => Math.min(COMFORT_MAX, Math.round(init(s).own.reduce((a, x) => a + (itemOf(x.id)?.v ?? 0), 0) * 10) / 10);

// ───────── 선물 ─────────
const CAT_WORDS = { 꽃: ['꽃', '산책', '공원', '정원'], 책: ['책', '서점', '독서', '도서관'], '먹을 것': ['맛집', '빵', '베이커리', '커피', '카페', '와인', '차 ', '밥', '요리', '디저트'], '입을 것': ['쇼핑', '옷', '패션', '사진'], 장신구: ['전시', '공연', '미술', '뮤지컬', '클래식'], 취미용품: ['운동', '캠핑', '등산', '낚시', '골프', '야구', '자전거', '게임', '여행', '드라이브', '음악', '영화'] };
const MONEY = /돈|재산|재력|자랑|허세|과시|비싼|명품|계산|조건/;
export function giftTargets(s) {
  init(s); const out = [], P = s.partner, g = s.love?.gifted ?? {}, now = mon(s);
  const add = (id, name, rel) => out.push({ id, name, rel, done: g[id] === now, bday: id !== '부모님' && birthMonthOf(id) === s.month });
  if (P && love.personOf(P.id)) add(P.id, P.이름, P.married ? '배우자' : '연인');
  else if (!P) for (const id of Object.keys(s.love?.people ?? {})) if (love.personOf(id)) add(id, love.personOf(id).이름, '아는 사이');
  add('부모님', '부모님', '가족'); return out;
}
export function gift(s, i, to) {
  const p = init(s), x = p.bag[i], it = x && itemOf(x.id), t = giftTargets(s).find((y) => y.id === to);
  if (!it) return { ok: false, why: '선물 주머니에 없는 물건입니다.' }; if (!t) return { ok: false, why: '지금 건넬 수 없는 사람입니다.' };
  if (t.done) return { ok: false, why: '이번 달에는 이미 선물했습니다.' };
  p.bag.splice(i, 1); (s.love.gifted ??= {})[to] = mon(s); s.stress = Math.max(0, s.stress - 2);
  if (to === '부모님') {
    s.bonds.부모님 = Math.max(75, Math.min(100, (s.bonds.부모님 ?? 75) + (['먹을 것', '입을 것', '꽃'].includes(it.cat) ? 4 : 3)));
    return { ok: true, tone: 'good', text: ['어머니가 뭐 이런 걸 사 왔느냐고 하면서 포장지를 곱게 접어 두셨다.', '아버지는 별말이 없으셨다. 다음 날 보니 벌써 쓰고 계셨다.', '저녁상에 반찬이 두 가지 늘었다. 부모님은 선물 이야기를 세 번 꺼내셨다.'][Math.floor(roll(s, `pg${it.id}`) * 3)] };
  }
  const who = love.personOf(to), m = who.만남 ?? {}, likes = `${(m['좋아하는 것'] ?? []).join(' ')} ${m.잘되면 ?? ''}`, hit = (CAT_WORDS[it.cat] ?? []).some((w) => likes.includes(w));
  const heavy = x.price >= 500000 && MONEY.test(m['끝나는 경우'] ?? ''), early = x.price >= 500000 && t.rel === '아는 사이', bday = t.bday ? 1.5 : 1;
  const v = heavy ? -6 : early ? -2 : Math.round((hit ? 11 : 5) * bday), P = s.partner?.id === to ? s.partner : null, e = P ?? s.love.people[to];
  if (P?.married) P.사이 = Math.max(0, Math.min(100, (P.사이 ?? 80) + v)); else e.호감 = Math.max(0, Math.min(100, e.호감 + v));
  if (v > 0) e.마지막 = mon(s);
  const n = who.이름, day = t.bday ? '생일을 기억하고 있을 줄 몰랐다고 했다. ' : '';
  return { ok: true, tone: v < 0 ? 'bad' : hit ? 'good' : 'ok', text: heavy ? `${n}이(가) 상자를 도로 밀었다. 이런 값비싼 물건은 마음이 불편하다고 했다.` : early ? `${n}이(가) 놀란 얼굴로 받기를 망설였다. 아직 이런 걸 주고받을 사이는 아닌 듯했다.` : hit ? `${day}${n}이(가) 포장을 풀다가 손을 멈췄다. 전에 지나가듯 한 말을 기억했느냐고 물었다.` : `${day}${n}이(가) 고맙다며 웃었다. 집에 가는 길에 잘 받았다는 문자가 한 번 더 왔다.` };
}

// ───────── 반려동물 ─────────
const PET_NAMES = ['보리', '두부', '감자', '콩이', '호두', '만두', '구름', '참깨', '모카', '자두'];
export const PET_COST = 60000;
export function adopt(s, kind) { s.pet = { kind, name: PET_NAMES[Math.floor(roll(s, 'petname') * PET_NAMES.length)], since: mon(s) }; s.flags.반려 = true; }

export function link() {
  // when.shop: { last: 지난달에 쓴 돈 최솟값, bought: 지금까지 산 개수, comfort, none: 가구가 없음 } when.pet: true 또는 { kind, months }, false면 없음
  onCond('shop', (s, c) => { const p = init(s); if (c.last != null && p.last < c.last) return false; if (c.bought != null && !inRange(p.bought, c.bought)) return false; if (c.comfort != null && !inRange(comfortOf(s), c.comfort)) return false; if (c.hobby && !Object.keys(p.hobby ?? {}).some((id) => id === c.hobby)) return false; return true; });
  onCond('pet', (s, c) => (c === false ? !s.pet : !!s.pet && (c === true || ((!c.kind || s.pet.kind === c.kind) && (!c.months || inRange(mon(s) - s.pet.since, c.months))))));
  onEffect('pet', (s, v) => { if (v === 'bye') { if (s.pet) s.flags.반려보냄 = true; s.pet = null; } else adopt(s, v); });
  onEffect('item', (s, id) => { const it = itemOf(id); if (it && !has(s, id)) init(s).own.push({ id, at: mon(s), till: mon(s) + (it.life ?? 96) }); });
  onTokens('pet', (s) => (s.pet ? { pet: { name: s.pet.name } } : null));
}
export function monthly(s) {
  const p = init(s), now = mon(s);
  p.last = p.spent; p.spent = 0;
  const gone = p.own.filter((x) => x.till <= now); if (gone.length) { p.own = p.own.filter((x) => x.till > now); for (const x of gone) s.log.push(`${itemOf(x.id)?.name ?? '오래 쓴 물건'}, 수명이 다해 내다 버렸습니다.`); }
  p.own = p.own.filter((x) => itemOf(x.id)); p.bag = p.bag.filter((x) => itemOf(x.id));
  if (!inArmy(s)) s.stress = Math.max(0, s.stress - comfortOf(s) - (s.pet ? 1.5 : 0));
  if (s.pet && s.cash > 0) s.cash = Math.max(0, s.cash - PET_COST); // 사료값 때문에 빚이 생기지는 않는다
  return s;
}
export const isFresh = (s) => (s.shop?.fresh ?? 0) > mon(s);
