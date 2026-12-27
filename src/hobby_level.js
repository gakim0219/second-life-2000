// 취미의 레벨과 경험. 활동(activities.js)과 엔딩(ending.js)도 쓰므로 다른 규칙 모듈을 부르지 않는다. 취미의 나머지 규칙은 hobbies.js.
import { stageOf } from './rules.js';
import { mon } from './tokens.js';
import { HOBBIES } from '../data/hobby_scenes.js';

export { HOBBIES };
// 레벨이 오르는 데 드는 경험. 한 가지만 꾸준히 하면 여섯 해에서 여덟 해쯤 걸린다.
export const TH = [0, 10, 35, 80, 150], LEVELS = ['입문', '재미 붙음', '제법 함', '실력자', '고수'];
export const AGES = ['e', 'm', 't', 'a'], WAIT = { e: '중학생', m: '고등학생', t: '대학생이나 사회인' };
export const ageOfHobby = (s) => ({ 초등: 'e', 중학: 'm', 고등: 't' })[stageOf(s)] ?? 'a';
export const capOf = (s) => AGES.indexOf(ageOfHobby(s)) + 2;
export const hobbyOf = (id) => HOBBIES.find((h) => h.id === id) ?? null;
export function init(s) { const b = (s.hobbies ??= {}); b.list ??= {}; b.seen ??= {}; b.met ??= {}; b.memo ??= []; return b; }
export const of = (s, id) => s.hobbies?.list?.[id] ?? null;
const byExp = (exp) => TH.filter((t) => exp >= t).length;
export const levelOf = (s, id) => { const x = of(s, id); return x ? Math.min(capOf(s), byExp(x.exp)) : 0; };
export const start = (s, id) => (init(s).list[id] ??= { exp: 0, lv: 1, from: ageOfHobby(s), since: mon(s), n: 0, at: null, m: 0, gear: false, prize: null });
// 나이가 모자라면 다음 레벨 바로 앞까지만 쌓인다. 학교가 바뀌면 그때 레벨이 오른다.
export const addExp = (s, x, n) => { x.exp = Math.min(TH[capOf(s)] ?? TH[4], x.exp + n); x.lv = Math.min(capOf(s), byExp(x.exp)); };
// 고등학교 동아리 연습도 그 취미의 실력이 된다.
export function fromClub(s, name) { const H = HOBBIES.find((h) => h.clubs.includes(name)); if (H) addExp(s, start(s, H.id), 0.5); }
export const masters = (s) => HOBBIES.filter((H) => levelOf(s, H.id) >= 5);
