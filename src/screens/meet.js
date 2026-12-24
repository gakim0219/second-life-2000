// 사람과 보내는 시간: 인물 화면의 '함께하기'와 '화해', 여행 화면. 규칙은 src/meets.js.
import { h, won, bgInto } from '../ui.js';
import * as meets from '../meets.js';
import { face } from './people.js';

const btn = (text, on, cls = '', extra = {}) => h('button', { type: 'button', className: `btn ${cls}`.trim(), text, on: { click: on }, ...extra });
const chip = (text, lock) => h('span', { className: `chip${lock ? ' lock' : ''}`, text });
function sheet(ctx, paint) {
  const body = h('div', { className: 'stack meet-sheet' }), close = ctx.sheet(body);
  const redraw = () => body.replaceChildren(...[paint(redraw, close)].flat(Infinity).filter(Boolean)); redraw(); return close;
}
// 얼굴 곁의 표정. 사진은 그대로 두고 지금 마음만 얹는다.
const FEEL = { good: ['😊', '웃는다'], ok: ['🙂', '편안하다'], flat: ['😐', '덤덤하다'], bad: ['😣', '마음이 상했다'], rift: ['💢', '아직 서먹하다'] };
const scene = (s, bg, ids, feel = null) => bgInto(h('div', { className: 'meet-bg' }, ids.map((id) => { const f = FEEL[feel ?? (s.rift?.[id] ? 'rift' : '')]; return h('span', { className: 'meet-who' }, face(id, s, 'lg', true), f ? h('i', { className: 'meet-feel', role: 'img', 'aria-label': `${meets.nameOf(id)} ${f[1]}`, text: f[0] }) : null); })), bg);
const verdict = (r) => h('div', { className: `panel meet-result ${r.result ?? (r.won ? 'good' : 'flat')}`, role: 'status' }, h('p', { text: r.text }));

// ───────── 함께하기 ─────────
function meetSheet(ctx, id, act) {
  const s = ctx.s, d = meets.sceneFor(s, id, act); let r = null; if (!d) { ctx.toast('지금은 할 이야기가 없습니다.'); return; }
  sheet(ctx, (redraw, close) => (r
    ? [scene(s, d.bg, [id], r.result), h('h2', { text: d.title }), h('p', { text: r.scene }), verdict(r), btn('확인', close, 'main')]
    : [scene(s, d.bg, [id]), h('span', { className: 'meet-place', text: `${meets.nameOf(id)} · ${act}${meets.ACTS[act].cost ? ` · ${won(meets.ACTS[act].cost)}` : ''}` }), h('h2', { text: d.title }), h('p', { text: d.text }),
      d.choices.map((label, i) => btn(label, () => { const x = meets.meet(s, id, act, d.id, i); if (!x.ok) { ctx.toast(x.why); close(); return; } r = x; ctx.markStats?.(); ctx.refresh(); redraw(); })), btn('오늘은 그만둔다', close, 'meet-quit')]));
}
// 다툰 사람: 무엇 때문인지와 손을 내미는 방법
export function mendPanel(ctx, id, after) {
  const s = ctx.s, line = meets.riftLine(s, id); if (!line) return null;
  return h('section', { className: 'panel stack meet-rift' }, h('h3', { text: '다툰 뒤' }), h('p', { text: line }),
    meets.mendOptions(s, id).map((o) => h('button', { type: 'button', className: 'btn meet-mend', disabled: !o.ok, on: { click: () => {
      const r = meets.mend(s, id, o.key); if (!r.ok) { ctx.toast(r.why); return; } ctx.markStats?.(); ctx.refresh(); after?.();
      sheet(ctx, (_, close) => [scene(s, r.won ? ['cafe'] : ['rain-stop'], [id], r.won ? 'good' : 'rift'), h('h2', { text: r.won ? '다시 마주 앉은 자리' : '아직은' }), verdict(r), btn('확인', close, 'main')]);
    } } }, h('b', { text: o.label }), o.ok ? chip([o.slot ? '칸 1' : '칸 없이', o.cost ? won(o.cost) : null].filter(Boolean).join(' · ')) : chip(o.why, true), h('small', { text: o.sub }))));
}
// before: 이 판이 창 안에 있을 때 그 창을 닫는다. 닫지 않으면 지난 단추가 남는다.
export function meetPanel(ctx, id, before) {
  const s = ctx.s, mend = mendPanel(ctx, id, before); if (mend) return mend;
  const list = meets.options(s, id); if (!list.length) return null;
  const why = list.every((o) => !o.ok) ? list[0].why : null, v = meets.canTrip(s, 'home', []).why;
  return h('section', { className: 'stack meet' }, h('h3', { text: '함께하기' }), why ? h('p', { className: 'sub', text: why }) : h('p', { className: 'sub', text: `겪어 보니 ${meets.TEMPER[meets.temperOf(id)]}.` }),
    h('div', { className: 'grid3 meet-acts' }, list.map((o) => h('button', { type: 'button', className: 'btn meet-act', disabled: !o.ok, on: { click: () => { before?.(); meetSheet(ctx, id, o.act); } } }, h('i', { 'aria-hidden': 'true', text: o.icon }), h('b', { text: o.act }), h('small', { className: 'num', text: o.cost ? won(o.cost) : '무료' })))),
    meets.companions(s).some((c) => c.id === id) && v !== '어른이 된 뒤에 열립니다.' ? btn('🧳 같이 여행 가기', () => { before?.(); ctx.go('trip', { with: id }); }) : null);
}

