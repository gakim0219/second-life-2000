// 취미 미니게임의 규칙. 화면 없이 시간(ms)과 누름만으로 돌아간다. 그리는 일은 src/screens/minigame.js.
// 모든 게임: step(dt), press(칸), release(), done, result() → { score 0~100, value 기록, detail }.
// lv: 활동의 레벨 1~5. ease: 능력과 장비가 덜어 주는 어려움 0~0.35. seed가 같으면 같은 판이다.
export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const at = (list, lv) => list[lv - 1];

// ───────── 낚시: 찌가 들어가면 누르고, 줄이 끊어지지 않게 누르고 떼며 감는다 ─────────
export const FISH = [['피라미', 8, 16], ['붕어', 14, 34], ['우럭', 20, 42], ['방어', 45, 95], ['돗돔', 90, 170]];
export function fishing({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), [name, lo, hi] = at(FISH, lv), WINDOW = at([1100, 950, 850, 750, 650], lv) * (1 + ease), PULL = at([14, 20, 26, 31, 36], lv) * (1 - ease * 0.5);
  const g = { kind: 'fish', phase: 'wait', t: 0, cast: 0, casts: 3, tension: 20, dist: 100, hold: false, done: false, dip: 0, size: 0, surge: 0, msg: '찌가 쑥 들어가면 누르세요.' };
  let wait = 0, fakes = [], clock = 0, ph = R() * 6;
  const cast = () => { g.phase = 'wait'; g.t = 0; wait = 1500 + R() * 2200; fakes = lv > 1 ? [wait * 0.35, ...(lv > 3 ? [wait * 0.65] : [])] : []; g.dip = 0; g.hold = false; g.big = clamp(R() * 0.75 + R() * 0.25); };
  const lose = (msg) => { g.cast += 1; g.msg = msg; g.phase = 'lost'; g.t = 0; g.hold = false; };
  cast();
  g.press = () => {
    if (g.phase === 'wait') { if (g.t > 500) lose('너무 일찍 챘다.'); }
    else if (g.phase === 'bite') { g.phase = 'fight'; g.t = 0; g.tension = 25; g.dist = 100; g.hold = true; g.msg = '꾹 누르면 감고, 떼면 줄이 느슨해집니다.'; }
    else if (g.phase === 'fight') g.hold = true;
  };
  g.release = () => { g.hold = false; };
  g.step = (dt) => {
    if (g.done) return; const k = dt / 1000; clock += dt; g.t += dt;
    if (g.phase === 'wait') { g.dip = fakes.some((f) => g.t > f && g.t < f + 220) ? 0.35 : 0; if (g.t >= wait) { g.phase = 'bite'; g.t = 0; } }
    else if (g.phase === 'bite') { g.dip = 1; if (g.t > WINDOW) lose('미끼만 먹고 갔다.'); }
    else if (g.phase === 'lost') { g.dip = 0; if (g.t > 1000) { if (g.cast >= g.casts) g.done = true; else { g.msg = '다시 던졌다. 찌를 보세요.'; cast(); } } }
    else if (g.phase === 'fight') {
      g.surge = clamp(Math.sin(clock / at([900, 760, 660, 580, 520], lv) + ph) * 1.4 - 0.2); // 물고기가 힘을 쓰는 때
      g.tension += (g.hold ? 26 + PULL * (0.4 + g.surge * 1.6) : -48 + PULL * g.surge * 0.7) * k; g.dist += (g.hold ? -(20 - g.surge * 9) : 3 + g.surge * 5) * k;
      g.tension = Math.max(0, g.tension); g.dist = Math.min(110, g.dist);
      if (g.tension >= 100) lose('줄이 끊어졌다.');
      else if (g.dist <= 0) { g.phase = 'caught'; g.t = 0; g.size = Math.round(lo + (hi - lo) * g.big); g.msg = `${name}, ${g.size}cm!`; }
      else if (g.t > 24000) lose('물고기가 바위 틈으로 숨었다.');
    } else if (g.phase === 'caught' && g.t > 1100) g.done = true;
  };
  g.result = () => (g.size ? { score: Math.round(clamp(0.6 + 0.4 * g.big - g.cast * 0.1) * 100), value: g.size, detail: `${name} ${g.size}cm` } : { score: 10, value: 0, detail: '빈손' });
  return g;
}

