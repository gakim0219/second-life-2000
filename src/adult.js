// 졸업 이후의 일(직장·대학원·프리랜서)을 한데 묶는다. 화면과 부팅은 이 파일만 부르면 된다.
import * as job from './job.js';
import * as grad from './grad.js';
import * as free from './free.js';
import * as army from './army.js';
import { stageOf, addStress } from './rules.js';
import { onMonth } from './core.js';
import { laneOf, dropWhere } from './pace.js';
import { meets as fits } from './events.js';
import { uniGrade, inArmy } from './school.js';
import * as invest from './invest.js';
import { hireById } from './company.js';
import { onCond, onEffect, onTokens, inRange, mon } from './tokens.js';
import careerEvents from '../data/events_career.js';
import workEvents from '../data/events_work.js';
import workEvents2 from '../data/events_work2.js';
import lifeEvents from '../data/events_life.js';
import taesanEvents from '../data/events_taesan.js';
import sillaEvents from '../data/events_silla.js';
import campusEvents from '../data/events_campus.js';
import gradEvents from '../data/events_grad.js';
import freeEvents from '../data/events_free.js';
import bizEvents from '../data/events_biz.js';
import bizEvents2 from '../data/events_biz2.js';
import bizEvents3 from '../data/events_biz3.js';
import lifeEvents2 from '../data/events_life2.js';
import shopEvents from '../data/events_shop.js';
import loveEvents from '../data/events_love.js';
import coupleEvents from '../data/events_couple.js';
import spendEvents from '../data/events_spend.js';
import leisureEvents from '../data/events_leisure.js';
import peopleEvents from '../data/events_people.js';
import laterEvents from '../data/events_later.js';
import laterEvents2 from '../data/events_later2.js';
import * as later from './later.js';
import * as meets from './meets.js';
import { monthly as hobbyMonth } from './hobbies.js';
import * as romance from './romance.js';
import * as shop from './shop.js';
export { job, grad, free, laneOf, romance, shop, meets, later };
// 대표로 일하는 이야기. 회장으로 물러난 뒤에는 나오지 않는다(물러난 뒤의 이야기는 events_biz3.js가 가린다).
const running = (list) => list.map((e) => (e.pool === '창업' ? { ...e, when: { ...e.when, biz: { ...e.when?.biz, retired: false } } } : e));
export const ADULT_EVENTS = [...careerEvents, ...workEvents, ...workEvents2, ...lifeEvents, ...taesanEvents, ...sillaEvents, ...campusEvents, ...gradEvents, ...freeEvents, ...running(bizEvents), ...running(bizEvents2), ...bizEvents3, ...lifeEvents2, ...shopEvents, ...loveEvents, ...coupleEvents, ...spendEvents, ...leisureEvents, ...peopleEvents, ...laterEvents, ...laterEvents2];
// review.install() 뒤에 부른다. 월급이 이달 내역에 들어가려면 투자 모듈이 내역을 새로 연 다음이어야 한다.
export function install() { job.install(); grad.install(); free.install(); army.install(); link(); romance.link(); shop.link(); meets.link(); onMonth(meets.monthly); onMonth(hobbyMonth); onMonth(staffLeaves); onMonth(bossLoad); onMonth(shop.monthly); onMonth(pruneLove); onMonth(later.monthly); }

// 회사를 이끄는 사람의 한 달 피로. 회사가 클수록 무겁고, 회장으로 물러나면 없다.
export function bossLoad(s) { const l = [s.company, s.company2].filter((c) => c && !c.retired); if (l.length && !inArmy(s)) addStress(s, 13 + Math.max(...l.map((c) => c.stage)) * 2 + (l.some((c) => c.crisis) ? 6 : 0)); }

