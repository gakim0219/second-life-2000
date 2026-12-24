// 졸업 뒤의 일 화면: 회사, 구직, 면접, 대학원, 프리랜서 작업실. 규칙은 job.js·grad.js·free.js에서 받기만 한다.
import { TIRED, TIRED_BAD } from '../rules.js';
import { meetPanel } from './meet.js';
import { h, won, photo, bgInto } from '../ui.js';
import { stageOf } from '../rules.js';
import { listActions, homeBrief } from '../activities.js';
import { inArmy } from '../school.js';
import * as job from '../job.js';
import * as grad from '../grad.js';
import * as free from '../free.js';
import * as army from '../army.js';
import { mon, josa } from '../tokens.js';
import { workRoom, nextBar, mePic, armyRoom } from './common.js';
import { actionRow } from './map.js';
import { timesBar } from './times.js';

const BG = 'linear-gradient(150deg,#344055,#1c2432 56%,#2e2a22)';
const ym = (m) => `${Math.floor(m / 12)}년 ${(m % 12) + 1}월`;
let room = 'desk', tab = null, tabOf = null, stab = 'open'; // stab: 구직 화면의 탭

// ───────── 작은 조각 ─────────
const head = (ctx, eyebrow, title, right) => h('header', { className: 'jb-head' },
  h('button', { type: 'button', className: 'jb-back', 'aria-label': '뒤로', text: '‹', on: { click: () => ctx.back() } }),
  h('div', {}, h('span', { className: 'eyebrow', text: eyebrow }), h('h1', { text: title })), right ?? null);