// ───────── 골프: 방향을 멈추고 힘을 멈춘다. 세 홀의 타수를 센다 ─────────
export const HOLES = 3, MAX_SHOTS = 6;
export function golf({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), SWING = at([2600, 2350, 2100, 1900, 1750], lv) * (1 + ease), POWER = at([1700, 1550, 1400, 1300, 1200], lv) * (1 + ease), CUP = 4.5 + ease * 4;
  const g = { kind: 'golf', hole: 0, shots: 0, total: 0, phase: 'aim', t: 0, done: false, ball: null, cup: null, from: null, to: null, angle: 0, power: 0, wind: 0, ponds: [], sands: [], inSand: false, cards: [], msg: '화살표가 깃발을 가리킬 때 누르세요.' };
  const inside = (p, o) => ((p.x - o.x) / o.rx) ** 2 + ((p.y - o.y) / o.ry) ** 2 <= 1;
  const layout = () => {
    g.ball = { x: 50, y: 118 }; g.cup = { x: 28 + R() * 44, y: 16 + R() * 22 }; g.shots = 0; g.inSand = false; g.phase = 'aim'; g.t = 0;
    g.wind = lv >= 3 ? Math.round((R() * 2 - 1) * at([0, 0, 5, 8, 10], lv)) : 0;
    const mid = { x: (50 + g.cup.x) / 2, y: (118 + g.cup.y) / 2 }, side = R() < 0.5 ? -1 : 1;
    g.sands = lv >= 2 ? [{ x: g.cup.x - side * 15, y: g.cup.y + 6, rx: 8, ry: 5 }] : [];
    g.ponds = lv >= 3 ? [{ x: mid.x + side * at([0, 0, 17, 12, 8], lv), y: mid.y, rx: at([0, 0, 12, 13, 14], lv), ry: 7 }] : [];
  };
  layout();
  const left = () => Math.hypot(g.cup.x - g.ball.x, g.cup.y - g.ball.y);
  // 힘 막대의 끝은 남은 거리보다 조금 더 간다. 모래에서는 힘이 덜 실린다.
  g.reach = () => Math.max(16, left() * 1.6) * (g.inSand ? 0.8 : 1);
  g.need = () => clamp(left() / g.reach());
  const tri = (t, p) => { const x = (t % p) / p; return x < 0.5 ? x * 2 : 2 - x * 2; };
  const SPREAD = 0.62;
  g.aimAt = () => Math.atan2(g.cup.x - g.ball.x, g.ball.y - g.cup.y) + g.angle;
  g.press = () => {
    if (g.phase === 'aim' && g.t > 150) { g.phase = 'power'; g.t = 0; g.msg = '힘이 노란 줄에 올 때 누르세요.'; }
    else if (g.phase === 'power' && g.t > 100) {
      const d = g.power * g.reach(), a = g.aimAt(); g.from = { ...g.ball }; g.to = { x: g.ball.x + Math.sin(a) * d + g.wind * (d / 100), y: g.ball.y - Math.cos(a) * d };
      g.shots += 1; g.phase = 'fly'; g.t = 0; g.msg = '';
    }
  };
  g.release = () => {};
  const next = () => { g.cards.push(g.shots); g.total += g.shots; g.hole += 1; if (g.hole >= HOLES) { g.phase = 'end'; g.t = 0; } else { layout(); g.msg = `${g.hole + 1}번째 홀입니다.`; } };
  g.step = (dt) => {
    if (g.done) return; g.t += dt;
    if (g.phase === 'aim') g.angle = (tri(g.t + SWING / 4, SWING) * 2 - 1) * -SPREAD;
    else if (g.phase === 'power') g.power = tri(g.t, POWER);
    else if (g.phase === 'fly') {
      const k = clamp(g.t / 700); g.ball = { x: g.from.x + (g.to.x - g.from.x) * k, y: g.from.y + (g.to.y - g.from.y) * k }; g.air = Math.sin(k * Math.PI);
      if (k >= 1) {
        g.air = 0; g.t = 0; const b = g.ball, out = b.x < 2 || b.x > 98 || b.y < 2 || b.y > 128;
        if (left() <= CUP) { g.phase = 'in'; g.ball = { ...g.cup }; g.msg = g.shots === 1 ? '한 번에 들어갔다!' : `${g.shots}타 만에 넣었다.`; }
        else {
          if (out || g.ponds.some((p) => inside(b, p))) { g.ball = { ...g.from }; g.shots += 1; g.msg = out ? '밖으로 나갔다. 벌타 하나.' : '물에 빠졌다. 벌타 하나.'; }
          else { g.inSand = g.sands.some((p) => inside(b, p)); g.msg = g.inSand ? '모래에 빠졌다.' : '방향을 다시 잡으세요.'; }
          if (g.shots >= MAX_SHOTS) { g.shots = MAX_SHOTS; g.phase = 'in'; g.msg = '여기까지. 다음 홀로 간다.'; } else g.phase = 'aim';
        }
      }
    } else if (g.phase === 'in') { if (g.t > 900) next(); } else if (g.phase === 'end' && g.t > 300) g.done = true;
  };
  g.result = () => ({ score: Math.round(clamp((100 - (g.total - 4) * 7) / 100, 0.1) * 100), value: g.total, detail: `세 홀 ${g.total}타` });
  return g;
}

