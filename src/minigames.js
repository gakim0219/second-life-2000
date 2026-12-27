// 취미 미니게임의 규칙. 화면 없이 시간(ms)과 누름만으로 돌아간다. 그리는 일은 src/screens/minigame.js.
// 모든 게임: step(dt), press(칸), release(), done, result() → { score 0~100, value 기록, detail }.
// lv: 활동의 레벨 1~5. ease: 능력과 장비가 덜어 주는 어려움 0~0.35. seed가 같으면 같은 판이다.
export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const at = (list, lv) => list[lv - 1];

// ───────── 낚시: 찌가 들어가면 누르고, 줄이 끊어지지 않게 누르고 떼며 감는다 ─────────
export const FISH = [['피라미', 8, 16], ['붕어', 14, 34], ['우럭', 20, 42], ['방어', 45, 95], ['돗돔', 90, 170]];
export function fishing({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), [name, lo, hi] = at(FISH, lv), WINDOW = at([2200, 1800, 1400, 1100, 900], lv) * (1 + ease), PULL = at([14, 20, 26, 31, 36], lv) * (1 - ease * 0.5);
  const g = { kind: 'fish', phase: 'wait', t: 0, cast: 0, casts: 3, tension: 20, dist: 100, hold: false, done: false, dip: 0, size: 0, surge: 0, msg: '찌가 쑥 들어가면 누르세요.' };
  let wait = 0, fakes = [], clock = 0, ph = R() * 6;
  const cast = () => { g.phase = 'wait'; g.t = 0; wait = 1500 + R() * 2200; fakes = lv > 2 ? [wait * 0.35, ...(lv > 3 ? [wait * 0.65] : [])] : []; g.dip = 0; g.hold = false; g.big = clamp(R() * 0.75 + R() * 0.25); };
  const lose = (msg) => { g.cast += 1; g.msg = msg; g.phase = 'lost'; g.t = 0; g.hold = false; };
  cast();
  g.press = () => {
    if (g.phase === 'wait') { if (lv <= 2) g.msg = '아직이다. 찌가 쑥 들어갈 때까지 기다리세요.'; else if (g.t > 500) lose('너무 일찍 챘다.'); }
    else if (g.phase === 'bite') { g.phase = 'fight'; g.t = 0; g.tension = 25; g.dist = 100; g.hold = true; g.msg = '걸렸다! 단추를 꾹 누르고 계세요.'; }
    else if (g.phase === 'fight') { if (!g.hold) g.dist -= 2; g.hold = true; } // 톡톡 눌러도 조금씩 감긴다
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
      if (g.t > 900) g.msg = g.tension > 75 ? '줄이 끊어지겠다! 손을 떼세요.' : g.hold ? '잘 감고 있다. 줄이 붉어지면 떼세요.' : g.tension > 45 ? '줄이 느슨해질 때까지 잠깐 기다리세요.' : '이제 꾹 누르세요.';
      if (g.tension >= 100 && lv <= 2) { g.tension = 45; g.hold = false; g.dist = Math.min(100, g.dist + 12); } // 쉬운 레벨에서는 끊어지지 않고 조금 풀려 나간다
      else if (g.tension >= 100) lose('줄이 끊어졌다.');
      else if (g.dist <= 0) { g.phase = 'caught'; g.t = 0; g.size = Math.round(lo + (hi - lo) * g.big); g.msg = `${name}, ${g.size}cm!`; }
      else if (g.t > (lv <= 2 ? 40000 : 24000)) lose('물고기가 바위 틈으로 숨었다.');
    } else if (g.phase === 'caught' && g.t > 1100) g.done = true;
  };
  // 단추에 적을 말. 지금 할 일을 그대로 알려 준다.
  g.label = () => (g.phase === 'bite' ? '지금 누르기!' : g.phase === 'fight' ? (g.tension > 75 ? '손 떼기!' : g.hold ? '감는 중' : g.tension > 45 ? '잠깐 기다리기' : '꾹 누르기') : g.phase === 'caught' ? '잡았다!' : '찌를 보며 기다리기');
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

