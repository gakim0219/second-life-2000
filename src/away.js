// 지금 나라 밖에 있어 만날 수 없는 사람(design/08_인물_인생흐름). NIT 사람들은 같은 학교에 다닐 때만 만난다.
import { stageOf } from './rules.js';
import { enrolled } from './school.js';
const ABROAD = { c08: [200308, 201410, '미국'], c18: [200703, 999912, '미국'], c41: [202401, 999912, '캐나다'], c47: [201901, 999912, '호주'], c68: [201901, 999912, '싱가포르'] };
const NIT = new Set(["c27", "c28", "c52", "c53", "c80", "c81", "c82", "c83", "c84", "c85", "c86", "c87", "c88", "c89", "c90", "c91", "c92", "c93", "c94", "c95", "c96", "c97", "c98", "c99", "c100", "c101", "c102", "c103", "c104", "c105", "t09"]);
export function abroadOf(s, id) {
  const now = s.year * 100 + s.month, a = ABROAD[id]; if (a && now >= a[0] && now <= a[1]) return a[2];
  if (NIT.has(id) && !(enrolled(s) && s.school?.[stageOf(s)] === 'NIT')) return '해외';
  return null;
}
