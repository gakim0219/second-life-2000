// 회사 화면의 이달의 회의, 팀과 직원, 교육, 성장 투자, 내 수입.
import { h, pips } from '../ui.js';
import * as co from '../company.js';
import * as teams from '../teams.js';
import * as growth from '../growth.js';
import { apply, avatar, confirmSheet, interviewSheet, liveSheet, lock, meter, setNote, sheetHead, won } from './company.js';

const line = (a, b) => h('div', { className: 'row between small' }, h('span', { text: a }), h('b', { className: 'num', text: b }));
const target = (s, o = {}) => (o.second ? s.company2 : s.company);
const press = (attrs, ...kids) => h('button', { type: 'button', ...attrs }, ...kids);
const RISK = { 낮음: '오래 있을 사람입니다.', 보통: '좋은 제안이 오면 흔들릴 수 있습니다.', 높음: '오래 붙잡기 어려운 사람입니다.' };

// ---------- 이달의 회의 ----------
const GRADE = ['빗나갔다', '그저 그랬다', '잘됐다', '크게 잘됐다'];
const arrow = (v, big) => (v >= big ? '▲▲' : v > 0 ? '▲' : v < 0 ? '▼' : '–');
export function reportCard(ctx, c) {
  const r = c.report, s = ctx.s; if (!r || r.at !== s.year * 12 + s.month - 1) return null; const news = c.news ?? [], inc = (c.income?.pay ?? 0) + (c.income?.cut ?? 0);
  return h('section', { className: 'card stack co-report' },
    h('div', { className: 'row between' }, h('h3', { text: '지난달 결과' }), r.id === 'keep' ? null : h('span', { className: `co-grade-word g${r.grade}`, text: GRADE[r.grade] })),
    h('p', { className: 'small', text: r.text }),
    h('div', { className: 'grid3 co-mini' }, [['매출', arrow(r.rev, 0.1), r.rev], ['성장', arrow(r.grow, 2), r.grow], ['내 수입', inc > 0 ? won(inc) : '없음', inc]].map(([k, v, n]) => h('div', {}, h('span', { className: 'sub', text: k }), h('b', { className: `num ${n > 0 ? 'co-good' : n < 0 ? 'co-warn' : ''}`, text: v })))),
    news.map((n) => h('p', { className: 'small co-news', text: n })));
}
export function meetingCard(ctx, c, opts) {
  const s = ctx.s; if (c.retired) return null; const sit = growth.situation(s, c), now = growth.planOf(s, c);
  const pick = (o) => { const r = growth.choose(s, o.id, opts); if (apply(ctx, r)) setNote(s, null); };
  return h('section', { className: 'panel stack co-meet' }, h('div', { className: 'row between' }, h('h3', { text: '이달의 회의' }), h('span', { className: 'chip', text: `${sit.month}월 · ${{ hot: '바쁜 달', calm: '보통 달', cold: '한가한 달' }[sit.climate]}` })),
    sit.texts.map((t) => h('p', { className: 'small', text: t })),
    h('p', { className: 'sub', text: now ? '이번 달은 이렇게 갑니다. 달이 넘어가기 전까지 바꿀 수 있습니다.' : '이번 달을 어떻게 보낼지 고릅니다. 칸은 들지 않습니다.' }),
    h('div', { className: 'stack co-plans' }, growth.options(s, c).map((o) => press({ className: 'btn co-plan', 'aria-pressed': String(now === o.id), on: { click: () => pick(o) } },
      h('b', { text: o.label }), h('span', { className: 'small', text: o.team ? `${o.aim} · ${o.open ? `${o.team.name} ${teams.wordOf(teams.power(s, c, o.team.id))}` : `${o.team.name} 아직 없음`}` : '매출도 성장도 평소대로' })))));
}