// ───────── 달리기: 누르면 빨라지고 떼면 숨을 고른다. 언덕에서는 숨이 더 든다 ─────────
const clockText = (v) => { const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), s = v % 60; return `${h ? `${h}시간 ` : ''}${m ? `${m}분 ` : ''}${s}초`; };
export const RUNS = [['1km', 1, 340], ['5km', 5, 335], ['10km', 10, 330], ['하프', 21.0975, 335], ['풀코스', 42.195, 345]];
export function running({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), [name, km, pace] = at(RUNS, lv), D = at([17, 19, 21, 23, 25], lv), PAR = D / 0.8, HILL = at([0, 0.25, 0.35, 0.45, 0.55], lv), ph = R() * 6, SAFE = 0.72 + ease * 0.25;
  const g = { kind: 'run', phase: 'run', t: 0, d: 0, D, v: 0.4, breath: 100, hold: false, done: false, slope: 0, km, name, msg: '누르면 빨라지고, 떼면 숨을 고릅니다.' };
  g.hillAt = (d) => HILL * Math.sin(d * 0.75 + ph) * Math.min(1, d / 2);
  let tired = 0;
  g.press = () => { g.hold = true; }; g.release = () => { g.hold = false; };
  g.step = (dt) => {
    if (g.done) return; const k = dt / 1000; g.t += dt;
    if (g.phase === 'end') { if (g.t - g.endAt > 700) g.done = true; return; }
    g.slope = Math.cos(g.d * 0.75 + ph) * HILL; const push = g.hold && tired <= 0; tired -= k;
    g.v += (push ? 0.55 : -0.5) * k; g.v = Math.max(tired > 0 ? 0.3 : 0.4, Math.min(1.25, g.v));
    g.breath = Math.max(0, Math.min(100, g.breath - (g.v + g.slope * 0.45 - SAFE) * (g.v > SAFE - g.slope * 0.45 ? 62 : 34) * k));
    if (g.breath <= 0 && tired <= 0) { tired = 3.2; g.v = 0.3; }
    g.phase = tired > 0 ? 'tired' : 'run'; g.msg = tired > 0 ? '숨이 찼다. 잠시 걷는다.' : g.slope > 0.18 ? '오르막이다. 숨을 아끼세요.' : g.breath < 30 ? '숨이 가쁘다. 떼세요.' : '누르면 빨라지고, 떼면 숨을 고릅니다.';
    g.d += g.v * (1 - g.slope * 0.25) * k;
    if (g.d >= D) { g.phase = 'end'; g.endAt = g.t; g.ratio = g.t / 1000 / PAR; g.msg = '결승선을 지났다!'; }
  };
  g.result = () => { const v = Math.round(km * pace * g.ratio); return { score: Math.round(clamp(1 - (g.ratio - 0.95) * 1.5, 0.1) * 100), value: v, detail: `${name} ${clockText(v)}` }; };
  return g;
}

// ───────── 수영: 왼쪽과 오른쪽을 박자에 맞춰 번갈아 젓고, 숨이 줄면 숨을 쉰다 ─────────
export const SWIMS = [['25m', 25, 1.7], ['50m', 50, 1.4], ['1km', 1000, 1.45], ['100m', 100, 1], ['3km 바다', 3000, 1.6]];
export function swimming({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), [name, m, pace] = at(SWIMS, lv), N = at([22, 25, 28, 32, 36], lv), BEAT = at([780, 720, 670, 620, 580], lv), GOOD = at([190, 170, 150, 135, 120], lv) * (1 + ease), USE = at([10, 11.5, 13, 14.5, 16], lv) * (1 - ease * 0.4), PAR = N * BEAT;
  const g = { kind: 'swim', phase: 'swim', t: 0, all: 0, d: 0, N, beat: BEAT, side: 0, air: 100, last: null, strokes: 0, done: false, wave: 0, msg: '고리가 닫힐 때 왼쪽, 오른쪽을 번갈아 누르세요.' };
  g.press = (i) => {
    if (g.phase !== 'swim') return;
    if (i === 1) { g.last = g.air < 60 ? 'breath' : 'early'; if (g.air >= 60) g.t = Math.min(g.t, 0) - 200; g.air = 100; g.msg = g.last === 'breath' ? '숨을 쉬었다.' : '아직 숨이 남았다. 조금 느려졌다.'; return; }
    if (g.strokes && g.t < BEAT * 0.35) return;
    const right = i === g.side * 2, off = Math.abs(g.t - BEAT), q = !right ? 0.25 : !g.strokes || off <= GOOD ? 1 : clamp(1 - (off - GOOD) / (BEAT * 0.4), 0.25);
    g.d += q; g.strokes += 1; g.air = Math.max(0, g.air - USE); g.last = !right ? 'wrong' : q === 1 ? 'best' : 'good'; g.msg = !right ? '같은 팔을 저었다.' : g.air < 35 ? '숨이 모자란다. 가운데를 누르세요.' : q === 1 ? '물을 잘 밀었다.' : '박자가 어긋났다.';
    if (right) g.side = 1 - g.side; g.t = 0;
    if (g.air <= 0) { g.phase = 'gasp'; g.msg = '물을 먹었다. 잠시 쉰다.'; }
  };
  g.release = () => {};
  g.step = (dt) => {
    if (g.done) return; g.t += dt;
    if (g.phase === 'end') { if (g.t > 700) g.done = true; return; }
    g.all += dt; g.wave = lv === 5 ? Math.sin(g.all / 700 + seed) : 0; g.d += 0.0001 * dt; // 가만히 있어도 물살을 따라 조금씩 간다
    if (g.phase === 'gasp' && g.t > 1500) { g.phase = 'swim'; g.air = 70; g.t = 0; }
    if (g.d >= N || g.all > 70000) { g.phase = 'end'; g.t = 0; g.ratio = (g.all / PAR) * (N / Math.max(1, Math.min(N, g.d))); g.msg = '벽을 짚었다!'; }
  };
  void R; g.result = () => { const v = Math.round(m * pace * Math.min(4, g.ratio)); return { score: Math.round(clamp(1 - (g.ratio - 0.95) * 1.4, 0.1) * 100), value: v, detail: `${name} ${clockText(v)}` }; };
  return g;
}

