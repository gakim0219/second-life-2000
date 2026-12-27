// 취미 미니게임의 화면. 규칙은 src/minigames.js이고, 여기서는 그리기와 누름만 맡는다.
import { h, bgInto } from '../ui.js';
import { GAMES, HOLES, BALLS, FOODS, DISHES, SHOTS, COLORS, SHEETS } from '../minigames.js';
import { sfx, note, hush } from '../sound.js';

const GOLD = '#eac477', ROSE = '#e8878c', INK = '#101722';
export const live = { now: null, speed: 1 }; // 시험에서 시간을 직접 넘길 때 쓴다
const BUTTONS = { fish: ['찌를 보며 기다리기'], golf: ['누르기'], tennis: ['왼쪽', '오른쪽'], music: ['왼쪽', '가운데', '오른쪽'], run: ['누르고 달리기'], swim: ['왼쪽', '숨', '오른쪽'], cook: FOODS.map(([n, i]) => `${i} ${n}`), photo: ['찰칵'], draw: COLORS.map(([n]) => n) };
const FOUR = [['1'], ['2'], ['3'], ['4']];
const KEYS = { fish: [[' ', 'Enter']], golf: [[' ', 'Enter']], tennis: [['ArrowLeft'], ['ArrowRight']], music: [['ArrowLeft', '1'], ['ArrowDown', '2'], ['ArrowRight', '3']], run: [[' ', 'Enter']], swim: [['ArrowLeft', '1'], ['ArrowUp', ' ', '2'], ['ArrowRight', '3']], cook: FOUR, photo: [[' ', 'Enter']], draw: FOUR };
const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); };
const oval = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); };
const line = (c, x1, y1, x2, y2, color, w = 2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
const word = (c, t, x, y, size = 15, color = '#fff', align = 'center') => { c.font = `700 ${size}px system-ui, sans-serif`; c.textAlign = align; c.lineWidth = 4; c.strokeStyle = '#0a101acc'; c.strokeText(t, x, y); c.fillStyle = color; c.fillText(t, x, y); };
const meter = (c, x, y, w, hh, k, color) => { c.fillStyle = '#0a101acc'; c.fillRect(x - 2, y - 2, w + 4, hh + 4); c.fillStyle = color; c.fillRect(x, y, w * Math.max(0, Math.min(1, k)), hh); };

const DRAW = {
  run(c, g, W, H, t) {
    c.fillStyle = '#0a101a66'; c.fillRect(0, 0, W, H); const px = W * 0.3, unit = W * 0.24, base = H * 0.68, yAt = (d) => base - g.hillAt(d) * 80;
    c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 6) c.lineTo(x, yAt(g.d + (x - px) / unit)); c.lineTo(W, H); c.closePath(); c.fillStyle = '#4c6b55'; c.fill(); c.strokeStyle = '#d9c8a0'; c.lineWidth = 6; c.stroke();
    for (let d = Math.ceil(g.d - px / unit); d < g.d + (W - px) / unit; d++) { const x = px + (d - g.d) * unit; if (d === g.D) { line(c, x, yAt(d), x, yAt(d) - 90, GOLD, 5); word(c, '결승', x, yAt(d) - 98, 16, GOLD); } else line(c, x, yAt(d) + 8, x, yAt(d) + 20, '#ffffff44', 3); }
    const y = yAt(g.d) - 4 - Math.abs(Math.sin(t * 0.009 * (0.5 + g.v))) * 9; c.save(); c.translate(px, y); c.scale(-1, 1); c.font = '46px system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(g.phase === 'tired' ? '🚶' : '🏃', 0, 0); c.restore();
    word(c, '숨', 16, 30, 14, '#fff', 'left'); meter(c, 42, 18, W - 60, 14, g.breath / 100, g.breath < 30 ? ROSE : '#8fc7a5'); word(c, g.name, 16, 58, 14, '#fff', 'left'); meter(c, 72, 46, W - 90, 14, g.d / g.D, '#9cc3e8');
  },
  swim(c, g, W, H, t) {
    const sea = c.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#3f9ab8'); sea.addColorStop(1, '#1b5673'); c.fillStyle = sea; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) { const y = ((i * H) / 8 + g.d * 26) % H; line(c, W * 0.08, y, W * 0.16, y + 8, '#ffffff33', 3); line(c, W * 0.84, y + 8, W * 0.92, y, '#ffffff33', 3); }
    const x = W / 2 + g.wave * 16, y = H * 0.56, side = g.side ? 1 : -1; const SUIT = '#1c2f4a', SKIN = '#e9c4a4'; // 온몸을 덮는 수영복
    for (const q of [-1, 1]) line(c, x + q * 7, y + 56, x + q * 7, y + 92 + Math.sin(t / 90 + q) * 6, SUIT, 10);
    line(c, x + side * 10, y + 4, x + side * 36, y - 42, SUIT, 10); line(c, x - side * 10, y + 4, x - side * 28, y + 34, SUIT, 10); disc(c, x + side * 38, y - 46, 6, SKIN); disc(c, x - side * 30, y + 38, 6, SKIN);
    oval(c, x, y + 28, 17, 38, SUIT); line(c, x, y + 2, x, y + 54, '#eac477', 3); disc(c, x, y - 22, 14, SKIN); oval(c, x, y - 26, 15, 13, '#c9564e');
    if (g.phase === 'swim') { const cx = W / 2 + side * W * 0.32, k = Math.max(0, Math.min(1.4, g.strokes ? g.t / g.beat : 1)); c.beginPath(); c.arc(cx, H * 0.45, 22, 0, 7); c.strokeStyle = GOLD; c.lineWidth = 5; c.stroke(); c.beginPath(); c.arc(cx, H * 0.45, 22 + Math.max(0, 1 - k) * 46, 0, 7); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); }
    word(c, '숨', 16, 30, 14, '#fff', 'left'); meter(c, 42, 18, W - 60, 14, g.air / 100, g.air < 35 ? ROSE : '#8fc7a5'); word(c, '거리', 16, 58, 14, '#fff', 'left'); meter(c, 52, 46, W - 70, 14, g.d / g.N, GOLD);
    if (g.air < 35 && g.phase === 'swim') word(c, '숨!', W / 2, H * 0.3, 28, ROSE);
  },
  cook(c, g, W, H, t) {
    c.fillStyle = '#0a101a77'; c.fillRect(0, 0, W, H); const x = W / 2, y = H * 0.6; oval(c, x, y + 12, W * 0.3, 40, '#0007'); oval(c, x, y, W * 0.3, 42, '#2c3138'); oval(c, x, y - 5, W * 0.27, 34, '#454c55'); line(c, x + W * 0.29, y, W * 0.97, y - 16, '#2c3138', 14);
    g.put.forEach((n, i) => word(c, FOODS[n][1], x + Math.cos(i * 2.1) * W * 0.15, y + Math.sin(i * 2.1) * 13 + 4, 26));
    word(c, `${Math.min(DISHES, g.dish + 1)}번째 접시`, 14, 28, 15, '#fff', 'left'); const i = g.showing(); if (i >= 0) { word(c, FOODS[g.list[i]][1], x, H * 0.36, 78); word(c, `${i + 1}. ${FOODS[g.list[i]][0]}`, x, H * 0.36 + 34, 20, GOLD); }
    if (g.phase === 'put') g.list.forEach((n, k) => { const cx = x + (k - (g.list.length - 1) / 2) * Math.min(44, (W - 40) / g.list.length); disc(c, cx, H * 0.26, 16, k < g.put.length ? (g.put[k] === n ? '#5f9c73' : ROSE) : '#ffffff2a'); word(c, String(k + 1), cx, H * 0.26 + 6, 15); });
    if (g.phase === 'heat') { const bw = W - 48, by = H * 0.86; for (let k = 0; k < 5; k++) word(c, '🔥', x + (k - 2) * 28, y + 66 + Math.sin(t / 90 + k) * 4, 22); meter(c, 24, by, bw, 20, g.heat, g.heat > g.target + g.zone ? ROSE : '#e89b57'); c.fillStyle = '#eac477aa'; c.fillRect(24 + bw * (g.target - g.zone), by - 5, bw * g.zone * 2, 30); }
    if (g.phase === 'plate') word(c, `${g.last}점`, x, H * 0.36, 40, GOLD);
  },
  photo(c, g, W, H, t) {
    c.fillStyle = '#0a101a88'; c.fillRect(0, 0, W, H); const s = Math.min(W * 0.4, H * 0.42), x0 = W / 2 - s / 2, y0 = H * 0.5 - s / 2, x = g.x * W, y = g.y * H + (g.phase === 'pass' ? Math.sin(t / 160) * 7 : 0);
    if (g.phase !== 'wait') { c.save(); c.translate(x, y); if (g.dir > 0) c.scale(-1, 1); disc(c, 0, 0, 40, '#fffbe8e6'); c.globalAlpha = g.needFocus ? 0.5 + 0.5 * g.focus : 1; c.font = '58px system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(g.who, 0, 20); c.restore(); }
    c.strokeStyle = g.phase === 'pass' && g.needFocus && g.focus > 0.75 ? '#8fe0a5' : '#fff'; c.lineWidth = 4; const L = 26; for (const [cx, cy, a, b] of [[x0, y0, 1, 1], [x0 + s, y0, -1, 1], [x0, y0 + s, 1, -1], [x0 + s, y0 + s, -1, -1]]) { c.beginPath(); c.moveTo(cx + a * L, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + b * L); c.stroke(); }
    line(c, W / 2 - 8, H / 2, W / 2 + 8, H / 2, '#fff', 2); line(c, W / 2, H / 2 - 8, W / 2, H / 2 + 8, '#fff', 2);
    if (g.phase === 'shot' && g.last > 0 && g.t < 160) { c.fillStyle = `rgba(255,255,255,${0.8 * (1 - g.t / 160)})`; c.fillRect(0, 0, W, H); }
    word(c, `${Math.min(SHOTS, g.n + 1)} / ${SHOTS}장`, 14, 28, 15, '#fff', 'left'); if (g.needFocus) { word(c, '초점', W - 132, 28, 14, '#fff', 'right'); meter(c, W - 124, 16, 108, 14, g.phase === 'pass' ? g.focus : 0, g.focus > 0.75 ? '#8fe0a5' : '#9cc3e8'); }
    if (g.phase === 'shot') word(c, g.last ? `${g.last}점` : '놓쳤다', W / 2, H * 0.86, 28, g.last ? GOLD : ROSE);
  },
  draw(c, g, W, H, t) {
    c.fillStyle = '#0a101a88'; c.fillRect(0, 0, W, H); const s = Math.min(W * 0.8, H * 0.78), u = s / 3, x0 = (W - s) / 2, y0 = (H - s) / 2 + 12; c.fillStyle = '#f3ecdc'; c.fillRect(x0 - 10, y0 - 10, s + 20, s + 20); const now = g.now();
    for (const q of g.cells) { const x = x0 + (q.at % 3) * u, y = y0 + Math.floor(q.at / 3) * u, hue = g.phase === 'paint' ? q.mine : q.hue; c.fillStyle = hue == null ? '#d6cdb8' : COLORS[hue][1]; c.fillRect(x + 5, y + 5, u - 10, u - 10); if (hue != null) word(c, COLORS[hue][0], x + u / 2, y + u / 2 + 6, 15); else word(c, '?', x + u / 2, y + u / 2 + 8, 22); if (g.phase !== 'show' && q.mine != null && q.mine !== q.hue) word(c, '×', x + u - 18, y + 26, 22, '#fff'); if (q === now) { c.strokeStyle = `rgba(20,24,34,${0.55 + 0.45 * Math.sin(t / 140)})`; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, u - 6, u - 6); } }
    word(c, `${Math.min(SHEETS, g.sheet + 1)}번째 그림`, 14, 28, 15, '#fff', 'left'); if (g.phase === 'show') meter(c, W - 124, 16, 108, 12, 1 - g.t / g.show, GOLD);
  },
  fish(c, g, W, H, t) {
    const x = W / 2, y = H * 0.68, top = H * 0.47, sea = c.createLinearGradient(0, top, 0, H); // 배경이 땅이어도 찌는 물 위에 뜬다
    sea.addColorStop(0, '#5f8fa3'); sea.addColorStop(0.35, '#2f6479'); sea.addColorStop(1, '#143447'); c.fillStyle = sea; c.fillRect(0, top, W, H - top); line(c, 0, top, W, top, '#ffffff55', 2);
    for (let i = 0; i < 9; i++) { const wy = top + 14 + i * i * 2.6 + i * 6, wx = ((i * 97 + t / (60 - i * 4)) % (W + 80)) - 60; line(c, wx, wy, wx + 26 + i * 5, wy, '#ffffff2e', 2); }
    if (g.phase === 'fight' || g.phase === 'caught') {
      const k = g.dist / 110, fx = x + Math.sin(t / 260) * (14 + g.surge * 34), fy = H * (0.86 - 0.32 * k);
      line(c, W * 0.9, H, fx, fy, g.tension > 75 ? ROSE : '#ffffffcc', g.hold ? 2 : 1);
      word(c, '낚싯대 쪽', W * 0.84, H - 12, 13); { const z = 1 + (1 - k) * 0.7, face = Math.cos(t / 260) > 0 ? 1 : -1; c.save(); c.translate(fx, fy + 16); c.scale(face * z, z); oval(c, 0, 0, 20, 9, '#0b1c28cc'); c.beginPath(); c.moveTo(-16, 0); c.lineTo(-31, -10); c.lineTo(-31, 10); c.closePath(); c.fillStyle = '#0b1c28cc'; c.fill(); c.restore(); } // 물속의 물고기 그림자
      for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(fx, fy, 12 + i * 10 + g.surge * 12, 4 + i * 3, 0, 0, 7); c.strokeStyle = `rgba(255,255,255,${0.6 - i * 0.17})`; c.lineWidth = 2; c.stroke(); }
      if (g.phase === 'caught') { word(c, '🐟', x, H * 0.45, 54); word(c, g.msg, x, H * 0.57, 20, GOLD); return; }
      word(c, '줄', 16, 30, 14, '#fff', 'left'); meter(c, 42, 18, W - 60, 14, g.tension / 100, g.tension > 75 ? ROSE : g.tension > 50 ? GOLD : '#8fc7a5');
      word(c, '끌어온 만큼', 16, 58, 14, '#fff', 'left'); meter(c, 100, 46, W - 118, 14, 1 - g.dist / 100, '#9cc3e8');
      if (g.tension > 75) word(c, '손 떼기!', x, H * 0.36, 30, ROSE); else if (!g.hold && g.tension <= 45) word(c, '꾹 누르기!', x, H * 0.36, 26, GOLD);
      return;
    }
    const sink = g.dip * 26 + Math.sin(t / 420) * 2; line(c, W * 0.9, H, x, y - 22 + sink, '#ffffff99', 1);
    c.save(); c.beginPath(); c.rect(0, 0, W, y + 4); c.clip(); c.fillStyle = '#d9574f'; c.fillRect(x - 5, y - 26 + sink, 10, 16); c.fillStyle = '#fff'; c.fillRect(x - 5, y - 10 + sink, 10, 14); c.restore();
    c.beginPath(); c.ellipse(x, y + 4, 18 + g.dip * 24, 5 + g.dip * 6, 0, 0, 7); c.strokeStyle = '#ffffffaa'; c.lineWidth = 2; c.stroke();
    if (g.phase === 'bite') word(c, '지금!', x, y - 50, 30, GOLD);
    word(c, `던진 횟수 ${Math.min(g.casts, g.cast + 1)} / ${g.casts}`, 14, 28, 14, '#fff', 'left');
  },
  golf(c, g, W, H) {
    const k = Math.min(W / 100, H / 132), ox = (W - 100 * k) / 2, X = (v) => ox + v * k, Y = (v) => v * k + (H - 132 * k) / 2;
    c.fillStyle = '#2f6b3f'; c.fillRect(0, 0, W, H); for (let i = 0; i < 11; i += 2) { c.fillStyle = '#ffffff0c'; c.fillRect(0, (i * H) / 11, W, H / 11); }
    oval(c, X(g.cup.x), Y(g.cup.y), 17 * k, 12 * k, '#5fae62'); for (const p of g.sands) oval(c, X(p.x), Y(p.y), p.rx * k, p.ry * k, '#e6d3a1'); for (const p of g.ponds) oval(c, X(p.x), Y(p.y), p.rx * k, p.ry * k, '#4b8fc4');
    oval(c, X(g.cup.x), Y(g.cup.y), 1.9 * k, 1.3 * k, INK); line(c, X(g.cup.x), Y(g.cup.y), X(g.cup.x), Y(g.cup.y) - 13 * k, '#fff', 2); c.beginPath(); c.moveTo(X(g.cup.x), Y(g.cup.y) - 13 * k); c.lineTo(X(g.cup.x) + 7 * k, Y(g.cup.y) - 10.5 * k); c.lineTo(X(g.cup.x), Y(g.cup.y) - 8 * k); c.fillStyle = ROSE; c.fill();
    const b = g.ball, bx = X(b.x), by = Y(b.y);
    if (g.phase === 'aim' || g.phase === 'power') { const a = g.aimAt(), L = 24 * k, ex = bx + Math.sin(a) * L, ey = by - Math.cos(a) * L; line(c, bx, by, ex, ey, GOLD, 4); for (const d of [2.6, -2.6]) line(c, ex, ey, ex + Math.sin(a + d) * 11, ey - Math.cos(a + d) * 11, GOLD, 4); }
    if (g.phase !== 'in' && g.phase !== 'end') { oval(c, bx, by + 3, 6, 3, '#0005'); disc(c, bx, by - (g.air ?? 0) * 26, 6 + (g.air ?? 0) * 3, '#fff'); }
    word(c, `${Math.min(HOLES, g.hole + 1)}번 홀 · ${g.shots}타`, 14, 28, 15, '#fff', 'left'); if (g.wind) word(c, `바람 ${g.wind > 0 ? '→' : '←'} ${Math.abs(g.wind)}`, W - 14, 28, 15, '#fff', 'right');
    if (g.phase === 'power') { const w = W - 48, y = H - 34; meter(c, 24, y, w, 16, g.power, '#8fc7a5'); line(c, 24 + w * g.need(), y - 7, 24 + w * g.need(), y + 23, GOLD, 4); }
  },
  tennis(c, g, W, H) {
    const top = H * 0.2, bot = H * 0.8, mid = W / 2, near = W * 0.46, far = W * 0.2; c.fillStyle = '#0d2a22b0'; c.fillRect(0, 0, W, H);
    c.beginPath(); c.moveTo(mid - far, top); c.lineTo(mid + far, top); c.lineTo(mid + near, H); c.lineTo(mid - near, H); c.closePath(); c.fillStyle = '#3f7f8ccc'; c.fill(); c.strokeStyle = '#ffffffcc'; c.lineWidth = 2; c.stroke(); line(c, mid, top, mid, H, '#ffffff66', 2); line(c, mid - far * 1.35, H * 0.34, mid + far * 1.35, H * 0.34, '#fff', 3);
    line(c, mid - near, bot, mid + near, bot, GOLD, 5);
    const back = g.phase === 'back', k = back ? 1 - Math.min(1, g.t / 380) : Math.max(0, g.t / g.time); // 넘긴 공은 되돌아간다
    if (g.t >= 0 && !(back && g.last === 'miss')) { const y = top + (bot - top) * k * (0.55 + 0.45 * k), w = far + (near - far) * k, x = mid + (back ? (g.side ? 1 : -1) * k : g.x()) * w * 0.55; oval(c, x, y + 8 * k, 9 * k + 3, 4 * k + 1, '#0006'); disc(c, x, y - Math.abs(Math.sin(k * Math.PI * 1.5)) * 22, 5 + 10 * k, '#dff25a'); }
    word(c, `${Math.min(BALLS, g.n + 1)} / ${BALLS}`, 14, 28, 15, '#fff', 'left'); word(c, `넘긴 공 ${g.hits}`, W - 14, 28, 15, '#fff', 'right');
    if (back) word(c, g.last === 'best' ? '정확하다!' : g.last === 'good' ? '넘겼다' : '놓쳤다', mid, H * 0.52, 24, g.last === 'miss' ? ROSE : GOLD);
  },
  music(c, g, W, H) {
    const w = W / 3, hit = H * 0.84, COLOR = ['#9cc3e8', GOLD, ROSE]; c.fillStyle = '#0a101ab8'; c.fillRect(0, 0, W, H);
    for (let i = 1; i < 3; i++) line(c, w * i, 0, w * i, H, '#ffffff22', 1); line(c, 0, hit, W, hit, GOLD, 4);
    for (const n of g.notes) { const k = 1 - (n.t - g.t) / g.fall; if (k < 0 || k > 1.25 || (n.state && n.state !== 'miss')) continue; c.globalAlpha = n.state === 'miss' ? 0.25 : 1; c.fillStyle = COLOR[n.lane]; c.beginPath(); c.roundRect?.(w * n.lane + 12, hit * k - 11, w - 24, 22, 11); c.fill(); c.globalAlpha = 1; }
    const l = g.last, age = l ? g.t - l.t : 1e9; if (age < 320) { if (l.state !== 'miss') { c.beginPath(); c.arc(w * (l.lane + 0.5), hit, 16 + age / 8, 0, 7); c.strokeStyle = `rgba(255,255,255,${1 - age / 320})`; c.lineWidth = 4; c.stroke(); } word(c, l.state === 'best' ? '정확!' : l.state === 'good' ? '좋다' : '놓침', w * (l.lane + 0.5), hit - 34, 17, l.state === 'miss' ? ROSE : '#fff'); }
    word(c, `이어서 ${g.run}`, W / 2, 28, 15);
  },
};

