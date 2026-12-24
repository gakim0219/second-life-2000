// 이야기 속 이름 자리({boss}, {co:이/가})와, 이야기 조건·효과의 확장 지점. 직장·대학원·프리랜서 모듈이 등록한다.
const hasTail = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0; };
// josa('민수', '이/가') → '민수가'. '으로/로'는 ㄹ 받침이면 '로'를 쓴다.
export function josa(word, pair) {
  const w = String(word ?? ''), [a, b] = pair.split('/'), t = hasTail(w);
  return w + (a === '으로' ? (t && t !== 8 ? a : b) : t ? a : b);
}
const MAKERS = new Map();
export const onTokens = (name, fn) => { MAKERS.set(name, fn); }; // fn(s) → { boss: {id, name} | '이름' }
// 지금 그 자리에 아무도 없을 때(지난 이야기를 다시 볼 때) 쓰는 말.
const FALL = { pal: '친구', foe: '친구', lover: '그 사람', crush: '그 사람', meet: '그 사람', ex: '그 사람', kid: '아이', pet: '우리 집 식구', me: '나', co: '회사', dept: '부서', rank: '직급', boss: '팀장', peer: '동기', junior: '후배', task: '맡은 일', prof: '지도교수', lab1: '연구실 선배', lab2: '연구실 동기', school: '학교', client: '의뢰인', kind: '일', oldco: '전 회사' };
export function tokensOf(s) {
  const out = { me: { name: s?.name ?? FALL.me } };
  if (s) for (const fn of MAKERS.values()) { const got = fn(s); if (got) Object.defineProperties(out, Object.getOwnPropertyDescriptors(got)); } // 게으른 이름 자리(get)를 그대로 옮긴다
  return out;
}
const RE = /\{([a-z]+\d?)(?::([^}]+))?\}/g;
export const hasToken = (t) => /\{[a-z]+\d?(:[^}]+)?\}/.test(String(t ?? ''));
export function fill(s, text, snap = null) {
  const t = String(text ?? '');
  if (!hasToken(t)) return t;
  const map = tokensOf(s);
  return t.replace(RE, (all, key, pair) => {
    if (!(key in FALL)) return all;
    const v = snap?.[key] ?? map[key], name = (typeof v === 'object' && v ? v.name : v) || FALL[key];
    return pair ? josa(name, pair) : name;
  });
}
// 지난 이야기 앨범용: 그 이야기에 나온 이름만 적어 둔다.
export function snapshot(s, text) {
  const map = tokensOf(s), out = {};
  for (const [, key] of String(text ?? '').matchAll(RE)) { const v = map[key], n = typeof v === 'object' && v ? v.name : v; if (n) out[key] = n; }
  return Object.keys(out).length ? out : null;
}
// who: 'boss'처럼 자리 이름이면 지금 그 사람의 id로 바꾼다. 없으면 null.
export function roleId(s, who) {
  if (!who || !(who in FALL)) return who ?? null;
  const v = tokensOf(s)[who];
  return (typeof v === 'object' && v?.id) || null;
}

// ───────── 조건·효과 확장 ─────────
export const CONDS = new Map();   // when.job → fn(s, v) → true | false | '화면에 보일 이유'
export const EFFECTS = new Map(); // effect.job → fn(s, v)
export const onCond = (k, fn) => { CONDS.set(k, fn); };
export const onEffect = (k, fn) => { EFFECTS.set(k, fn); };
export const inRange = (v, r) => (Array.isArray(r) ? v >= (r[0] ?? -Infinity) && v <= (r[1] ?? Infinity) : v >= r); // [a,b] 또는 최솟값
// 같은 판, 같은 달, 같은 이름이면 언제나 같은 값(0~1). 저장했다 불러와도 바뀌지 않는다.
export function roll(s, tag) {
  let h = (Number(s.seed) || 1) ^ (s.year * 131 + s.month * 17);
  for (const ch of String(tag)) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const mon = (s) => s.year * 12 + s.month - 1; // 달 세기