// ---------- 팀 ----------
function teamCard(ctx, c, t, opts) {
  const s = ctx.s; if (t.from > c.stage) return h('section', { className: 'card co-locked' }, h('b', { text: t.name }), lock(`${t.from}단계부터`));
  const v = teams.power(s, c, t.id), list = teams.membersOf(c, t.id), head = teams.headOf(c, t.id), r = teams.recruitInfo(s, c, t.id);
  const chip = (m) => press({ className: 'co-mate', 'aria-label': `${teams.nameOf(m)} 직원 보기`, on: { click: () => memberSheet(ctx, m.id, opts) } }, avatar(m.id, teams.nameOf(m), s, m === head ? 'big me' : 'big'), h('span', { className: 'co-mate-name', text: teams.nameOf(m) }), h('span', { className: 'co-grade', text: m === head ? '팀장' : m.learn ? '교육 중' : co.gradeOf(s, m).등급 }));
  return h('section', { className: 'panel stack co-teamcard' },
    h('div', { className: 'row between' }, h('h3', { text: t.name }), h('span', { className: 'small co-power', text: teams.wordOf(v) })), h('p', { className: 'sub', text: t.does }), meter('팀의 힘', v),
    list.length ? h('div', { className: 'co-team' }, [...list].sort((a, b) => (b.head ? 1 : 0) - (a.head ? 1 : 0)).map(chip)) : h('p', { className: 'small', text: `이름 있는 직원이 없습니다. ${t.roles.slice(0, 3).join(', ')} 직군이 잘 맞습니다.` }),
    list.length && !head ? h('p', { className: 'small co-warn-soft', text: '팀장이 없습니다. 직원을 눌러 팀장으로 임명할 수 있습니다.' }) : null,
    h('div', { className: 'row between co-crew' }, h('span', { className: 'small num', text: `팀원 ${teams.crewOf(c, t.id)}/${teams.crewMax(c)}명` }),
      press({ className: 'btn co-sub-btn', disabled: !r.ok, on: { click: () => { const x = teams.recruit(s, t.id, opts); if (apply(ctx, x)) ctx.toast(x.text); } } }, h('b', { text: r.n ? `${r.n}명 더 뽑기` : '더 뽑기' }), r.ok ? h('span', { className: 'chip num', text: `칸 1 · ${won(r.cost)}` }) : lock(r.why))));
}
export function teamTab(ctx, c, opts) {
  const s = ctx.s, all = teams.trainAllInfo(s, c), seats = co.STAGES[c.stage - 1].칸, need = c.stage === 2 ? '핵심이나 임원' : c.stage === 3 ? '임원' : null, ok = c.staff.some((m) => (c.stage === 2 ? ['핵심', '임원'] : ['임원']).includes(co.gradeOf(s, m).등급));
  const see = () => { if (!c.interview.list.length) { const r = co.companyAct(s, '면접 보기', opts); if (!apply(ctx, r)) return; } interviewSheet(ctx, opts); }, can = c.interview.list.length ? { ok: true } : co.canCompanyDo(s, '면접 보기', opts);
  return [h('section', { className: 'card stack' }, line('이름 있는 직원', `${c.staff.length}/${seats}자리`), line('모두', `${co.headcount(c).toLocaleString('ko-KR')}명`), meter('팀원 숙련', c.crewSkill / 100),
    need && !ok ? h('p', { className: 'small co-warn-soft', text: `다음 단계로 가려면 ${need}급 직원이 필요합니다. 새로 뽑거나 교육으로 키울 수 있습니다.` }) : null,
    h('div', { className: 'grid2' }, press({ className: 'btn sun', disabled: !can.ok, on: { click: see } }, h('b', { text: '면접 보기' }), can.ok ? h('span', { className: 'chip', text: c.interview.list.length ? `기다리는 후보 ${c.interview.list.length}명` : '칸 1 · 후보 세 명' }) : lock(can.why)),
      press({ className: 'btn sky', disabled: !all.ok, on: { click: () => confirmSheet(ctx, '전체 교육을 합니다', `회사 돈 ${won(all.cost)}과 칸 하나를 씁니다. 모든 직원이 조금씩 자라고 평판이 좋아집니다. 반년에 한 번 할 수 있습니다.`, '교육한다', () => { const r = teams.trainAll(s, opts); if (r.ok) setNote(s, r.text); apply(ctx, r); }) } }, h('b', { text: '전체 교육' }), all.ok ? h('span', { className: 'chip num', text: `칸 1 · ${won(all.cost)}` }) : lock(all.why)))),
  teams.teamsOf(c).map((t) => teamCard(ctx, c, t, opts))];
}
export function memberSheet(ctx, id, opts) {
  const s = ctx.s;
  liveSheet(ctx, (redraw, close) => {
    const c = target(s, opts), m = c?.staff.find((v) => v.id === id), x = co.hireById(id); if (!m || !x) { close(); return []; }
    const g = co.gradeOf(s, m), here = teams.teamOf(c, m), team = teams.teamById(c, here);
    const run = (r) => { if (!r.ok) { ctx.toast(r.why); return; } ctx.toast(r.text); ctx.refresh(); redraw(); };
    const course = (kind) => { const k = teams.COURSES[kind], r = teams.trainInfo(s, c, id, kind); return press({ className: 'btn', disabled: !r.ok, on: { click: () => run(teams.train(s, id, kind, opts)) } }, h('b', { text: k.name }), h('span', { className: 'chip num', text: r.ok ? `칸 1 · ${won(r.cost)}` : k.does }), r.ok ? null : lock(r.why)); };
    return [sheetHead(x.이름, close),
      h('div', { className: 'row' }, avatar(id, x.이름, s, 'big'), h('div', {}, h('b', { text: m.head ? `${team.name} 팀장` : team.name }), h('div', { className: 'sub', text: `${x.직군} · ${g.등급} · ${m.joined.year}년 합류` }), pips(g.실력구간))),
      h('section', { className: 'card stack' }, meter('실력 경험', g.실력구간 >= 5 || (m.plus ?? 0) >= teams.PLUS_MAX ? 1 : (m.xp ?? 0) / 100), meter('리더십', (m.lead ?? 0) / 100), line('연봉', won(m.salary)), m.equity ? line('지분', `${m.equity}%`) : null,
        m.unpaid ? h('p', { className: 'small co-warn', text: '시세만큼 못 올려 줘서 서운해합니다.' }) : null, m.hurt ? h('p', { className: 'small co-warn', text: '팀장에서 내려온 일을 아직 서운해합니다.' }) : null, h('p', { className: 'small', text: RISK[x.이직_위험] ?? '' })),
      h('section', { className: 'card stack' }, h('h3', { text: '교육' }), m.learn ? h('p', { className: 'small', text: `${teams.COURSES[m.learn.kind].name} 중입니다. ${m.learn.left}달 남았습니다. 그동안 팀 일은 조금 덜 합니다.` }) : h('p', { className: 'sub', text: '석 달이 걸립니다. 실력이 두 칸 오르면 등급도 오릅니다.' }), h('div', { className: 'grid2' }, course('skill'), course('lead'))),
      h('section', { className: 'card stack' }, h('h3', { text: '자리' }), press({ className: `btn ${m.head ? '' : 'sun'}`, on: { click: () => run(m.head ? teams.dismiss(s, id, opts) : teams.appoint(s, id, opts)) } }, h('b', { text: m.head ? '팀장에서 내린다' : `${team.name} 팀장으로 임명` }), m.head ? null : h('span', { className: 'chip', text: '연봉이 10% 오릅니다' })),
        h('p', { className: 'sub', text: '팀을 옮길 수 있습니다. 직군이 맞지 않으면 제 실력이 덜 나옵니다.' }),
        h('div', { className: 'grid2 co-moves' }, teams.openTeams(c).map((t) => press({ className: 'btn', 'aria-pressed': String(t.id === here), disabled: t.id === here, on: { click: () => run(teams.move(s, id, t.id, opts)) } }, h('b', { text: t.name }), h('span', { className: 'chip', text: t.id === here ? '지금 자리' : teams.fits(c, m, t.id) ? '잘 맞음' : '조금 낯섦' }))))),
      h('section', { className: 'card stack' }, x.특기 ? h('p', { className: 'small' }, h('b', { text: '특기 ' }), x.특기) : null, x.약점 ? h('p', { className: 'small' }, h('b', { text: '약점 ' }), x.약점) : null)];
  });
}