// box 안을 게임 화면으로 바꾸고, 끝나면 onDone(결과)을 한 번 부른다. stop()은 결과 없이 멈춘다.
export function playGame(box, spec, bg, onDone) {
  const g = GAMES[spec.id].make({ lv: spec.lv, ease: spec.ease, seed: spec.seed });
  const canvas = h('canvas', { className: 'mg-view', role: 'img', 'aria-label': spec.title }), stage = bgInto(h('div', { className: 'mg-stage' }, canvas), bg), said = h('p', { className: 'mg-said', text: g.msg });
  let over = false, raf = 0, last = 0, clock = 0, seen = { phase: g.phase, n: 0 };
  const press = (i) => { if (over) return; const r = g.press(i); if (spec.id === 'music') { if (r) note(r, g.last?.state === 'best'); } else sfx('tap'); };
  const release = () => { if (!over) g.release(); };
  const keys = KEYS[spec.id];
  const btns = BUTTONS[spec.id].map((t, i) => h('button', { type: 'button', className: 'btn sun mg-btn', text: t, on: { pointerdown: (e) => { e.preventDefault(); press(i); }, contextmenu: (e) => e.preventDefault(), click: (e) => { if (e.detail === 0 && !e.pointerType) { press(i); setTimeout(release, 250); } } } }));
  if (spec.id === 'draw') btns.forEach((b, i) => { const sw = h('i', { className: 'sw', 'aria-hidden': 'true' }); sw.style.background = COLORS[i][1]; b.prepend(sw); });
  const down = (e) => { const i = keys.findIndex((k) => k.includes(e.key)); if (i < 0) return; e.preventDefault(); if (!e.repeat) press(i); };
  const up = (e) => { if (keys.some((k) => k.includes(e.key))) { e.preventDefault(); release(); } };
  // 게임을 하다 창 바깥을 건드려도 닫히지 않게 한다. 닫으려면 '그만하기'를 누른다.
  const wrap = box.closest('.sheet-wrap'), guard = (e) => { if (e.target === wrap) e.stopImmediatePropagation(); };
  const stop = () => { if (over) return; over = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', down, true); document.removeEventListener('keyup', up, true); removeEventListener('pointerup', release); removeEventListener('pointercancel', release); removeEventListener('blur', release); wrap?.removeEventListener('click', guard, true); hush(false); live.now = null; };
  const quit = h('button', { type: 'button', className: 'btn mg-quit', text: '그만하기', on: { click: () => { stop(); wrap?.click(); } } });
  document.addEventListener('keydown', down, true); document.addEventListener('keyup', up, true); addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release); wrap?.addEventListener('click', guard, true);
  // 그림을 바로 눌러도 된다. 누른 자리로 왼쪽·오른쪽을 가른다.
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (btns.length > 3) return; const q = canvas.getBoundingClientRect(); press(Math.min(btns.length - 1, Math.max(0, Math.floor(((e.clientX - q.left) / q.width) * btns.length)))); }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  box.replaceChildren(h('div', { className: 'row between mg-top' }, h('h2', { text: spec.title }), quit), stage, said, h('div', { className: `mg-btns n${btns.length}` }, btns)); hush(true);
  const c = canvas.getContext('2d');
  const draw = () => { const W = canvas.clientWidth, H = canvas.clientHeight, d = Math.min(2, globalThis.devicePixelRatio || 1); if (!W) return; if (canvas.width !== Math.round(W * d) || canvas.height !== Math.round(H * d)) { canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); DRAW[spec.id](c, g, W, H, clock); };
  const frame = (dt) => {
    if (over) return; clock += dt; for (let left = dt; left > 0; left -= 16) g.step(Math.min(16, left));
    if (said.textContent !== g.msg) said.textContent = g.msg; if (g.label && btns[0].textContent !== g.label()) btns[0].textContent = g.label();
    if (g.phase !== seen.phase) { if (['caught', 'in', 'plate', 'look'].includes(g.phase)) sfx('good'); if (['lost', 'gasp', 'tired'].includes(g.phase)) sfx('close'); seen.phase = g.phase; }
    if (g.done) { const r = g.result(); stop(); sfx(r.score >= 40 ? 'good' : 'close'); onDone(r); return; } draw();
  };
  const loop = (now) => { if (over) return; if (!box.isConnected) { stop(); return; } const dt = last ? Math.min(50, now - last) : 16; last = now; frame(dt * live.speed); if (!over) raf = requestAnimationFrame(loop); };
  live.now = { g, frame, press, release, stop }; draw(); raf = requestAnimationFrame(loop); btns[0].focus?.({ preventScroll: true });
  return { stop };
}