// ───────── 대학·창업·생활 조건 ─────────
const foundedAt = (c) => c.founded.year * 12 + c.founded.month - 1;
const kids = (s) => (s.partner?.자녀?.length ?? 0) + (s.family?.이전자녀?.length ?? 0);
function link() {
  // when.uni: { grade: 학년(숫자 또는 [최소, 최대]), left: 졸업까지 남은 달 [최소, 최대] }
  onCond('uni', (s, c) => { const g = uniGrade(s); if (!g) return false; if (c.grade != null && !inRange(g, Array.isArray(c.grade) ? c.grade : [c.grade, c.grade])) return false; return c.left == null || inRange(job.gradMonth(s) - mon(s), c.left); });
  // when.biz: { stage, staff, months, p, rep, cash(회사 돈), industry: [...], alumni, retired(회장으로 물러났는지) } 값은 최솟값 또는 [최소, 최대]
  onCond('biz', (s, c) => {
    const b = s.company; if (!b) return false; if (c.industry && !c.industry.includes(b.industry)) return false; if (c.retired != null && !!b.retired !== c.retired) return false;
    const v = { stage: b.stage, staff: b.staff.length, months: mon(s) - foundedAt(b), p: b.p, rep: b.rep, cash: b.cash };
    for (const k of Object.keys(v)) if (c[k] != null && !inRange(v[k], c[k])) { const min = Array.isArray(c[k]) ? c[k][0] : c[k]; return k === 'rep' && v.rep < min ? '회사 평판이 더 좋아야 합니다' : k === 'cash' && v.cash < min ? '회사 돈이 모자랍니다' : false; }
    return true;
  });
  // effect.biz: { p, rep, care, clients: 더할 값, cash: 회사 돈(만 원), boost: 이번 달 매출에 더하는 비율(0.1) }
  onEffect('biz', (s, f) => {
    const b = s.company; if (!b) return; const lim = (v) => Math.max(0, Math.min(100, v));
    if (f.p) b.p = lim(b.p + f.p); if (f.rep) b.rep = lim(b.rep + f.rep); if (f.care) { b.care += f.care; b.careYear += f.care; } if (f.clients) b.clients = Math.max(0, (b.clients ?? 0) + f.clients);
    if (f.cash) b.cash += Math.round(f.cash * 1e4 * [1, 4, 15, 60, 200][b.stage - 1]); if (f.boost) b.salesBoost = (b.salesBoost ?? 0) + f.boost;
  });
  // when.life: { single, partner, married, child, worth: 순자산 최솟값(원), stocks: 주식·ETF를 가지고 있음, home: 집이 있음, age: [최소, 최대], alumni: 옛 동료가 있음 } 값은 true/false
  onCond('life', (s, c) => {
    const P = s.partner, pf = invest.isLoaded() ? s.portfolio ?? null : null, has = (re) => !!pf && Object.entries(pf.pos ?? {}).some(([id, x]) => x.qty > 0 && re.test(invest.assetOf(id)?.cat ?? ''));
    const v = { single: () => !P, partner: () => !!P && !P.married, married: () => !!P?.married, child: () => kids(s) > 0, stocks: () => has(/주식|ETF/), home: () => has(/^부동산/), alumni: () => Object.keys(s.job?.alumni ?? {}).length > 0 };
    for (const k of Object.keys(v)) if (c[k] != null && v[k]() !== c[k]) return false;
    if (c.age && !inRange(s.year - 1989, c.age)) return false;
    return c.worth == null || (invest.isLoaded() && invest.netWorth(s) >= c.worth);
  });
  onTokens('biz', (s) => { // 직장이 없고 회사를 차렸으면 {co}는 내 회사, {peer}는 가장 오래된 직원, {junior}는 가장 새 직원
    const b = s.company; if (s.job?.now || !b) return null; const p = (m) => { const h = m ? hireById(m.id) : null; return h ? { id: h.id, name: h.이름 } : null; };
    return { co: { name: b.name }, peer: p(b.staff[0]), junior: p(b.staff.at(-1)) };
  });
}
// 그만두겠다고 한 첫 직원은 석 달 뒤에 정말 나간다.
export function staffLeaves(s) {
  const b = s.company, f = s.flags; if (!f?.bz_간다고함) return s;
  const first = s.tok?.bz_fe1?.peer, m = b?.staff.find((x) => hireById(x.id)?.이름 === first); f.bz_간다고함 = f.bz_간다고함 === true ? mon(s) : f.bz_간다고함;
  if (!m || mon(s) - f.bz_간다고함 < 3) return s;
  b.staff = b.staff.filter((x) => x !== m); (b.alumni ??= []).push(m.id); if (m.equity) b.equity += m.equity; s.log.push(`${first} 직원이 마지막 출근을 했습니다.`);
  return s;
}
// 미뤄 둔 연애 이야기는 그사이 헤어졌거나 새 사람이 생기면 치운다.
export function pruneLove(s) { dropWhere(s, (e) => e.when?.love && !fits(s, { love: e.when.love })); return s; }
// 홈의 '이번 달 할 일'에 넣을 줄. { tag, title, sub, done?, hot? }
export const todos = (s) => (['대학', '사회인'].includes(stageOf(s)) ? [...army.todos(s), ...job.todos(s), ...free.todos(s), ...gradTodos(s), ...pathTodos(s), ...romance.todos(s), ...meets.todos(s)] : []);
// 지금 길을 고르거나 준비해야 하는 때. screen: 눌렀을 때 열 화면(없으면 일 화면)
function pathTodos(s) {
  const out = [], st = stageOf(s), j = s.job, idle = !j?.now && !j?.next && !s.grad?.next && !s.company && !inArmy(s);
  for (const c of [s.company, s.company2]) if (c?.crisis) out.push({ tag: '위기', title: `${c.name}의 앞날 정하기`, sub: `${Math.max(1, 9 - c.negMonths)}달 뒤 문을 닫는다`, hot: true, screen: 'company', params: c === s.company2 ? { second: true } : {} });
  if (idle && st === '사회인' && !s.grad?.on && !s.free?.on) out.push({ tag: '구직', title: '일자리 찾기', sub: `이번 달 원서 ${job.lettersLeft(s)}장`, done: job.lettersLeft(s) === 0 });
  if (idle && st === '대학' && job.canSeek(s).ok) out.push([3, 9].includes(s.month) ? { tag: '구직', title: '큰 회사 신입 공고가 열렸다', sub: `이번 달 원서 ${job.lettersLeft(s)}장`, done: job.lettersLeft(s) === 0, hot: job.lettersLeft(s) > 0 } : { tag: '구직', title: '취업 준비하기', sub: '큰 회사 공고는 3월과 9월' });
  const d = armyIn(s); if (d === 1 || d === 2 || d === 3) out.push({ tag: '입대', title: d === 1 ? '다음 달에 입대한다' : `${d}달 뒤에 입대한다`, sub: '만날 사람을 만나 둔다', screen: 'people' });
  return out;
}
// 달력으로 정해진 입대까지 남은 달. 대학에 다니는 남자만.
function armyIn(s) {
  if (s.sex !== '남' || stageOf(s) !== '대학' || s.flags.군입대) return null;
  const u = s.school?.대학; return (u === '신라전문대' ? 2009 * 12 + 2 : u === 'NIT' ? 2010 * 12 + 5 : 2010 * 12 + 2) - mon(s);
}
function gradTodos(s) {
  const v = grad.gradView(s); if (!v) return [];
  const t = v.rows.find((r) => r.label === '학위 논문'); return [{ tag: '논문', title: `${v.deg} 논문 쌓기`, sub: `${t.now}/${t.need}`, done: t.ok }];
}