// ---------- 성장 투자 ----------
export function growCard(ctx, c, p) {
  const max = co.SCALE_MAX[c.stage - 1], next = p.다음승급매출;
  return h('section', { className: 'panel stack' }, h('h3', { text: `${p.stage}단계 · ${p.단계이름}` }), meter('회사 규모', ((c.scale ?? 1) - 1) / (max - 1)), h('p', { className: 'sub', text: '규모가 클수록 같은 제품으로 더 많이 팝니다. 흑자를 내고, 규모를 넓히고, 투자하면 자랍니다.' }),
    next ? [meter('다음 단계', p.최근12개월매출 / next), h('p', { className: 'small num', text: `최근 열두 달 매출 ${won(p.최근12개월매출)} / ${won(next)}` })] : null);
}
export function investCard(ctx, c, opts) {
  const s = ctx.s, push = c.push; if (c.retired) return null;
  return h('section', { className: 'panel stack' }, h('h3', { text: '성장 투자' }),
    push ? [h('p', { className: 'small', text: `${growth.INVEST[push.kind].name}에 한 투자가 자리 잡는 중입니다. ${push.left}달 남았습니다.` }), meter('진행', (6 - push.left) / 6)]
      : [h('p', { className: 'sub', text: '회사 돈이나 내 돈을 넣어 반년 동안 회사를 키웁니다. 한 번에 하나씩 합니다.' }), h('div', { className: 'stack' }, Object.entries(growth.INVEST).map(([k, x]) => press({ className: 'btn co-plan', on: { click: () => investSheet(ctx, k, opts) } }, h('b', { text: x.name }), h('span', { className: 'small', text: x.does }))))]);
}
function investSheet(ctx, kind, opts) {
  const s = ctx.s, x = growth.INVEST[kind]; let own = false;
  liveSheet(ctx, (redraw, close) => {
    const c = target(s, opts);
    return [sheetHead(x.name, close), h('p', { text: x.does }),
      h('div', { className: 'grid2 co-pay' }, [['회사 돈', false, c.cash], ['내 돈', true, s.cash]].map(([t, v, m]) => press({ className: 'btn', 'aria-pressed': String(own === v), on: { click: () => { own = v; redraw(); } } }, h('b', { text: t }), h('span', { className: 'chip num', text: won(m) })))),
      own && c.equity < 100 ? h('p', { className: 'small', text: '내 돈을 넣은 만큼 새 주식을 받아 내 지분이 늘어납니다.' }) : null,
      growth.SIZES.map((z, i) => { const r = growth.investInfo(s, c, kind, i, own); return press({ className: 'btn co-plan', disabled: !r.ok, on: { click: () => { const a = growth.invest(s, kind, i, own, opts); if (a.ok) setNote(s, a.text); if (apply(ctx, a)) close(); } } }, h('b', { text: `${z.name} 투자` }), h('span', { className: 'small num', text: `${won(r.cost)}${r.ok && own && c.equity < 100 ? ` · 내 지분 ${Math.round(r.equity * 10) / 10}%` : ''}` }), r.ok ? null : lock(r.why)); })];
  });
}

