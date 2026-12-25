// 상가의 가게 화면: 가게 고르기, 진열, 상세와 구매, 우리 집(가구 팔기), 선물 주머니와 건네기. 규칙은 src/shop.js.
import { h, won, bgInto } from '../ui.js';
import * as shop from '../shop.js';

const line = (k, v) => h('div', { className: 'sh-line' }, h('span', { text: k }), h('b', { className: 'num', text: v }));
const close1 = (close, text = '닫기') => h('button', { type: 'button', className: 'btn', text, on: { click: close } });
const ago = (s, at) => { const n = s.year * 12 + s.month - 1 - at; return n < 1 ? '이번 달에 삼' : n < 12 ? `${n}달 전에 삼` : `${Math.floor(n / 12)}년 전에 삼`; };

function resultSheet(ctx, title, r, icon) {
  const up = Object.keys(r.gains ?? {});
  ctx.markStats(); ctx.save();
  ctx.sheet((close) => h('div', { className: `stack sh-result ${r.tone ?? ''}` }, h('div', { className: 'sh-big', 'aria-hidden': 'true', text: icon }), h('h2', { text: title }), h('p', { text: r.text }),
    up.length || r.stress < 0 ? h('div', { className: 'row wrap sh-chips' }, up.map((k) => h('span', { className: 'chip', text: `${k} ↑` })), r.stress < 0 ? h('span', { className: 'chip', text: '피곤함 ↓' }) : null) : null,
    h('button', { type: 'button', className: 'btn main', text: '확인', on: { click: close } })), { onClose: () => ctx.refresh() });
}
function itemSheet(ctx, id, row) {
  const s = ctx.s, it = row.it;
  ctx.sheet((close) => h('div', { className: 'stack' }, h('div', { className: 'sh-big', 'aria-hidden': 'true', text: it.icon }), h('h2', { text: it.name }),
    row.tag ? h('span', { className: 'chip sh-tag', text: `${row.tag} · ${row.off}% 싸다` }) : null,
    line('값', won(row.price)), row.price !== row.full ? line('원래 값', won(row.full)) : null, line('사면', shop.effectLine(it)), line('내 돈', won(s.cash)),
    row.tag === '중고' ? h('p', { className: 'sub small', text: '새것보다 빨리 닳는다. 가끔 말썽인 물건이 섞여 있다.' }) : null,
    h('button', { type: 'button', className: 'btn main', disabled: !row.ok, text: row.ok ? '산다' : row.why, on: { click: () => { close(); const r = shop.buy(s, id, it.id); if (!r.ok) { ctx.toast(r.why); return; } resultSheet(ctx, it.name, r, it.icon); } } }),
    close1(close, '더 둘러본다')));
}
// 선물 건네기. 받을 사람을 고르거나(상가), 물건을 고른다(인물 시트).
export function giveSheet(ctx, i) {
  const s = ctx.s, it = shop.itemOf(s.shop.bag[i].id);
  ctx.sheet((close) => h('div', { className: 'stack' }, h('h2', { text: `${it.icon} ${it.name}, 누구에게 줄까` }),
    shop.giftTargets(s).map((t) => h('button', { type: 'button', className: 'btn sh-to', disabled: t.done, on: { click: () => { close(); hand(ctx, i, t.id); } } },
      h('b', { text: t.name }), h('span', { className: 'chip', text: t.done ? '이번 달에 이미 선물했다' : t.bday ? `${t.rel} · 이번 달이 생일` : t.rel }))),
    close1(close, '아직 간직한다')));
}
function hand(ctx, i, to) {
  const it = shop.itemOf(ctx.s.shop.bag[i].id), r = shop.gift(ctx.s, i, to);
  if (!r.ok) { ctx.toast(r.why); return; } resultSheet(ctx, '선물을 건넸다', r, it.icon);
}
export function bagSheet(ctx, to) {
  const s = ctx.s; shop.init(s);
  ctx.sheet((close) => h('div', { className: 'stack' }, h('h2', { text: '무엇을 줄까' }),
    s.shop.bag.length ? s.shop.bag.map((x, i) => { const it = shop.itemOf(x.id); return h('button', { type: 'button', className: 'sh-item', on: { click: () => { close(); hand(ctx, i, to); } } }, h('span', { className: 'sh-ico', 'aria-hidden': 'true', text: it.icon }), h('span', { className: 'sh-main' }, h('b', { text: it.name }), h('span', { className: 'small sub', text: it.cat }))); })
      : h('p', { className: 'sub', text: '선물 주머니가 비어 있다. 상가 선물가게에서 고를 수 있다.' }),
    shop.isOpen(s) ? h('button', { type: 'button', className: 'btn sun', text: '선물 고르러 간다', on: { click: () => { close(); ctx.go('shop', { tab: '선물가게' }); } } }) : null, close1(close)));
}

