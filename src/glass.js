// 유리의 진하기. 값은 이 기기에만 남고 html[data-glass]로 style.css에 전한다.
const KEY = 'sl2000.glass';
const store = (fn) => { try { return fn(globalThis.localStorage); } catch { return null; } };
export const LEVELS = [['clear', '맑게'], ['normal', '보통'], ['deep', '진하게']];
let now = store((ls) => ls.getItem(KEY)) ?? 'normal';
const paint = () => { if (globalThis.document) document.documentElement.dataset.glass = now; };
export const glass = () => now;
export function setGlass(v) { if (!LEVELS.some(([k]) => k === v)) return; now = v; store((ls) => ls.setItem(KEY, v)); paint(); }
paint();