// ───────── 요리: 재료 순서를 외워 넣고, 알맞을 때 불을 끈다. 두 접시를 만든다 ─────────
export const FOODS = [['당근', '🥕'], ['달걀', '🥚'], ['토마토', '🍅'], ['고추', '🌶️']], DISHES = 2;
export function cooking({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), LEN = lv + 2, SHOW = at([800, 740, 680, 620, 570], lv) * (1 + ease), HEAT = at([3000, 2700, 2400, 2150, 1950], lv), ZONE = at([0.1, 0.09, 0.08, 0.07, 0.06], lv) * (1 + ease);
  const g = { kind: 'cook', phase: 'show', t: -500, dish: 0, list: [], put: [], heat: 0, zone: ZONE, target: 0.75, done: false, points: [], last: null, msg: '' };
  const plate = () => { g.list = []; while (g.list.length < LEN) { const n = Math.floor(R() * 4); if (n !== g.list.at(-1)) g.list.push(n); } g.put = []; g.phase = 'show'; g.t = -500; g.heat = 0; g.target = 0.62 + R() * 0.22; g.msg = '넣는 순서를 외우세요.'; };
  plate();
  g.showing = () => { const i = Math.floor(g.t / SHOW); return g.phase === 'show' && g.t >= 0 && i < LEN && g.t % SHOW < SHOW * 0.82 ? i : -1; };
  const finish = () => { const order = g.put.filter((x, i) => x === g.list[i]).length / LEN, off = Math.abs(g.heat - g.target), fire = off <= ZONE ? 1 : clamp(1 - (off - ZONE) / 0.3); g.points.push(order * 60 + fire * 40); g.last = Math.round(g.points.at(-1)); g.phase = 'plate'; g.t = 0; g.msg = fire === 1 ? '불을 딱 맞게 껐다.' : g.heat > g.target ? '조금 탔다.' : '조금 덜 익었다.'; };
  g.press = (i) => {
    if (g.phase === 'put') { g.put.push(i); g.last = g.list[g.put.length - 1] === i; g.msg = g.last ? '맞다.' : `순서가 달랐다. ${FOODS[g.list[g.put.length - 1]][0]} 차례였다.`; if (g.put.length >= LEN) { g.phase = 'heat'; g.t = -500; g.msg = '노란 칸에 오면 아무 단추나 눌러 불을 끄세요.'; } } else if (g.phase === 'heat' && g.t > 100) finish();
  };
  g.release = () => {};
  g.step = (dt) => {
    if (g.done) return; g.t += dt;
    if (g.phase === 'show' && g.t >= LEN * SHOW) { g.phase = 'put'; g.t = 0; g.msg = '본 순서대로 넣으세요.'; }
    else if (g.phase === 'heat') { g.heat = clamp(g.t / HEAT); if (g.heat >= 1) finish(); }
    else if (g.phase === 'plate' && g.t > 1300) { g.dish += 1; if (g.dish >= DISHES) g.done = true; else plate(); }
  };
  g.result = () => { const v = Math.round(g.points.reduce((a, b) => a + b, 0) / DISHES); return { score: v, value: v, detail: `두 접시 ${v}점` }; };
  return g;
}