function homePanel(ctx, s) {
  const own = s.shop.own, c = shop.comfortOf(s);
  const sell = (i) => { const x = own[i], it = shop.itemOf(x.id), v = shop.resaleOf(s, i);
    ctx.sheet((close) => h('div', { className: 'stack' }, h('h2', { text: `${it.icon} ${it.name}` }), line('산 때', ago(s, x.at)), line('효과', shop.effectLine(it)), line('지금 팔면', won(v)),
      h('button', { type: 'button', className: 'btn main', text: v ? '중고로 판다' : '내다 버린다', on: { click: () => { close(); const r = shop.sell(s, i); ctx.toast(r.text ?? r.why); ctx.refresh(); } } }), close1(close, '그대로 둔다'))); };
  return h('div', { className: 'stack' },
    h('div', { className: 'panel stack' }, h('div', { className: 'row between' }, h('b', { text: '집의 편안함' }), h('span', { className: 'num', text: `${c} / ${shop.COMFORT_MAX}` })),
      h('div', { className: 'sh-meter', role: 'img', 'aria-label': `편안함 ${c}` }, h('i', { style: `width:${(c / shop.COMFORT_MAX) * 100}%` })),
      h('p', { className: 'sub small', text: c ? `달마다 피곤함이 ${c}만큼 덜 쌓인다.` : '가구와 가전을 들이면 달마다 피곤함이 덜 쌓인다.' })),
    s.pet ? h('div', { className: 'panel row' }, h('span', { className: 'sh-ico', 'aria-hidden': 'true', text: s.pet.kind === '고양이' ? '🐈' : '🐕' }), h('span', { className: 'sh-main' }, h('b', { text: s.pet.name }), h('span', { className: 'small sub', text: `${s.pet.kind} · 함께 산 지 ${Math.max(1, s.year * 12 + s.month - 1 - s.pet.since)}달 · 매달 ${won(shop.PET_COST)}` }))) : null,
    own.length ? own.map((x, i) => { const it = shop.itemOf(x.id); return h('button', { type: 'button', className: 'sh-item', on: { click: () => sell(i) } }, h('span', { className: 'sh-ico', 'aria-hidden': 'true', text: it.icon }), h('span', { className: 'sh-main' }, h('b', { text: it.name }), h('span', { className: 'small sub', text: ago(s, x.at) })), h('span', { className: 'small', text: '›' })); })
      : h('p', { className: 'sub', text: '아직 내가 고른 살림이 없다.' }));
}
function bagPanel(ctx, s) {
  return h('div', { className: 'stack' }, h('p', { className: 'sub', text: '상대가 좋아하는 것과 맞으면 훨씬 기뻐한다. 생일 달이면 더 그렇다.' }),
    s.shop.bag.length ? s.shop.bag.map((x, i) => { const it = shop.itemOf(x.id); return h('button', { type: 'button', className: 'sh-item', on: { click: () => giveSheet(ctx, i) } }, h('span', { className: 'sh-ico', 'aria-hidden': 'true', text: it.icon }), h('span', { className: 'sh-main' }, h('b', { text: it.name }), h('span', { className: 'small sub', text: `${it.cat} · ${ago(s, x.at)}` })), h('b', { className: 'small', text: '건네기' })); })
      : h('p', { className: 'sub', text: '선물 주머니가 비어 있다. 선물가게나 온라인몰에서 고를 수 있다.' }));
}

