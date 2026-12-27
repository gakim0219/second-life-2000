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
let picked = { place: null, ids: [], map: null };
const MAPS = { world: ['세계', 'trip-map-world'], korea: ['우리나라', 'trip-map-korea'] };
let mapLeft = null; // 세계 지도를 밀어 둔 자리. 다시 그려도 그대로 둔다.
// 지도 위의 여행지. 세계 지도는 넓어서 옆으로 민다. 처음에는 우리나라가 가운데에 온다.
function mapEl(s, map, been, again) {
  // 아직 아무도 고르지 않은 학생에게는 부모님과 갔을 때를 기준으로 흐리게 한다.
  const who = picked.ids.length || meets.ageKey(s) === 'a' ? picked.ids : meets.companions(s).filter((c) => c.id !== '미영').slice(0, 1).map((c) => c.id);
  const pin = (p) => {
    const o = meets.canTrip(s, p.id, p.home && !who.length ? meets.companions(s).slice(0, 1).map((c) => c.id) : who), on = p.id === picked.place, el = h('button', { type: 'button', className: `trip-pin ${p.side ?? 'bottom'}${been.has(p.id) ? ' been' : ''}${on ? ' on' : ''}${o.ok ? '' : ' off'}`, 'aria-pressed': String(on), 'aria-label': `${p.name}${been.has(p.id) ? ', 가 본 곳' : ''}${o.ok ? '' : `, ${o.why}`}`, on: { click: () => { picked.place = p.id; again(true); } } },
      h('i', { 'aria-hidden': 'true', text: p.icon }), h('b', { text: `${p.name}${been.has(p.id) ? ' ✓' : ''}` }));
    el.style.left = `${p.map[1]}%`; el.style.top = `${p.map[2]}%`; return el;
  };
  const go = (k, label, x, y) => { const el = h('button', { type: 'button', className: 'trip-pin here top', 'aria-label': `${label} 지도 보기`, on: { click: () => { picked.map = k; picked.place = null; again(); } } }, h('i', { 'aria-hidden': 'true', text: '📍' }), h('b', { text: label })); el.style.left = `${x}%`; el.style.top = `${y}%`; return el; };
  const land = bgInto(h('div', { className: `trip-map ${map}` }, meets.PLACES.filter((p) => p.map[0] === map && !(p.home && meets.ageKey(s) !== 'a')).map(pin), map === 'world' ? go('korea', '우리나라', 43.1, 35) : null), [MAPS[map][1]]);
  const box = h('div', { className: 'trip-land', tabIndex: 0, role: 'group', 'aria-label': `${MAPS[map][0]} 지도` }, land);
  if (map === 'world') { box.addEventListener('scroll', () => { if (box.isConnected) mapLeft = box.scrollLeft; }, { passive: true }); const set = (n) => { if (box.isConnected && box.clientWidth) box.scrollLeft = mapLeft ?? box.scrollWidth * 0.431 - box.clientWidth / 2; else if (n) requestAnimationFrame(() => set(n - 1)); }; requestAnimationFrame(() => set(20)); }
  return box;
}
// 이 여행에서 얻는 것. 떠나기 전과 돌아온 뒤에 같은 모양으로 보여 준다.
const gainRow = (icon, name, text) => h('div', { className: 'trip-gain' }, h('i', { 'aria-hidden': 'true', text: icon }), h('div', {}, h('b', { text: name }), h('small', { text })));
function gainBox(s, place) {
  const g = meets.tripGain(s, place.id);
  return h('section', { className: 'trip-gains', 'aria-label': '얻는 것' }, h('h4', { text: '얻는 것' }),
    gainRow('😌', `피곤함 최대 -${g.rest}`, place.home ? '즐겁게 보낼수록 많이 풀린다.' : `즐겁게 다녀올수록 많이 풀린다. 지금 피곤함은 ${Math.round(s.stress)}.`),
    place.home ? null : gainRow('✨', g.first ? `첫 경험 '${g.title}'` : `다시 만나는 '${g.title}'`, `${g.stats[0]} ↑${g.first ? '↑' : ''} · ${g.stats[1]} ↑${g.first ? '' : ' (처음보다 조금)'}`),
    place.home ? null : gainRow('🛂', g.first ? '여권에 새 도장' : '이미 도장을 받은 곳', g.first ? `다녀오면 ${g.count}/${g.total}이 된다.` : '다녀온 횟수가 도장에 적힌다.'));
}
function gotBox(e, bg) {
  const g = e.gain; return h('section', { className: 'panel trip-gains', 'aria-label': '얻은 것' }, h('h4', { text: '얻은 것' }),
    gainRow('😌', g.rest ? `피곤함 -${g.rest}` : '피곤함 0', g.rest ? '몸이 가벼워졌다.' : '더 풀릴 피곤함이 없었다.'),
    g.title ? gainRow('✨', `${g.title} · ${g.stats.map((k) => `${k} ↑`).join(' ')}`, g.text) : null,
    g.title && g.first ? gainRow('🛂', `여권 도장 ${g.count}/${g.total}`, g.up ? `이제 여행에서 피곤함이 ${g.up}% 더 풀린다.` : '여권에 새 도장이 찍혔다.') : null);
}
// ───────── 여권 ─────────
const dayOf = (x) => (x.year ? `${x.year}.${String(x.month).padStart(2, '0')}` : '다녀옴');
const tilt = (id) => ((id.charCodeAt(0) + id.length * 7) % 5) * 5 - 10; // 도장마다 조금씩 비뚤다
function stampEl(x, tag = 'div', extra = {}) {
  const el = h(tag, { className: `stamp${x.got ? ` got c${x.id.length % 4}` : ''}`, 'aria-label': x.got ? `${x.name}, ${dayOf(x)}` : `${x.name}, 아직 안 가 본 곳`, ...extra }, h('i', { 'aria-hidden': 'true', text: x.got ? x.icon : '' }), h('b', { text: x.name }), h('small', { className: 'num', text: x.got ? dayOf(x) : '빈칸' }));
  if (x.got) el.style.setProperty('--tilt', `${tilt(x.id)}deg`); return el;
}
// 엔딩에서도 같은 여권을 쓴다.
export const passGrid = (s) => h('div', { className: 'stamps' }, meets.passport(s).list.map((x) => stampEl(x)));
export function openPassport(ctx) {
  const s = ctx.s; let on = null;
  sheet(ctx, (redraw, close) => { const P = meets.passport(s), x = P.list.find((v) => v.id === on);
    return [h('h2', { text: `🛂 ${s.name}의 여권` }), h('p', { className: 'sub', text: `도장 ${P.n}/${P.total}${P.more ? ` · 여행에서 피곤함 ${P.more}% 더 풀림` : ''}${P.next ? ` · ${P.next}개가 되면 ${P.more + 10}%` : ''}` }),
      x ? h('div', { className: 'panel stamp-memo', role: 'status' }, h('b', { text: `${x.icon} ${x.name}` }), h('small', { text: x.got ? [x.year ? `${x.year}년 ${x.month}월에 처음` : null, x.who, `${x.n}번 다녀옴`].filter(Boolean).join(' · ') : '아직 안 가 본 곳이다.' }), x.line ? h('p', { text: x.line }) : null) : h('p', { className: 'small sub', text: '도장을 누르면 그때의 기억이 보인다.' }),
      h('div', { className: 'stamps' }, P.list.map((v) => stampEl(v, 'button', { type: 'button', 'aria-pressed': String(v.id === on), on: { click: () => { on = v.id; redraw(); } } }))), btn('덮는다', close, 'main')]; });
}
const passBtn = (ctx, s) => { const P = meets.passport(s); return h('button', { type: 'button', className: 'btn pass-btn', on: { click: () => openPassport(ctx) } }, h('b', { text: '🛂 내 여권' }), chip(`도장 ${P.n}/${P.total}`)); };
// 부모님과 잡아 둔 약속
function planCard(ctx, s, again) {
  const P = meets.planOf(s); if (!P) return null;
  return h('section', { className: 'panel stack trip-plan' }, h('b', { text: `📅 ${P.month}월에 ${P.icon} ${P.name}` }), h('p', { className: 'sub', text: `${P.who}와 약속했다. ${P.month}월이 되면 저절로 떠난다.` }), btn('약속을 취소한다', () => { ctx.toast(meets.cancelPlan(s).text); ctx.save?.(); again(); }));
}
// 부모님께 말씀드리기. 허락을 받으면 그 자리에서 떠난다.
function pleadSheet(ctx, place, ids) {
  const s = ctx.s; let r = null, who = ids.filter((id) => ['아버지', '어머니'].includes(id));
  sheet(ctx, (redraw, close) => (r
    ? [scene(s, ['living'], [r.who], r.won ? 'good' : 'flat'), h('h2', { text: r.won ? '허락을 받았다' : '이번에는 안 됐다' }), verdict({ result: r.won ? 'good' : 'flat', text: r.text }), r.won ? null : h('p', { className: 'sub', text: '다음 달에 다시 말해 볼 수 있다. 거듭 말하면 조금씩 마음이 움직인다.' }), r.won && r.later ? h('p', { className: 'sub', text: `${r.month}월로 약속이 잡혔다. 그 달이 되면 저절로 떠난다.` }) : null, btn(r.won && !r.later ? '떠난다' : '확인', () => { close(); if (r.won && !r.later) { picked = { place: null, ids: [], map: null }; mapLeft = null; } ctx.go('trip', { used: true }, { replace: true }); }, 'main')]
    : [scene(s, ['living'], who), h('h2', { text: `${place.icon} ${place.name}에 가고 싶다` }), h('p', { text: '저녁을 먹고 나서 이야기를 꺼냈다. 뭐라고 말할까.' }),
      meets.asks(s, place.id).map((o) => h('button', { type: 'button', className: 'btn meet-mend plead', on: { click: () => { const x = meets.plead(s, place.id, ids, o.key); if (!x.ok) { ctx.toast(x.why); close(); return; } r = x; ctx.save?.(); ctx.refresh(); redraw(); } } }, h('b', { text: `"${o.label}"` }), chip(o.word), h('small', { text: o.sub }))), btn('다음에 말한다', close, 'meet-quit')]));
}
function planView(ctx, s, params) {
  if (!params.used) { params.used = true; picked = { place: null, ids: params.with ? [params.with] : [], map: null }; mapLeft = null; } // 새로 들어오면 처음부터 고른다
  const who = meets.companions(s); picked.ids = picked.ids.filter((id) => who.some((c) => c.id === id));
  // 고를 때마다 맨 위로 튀지 않게 보던 자리를 지키고, 갈 곳을 누르면 떠나는 단추까지 내려 준다.
  const again = async (down = false) => {
    const y = window.scrollY, x = document.querySelector('.trip-who')?.scrollLeft ?? 0; await ctx.go('trip', params, { replace: true }); window.scrollTo?.(0, y);
    const w = document.querySelector('.trip-who'); if (w) w.scrollLeft = x; if (down) document.querySelector('.trip-go')?.scrollIntoView({ block: 'center' });
  };
  const place = meets.PLACES.find((p) => p.id === picked.place), can = place ? meets.canTrip(s, place.id, picked.ids) : null;
  const toggle = (id) => { if (picked.ids.includes(id)) picked.ids = picked.ids.filter((x) => x !== id); else if (picked.ids.length >= meets.TRIP_MAX) { ctx.toast(`${meets.TRIP_MAX}명까지 고를 수 있습니다.`); return; } else picked.ids = [...picked.ids, id]; again(); };
  const kin = who.filter((c) => c.kind === 'k').map((c) => c.id), lover = who.find((c) => c.kind === 'l')?.id, age = meets.ageKey(s);
  const same = (ids) => ids.length === picked.ids.length && ids.every((id) => picked.ids.includes(id));
  const quick = [age === 'a' ? ['혼자', []] : null, lover ? ['둘이서', [lover]] : null, kin.length > 1 ? ['가족 다 같이', kin] : null].filter(Boolean);
  const hint = picked.ids.length ? picked.ids.map(meets.nameOf).join(', ') : { k: '가족과 함께 간다. 친구와는 대학생이 되면 갈 수 있다.', t: '가족과 함께 간다. 친구와는 대학생이 되면 갈 수 있다.', a: '아무도 고르지 않으면 혼자 떠난다.' }[age];
  const album = meets.tripAlbum(s), been = meets.visited(s), map = picked.map ?? (age === 'k' ? 'korea' : 'world');
  const cost = place ? meets.tripCost(s, place.id, picked.ids) : 0, family = picked.ids.some((id) => kin.includes(id));
  const payer = !place ? '' : age !== 'a' ? can.ask ? `돈은 부모님이 내신다. 먼저 부모님을 설득해야 한다.${can.later ? ` 허락을 받으면 ${can.when.month}월에 떠난다.` : ''}` : '돈은 부모님이 내신다.' : place.home ? `장 보는 데 ${won(cost)}이 든다.` : family ? `가족 몫까지 내가 낸다. 모두 ${won(cost)}.` : `내 몫은 ${won(cost)}이다.`;
  return [
    passBtn(ctx, s), planCard(ctx, s, again),
    h('section', { className: 'stack' }, h('h2', { text: '누구와' }), h('p', { className: 'sub', text: hint }),
      quick.length ? h('div', { className: 'row wrap trip-quick' }, quick.map(([label, ids]) => h('button', { type: 'button', className: 'btn', 'aria-pressed': String(same(ids)), text: label, on: { click: () => { picked.ids = [...ids]; again(); } } }))) : null,
      h('div', { className: 'trip-who' }, who.slice(0, 24).map((c) => h('button', { type: 'button', className: 'trip-face', 'aria-pressed': String(picked.ids.includes(c.id)), on: { click: () => toggle(c.id) } }, face(c.id, s, 'lg', true), h('small', { text: meets.nameOf(c.id) }))))),
    h('section', { className: 'stack' }, h('div', { className: 'row between' }, h('h2', { text: '어디로' }), h('small', { className: 'sub num', text: `가 본 곳 ${meets.PLACES.filter((p) => !p.home && been.has(p.id)).length}/${meets.PLACES.filter((p) => !p.home).length}` })),
      h('div', { className: 'tabs' }, Object.entries(MAPS).map(([k, [label]]) => h('button', { type: 'button', 'aria-pressed': String(k === map), text: label, on: { click: () => { picked.map = k; picked.place = null; again(); } } }))),
      mapEl(s, map, been, again)),
    place ? h('div', { className: 'panel stack trip-go' }, bgInto(h('div', { className: 'trip-view' }), place.bg), h('h3', { text: `${place.icon} ${place.name}` }), h('p', { text: `${place.note}.` }), h('p', { className: 'sub', text: payer }), gainBox(s, place),
      h('button', { type: 'button', className: 'btn main', disabled: !can.ok, on: { click: () => { const ids = [...picked.ids], leave = () => { const r = meets.startTrip(s, place.id, ids); if (!r.ok) { ctx.toast(r.why); return; } picked = { place: null, ids: [], map: null }; mapLeft = null; ctx.save?.(); ctx.go('trip', {}, { replace: true }); }; if (can.ask) pleadSheet(ctx, place, ids); else leave(); } } }, place.home ? '사람들을 부른다' : can.ask ? '부모님께 말씀드린다' : '떠난다', chip(can.later ? `${can.when.month}월에 떠난다` : can.ok ? `${cost ? won(cost) : age === 'a' ? '무료' : '부모님이 내심'} · 칸 ${place.slots}` : can.why, !can.ok))) : h('p', { className: 'sub', text: map === 'world' ? '지도를 옆으로 밀어 갈 곳을 누른다.' : '지도에서 갈 곳을 누른다.' }),
    album.length ? h('section', { className: 'stack' }, h('h2', { text: '다녀온 곳' }), album.slice(0, 12).map((a) => h('div', { className: 'panel trip-memo' }, bgInto(h('i', { 'aria-hidden': 'true' }), a.bg), h('div', {}, h('b', { text: `${a.year}년 ${a.month}월 · ${a.name}` }), h('small', { text: a.who }), h('p', { text: a.line }))))) : null];
}
let last = null; // 방금 고른 장면의 결과. 확인을 눌러야 다음 장면으로 간다.
function onTheWay(ctx, s) {
  const again = () => ctx.go('trip', {}, { replace: true });
  if (last && last.at === s.trip.at) {
    const r = last, next = () => { last = null; if (!r.done) { again(); return; }
      const e = meets.endTrip(s); ctx.save?.(); ctx.markStats?.(); again();
      sheet(ctx, (_, close) => [scene(s, r.bg, []), h('h2', { text: `${e.place}${e.who ? ` · ${e.who}` : ''}` }), h('p', { text: e.line }), verdict({ result: e.rift ? 'bad' : e.grade, text: e.text }), e.gain.title && e.gain.first ? h('div', { className: 'stamp-slam' }, stampEl(meets.passport(s).list.find((x) => x.name === e.place))) : null, gotBox(e), btn('확인', close, 'main')]); };
    return [scene(s, r.bg, r.who ? [r.who] : [], r.result), h('h2', { text: r.title }), h('p', { className: 'trip-text', text: r.scene }), btn(r.done ? '집으로 돌아온다' : '계속', next, 'main')];
  }
  const d = meets.tripScene(s);
  return [s.trip.promised && !s.trip.step ? h('p', { className: 'panel trip-day', text: '약속한 날이 왔다. 부모님이 아침부터 짐을 싸고 있었다.' }) : null, scene(s, d.bg, s.trip.ids), h('span', { className: 'meet-place', text: `${meets.PLACES.find((p) => p.id === s.trip.place).name} · ${meets.phaseName(s)}` }), h('h2', { text: d.title }), h('p', { className: 'trip-text', text: d.text }),
    d.choices.map((label, i) => btn(label, () => { const r = meets.tripChoose(s, i); if (!r.ok) { ctx.toast(r.why); return; } last = { ...r, at: s.trip.at }; ctx.save?.(); ctx.markStats?.(); again(); }))];
}
function tripScreen(ctx, params = {}) {
  const s = ctx.s; meets.init(s);
  return h('div', { className: 'stack trip' }, h('header', { className: 'row trip-head' }, h('button', { type: 'button', className: 'nav-back', on: { click: () => ctx.back() } }, '‹ 돌아가기'), h('h1', { text: s.trip ? '여행 중' : '여행' })),
    s.trip ? h('section', { className: 'stack' }, onTheWay(ctx, s).flat()) : planView(ctx, s, params));
}
export const screens = { trip: tripScreen };