// ───────── 사진: 지나가는 것이 네모 안에 들어올 때 찍는다. 4레벨부터는 초점도 본다 ─────────
export const SHOTS = 6, SUBJECTS = ['🐦', '🚲', '🎈', '🐈', '🦋', '🐕'];
export function photoing({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), PASS = at([2700, 2350, 2050, 1800, 1600], lv), WIDE = 0.2 * (1 + ease);
  const g = { kind: 'photo', phase: 'wait', t: 0, n: 0, x: -0.2, y: 0.5, focus: 1, needFocus: lv >= 4, points: [], last: null, done: false, msg: '네모 한가운데에 올 때 찍으세요.' };
  let wait = 0, dir = 1, bend = 0, ph = 0;
  const next = () => { g.phase = 'wait'; g.t = 0; wait = 450 + R() * 900; dir = R() < 0.5 ? 1 : -1; bend = lv >= 3 ? (R() * 2 - 1) * 0.13 : 0; ph = R() * 6; g.y = 0.38 + R() * 0.24; g.who = SUBJECTS[(g.n + seed) % SUBJECTS.length]; g.x = -0.2; };
  next();
  const score = (p) => { g.points.push(p); g.last = Math.round(p); g.phase = 'shot'; g.t = 0; g.msg = p >= 85 ? '딱 그 순간이다!' : p >= 50 ? '괜찮게 나왔다.' : p > 0 ? '조금 어긋났다.' : '놓쳤다.'; };
  g.press = () => { if (g.phase !== 'pass') return; score(clamp(1 - Math.max(0, Math.abs(g.x - 0.5) - 0.02) / WIDE) * (g.needFocus ? 0.55 + 0.45 * g.focus : 1) * 100); };
  g.release = () => {};
  g.step = (dt) => {
    if (g.done) return; g.t += dt;
    if (g.phase === 'wait' && g.t >= wait) { g.phase = 'pass'; g.t = 0; }
    if (g.phase === 'pass') { const k = g.t / PASS, p = k + bend * Math.sin(k * Math.PI * 2); g.x = dir > 0 ? -0.2 + 1.4 * p : 1.2 - 1.4 * p; g.dir = dir; g.focus = g.needFocus ? 0.5 + 0.5 * Math.sin(g.t / 170 + ph) : 1; if (k >= 1) score(0); }
    else if (g.phase === 'shot' && g.t > 800) { g.n += 1; if (g.n >= SHOTS) g.done = true; else next(); }
  };
  g.result = () => { const v = Math.round(g.points.reduce((a, b) => a + b, 0) / SHOTS); return { score: v, value: v, detail: `여섯 장 평균 ${v}점` }; };
  return g;
}

