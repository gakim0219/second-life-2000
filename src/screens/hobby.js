// 취미 화면. 아홉 가지 가운데 고르고, 누구와 할지 정하고, 열린 활동을 한다. 규칙은 src/hobbies.js.
import { h, won, bgInto } from '../ui.js';
import * as hob from '../hobbies.js';
import { nameOf } from '../meets.js';
import { playGame } from './minigame.js';
import { face } from './people.js';
import { showMet } from './love.js';

let who = null; // 함께할 사람. 취미를 옮겨 다녀도 그대로 둔다.
const chip = (text, lock) => h('span', { className: `chip${lock ? ' lock' : ''}`, text });
const btn = (text, on, cls = '') => h('button', { type: 'button', className: `btn ${cls}`.trim(), text, on: { click: on } });
const bar = (pct, label) => { const i = h('i'); i.style.width = `${pct}%`; return h('span', { className: 'hb-bar', role: 'img', 'aria-label': label }, i); };
const dots = (lv) => h('span', { className: 'hb-dots', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((n) => h('i', { className: n <= lv ? 'on' : '' })));
const FEEL = { good: '😊', ok: '🙂', flat: '😐', bad: '😣' };
const picture = (s, bg, id, feel) => bgInto(h('div', { className: 'hb-bg' }, id ? h('span', { className: 'hb-who' }, face(id, s, 'lg', true), feel ? h('i', { 'aria-hidden': 'true', text: FEEL[feel] }) : null) : null), bg);
const head = (ctx, title, back) => h('header', { className: 'row hb-head' }, h('button', { type: 'button', className: 'nav-back', on: { click: back } }, '‹ 돌아가기'), h('h1', { text: title }));

function list(ctx, s) {
  who = null; const left = Math.max(0, s.capacity - s.used);
  return h('div', { className: 'stack hobby' }, head(ctx, '취미', () => ctx.back()), h('p', { className: 'sub', text: `쉬어도 실력은 줄지 않는다. 남은 활동 칸 ${left}개.` }),
    h('div', { className: 'hb-grid' }, hob.HOBBIES.map((H) => { const v = hob.view(s, H.id); return h('button', { type: 'button', className: `hb-card${v.lv ? '' : ' new'}`, 'aria-label': `${v.name}, ${v.lv ? `${v.lv}레벨 ${v.word}` : v.word}`, on: { click: () => ctx.go('hobby', { id: H.id }) } }, h('i', { 'aria-hidden': 'true', text: v.icon }), h('b', { text: v.name }), dots(v.lv), h('small', { text: v.word })); })));
}
function result(ctx, r) {
  const s = ctx.s; ctx.save?.(); ctx.markStats?.();
  return [picture(s, r.bg, r.who, r.result), h('h2', { text: r.title }), h('p', { className: 'hb-text', role: 'status', text: r.text }),
    r.game ? h('div', { className: 'panel hb-score' }, h('b', { text: r.detail }), r.record ? h('em', { text: '새 기록' }) : null, r.vs ? h('p', { text: r.vs }) : null) : null,
    r.tip ? h('div', { className: 'panel hb-tip' }, h('small', { text: r.tip.fresh ? `오늘 배운 것 · ${r.tip.n}/${r.tip.total}` : '다시 떠올린 것' }), h('b', { text: r.tip.title }), h('p', { text: r.tip.text })) : null,
    r.prize ? h('p', { className: 'panel hb-prize' }, `${r.pay} `, h('b', { className: 'num', text: won(r.prize) })) : null,
    r.up ? h('div', { className: 'panel hb-up' }, h('b', { text: `${r.up}레벨 · ${hob.LEVELS[r.up - 1]}` }), h('p', { text: `이제 '${r.opened}'도 할 수 있다.` })) : null];
}
function play(ctx, id, lv, redraw) {
  const s = ctx.s, box = h('div', { className: 'stack hobby' }); let game = null;
  const close = ctx.sheet(box, { onClose: () => game?.stop() });
  const done = (r) => { if (!r.ok) { ctx.toast(r.why); close(); return; } box.replaceChildren(...result(ctx, r).filter(Boolean), btn('확인', close, 'main')); redraw(); };
  const story = () => { const d = hob.sceneFor(s, id, lv, who); if (!d) { done(hob.doHobby(s, id, lv, who)); return; }
  box.replaceChildren(picture(s, d.bg, who), h('h2', { text: d.title }), h('p', { className: 'hb-text', text: d.text }), ...d.choices.map((label, i) => btn(label, () => done(hob.doHobby(s, id, lv, who, d.id, i)))), btn('오늘은 그만둔다', close, 'hb-quit')); };
  const g = hob.gameOf(s, id, lv); if (!g) { story(); return; }
  const start = () => { game = playGame(box, g, id === 'cook' ? ['hb-kitchen'] : hob.bgOf(s, hob.hobbyOf(id).acts[lv - 1]), (r) => { game = null; done(hob.doHobby(s, id, lv, who, null, 0, r)); }); };
  box.replaceChildren(picture(s, hob.bgOf(s, hob.hobbyOf(id).acts[lv - 1]), who), h('h2', { text: g.title }), h('ol', { className: 'hb-rule' }, g.rule.map((t) => h('li', { text: t }))),
    h('p', { className: 'sub num', text: `내 최고 기록: ${hob.recText(id, g.rec)}` }), btn('직접 하기', start, 'main hb-start'), btn('평소처럼 하기', story, 'hb-story'), btn('오늘은 그만둔다', close, 'hb-quit'));
}
// 배운 것 모아 보기
function notebook(ctx, s, id) {
  const l = hob.tipsOf(s, id), H = hob.hobbyOf(id), box = h('div', { className: 'stack hobby' }), close = ctx.sheet(box);
  box.append(h('h2', { text: `${H.icon} ${H.name} 공책` }), h('p', { className: 'sub num', text: `${hob.tipTotal(id)}가지 가운데 ${l.length}가지를 배웠다.` }),
    ...hob.LEVELS.flatMap((w, i) => { const m = l.filter((t) => t.lv === i + 1); return m.length ? [h('h3', { className: 'hb-tier', text: `${i + 1}레벨 · ${w}` }), ...m.map((t) => h('div', { className: 'panel hb-tip' }, h('b', { text: t.title }), h('p', { text: t.text })))] : []; }), btn('닫기', close, 'main'));
}
function detail(ctx, s, params) {
  const id = params.id, v = hob.view(s, id), people = hob.companions(s), lv = Math.max(1, v.lv); if (!people.some((c) => c.id === who)) who = null;
  const redraw = async () => { const y = window.scrollY, x = document.querySelector('.hb-people')?.scrollLeft ?? 0; await ctx.go('hobby', params, { replace: true }); window.scrollTo?.(0, y); const p = document.querySelector('.hb-people'); if (p) p.scrollLeft = x; };
  const person = (pid, label, pic) => h('button', { type: 'button', className: 'hb-face', 'aria-pressed': String(who === pid), on: { click: () => { who = pid; redraw(); } } }, pic, h('small', { text: label }));
  const acts = v.acts.map((a) => { const o = hob.canDo(s, id, a.lv, who), cost = hob.costOf(s, a, who), open = a.lv <= lv;
    return h('button', { type: 'button', className: `btn hb-act${open ? '' : ' shut'}`, disabled: !o.ok, on: { click: () => play(ctx, id, a.lv, redraw) } }, h('em', { 'aria-hidden': 'true', text: open ? a.lv : '🔒' }), h('b', { text: a.label }), chip(o.ok ? `${cost ? won(cost) : '무료'} · 칸 ${a.slots}` : o.why, !o.ok)); });
  const g = hob.canGear(s, id), club = hob.canClub(s, id), memo = hob.memoOf(s, id);
  return h('div', { className: 'stack hobby' }, head(ctx, `${v.icon} ${v.name}`, () => ctx.back()), picture(s, hob.bgOf(s, v.acts[lv - 1]), who),
    h('section', { className: 'panel hb-level' }, h('div', { className: 'row between' }, h('b', { text: v.lv ? `${v.lv}레벨 · ${v.word}` : v.word }), dots(v.lv)), bar(v.pct, `다음 레벨까지 ${v.pct}%`), h('small', { className: 'sub', text: v.full ? '가장 높은 레벨이다.' : v.waiting ?? (v.lv ? `다음에는 '${v.acts[v.lv].label}'이 열린다.`.replace(/'(.*)'이/, (_, w) => `'${w}'${(w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가'}`) : '한 번 해 보면 1레벨이 된다.') })),
    h('section', { className: 'stack' }, h('h2', { text: '누구와' }), h('div', { className: 'hb-people' }, person(null, '혼자', h('span', { className: 'face lg', 'aria-hidden': 'true' }, h('b', { text: '나' }))), people.map((c) => person(c.id, nameOf(c.id), face(c.id, s, 'lg', true))))),
    h('section', { className: 'stack' }, h('h2', { text: '무엇을' }), acts),
    h('section', { className: 'stack' }, v.geared ? h('p', { className: 'sub', text: `내 장비가 있어 실력이 더 빨리 는다.` }) : h('button', { type: 'button', className: 'btn hb-gear', disabled: !g.ok, on: { click: () => { const r = hob.buyGear(s, id); ctx.toast(r.ok ? r.text : r.why); ctx.save?.(); redraw(); } } }, h('b', { text: `${v.gear[0]} 사기` }), chip(g.ok ? won(g.cost) : g.why, !g.ok)),
      h('button', { type: 'button', className: 'btn hb-club', disabled: !club.ok, on: { click: () => { const r = hob.goClub(s, id); if (!r.ok) { ctx.toast(r.why); return; } ctx.save?.(); ctx.markStats?.(); redraw(); showMet(ctx, r); } } }, h('b', { text: '동호회 모임' }), chip(club.ok ? `${won(club.cost)} · 칸 1` : club.why, !club.ok))),
    v.lv ? h('section', { className: 'stack' }, h('button', { type: 'button', className: 'btn hb-note', disabled: !hob.tipsOf(s, id).length, on: { click: () => notebook(ctx, s, id) } }, h('b', { text: '배운 것' }), chip(hob.tipsOf(s, id).length ? `${hob.tipsOf(s, id).length} / ${hob.tipTotal(id)}` : '한 번 하면 하나씩 배웁니다.'))) : null,
    memo.length ? h('section', { className: 'stack' }, h('h2', { text: '남은 순간' }), memo.slice(0, 10).map((m) => h('div', { className: 'panel hb-memo' }, h('b', { text: m.title }), h('small', { className: 'num', text: `${m.year}년 ${m.month}월 · ${m.whoName}` }), h('p', { text: m.line })))) : null);
}
export const screens = { hobby: (ctx, params = {}) => { hob.init(ctx.s); return hob.hobbyOf(params.id) ? detail(ctx, ctx.s, params) : list(ctx, ctx.s); } };