export function render(ctx, params = {}) {
  const s = ctx.s; shop.init(s);
  const back = h('button', { type: 'button', className: 'sh-back', 'aria-label': '뒤로', text: '‹', on: { click: () => ctx.back() } });
  if (!shop.isOpen(s)) return h('div', { className: 'stack sh' }, h('header', { className: 'row' }, back, h('h1', { text: '상가 가게' })), h('p', { className: 'sub', text: '지금은 가게에 갈 수 없습니다.' }));
  const shops = shop.shopsOf(s), tab = [...shops.map((x) => x.id), '우리 집', '선물 주머니'].includes(params.tab) ? params.tab : shops[0].id, cur = shops.find((x) => x.id === tab);
  const go = (t) => ctx.go('shop', { tab: t }, { replace: true });
  const tabs = h('div', { className: 'tabs' }, [...shops.map((x) => [x.id, x.icon, !!shop.saleOf(s, x.id)]), ['우리 집', '🏠'], ['선물 주머니', '🎀']].map(([id, icon, sale]) =>
    h('button', { type: 'button', 'aria-pressed': String(id === tab), on: { click: () => go(id) } }, `${icon} ${id}`, id === '선물 주머니' && s.shop.bag.length ? ` ${s.shop.bag.length}` : null, sale ? h('i', { className: 'sh-dot', title: '세일' }) : null)));
  setTimeout(() => { const b = tabs.querySelector('[aria-pressed="true"]'); if (b) tabs.scrollLeft = Math.max(0, b.offsetLeft - tabs.offsetLeft - 60); });
  const sale = cur && shop.saleOf(s, tab), stock = cur ? shop.stockOf(s, tab) : [];
  return h('div', { className: 'stack sh' },
    h('header', { className: 'row' }, back, h('h1', { text: '상가 가게' }), h('span', { className: 'small num sub sh-cash', text: won(s.cash) })), tabs,
    cur || tab === '우리 집' ? bgInto(h('div', { className: 'sh-hero' }, h('div', {}, h('h2', { text: tab }), h('p', { text: sale ? `${sale.label}. 모든 물건이 ${Math.round(sale.off * 100)}% 싸다.` : cur?.note ?? '하나씩 고른 것들이 모여 있다.' }))), [cur?.bg ?? 'living']) : null,
    cur ? h('div', { className: 'stack' }, stock.length ? stock.map((row) => h('button', { type: 'button', className: `sh-item ${row.ok ? '' : 'off'}`, on: { click: () => itemSheet(ctx, tab, row) } },
      h('span', { className: 'sh-ico', 'aria-hidden': 'true', text: row.it.icon }),
      h('span', { className: 'sh-main' }, h('b', { text: row.it.name }), h('span', { className: 'small sub', text: shop.effectLine(row.it) })),
      h('span', { className: 'sh-price' }, row.tag ? h('em', { text: row.tag }) : null, h('b', { className: 'num', text: won(row.price) })))) : h('p', { className: 'sub', text: '이번 달은 진열장이 비어 있다.' }),
      [cur.bg].flat().includes('electro') ? h('button', { type: 'button', className: 'btn', text: '📱 핸드폰·노트북 보러 가기', on: { click: () => ctx.go('invest', { tab: '전자기기' }) } }) : null,
      h('p', { className: 'small sub', text: '진열은 달마다 바뀐다. 가게에서는 활동 칸을 쓰지 않는다.' }))
      : tab === '우리 집' ? homePanel(ctx, s) : bagPanel(ctx, s));
}
export const screens = { shop: render };