// ───────── 그림: 잠깐 본 색을 기억해 칸마다 다시 칠한다. 두 장을 그린다 ─────────
export const COLORS = [['빨강', '#dd6a62'], ['노랑', '#eac24f'], ['파랑', '#5b93d6'], ['초록', '#63ac74']], SHEETS = 2;
export function drawing({ lv, ease = 0, seed = 1 }) {
  const R = rng(seed), CELLS = at([4, 5, 6, 7, 9], lv), HUES = lv < 2 ? 3 : 4, SHOW = at([3000, 3200, 3500, 3800, 4600], lv) * (1 + ease);
  const g = { kind: 'draw', phase: 'show', t: 0, sheet: 0, cells: [], order: [], i: 0, hits: 0, total: CELLS * SHEETS, show: SHOW, last: null, done: false, msg: '' };
  const mix = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const fresh = () => { const spots = mix([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, CELLS).sort((a, b) => a - b); g.cells = spots.map((at) => ({ at, hue: Math.floor(R() * HUES), mine: null })); g.order = g.cells.map((_, i) => i); if (lv >= 4) mix(g.order); g.i = 0; g.phase = 'show'; g.t = 0; g.msg = '색의 자리를 외우세요.'; };
  fresh(); g.now = () => (g.phase === 'paint' ? g.cells[g.order[g.i]] : null);
  g.press = (i) => { const c = g.now(); if (!c || g.t < 120) return; c.mine = i; g.last = i === c.hue; g.hits += g.last ? 1 : 0; g.msg = g.last ? '그 색이다.' : `${COLORS[c.hue][0]}이었다.`; g.i += 1; g.t = 0; if (g.i >= CELLS) g.phase = 'look'; };
  g.release = () => {};
  g.step = (dt) => { if (g.done) return; g.t += dt; if (g.phase === 'show' && g.t >= SHOW) { g.phase = 'paint'; g.t = 0; g.msg = '반짝이는 칸은 무슨 색이었나요?'; } else if (g.phase === 'look' && g.t > 1400) { g.sheet += 1; if (g.sheet >= SHEETS) g.done = true; else fresh(); } };
  g.result = () => { const v = Math.round((g.hits / g.total) * 100); return { score: v, value: v, detail: `색 ${g.total}칸 가운데 ${g.hits}칸` }; };
  return g;
}

// fmt: 기록을 글로 바꾸는 법(없으면 값과 unit). rule: 화면에 적는 방법. low: 작을수록 좋은 기록. unit: 기록 뒤에 붙는 말. foe: 함께 한 사람의 기록(고르게 흔들리는 0~1 r).
export const GAMES = {
  fish: { make: fishing, title: '찌를 보고 낚아채기', unit: 'cm', rule: ['찌가 쑥 들어가고 \'지금!\'이 뜨면 한 번 누른다.', '물고기가 걸리면 꾹 눌러서 끌어온다.', '줄이 붉어지면 잠깐 떼고, 다시 꾹 누른다.'], foe: (lv, r) => { const [, lo, hi] = FISH[lv - 1]; return r < 0.2 ? 0 : Math.round(lo + (hi - lo) * (r - 0.2)); } },
  golf: { make: golf, title: '세 홀 치기', unit: '타', low: true, rule: ['화살표가 깃발을 향할 때 누른다.', '힘이 노란 줄에 올 때 한 번 더 누른다.', '적게 칠수록 좋다. 바람, 모래, 연못을 살핀다.'], foe: (lv, r) => 5 + Math.floor(r * 6) },
  tennis: { make: tennis, title: '받아치기', unit: '개', rule: ['공이 왼쪽으로 오면 왼쪽, 오른쪽으로 오면 오른쪽을 누른다.', '노란 줄에 닿는 순간이 가장 좋다.', '레벨이 높으면 휘는 공이 섞인다.'], foe: (lv, r) => 7 + Math.floor(r * 6) },
  run: { make: running, title: '숨 고르며 달리기', low: true, fmt: clockText, rule: ['누르고 있으면 빨라진다.', '숨이 줄면 떼서 고른다. 다 떨어지면 걷게 된다.', '오르막에서는 숨을 아끼고 내리막에서 달린다.'], foe: (lv, r) => Math.round(RUNS[lv - 1][1] * RUNS[lv - 1][2] * (0.98 + r * 0.45)) },
  swim: { make: swimming, title: '팔 젓고 숨쉬기', low: true, fmt: clockText, rule: ['왼쪽과 오른쪽을 번갈아 누른다.', '고리가 닫히는 순간이 가장 좋다.', '숨이 줄면 가운데 숨을 누른다.'], foe: (lv, r) => Math.round(SWIMS[lv - 1][1] * SWIMS[lv - 1][2] * (0.98 + r * 0.45)) },
  cook: { make: cooking, title: '순서와 불 맞추기', unit: '점', rule: ['재료가 나오는 순서를 외운다.', '같은 순서로 넣는다.', '노란 칸에 올 때 불을 끈다. 두 접시를 만든다.'] },
  photo: { make: photoing, title: '순간 잡기', unit: '점', rule: ['지나가는 것이 네모 한가운데에 올 때 찍는다.', '모두 여섯 장을 찍는다.', '4레벨부터는 초점이 맞을 때를 함께 본다.'] },
  draw: { make: drawing, title: '본 색 다시 칠하기', unit: '%', rule: ['칸마다 어떤 색인지 잠깐 보고 외운다.', '반짝이는 칸의 색을 고른다.', '두 장을 그린다.'] },
  music: { make: music, title: '음 맞추기', unit: '%', rule: ['음이 노란 줄에 닿을 때 그 줄을 누른다.', '정확할수록 소리가 맑다.', '레벨이 오르면 음이 많아지고 빨라진다.'] },
};