// ───────── 테니스: 공이 줄에 닿을 때 온 쪽을 누른다 ─────────
export const BALLS = 14;
export function tennis({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), TIME = at([1450, 1250, 1080, 940, 840], lv), GOOD = at([260, 230, 200, 175, 155], lv) * (1 + ease), BEST = GOOD * 0.42;
  const g = { kind: 'tennis', n: 0, t: -900, phase: 'come', side: 0, curve: false, hits: 0, best: 0, run: 0, longest: 0, last: null, done: false, msg: '공이 노란 줄에 올 때, 온 쪽을 누르세요.', time: TIME };
  const serve = () => { g.phase = 'come'; g.t = 0; g.side = R() < 0.5 ? 0 : 1; g.curve = lv >= 4 && R() < 0.4; };
  serve(); g.t = -900;
  g.x = () => { const k = clamp(g.t / TIME, 0, 1.25), end = g.side ? 1 : -1; return end * (g.curve ? (k < 0.45 ? -k * 0.7 : -0.315 + (k - 0.45) * 2.4) : k); }; // 휘는 공은 반대쪽으로 가다 꺾인다
  const judge = (hit, best) => { g.last = hit ? (best ? 'best' : 'good') : 'miss'; if (hit) { g.hits += 1; g.best += best ? 1 : 0; g.run += 1; g.longest = Math.max(g.longest, g.run); } else g.run = 0; g.msg = hit ? (best ? '정확하다!' : '넘겼다.') : '놓쳤다.'; g.n += 1; g.phase = 'back'; g.t = 0; };
  g.press = (side) => { if (g.phase !== 'come') return; const d = Math.abs(g.t - TIME); if (d > GOOD * 1.9) return; judge(side === g.side && d <= GOOD, d <= BEST); };
  g.release = () => {};
  g.step = (dt) => { if (g.done) return; g.t += dt; if (g.phase === 'come' && g.t > TIME + GOOD) judge(false); else if (g.phase === 'back' && g.t > 380) { if (g.n >= BALLS) g.done = true; else serve(); } };
  g.result = () => ({ score: Math.round(clamp((g.hits * 0.75 + g.best * 0.25) / BALLS) * 100), value: g.hits, detail: `${BALLS}개 가운데 ${g.hits}개를 넘김` });
  return g;
}