const slotText = (s) => { const b = homeBrief(s); return h('span', { className: 'sub num jb-slots', text: `칸 ${Math.max(0, b.slotsLeft)} / ${b.capacity}` }); };
const pic = (m) => h('span', { className: 'jb-pic' }, h('b', { 'aria-hidden': 'true', text: [...(m?.name ?? '?')][0] }), m?.id ? photo(m.id, '사회인') : null);
// 채워야 할 조건 한 줄: 지금 값, 필요한 값, 막대
function needRow(r) {
  const p = Math.max(0, Math.min(1, r.now / r.need)) * 100;
  return h('div', { className: `jb-need${r.ok ? ' ok' : ''}` },
    h('span', { className: 'jb-need-l', text: r.label }), h('span', { className: 'jb-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${p}%` })),
    h('span', { className: 'num jb-need-v', text: r.ok ? `${r.now}${r.unit ?? ''} ✓` : `${r.now} / ${r.need}${r.unit ?? ''}` }), r.note ? h('small', { className: 'jb-need-n', text: r.note }) : null);
}
function confirm(ctx, title, text, label, fn) {
  ctx.sheet((close) => h('div', { className: 'stack' }, h('h2', { text: title }), text ? h('p', { text }) : null,
    h('button', { type: 'button', className: 'btn main', text: label, on: { click: () => { close(); fn(); } } }),
    h('button', { type: 'button', className: 'btn', text: '돌아간다', on: { click: close } })));
}
function done(ctx, r) { ctx.toast(r.ok ? r.text : r.why); if (r.ok) { ctx.save(); ctx.refresh(); } return r.ok; }
const tabsEl = (list, cur, pick) => h('div', { className: 'tabs jb-tabs' }, list.map(([k, label, n]) => h('button', { type: 'button', 'aria-pressed': String(k === cur), on: { click: () => pick(k) } }, label, n ? h('b', { className: 'jb-n num', text: String(n) }) : null)));

// ───────── 방 ─────────
// 그림 안에 그 자리에 있는 사람이 서 있고, 아래에 그곳에서 할 일이 나온다.
function rooms(ctx, s, list, people, kind = 'job', bgOf = workRoom) {
  const all = listActions(s, '학교').filter((a) => a.kind === kind);
  const has = list.filter((r) => all.some((a) => a.at === r.id));
  if (!has.some((r) => r.id === room)) room = has[0]?.id ?? 'desk';
  const cur = has.find((r) => r.id === room); if (!cur) return null;
  const here = people.filter((m) => m.at === cur.id);
  return h('section', { className: 'stack' },
    bgInto(h('div', { className: 'jb-room' }, h('span', { className: 'jb-shade', 'aria-hidden': 'true' }),
      h('div', { className: 'jb-room-top' }, h('h2', { text: cur.name }), slotText(s)),
      h('div', { className: 'jb-stands' }, !here.length && ['desk', 'room'].includes(cur.id) ? h('div', { className: 'jb-stand' }, h('span', { className: 'jb-pic' }, mePic(s)), h('span', { className: 'jb-stand-t' }, h('b', { text: s.name }), h('small', { text: '나' }))) : null, here.map((m) => h('button', { type: 'button', className: 'jb-stand', 'aria-label': `${m.name} ${m.role}`, on: { click: () => mateSheet(ctx, m) } }, pic(m), h('span', { className: 'jb-stand-t' }, h('b', { text: m.name }), h('small', { text: m.role })))))), bgOf(s, cur.id), BG),
    h('div', { className: 'jb-rooms', role: 'group', 'aria-label': '자리 고르기' }, has.map((r) => h('button', { type: 'button', 'aria-pressed': String(r.id === cur.id), on: { click: () => { room = r.id; ctx.refresh(); } } }, r.name))),
    timesBar(),
    h('div', { className: 'stack acts' }, all.filter((a) => a.at === cur.id).map((a) => actionRow(ctx, s, a, 'job'))));
}
function mateSheet(ctx, m) {
  ctx.sheet((close) => h('div', { className: 'stack' },
    h('div', { className: 'row jb-mate-top' }, pic(m), h('div', {}, h('small', { className: 'sub', text: m.role }), h('h2', { text: m.name }), h('span', { className: 'chip', text: job.relWord(m.rel) }))),
    h('div', { className: 'jb-need' }, h('span', { className: 'jb-need-l', text: '사이' }), h('span', { className: 'jb-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${m.rel}%` })), h('span', { className: 'num jb-need-v', text: String(m.rel) })),
    m.good ? h('p', {}, h('b', { text: '잘하는 일 ' }), m.good) : null, m.weak ? h('p', {}, h('b', { text: '아쉬운 점 ' }), m.weak) : null,
    meetPanel(ctx, m.id, close),
    h('button', { type: 'button', className: 'btn', text: '닫기', on: { click: close } })));
}
const crew = (ctx, title, list) => (list.length ? h('section', { className: 'panel stack' }, h('h2', { text: title }), h('div', { className: 'jb-crew' }, list.map((m) => h('button', { type: 'button', className: 'jb-mate', on: { click: () => mateSheet(ctx, m) } }, pic(m), h('span', {}, h('b', { text: m.name }), h('small', { text: `${m.role} · ${job.relWord(m.rel)}` }))))) ) : null);

// ───────── 회사 ─────────
const FLOOR = { 조리: ['주방', '홀'], 미용: ['매장', '매장 앞'], 패션: ['작업실', '매장'], '생산·품질': ['작업장', '정문'], '물류·구매': ['창고', '정문'], 교수: ['강의실', '교정'], 행정: ['창구', '1층 로비'], 연구개발: ['실험실', '1층 로비'] };
function officeRooms(s) { const [a, d] = FLOOR[s.job.now.dept] ?? ['내 자리', '1층 로비']; return [{ id: 'desk', name: job.isRemote(s) ? '집 책상' : a }, { id: 'meeting', name: job.isRemote(s) ? '화상 회의' : '회의실' }, { id: 'pantry', name: ['조리', '미용', '생산·품질', '물류·구매'].includes(s.job.now.dept) ? '휴게실' : '탕비실' }, { id: 'lobby', name: d }]; }
const PLACE_OF = { boss: 'meeting', peer: 'pantry', junior: 'desk' };
function office(ctx, s) {
  const n = s.job.now, t = job.taskInfo(s), team = job.teamView(s).map((m) => ({ ...m, at: PLACE_OF[m.key] })), v = job.promoView(s), months = mon(s) - n.since;
  if (tabOf !== s.job.now.seq) { tabOf = s.job.now.seq; tab = null; room = 'desk'; } // 회사를 옮기면 일터부터 연다
  const cur = tab ?? 'work';
  const body = cur === 'work' ? [
    t ? h('section', { className: `panel jb-task${t.done ? ' done' : ''}` }, h('div', { className: 'row between' }, h('small', { className: 'jb-tag', text: '이달에 맡은 일' }), h('b', { className: 'num', text: t.done ? '끝냈다' : `${t.did} / ${t.need}` })), h('b', { className: 'jb-task-t', text: t.label }), h('span', { className: 'jb-steps', 'aria-hidden': 'true' }, Array.from({ length: t.need }, (_, i) => h('i', { className: i < t.did ? 'on' : '' })))) : null,
    s.stress >= TIRED ? h('p', { className: 'sub small', text: s.stress >= TIRED_BAD ? '많이 피곤하다. 지금 하는 일은 결과가 나쁘게 나오기 쉽다. 쉬거나 연차를 쓸 때다.' : '조금 지쳤다. 맡은 일에 실수가 섞이기 시작한다.' }) : null,
    rooms(ctx, s, officeRooms(s), team),
  ] : cur === 'me' ? [
    v ? h('section', { className: 'panel stack' }, h('div', { className: 'row between' }, h('h2', { text: `다음 직급 · ${v.next}` }), v.ok ? h('span', { className: 'chip jb-good', text: '조건을 채웠다' }) : null), v.rows.map(needRow), h('p', { className: 'sub small', text: '해마다 1월 평가에서 정해집니다. S와 A를 받으면 근무 기간이 짧아집니다.' }), s.month === 12 && t && !t.done ? h('p', { className: 'jb-note', text: '이번 달에 맡은 일을 남기면 평가 점수가 내려갑니다.' }) : null) : h('p', { className: 'panel', text: '회사에서 오를 수 있는 가장 높은 자리다.' }),
    h('section', { className: 'panel stack' }, h('h2', { text: '일하는 태도' }), h('p', { className: 'sub small', text: '한 번 정하면 바꿀 때까지 달마다 이대로 일합니다.' }),
      h('div', { className: 'jb-tones' }, Object.entries(job.TONES).map(([k, x]) => h('button', { type: 'button', 'aria-pressed': String(n.tone === k), on: { click: () => done(ctx, job.setTone(s, k)) } }, h('b', { text: TONE_NAME[k] }), h('small', { text: x.text }), h('small', { className: 'jb-tone-x', text: `${TONE_FX[k]} · ${loadWord(job.workLoad(s, k))}` }))))),
    crew(ctx, '함께 일하는 사람', team),
    h('section', { className: 'panel stack' }, h('h2', { text: '회사에서의 나' }), [['올해 성과', n.perf], ['팀의 신뢰', n.trust], ['업무 실력', n.skill]].map(([label, now]) => h('div', { className: 'jb-need' }, h('span', { className: 'jb-need-l', text: label }), h('span', { className: 'jb-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${now}%` })), h('span', { className: 'num jb-need-v', text: String(Math.round(now)) }))),
      n.grades.length ? h('div', { className: 'row wrap jb-grades' }, n.grades.slice(-8).map((g) => h('span', { className: `chip num g-${g.g}`, text: `${g.y} ${g.g}` }))) : h('p', { className: 'sub', text: '첫 평가는 새해 1월에 나온다.' })),
  ] : [];
  return [
    h('section', { className: 'jb-card' }, h('div', { className: 'jb-card-top' }, h('small', { text: n.dept }), h('small', { className: 'num', text: ym(n.since) + ' 입사' })), h('b', { className: 'jb-card-co', text: n.name }),
      h('div', { className: 'jb-card-me' }, h('b', { text: s.name }), h('span', { text: job.rankOf(s) })),
      h('div', { className: 'jb-card-nums' }, [['연봉', won(n.salary)], ['달마다 받는 돈', won(job.netMonthly(n.salary))], ['다닌 기간', job.yearsText(months)], ['연차', `${Math.max(0, n.leave)}일`]].map(([k, x]) => h('span', {}, h('small', { text: k }), h('b', { className: 'num', text: x }))))),
    n.lock > mon(s) ? h('p', { className: 'jb-note', text: `산업기능요원으로 ${ym(n.lock)}까지 일합니다. 그때까지는 회사를 옮길 수 없습니다.` }) : null,
    nextJob(ctx, s), ...answers(ctx, s),
    tabsEl([['work', '일터'], ['me', '평가와 사람'], ['move', '이직과 다른 길', hotOf(s)]], cur, (k) => { tab = k; ctx.refresh(); }),
    ...(cur === 'move' ? seek(ctx, s, true) : body),
  ];
}
// 정해 둔 다음 길: 언제 가는지 보여 주고, 마음이 바뀌면 여기서 거둔다.
const planned = (ctx, text, ask, sub, label, run) => h('section', { className: 'panel row between jb-plan' }, h('span', { text }), h('button', { type: 'button', className: 'btn', text: label, on: { click: () => confirm(ctx, ask, sub, label, () => done(ctx, run())) } }));
const nextJob = (ctx, s) => (s.job.next ? planned(ctx, `${ym(s.job.next.at)}부터 ${s.job.next.name}에 나갑니다.`, `${s.job.next.name}에 가지 않을까`, '합격이 없던 일이 된다. 다시 지원할 수는 있다.', '합격을 포기한다', () => job.cancelNext(s)) : null);
const TONE_NAME = { 무난: '무난하게', 야근: '늦게까지', 사람: '사람 먼저', 칼퇴: '제때 퇴근' };
const loadWord = (v) => (v >= 20 ? '매우 피곤하다' : v >= 11 ? '피곤하다' : v >= 7 ? '조금 피곤하다' : '덜 피곤하다');
const TONE_FX = { 무난: '성과가 조금 오른다', 야근: '성과가 많이 오른다. 활동 칸이 줄어든다', 사람: '사이와 신뢰가 오른다', 칼퇴: '활동 칸이 하나 늘고 성과가 내려간다' };
const hotOf = (s) => (s.job?.offers?.length ?? 0) + (s.job?.applied ?? []).filter((a) => a.step === '면접').length;

// ───────── 구직 ─────────
const KIND_CLASS = { 높음: 'g-S', 보통: 'g-B', 낮음: 'g-C' };
// 이번 달에 답할 것: 합격 통지와 면접. 언제나 맨 위에 둔다.
function answers(ctx, s) {
  const j = job.init(s), talks = j.applied.filter((a) => a.step === '면접');
  return [
    ...j.offers.map((o) => h('section', { className: 'panel stack jb-offer' }, h('small', { className: 'jb-tag', text: `합격 · ${ym(o.until)}까지 답하기` }), h('b', { className: 'jb-task-t', text: `${o.name} ${o.dept}` }),
      h('p', { className: 'num', text: `연봉 ${won(o.salary)} · 달마다 ${won(job.netMonthly(o.salary))}` }), o.face && job.mateOf(o.face) ? h('p', { className: 'sub small', text: `면접에서 본 ${job.mateOf(o.face).name}의 팀이다.` }) : null,
      h('div', { className: 'grid2' }, h('button', { type: 'button', className: 'btn main', text: '간다', on: { click: () => confirm(ctx, `${o.name}에 갈까`, `${s.job.now ? `다음 달에 ${josa(s.job.now.name, '을/를')} 그만두고 옮긴다. ` : ''}${s.job.next ? `가기로 한 ${s.job.next.name}에는 못 간다고 전화한다. ` : ''}다른 곳에 낸 원서와 합격은 거두게 된다.`, '간다', () => { tab = null; done(ctx, job.accept(s, o.co)); }) } }), h('button', { type: 'button', className: 'btn', text: '거절한다', on: { click: () => confirm(ctx, `${o.name}의 합격을 거절할까`, '합격이 없던 일이 된다. 다시 지원할 수는 있다.', '거절한다', () => done(ctx, job.decline(s, o.co))) } })))),
    ...talks.map((a) => h('button', { type: 'button', className: 'btn sun jb-talk', on: { click: () => ctx.go('talk', { co: a.co }) } }, h('b', { text: `${a.name} 면접 보기` }), h('span', { className: 'chip', text: a.picks?.length ? '이어서 보기 · 칸 1' : '이번 달 안에 · 칸 1' }))),
  ];
}
// 구직 화면. 공고가 먼저 보이고, 준비와 다른 길은 옆 탭에 둔다.
function seekPage(ctx, s) {
  const j = job.init(s), n = job.canSeek(s).ok && !j.next ? job.openings(s).filter((o) => o.ok && !j.applied.some((a) => a.co === o.co)).length : 0;
  const list = [['open', '채용 공고', n], ['prep', '준비하기'], ...(stageOf(s) === '사회인' ? [['path', '다른 길']] : [])];
  const cur = list.some(([k]) => k === stab) ? stab : 'open';
  return [...answers(ctx, s), tabsEl(list, cur, (k) => { stab = k; ctx.refresh(); }),
    ...(cur === 'prep' ? ready(ctx, s) : cur === 'path' ? [paths(ctx, s, false), history(s)] : seek(ctx, s, false, true))];
}
function seek(ctx, s, inside = false, only = false) {
  const j = job.init(s), can = job.canSeek(s), list = job.openings(s), left = job.lettersLeft(s), waiting = j.applied.filter((a) => a.step !== '면접');
  return [
    waiting.length ? h('section', { className: 'panel stack' }, h('h2', { text: '기다리는 소식' }), waiting.map((a) => h('div', { className: 'row between' }, h('span', { text: `${a.name} ${a.dept}` }), h('span', { className: 'chip', text: a.step === '서류' ? '서류 심사' : '최종 결과' })))) : null,
    s.job.now ? null : nextJob(ctx, s),
    can.ok && s.job.next && !s.job.now ? h('p', { className: 'panel sub', text: '갈 곳이 정해져 채용 공고는 접어 두었습니다. 위에서 취소하면 다시 보입니다.' }) : null,
    can.ok && !s.job.next ? h('section', { className: 'stack' }, h('div', { className: 'row between' }, h('h2', { text: '이달 채용 공고' }), h('span', { className: 'sub num', text: left ? `원서 ${left}장 더 낼 수 있다` : '이번 달 원서를 다 냈다' })),
      bigSeason(s) ? h('p', { className: 'jb-note', text: bigSeason(s) }) : null,
      list.length ? list.map((o) => openingRow(ctx, s, o)) : h('p', { className: 'panel sub', text: '이달에는 맞는 공고가 없다. 다음 달에 새로 올라온다.' })) : !can.ok ? h('p', { className: 'panel sub', text: can.why }) : null,
    only ? null : paths(ctx, s, inside),
    only ? null : history(s),
  ].filter(Boolean);
}
// 큰 회사와 특별한 자리가 언제 열리는지. 이 달에 열렸으면 그렇다고 알린다.
function bigSeason(s) {
  if (s.year >= 2020) return s.month % 2 === 0 || [3, 9].includes(s.month) ? '이달은 큰 회사도 신입을 뽑는다.' : '큰 회사 신입은 짝수 달과 3월, 9월에 뽑는다. 작은 회사는 수시로 뽑는다.';
  return [3, 9].includes(s.month) ? '이달은 큰 회사가 신입을 뽑는 달이다. 다음은 반년 뒤에 온다.' : `큰 회사 신입은 3월과 9월에 뽑는다. 다음은 ${s.month < 3 || s.month > 9 ? 3 : 9}월이다. 작은 회사는 수시로 뽑는다.`;
}
function openingRow(ctx, s, o) {
  const won1 = s.job.offers.some((a) => a.co === o.co); // 이미 합격한 곳
  const sent = won1 || s.job.applied.some((a) => a.co === o.co), miss = o.needs.filter((x) => !x.ok).length;
  return h('button', { type: 'button', className: `jb-open${o.ok ? '' : ' off'}`, on: { click: () => openingSheet(ctx, s, o) } },
    h('span', { className: 'row between' }, h('b', { text: o.name }), h('span', { className: `chip ${sent ? '' : o.ok ? KIND_CLASS[o.chance] : 'lock'}`, text: won1 ? '합격' : sent ? '지원함' : o.ok ? `가능성 ${o.chance}` : `조건 ${miss}개 모자람` })),
    h('span', { className: 'jb-open-s', text: `${o.kind} · ${o.dept} ${o.rankName} · ${job.TIERS[o.tier - 1].name}` }),
    h('span', { className: 'jb-open-m num', text: `연봉 ${won(o.salary)}` }), o.fit ? h('span', { className: 'chip jb-good', text: '전공과 맞는 자리' }) : null);
}
function openingSheet(ctx, s, o) {
  const sent = s.job.applied.some((a) => a.co === o.co), got = s.job.offers.some((a) => a.co === o.co), stop = got ? '이미 합격했다' : sent ? '이미 지원했다' : job.lettersLeft(s) <= 0 ? '이번 달 원서를 다 냈다' : homeBrief(s).slotsLeft <= 0 ? '이번 달 칸을 다 썼다' : null;
  ctx.sheet((close) => h('div', { className: 'stack' }, h('div', {}, h('small', { className: 'sub', text: `${o.field} · ${job.TIERS[o.tier - 1].name}` }), h('h2', { text: o.name })), o.note ? h('p', { text: o.note }) : null,
    h('div', { className: 'jb-facts' }, [['맡을 일', `${o.dept} ${o.rankName}`], ['연봉', won(o.salary)], ['달마다 받는 돈', won(o.monthly)], ['회사에 쓰는 칸', `한 달 ${job.slotsAt(s, o)}칸`]].map(([k, v]) => h('div', { className: 'row between' }, h('span', { className: 'sub', text: k }), h('b', { className: 'num', text: v })))),
    o.needs.length ? h('div', { className: 'stack jb-checks' }, h('h3', { text: '지원 조건' }), o.needs.map((n) => h('span', { className: n.ok ? 'ok' : 'no', text: `${n.ok ? '✓' : '·'} ${n.text}` }))) : h('p', { className: 'sub', text: '누구나 지원할 수 있다.' }),
    o.ok ? h('p', { className: 'sub small', text: `서류를 통과할 가능성은 ${o.chance === '높음' ? '높은 편' : o.chance === '보통' ? '반반쯤' : '낮은 편'}이다. 자기소개서와 자격증, 학점이 도움이 된다.` }) : null,
    h('button', { type: 'button', className: 'btn main', disabled: !o.ok || !!stop, on: { click: () => { const r = job.apply(s, o.id); if (r.ok) close(); done(ctx, r); } } }, stop ?? '원서를 낸다', stop ? null : h('span', { className: 'chip', text: '칸 1' })),
    h('button', { type: 'button', className: 'btn', text: '닫기', on: { click: close } })));
}
// 취업 말고 갈 수 있는 길. 지금 못 가면 이유를 보여 준다.
function paths(ctx, s, inside) {
  if (stageOf(s) !== '사회인') return null;
  const rows = [], g = s.grad ?? {};
  for (const deg of ['석사', '박사']) { if (g.degrees?.includes(deg) || (deg === '박사' && !g.degrees?.includes('석사'))) continue; const c = grad.canEnter(s, deg); rows.push([`대학원 ${deg}`, deg === '석사' ? '두 해 동안 연구실에서 논문을 쓴다. 다음 3월에 시작한다.' : '네 해 넘게 한 주제를 판다. 다음 3월에 시작한다.', c, () => gradSheet(ctx, s, deg)]); }
  if (!s.free?.on) rows.push(['프리랜서', '회사 없이 의뢰를 받아 일한다. 돈은 일을 넘긴 다음 달에 들어온다.', free.canStart(s), () => fieldSheet(ctx, s)]);
  if (!s.company) rows.push(['내 회사 세우기', '모은 돈으로 회사를 차린다.', inside && s.job?.now ? { ok: false, why: '회사를 그만둔 뒤에 세울 수 있습니다.' } : { ok: true }, () => ctx.go('company')]);
  if (inside && s.job?.now) { const n = s.job.now, m = job.severance(s), locked = n.lock > mon(s) || !!s.job.next; rows.push(['회사 그만두기', m ? `퇴직금 ${won(m)}` : '한 해를 채우지 않아 퇴직금은 없다.', locked ? { ok: false, why: s.job.next ? '이미 옮길 회사가 정해졌습니다.' : '복무 기간이 남았습니다.' } : { ok: true }, () => confirm(ctx, `${josa(n.name, '을/를')} 그만둘까`, '다음 달부터 월급이 들어오지 않는다. 경력과 사람은 남는다.', '사직서를 낸다', () => { tab = null; done(ctx, job.quit(s)); })]); }
  return h('section', { className: 'stack' }, h('h2', { text: '다른 길' }), rows.map(([t, sub, c, go]) => h('button', { type: 'button', className: 'jb-path', disabled: !c.ok, on: { click: go } }, h('b', { text: t }), h('span', { className: 'sub', text: sub }), c.ok ? null : h('span', { className: 'chip lock', text: c.why }))));
}
// 대학원에 들어가기 전에 알아야 할 것: 기간, 돈, 칸, 졸업 조건
function gradSheet(ctx, s, deg) {
  const d = grad.DEGREE[deg], drop = [s.job?.now ? '다니는 회사는 3월에 그만둔다.' : null, s.job?.next ? `${s.job.next.name} 합격은 포기한다.` : null, s.free?.on ? '프리랜서 일은 접는다.' : null].filter(Boolean).join(' ');
  ctx.sheet((close) => h('div', { className: 'stack' }, h('div', {}, h('small', { className: 'sub', text: '다음 3월에 시작한다' }), h('h2', { text: `대학원 ${deg} 과정` })),
    h('div', { className: 'jb-facts' }, [['다니는 기간', `${d.months / 12}년`], ['등록금', `학기마다 ${won(d.tuition)}`], ['연구실 인건비', `달마다 ${won(d.stipend)} 안팎`], ['연구실에 쓰는 칸', `한 달 ${d.slots}칸`]].map(([k, v]) => h('div', { className: 'row between' }, h('span', { className: 'sub', text: k }), h('b', { className: 'num', text: v })))),
    h('div', { className: 'stack jb-checks' }, h('h3', { text: '학위를 받으려면' }), [`학위 논문 ${d.need}`, '지도교수의 믿음 50', d.papers ? `학술지에 실린 글 ${d.papers}편` : null].filter(Boolean).map((t) => h('span', { text: `· ${t}` }))),
    h('p', { className: 'sub small', text: '심사는 6월과 12월에 열린다. 모자라면 한 학기씩 늦어진다. 지도교수의 믿음이 60을 넘으면 등록금은 절반만 낸다.' }), drop ? h('p', { className: 'jb-note', text: drop }) : null,
    h('button', { type: 'button', className: 'btn main', text: '지원한다', on: { click: () => { close(); done(ctx, grad.enter(s, deg)); } } }),
    h('button', { type: 'button', className: 'btn', text: '돌아간다', on: { click: close } })));
}
function fieldSheet(ctx, s) {
  ctx.sheet((close) => h('div', { className: 'stack' }, h('h2', { text: '무슨 일을 받을까' }), h('p', { className: 'sub', text: `주로 쓰는 능력이 높을수록 일이 빨리 늘어난다. 분야를 바꾸려면 일을 접고 ${free.REST}달을 쉬어야 한다.` }),
    h('div', { className: 'grid2' }, free.FIELDS.map((f) => h('button', { type: 'button', className: 'btn', on: { click: () => { close(); tab = null; done(ctx, free.start(s, f)); } } }, f, h('span', { className: 'chip', text: free.fieldStat(f) })))),
    h('button', { type: 'button', className: 'btn', text: '돌아간다', on: { click: close } })));
}
function history(s) {
  const past = s.job?.past ?? [], deg = s.grad?.degrees ?? []; if (!past.length && !deg.length) return null;
  return h('section', { className: 'panel stack' }, h('h2', { text: '지나온 이력' }), past.map((p) => h('div', { className: 'jb-past' }, h('b', { text: p.name }), h('small', { text: `${p.dept} ${p.rankName} · ${ym(p.from)}부터 ${job.yearsText(Math.max(1, p.to - p.from))}` }))), deg.map((d) => h('div', { className: 'jb-past' }, h('b', { text: `${d} 학위` }), h('small', { text: `실린 논문 ${s.grad.papers}편` }))));
}
// 준비 정도와 준비 활동
function ready(ctx, s) {
  const p = job.init(s).prep, acts = listActions(s, '학교').filter((a) => /^prep_/.test(a.id));
  return [h('section', { className: 'panel stack' }, h('h2', { text: '지금까지의 준비' }), [['자기소개서', p.서류], ['면접 연습', p.면접], ['자격증과 어학', p.자격]].map(([label, now]) => h('div', { className: 'jb-need' }, h('span', { className: 'jb-need-l', text: label }), h('span', { className: 'jb-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${now}%` })), h('span', { className: 'num jb-need-v', text: String(Math.round(now)) }))),
    h('div', { className: 'row between' }, h('span', { className: 'sub', text: '일한 경력' }), h('b', { className: 'num', text: s.job.exp ? job.yearsText(s.job.exp) : '없음' }))),
  acts.length ? timesBar() : null, acts.length ? h('div', { className: 'stack acts' }, acts.map((a) => actionRow(ctx, s, a, 'job'))) : null];
}
const heroOf = (s, title, sub) => bgInto(h('div', { className: 'jb-room low' }, h('span', { className: 'jb-shade', 'aria-hidden': 'true' }), h('div', { className: 'jb-room-top' }, h('div', {}, h('h2', { text: title }), h('small', { text: sub })), slotText(s))), workRoom(s), BG);

// ───────── 군 복무 ─────────
const BASE = [{ id: 'room', name: '생활관' }, { id: 'yard', name: '연병장' }, { id: 'guard', name: '초소' }, { id: 'gate', name: '위병소' }];
const BASE_BG = { room: ['army-room', 'army'], yard: ['army-yard', 'army'], guard: ['army-night', 'army'], gate: ['army-gate', 'army-yard'] };
function barracks(ctx, s) {
  const v = army.view(s);
  return [h('section', { className: 'panel stack' }, h('div', { className: 'row between' }, h('h2', { text: v.rank }), h('span', { className: 'chip num', text: v.left > 0 ? `전역까지 ${v.left}달` : '이번 달에 전역한다' })),
    needRow({ label: '복무', now: v.served, need: v.total, unit: '달', ok: v.left <= 0, note: v.nextRank ? `${v.nextRank.at}에 ${v.nextRank.name}으로 진급한다` : null }), needRow({ label: '포상 휴가', now: v.trust, need: v.need, unit: '', note: '작업, 경계 근무를 맡으면 차오른다. 다 차면 휴가증이 한 장 나온다' }),
    h('div', { className: 'row between' }, h('span', { text: `월급 ${won(v.pay)}` }), h('span', { className: `chip num${v.pass ? ' jb-good' : ''}`, text: `휴가증 ${v.pass}장` })),
    v.nextLeave ? h('p', { className: 'sub small', text: `다음 정기 휴가는 ${v.nextLeave}에 나온다.` }) : null,
    v.out ? h('p', { className: 'sub small', text: '이번 달은 휴가를 나왔다. 사람들 화면에서 연락하고 만날 수 있다. 일상 화면의 만남은 전역한 뒤에 열린다.' }) : null),
  rooms(ctx, s, BASE, [], 'army', (x, id) => (id === 'room' ? [...armyRoom(x), 'army'] : BASE_BG[id]))];
}

// ───────── 대학원 ─────────
function lab(ctx, s) {
  const v = grad.gradView(s), team = grad.labView(s).map((m) => ({ ...m, at: { prof: 'meeting', lab1: 'desk', lab2: 'pantry' }[m.key] }));
  return [h('section', { className: 'panel stack' }, h('div', { className: 'row between' }, h('h2', { text: `${v.deg} 학위까지` }), v.ready ? h('span', { className: 'chip jb-good', text: '조건을 채웠다' }) : null), v.rows.map(needRow), needRow({ label: '학술지에 낼 글', now: v.paper, need: 100, unit: '%', ok: false, note: `다 쓰면 학술지에 실린다. 지금까지 실린 글 ${v.papers}편` }),
    h('p', { className: 'sub small', text: grad.defenseText(s) })), ...answers(ctx, s),
  rooms(ctx, s, [{ id: 'desk', name: '실험실' }, { id: 'meeting', name: '교수실과 학회' }, { id: 'pantry', name: '휴게실' }, { id: 'lobby', name: '학부 강의실' }], team), crew(ctx, '연구실 사람들', team), history(s),
  h('button', { type: 'button', className: 'btn', text: '연구실을 나온다', on: { click: () => confirm(ctx, '연구실을 나올까', '쌓은 학위 논문은 남지 않는다. 실린 논문은 남는다.', '나온다', () => done(ctx, grad.leaveLab(s))) } })];
}
// ───────── 프리랜서 ─────────
function studio(ctx, s) {
  const f = free.init(s), wait = f.owed.reduce((a, o) => a + o.pay, 0);
  return [...answers(ctx, s), h('section', { className: 'panel stack' }, h('div', { className: 'row between' }, h('div', {}, h('small', { className: 'jb-tag', text: `${f.field} 일` }), h('h2', { text: free.repWord(f.rep) })), h('span', { className: 'sub num', text: `끝낸 일 ${f.done}개` })), h('div', { className: 'jb-need' }, h('span', { className: 'jb-need-l', text: '평판' }), h('span', { className: 'jb-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${f.rep}%` })), h('span', { className: 'num jb-need-v', text: String(Math.round(f.rep)) })),
    wait ? h('div', { className: 'row between' }, h('span', { className: 'sub', text: f.owed.some((o) => o.stuck) ? '들어올 돈 · 밀린 곳 있음' : '들어올 돈' }), h('b', { className: 'num', text: won(wait) })) : null),
  f.jobs.length ? h('section', { className: 'panel stack' }, h('h2', { text: `맡은 일 ${f.jobs.length} / ${free.MAX_JOBS}` }), f.jobs.map((j) => { const fin = j.did >= j.need; return h('div', { className: `jb-gig${fin ? ' done' : j.due <= mon(s) ? ' hot' : ''}` }, h('b', { text: j.label }), h('small', { text: `${j.client} · ${won(j.pay)} · ${j.over ? '마감을 넘겼다' : j.due <= mon(s) ? '이번 달 마감' : `${(j.due % 12) + 1}월 마감`}` }), h('span', { className: 'jb-steps', role: 'img', 'aria-label': `${j.did} / ${j.need}` }, Array.from({ length: j.need }, (_, i) => h('i', { className: i < j.did ? 'on' : '' })))); })) : null,
  h('section', { className: 'stack' }, h('h2', { text: '이달에 들어온 의뢰' }), f.offers.some((o) => !o.asked) ? h('p', { className: 'sub small', text: '값을 올려 부르면 더 받을 수 있지만, 의뢰가 다른 사람에게 가기도 한다.' }) : null, f.offers.length ? f.offers.map((o) => h('div', { className: 'panel stack jb-ask' }, h('div', { className: 'row between' }, h('b', { text: o.label }), h('b', { className: 'num', text: won(o.pay) })), h('small', { text: `${o.client}${o.regular ? ' · 단골' : ''} · 일 ${o.need}칸 · ${o.months === 1 ? '이번 달 안에' : `${o.months}달 안에`}${o.rush ? ' · 급한 일' : ''}` }),
    h('div', { className: 'grid2' }, h('button', { type: 'button', className: 'btn main', text: '맡는다', disabled: f.jobs.length >= free.MAX_JOBS, on: { click: () => done(ctx, free.take(s, o.id)) } }), h('button', { type: 'button', className: 'btn', text: o.asked ? '값을 물었다' : '값을 올려 부른다', title: '의뢰가 다른 사람에게 갈 수도 있다', disabled: !!o.asked, on: { click: () => done(ctx, free.haggle(s, o.id)) } })))) : h('p', { className: 'panel sub', text: '이달에 남은 의뢰가 없다. 다음 달에 새로 들어온다.' })),
  rooms(ctx, s, [{ id: 'desk', name: '작업실' }, { id: 'meeting', name: '거래처' }], []), ...seekMini(ctx, s)];
}
const seekMini = (ctx, s) => [h('button', { type: 'button', className: 'btn', disabled: s.free.jobs.length > 0, on: { click: () => confirm(ctx, '프리랜서 일을 접을까', `평판은 천천히 잊힌다. 접으면 ${free.REST}달 동안은 다시 시작할 수 없다.`, '접는다', () => done(ctx, free.stop(s))) } }, '일을 접는다', s.free.jobs.length ? h('span', { className: 'chip lock', text: `맡은 일 ${s.free.jobs.length}건을 끝내면 접을 수 있다` }) : null), h('details', { className: 'jb-more' }, h('summary', { text: '채용 공고와 다른 길' }), h('div', { className: 'stack' }, seek(ctx, s)))];

// 취업 준비 화면의 제목과 한 줄. 졸업까지 남은 달을 세어 적는다.
function seekTitle(s, grown) {
  if (s.job.next) return ['출근 준비', `${ym(s.job.next.at)}에 첫 출근`];
  if (s.grad.next) return ['입학 준비', `${ym(s.grad.next.at)}에 연구실로 나간다`];
  if (grown) return ['일을 찾는 중', `원서는 한 달에 ${job.APPLY_MAX}장까지`];
  const left = job.gradMonth(s) - mon(s); return ['취업정보실', left <= 1 ? '다음 달에 졸업한다' : `졸업까지 ${left}달 남았다`];
}
// ───────── 화면 ─────────
function render(ctx) {
  const s = ctx.s;
  if (!s) { ctx.go('start', {}, { replace: true }); return h('div'); }
  job.init(s); grad.init(s); free.init(s);
  const st = stageOf(s), grown = st === '사회인', next = grad.init(s).next;
  const [title, body] = inArmy(s) && !s.job.now?.service ? ['부대', barracks(ctx, s)]
    : grown && s.job.now ? ['회사', office(ctx, s)]
    : grown && s.grad.on ? ['연구실', lab(ctx, s)]
    : grown && s.free.on ? ['작업실', studio(ctx, s)]
    : [grown ? '일자리' : '취업 준비', [heroOf(s, ...seekTitle(s, grown)), ...seekPage(ctx, s)]];
  return h('div', { className: 'stack jb' }, head(ctx, 'MY WORK', title), next ? planned(ctx, `${ym(next.at)}부터 대학원 ${next.deg} 과정에 나갑니다.`, '입학을 포기할까', '합격이 없던 일이 된다. 다음 해에 다시 지원할 수 있다.', '입학을 포기한다', () => grad.cancelNext(s)) : null, ...body.flat().filter(Boolean), nextBar(ctx));
}

// ───────── 면접 ─────────
// 한 문항씩 묻고 답한다. 답은 바로 저장되어 다시 고를 수 없다.
function talk(ctx, params) {
  const s = ctx.s, iv = s && job.interviewOf(s, params.co);
  if (!iv) { setTimeout(() => ctx.go('job', {}, { replace: true })); return h('div'); }
  const box = h('div', { className: 'jb-tk-box stack' });
  const leave = () => ctx.go('job', {}, { replace: true });
  const ask = () => {
    const now = job.interviewOf(s, params.co), i = now.picks.length, q = now.questions[i];
    if (!q) { finish(); return; }
    box.replaceChildren(h('div', { className: 'row between' }, h('small', { className: 'jb-tag', text: q.who ?? '면접관' }), h('small', { className: 'num', text: `${i + 1} / ${now.questions.length}` })), h('p', { className: 'jb-tk-q', text: q.q }),
      h('div', { className: 'stack' }, q.a.map((x) => h('button', { type: 'button', className: `jb-tk-a${x.mine ? ' mine' : ''}`, disabled: !x.ok, on: { click: () => { const r = job.answer(s, params.co, x.idx); if (!r.ok) { ctx.toast(r.why); return; } ctx.save(); react(r); } } }, h('span', { text: x.t }), x.mine ? h('span', { className: 'chip jb-good', text: '내가 겪은 일' }) : null, x.ok ? null : h('span', { className: 'chip lock', text: x.why })))));
  };
  const react = (r) => box.replaceChildren(h('p', { className: 'jb-tk-q', text: r.r }), h('button', { type: 'button', className: 'btn main', text: r.last ? '면접을 마친다' : '다음 질문', on: { click: () => (r.last ? finish() : ask()) } }));
  const finish = () => { const r = job.interview(s, params.co); if (!r.ok) { ctx.toast(r.why); leave(); return; } ctx.save(); box.replaceChildren(h('p', { className: 'jb-tk-q', text: r.text }), h('button', { type: 'button', className: 'btn main', text: '돌아간다', on: { click: leave } })); };
  if (homeBrief(s).slotsLeft <= 0) box.replaceChildren(h('p', { className: 'jb-tk-q', text: '이번 달 활동 칸을 다 썼다. 칸을 하나 비워야 면접을 볼 수 있다.' }), h('button', { type: 'button', className: 'btn', text: '돌아간다', on: { click: leave } })); else ask();
  return h('div', { className: 'jb-tk' }, bgInto(h('div', { className: 'jb-tk-bg', 'aria-hidden': 'true' }), [iv.tier >= 2 && s.year >= 2020 && s.year <= 2021 ? 'work-remote' : 'job-interview', 'office1'], BG),
    h('header', { className: 'jb-tk-top' }, h('small', { className: 'eyebrow', text: 'INTERVIEW' }), h('h1', { text: iv.name }), h('small', { text: `${iv.kind} · ${iv.dept}` })),
    iv.face ? h('div', { className: 'jb-tk-who' }, pic(iv.face), h('b', { text: iv.face.name })) : h('div', { className: 'jb-tk-who' }), box);
}
export const screens = { job: render, talk };