// ---------- 내 수입 ----------
export function incomeCard(ctx, c, p, opts) {
  const s = ctx.s, inc = c.income ?? { pay: 0, cut: 0 }, set = (r) => apply(ctx, r), profit = p.월매출 - p.월비용;
  return h('section', { className: 'panel stack' }, h('div', { className: 'co-cashbox' }, h('span', { className: 'sub', text: '지난달 회사에서 받은 내 수입' }), h('b', { className: 'num co-cash', text: won(inc.pay + inc.cut) })), line('매출에서 온 몫', won(inc.cut)), line('대표 월급', won(inc.pay)),
    h('h3', { text: '매출에서 내 몫' }), h('p', { className: 'sub', text: '달마다 매출의 일부가 세금을 떼고 내 통장으로 옵니다. 지분만큼 받고, 남는 돈의 절반을 넘지 않습니다. 많이 받을수록 회사에 남는 돈은 줄어듭니다.' }),
    h('div', { className: 'grid4 co-pay' }, growth.CUTS.map(([t, v]) => press({ className: 'btn', 'aria-pressed': String((c.cut ?? growth.CUT_BASE) === v), on: { click: () => set(growth.setCut(s, v, opts)) } }, h('b', { text: v ? t : '안 받음' }), h('span', { className: 'chip num', text: v ? `매출의 ${v * 100}%` : '회사에 둠' })))),
    profit <= 0 ? h('p', { className: 'small co-warn-soft', text: '지금은 남는 돈이 없어 몫이 나오지 않습니다.' }) : null);
}
