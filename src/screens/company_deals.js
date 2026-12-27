// 회사 화면의 상장, 주가, 인수 카드와 시트.
import { h } from '../ui.js';
import * as co from '../company.js';
import * as cap from '../capital.js';
import * as deals from '../deals.js';
import { apply, confirmSheet, dry, liveSheet, lock, setNote, sheetHead, won } from './company.js';

const line = (a, b, cls = '') => h('div', { className: 'row between small' }, h('span', { text: a }), h('b', { className: `num ${cls}`, text: b }));
const SVG = 'http://www.w3.org/2000/svg';
const el = (n, a) => { const x = document.createElementNS(SVG, n); for (const k in a) x.setAttribute(k, a[k]); return x; };
const price = (v) => `${Math.round(v).toLocaleString('ko-KR')}원`;

// 달마다의 주가. 점선은 상장할 때의 값.
function chart(stock) {
  const v = stock.hist, W = 320, H = 110, pad = 8, lo = Math.min(...v, stock.start), hi = Math.max(...v, stock.start), span = hi - lo || 1;
  const x = (i) => (v.length < 2 ? W / 2 : pad + (i * (W - pad * 2)) / (v.length - 1)), y = (p) => pad + (1 - (p - lo) / span) * (H - pad * 2);
  const pts = v.map((p, i) => `${x(i).toFixed(1)},${y(p).toFixed(1)}`), s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'co-chart', role: 'img', 'aria-label': `최근 ${v.length}달 주가. 가장 낮을 때 ${price(Math.min(...v))}, 가장 높을 때 ${price(Math.max(...v))}, 지금 ${price(stock.price)}` });
  s.append(el('line', { x1: pad, x2: W - pad, y1: y(stock.start), y2: y(stock.start), class: 'co-chart-base' }));
  if (v.length > 1) s.append(el('path', { d: `M${pts.join('L')}L${x(v.length - 1)},${H}L${x(0)},${H}Z`, class: 'co-chart-fill' }), el('path', { d: `M${pts.join('L')}`, class: 'co-chart-line' }));
  s.append(el('circle', { cx: x(v.length - 1), cy: y(v.at(-1)), r: 4, class: 'co-chart-dot' }));
  return s;
}
export function stockCard(ctx, c, opts) {
  const s = ctx.s, k = c.stock; if (!k) return null;
  const prev = k.hist.at(-2) ?? k.start, d = k.price / prev - 1, all = k.price / k.start - 1, info = cap.stakeInfo(s, c);
  const pct = (v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)}%`, dir = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : '');
  const sell = () => confirmSheet(ctx, '내 주식을 조금 팝니다', `전체의 5%를 팔고 세금을 뗀 ${won(info.amount)}을 받습니다. 내 지분이 줄고 주가가 조금 내릴 수 있습니다.`, '판다', () => { const r = cap.sellStake(s, opts); if (r.ok) setNote(s, `주식을 팔아 ${won(r.amount)}을 받았습니다.`); apply(ctx, r); });
  return h('section', { className: 'panel stack co-stock' },
    h('div', { className: 'row between' }, h('h3', { text: '우리 회사 주가' }), h('span', { className: `small num ${dir(d)}`, text: `지난달보다 ${pct(d)}` })),
    h('div', { className: 'num co-cash', text: price(k.price) }), chart(k),
    h('p', { className: 'small', text: '점선은 상장할 때의 값입니다.' }),
    line('상장 뒤로', pct(all), dir(all)), line('회사 전체 값', won(cap.capOf(c))), line('내 주식 값', won(cap.capOf(c) * c.equity / 100)),
    c.lastDiv ? line(`${c.lastDiv.year}년 내 배당`, won(c.lastDiv.mine)) : null,
    c.equity < 34 && !c.retired ? h('p', { className: 'small co-warn', text: '내 지분이 적습니다. 누가 주식을 모으면 대표 자리가 흔들릴 수 있습니다.' }) : null,
    h('button', { type: 'button', className: 'btn', disabled: !info.ok, on: { click: sell } }, h('b', { text: '내 주식 5% 팔기' }), info.ok ? h('span', { className: 'chip num', text: `세금 떼고 ${won(info.amount)}` }) : lock(info.why)));
}
export function listingCard(ctx, c, opts) {
  const s = ctx.s; if (c.listed || c.stage < 3) return null;
  if (c.ipo) {
    const at = cap.IPO_STEPS.indexOf(c.ipo.step), wait = c.ipo.next - (s.year * 12 + s.month - 1);
    return h('section', { className: 'panel stack' }, h('h3', { text: '상장 준비 중' }),
      h('ol', { className: 'co-steps' }, [...cap.IPO_STEPS, 'day'].map((k, i) => h('li', { className: i < at ? 'done' : i === at ? 'now' : '', text: cap.IPO_NAMES[k] }))),
      h('p', { className: 'small', text: c.ipo.open ? '정할 일이 기다리고 있습니다. 위의 카드에서 고르세요.' : wait > 0 ? `${wait}달 뒤에 ${cap.IPO_NAMES[c.ipo.step]} 차례입니다.` : `달을 넘기면 ${cap.IPO_NAMES[c.ipo.step]} 차례입니다.` }));
  }
  const r = dry(s, (x) => cap.startIpo(x, opts)), mark = (ok, text) => h('li', { className: ok ? 'done' : '', text });
  return h('section', { className: 'panel stack' }, h('h3', { text: '상장' }), h('p', { className: 'small', text: '회사 주식을 누구나 살 수 있게 내놓습니다. 큰돈이 들어오고 내 지분이 줄며, 그 뒤로는 주가와 주주총회가 따라옵니다. 준비에 다섯 달쯤 걸립니다.' }),
    h('ul', { className: 'co-steps' }, mark(c.stage >= 4, '4단계 회사'), mark(c.profitYears >= 3, `3년 연속 흑자${c.profitYears < 3 ? ` (${c.profitYears}년째)` : ''}`)),
    h('button', { type: 'button', className: 'btn sun', disabled: !r.ok, on: { click: () => { const x = cap.startIpo(s, opts); if (x.ok) setNote(s, x.text); apply(ctx, x); } } }, h('b', { text: '상장 준비 시작' }), r.ok ? h('span', { className: 'chip', text: '칸 1' }) : lock(r.why)));
}

// ---------- 인수 ----------
export function dealCard(ctx, c, opts) {
  const s = ctx.s; if (c.stage < 3) return null;
  const subs = c.subs ?? [], t = deals.subTotals(s, c), r = deals.dealReady(s, c);
  const drop = (x) => confirmSheet(ctx, `${x.name}, 되팝니다`, `${won(deals.subPrice(s, x))}이 회사로 들어옵니다. 그 회사의 매출은 더 들어오지 않습니다.`, '넘긴다', () => { const v = deals.sellSub(s, x.id, opts); if (v.ok) setNote(s, `${v.name}, 이제 다른 간판 아래에서 일합니다.`); apply(ctx, v); });
  return h('section', { className: 'panel stack' }, h('h3', { text: '다른 회사 인수' }),
    subs.length ? line('인수한 회사들의 이번 달 매출', won(t.rev)) : h('p', { className: 'small', text: '작은 회사를 사서 함께 키웁니다. 사기 전에 살펴보고 값을 흥정합니다. 산 뒤 한 해 동안 두 회사를 하나로 만들어야 합니다.' }),
    subs.map((x) => h('div', { className: 'co-sub' }, h('div', {}, h('b', { text: x.name }), h('span', { className: 'small', text: `${x.industry} · ${deals.mixWord(x)}` })),
      x.done ? h('button', { type: 'button', className: 'btn co-sub-btn', text: '되팔기', on: { click: () => drop(x) } }) : null)),
    h('button', { type: 'button', className: 'btn sun', disabled: !r.ok, on: { click: () => dealSheet(ctx, opts) } }, h('b', { text: '살 회사 찾아보기' }), r.ok ? null : lock(r.why)));
}
function dealSheet(ctx, opts) {
  const s = ctx.s;
  liveSheet(ctx, (redraw, close) => {
    const c = opts.second ? s.company2 : s.company;
    const list = deals.shortlist(s, opts), left = Math.max(0, s.capacity - s.used);
    const act = (r, leave) => { if (!r.ok) { ctx.toast(r.why); return; } if (leave) setNote(s, r.text); ctx.refresh(); if (leave) close(); else redraw(); };
    return [sheetHead('살 회사', close), h('p', { className: 'sub num', text: `회사 돈 ${won(c.cash)} · 남은 칸 ${left} · 목록은 반년마다 바뀝니다.` }),
      list.map((x) => {
        const t = deals.targetOf(x.id), gone = x.state === 'gone', fee = deals.feeOf(x), look = dry(s, (v) => deals.inspect(v, x.id, opts));
        const bids = [...deals.BIDS, ...(x.say ? [{ label: '저쪽이 적은 값', at: x.say }] : [])];
        return h('article', { className: `panel stack co-target ${gone ? 'gone' : ''}` },
          h('div', { className: 'row between' }, h('h3', { text: t.name }), h('span', { className: 'chip', text: t.industry })),
          h('p', { className: 'small', text: `${t.note} ${t.good}.` }), line('분위기', { 빠른: '결정이 빠르다', 꼼꼼한: '절차를 지킨다', 식구같은: '식구처럼 지낸다' }[t.mood]), line('한 달 매출', won(x.rev)), line('부르는 값', won(x.ask)),
          x.said ? h('p', { className: 'co-note', role: 'status', text: x.said }) : null,
          x.found ? h('p', { className: 'co-warn small', text: `살펴본 결과: ${{ 숨은빚: '적지 않은 빚이 숨어 있습니다.', 부푼매출: '매출이 부풀려져 있습니다.', 떠날사람: '핵심 직원들이 떠나려 합니다.', 다툼: '상표를 두고 다툼이 있습니다.' }[x.found]}${x.state === 'open' ? ' 값을 더 깎을 수 있습니다.' : ''}` }) : null,
          ...[gone ? h('p', { className: 'small', text: '이야기가 끝났습니다. 다른 곳을 찾아야 합니다.' })
            : x.state === 'agreed' ? [h('p', { className: 'small num', text: `맞춘 값 ${won(x.price)}` }), deals.buyOptions(s, x.id, opts).map((o) => h('button', { type: 'button', className: 'btn sun', disabled: !o.ok, on: { click: () => confirmSheet(ctx, `${t.name}, 인수합니다`, `회사 돈 ${won(o.cash)}이 나갑니다.${o.loan ? ` 은행에서 ${won(o.loan)}을 빌리고 이자를 냅니다.` : ''} 앞으로 한 해 동안 두 회사를 하나로 만들어야 합니다.`, '인수한다', () => act(deals.buy(s, x.id, o.key, opts), true)) } }, h('b', { text: o.label }), h('span', { className: 'chip num', text: o.loan ? `회사 돈 ${won(o.cash)} · 대출 ${won(o.loan)}` : won(o.cash) }), o.ok ? null : lock(o.why)))]
              : [x.seen ? null : h('button', { type: 'button', className: 'btn', disabled: !look.ok, on: { click: () => act(deals.inspect(s, x.id, opts)) } }, h('b', { text: '속까지 살펴본다' }), h('span', { className: 'chip num', text: `칸 1 · 회사 돈 ${won(fee)}` }), look.ok ? null : lock(look.why)),
                h('p', { className: 'small', text: x.rounds ? `값 이야기 ${x.rounds}번째까지 했습니다. 세 번 안에 맞아야 합니다.` : '값을 부릅니다. 부를 때마다 칸 1을 씁니다. 너무 깎으면 자리를 뜹니다.' }),
                h('div', { className: `${bids.length > 3 ? 'grid2' : 'grid3'} co-bids` }, bids.map((b) => h('button', { type: 'button', className: `btn ${b.at === x.say ? 'leaf' : ''}`, disabled: left < 1, on: { click: () => act(deals.bid(s, x.id, b.at, opts)) } }, h('b', { text: b.label }), h('span', { className: 'chip num', text: won(deals.tidy(x.ask * b.at)) }), left < 1 ? lock('칸 없음') : null)))]].flat(2).filter(Boolean));
      })];
  });
}