// ───────── 여행 ─────────
let picked = { place: null, ids: [] };
function planView(ctx, s, params) {
  if (params.with && !params.used) { params.used = true; picked = { place: picked.place, ids: [params.with] }; }
  const who = meets.companions(s); picked.ids = picked.ids.filter((id) => who.some((c) => c.id === id));
  const again = () => ctx.go('trip', params, { replace: true }), place = meets.PLACES.find((p) => p.id === picked.place), can = place ? meets.canTrip(s, place.id, picked.ids) : null;
  const toggle = (id) => { if (picked.ids.includes(id)) picked.ids = picked.ids.filter((x) => x !== id); else if (picked.ids.length >= meets.TRIP_MAX) { ctx.toast(`${meets.TRIP_MAX}명까지 고를 수 있습니다.`); return; } else picked.ids = [...picked.ids, id]; again(); };
  const album = meets.tripAlbum(s);
  return [
    h('section', { className: 'stack' }, h('h2', { text: '누구와' }), h('p', { className: 'sub', text: picked.ids.length ? picked.ids.map(meets.nameOf).join(', ') : '아무도 고르지 않으면 혼자 떠난다.' }),
      h('div', { className: 'trip-who' }, who.slice(0, 24).map((c) => h('button', { type: 'button', className: 'trip-face', 'aria-pressed': String(picked.ids.includes(c.id)), on: { click: () => toggle(c.id) } }, face(c.id, s, 'lg', true), h('small', { text: meets.nameOf(c.id) }))))),
    h('section', { className: 'stack' }, h('h2', { text: '어디로' }), h('div', { className: 'trip-places' }, meets.PLACES.map((p) => {
      const o = meets.canTrip(s, p.id, picked.ids), on = p.id === picked.place;
      return bgInto(h('button', { type: 'button', className: `trip-place${on ? ' on' : ''}${o.ok ? '' : ' off'}`, 'aria-pressed': String(on), on: { click: () => { picked.place = p.id; again(); } } },
        h('span', {}, h('b', { text: `${p.icon} ${p.name}` }), h('small', { text: `${won(meets.tripCost(s, p.id, picked.ids))} · 칸 ${p.slots}${o.ok ? '' : ` · ${o.why}`}` }))), p.bg);
    }))),
    place ? h('div', { className: 'panel stack trip-go' }, h('p', { text: `${place.name}. ${place.note}.` }), h('button', { type: 'button', className: 'btn main', disabled: !can.ok, on: { click: () => { const r = meets.startTrip(s, place.id, picked.ids); if (!r.ok) { ctx.toast(r.why); return; } picked = { place: null, ids: [] }; ctx.save?.(); ctx.go('trip', {}, { replace: true }); } } }, place.home ? '사람들을 부른다' : '떠난다', chip(can.ok ? `${won(can.cost)} · 칸 ${place.slots}` : can.why, !can.ok))) : null,
    album.length ? h('section', { className: 'stack' }, h('h2', { text: '다녀온 곳' }), album.slice(0, 12).map((a) => h('div', { className: 'panel trip-memo' }, bgInto(h('i', { 'aria-hidden': 'true' }), a.bg), h('div', {}, h('b', { text: `${a.year}년 ${a.month}월 · ${a.name}` }), h('small', { text: a.who }), h('p', { text: a.line }))))) : null];
}
let last = null; // 방금 고른 장면의 결과. 확인을 눌러야 다음 장면으로 간다.
function onTheWay(ctx, s) {
  const again = () => ctx.go('trip', {}, { replace: true });
  if (last && last.at === s.trip.at) {
    const r = last, next = () => { last = null; if (!r.done) { again(); return; }
      const e = meets.endTrip(s); ctx.save?.(); ctx.markStats?.(); again();
      sheet(ctx, (_, close) => [scene(s, r.bg, []), h('h2', { text: `${e.place}${e.who ? ` · ${e.who}` : ''}` }), h('p', { text: e.line }), verdict({ result: e.rift ? 'bad' : e.grade, text: e.text }), btn('확인', close, 'main')]); };
    return [scene(s, r.bg, r.who ? [r.who] : [], r.result), h('h2', { text: r.title }), h('p', { className: 'trip-text', text: r.scene }), btn(r.done ? '집으로 돌아온다' : '계속', next, 'main')];
  }
  const d = meets.tripScene(s);
  return [scene(s, d.bg, s.trip.ids), h('span', { className: 'meet-place', text: `${meets.PLACES.find((p) => p.id === s.trip.place).name} · ${meets.phaseName(s)}` }), h('h2', { text: d.title }), h('p', { className: 'trip-text', text: d.text }),
    d.choices.map((label, i) => btn(label, () => { const r = meets.tripChoose(s, i); if (!r.ok) { ctx.toast(r.why); return; } last = { ...r, at: s.trip.at }; ctx.save?.(); ctx.markStats?.(); again(); }))];
}
function tripScreen(ctx, params = {}) {
  const s = ctx.s; meets.init(s);
  return h('div', { className: 'stack trip' }, h('header', { className: 'row trip-head' }, h('button', { type: 'button', className: 'nav-back', on: { click: () => ctx.back() } }, '‹ 돌아가기'), h('h1', { text: s.trip ? '함께 있는 시간' : '여행과 모임' })),
    s.trip ? h('section', { className: 'stack' }, onTheWay(ctx, s).flat()) : meets.isOpen(s) ? planView(ctx, s, params) : h('p', { className: 'card', text: '어른이 된 뒤에 열립니다.' }));
}
export const screens = { trip: tripScreen };