// ───────── 음악: 내려오는 음을 맞는 줄에서 누른다 ─────────
export function music({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), BEAT = at([720, 620, 540, 480, 430], lv), COUNT = at([18, 24, 30, 36, 42], lv), GOOD = at([230, 205, 185, 165, 150], lv) * (1 + ease), BEST = GOOD * 0.45, SCALE = [0, 2, 4, 7, 9];
  const notes = []; let t = 1800, lane = 1, deg = 2;
  while (notes.length < COUNT) { // 두 박마다 쉬거나 반 박을 섞는다. 옆 줄로 옮겨 가며 가락이 이어진다.
    lane = clamp(lane + Math.floor(R() * 3) - 1, 0, 2); deg = clamp(deg + Math.floor(R() * 3) - 1 + (lane - 1) * (R() < 0.5 ? 1 : 0), 0, 9);
    notes.push({ t, lane, midi: 60 + SCALE[deg % 5] + 12 * Math.floor(deg / 5), state: null }); t += BEAT * (lv >= 3 && R() < 0.22 ? 0.5 : R() < 0.15 ? 2 : 1);
  }
  const g = { kind: 'music', t: 0, notes, fall: at([1700, 1550, 1400, 1250, 1150], lv), good: 0, best: 0, run: 0, longest: 0, last: null, done: false, msg: '음이 노란 줄에 닿을 때 그 줄을 누르세요.' };
  const mark = (n, state) => { n.state = state; g.last = { state, lane: n.lane, t: g.t, midi: n.midi }; if (state === 'miss') g.run = 0; else { g.good += 1; g.best += state === 'best' ? 1 : 0; g.run += 1; g.longest = Math.max(g.longest, g.run); } };
  g.press = (l) => { const n = notes.find((x) => !x.state && x.lane === l && Math.abs(x.t - g.t) <= GOOD); if (!n) return null; mark(n, Math.abs(n.t - g.t) <= BEST ? 'best' : 'good'); return n.midi; };
  g.release = () => {};
  g.step = (dt) => { if (g.done) return; g.t += dt; for (const n of notes) if (!n.state && g.t > n.t + GOOD) mark(n, 'miss'); if (g.t > notes.at(-1).t + 900) g.done = true; };
  g.result = () => { const pct = Math.round((g.good / COUNT) * 100); return { score: Math.round(clamp((g.good * 0.75 + g.best * 0.25) / COUNT) * 100), value: pct, detail: `음 ${pct}% 맞춤` }; };
  return g;
}

// rule: 화면에 적는 방법. low: 작을수록 좋은 기록. unit: 기록 뒤에 붙는 말. foe: 함께 한 사람의 기록(고르게 흔들리는 0~1 r).
export const GAMES = {
  fish: { make: fishing, title: '찌를 보고 낚아채기', unit: 'cm', rule: ['찌가 쑥 들어가면 누른다.', '꾹 누르면 감고, 줄이 붉어지면 뗀다.', '세 번 던질 수 있다.'], foe: (lv, r) => { const [, lo, hi] = FISH[lv - 1]; return r < 0.2 ? 0 : Math.round(lo + (hi - lo) * (r - 0.2)); } },
  golf: { make: golf, title: '세 홀 치기', unit: '타', low: true, rule: ['화살표가 깃발을 향할 때 누른다.', '힘이 노란 줄에 올 때 한 번 더 누른다.', '적게 칠수록 좋다. 바람, 모래, 연못을 살핀다.'], foe: (lv, r) => 5 + Math.floor(r * 6) },
  tennis: { make: tennis, title: '받아치기', unit: '개', rule: ['공이 왼쪽으로 오면 왼쪽, 오른쪽으로 오면 오른쪽을 누른다.', '노란 줄에 닿는 순간이 가장 좋다.', '레벨이 높으면 휘는 공이 섞인다.'], foe: (lv, r) => 7 + Math.floor(r * 6) },
  music: { make: music, title: '음 맞추기', unit: '%', rule: ['음이 노란 줄에 닿을 때 그 줄을 누른다.', '정확할수록 소리가 맑다.', '레벨이 오르면 음이 많아지고 빨라진다.'] },
};
