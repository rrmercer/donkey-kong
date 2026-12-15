// All drawing. Reads the simulation state from engine.js and never changes it.
import { W, H, SCALE as S } from './config.js';
import { vrnd, vpick, clamp, lerp, surf, pad, mix } from './util.js';
import { heroBox, hammerBox, zbox, bossBox, itemBox } from './physics.js';
import { THEMES, plat } from './levels.js';
import { A } from './audio.js';
import { game, demo, L, hero, boss, hazards, particles, popups } from './engine.js';

// Off-screen canvases come from here so tests can swap in a fake.
export const gfx = { makeCanvas: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } };
let g = null, MONO = null;
export function R(x, y, w, h, c) { g.fillStyle = MONO || c; g.fillRect(Math.round(x), Math.round(y), w, h); }
// Draw a shape with a 1px dark silhouette around it so sprites read as solid objects.
export function outlined(fn, col = '#0a0912') {
  MONO = col;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.save(); g.translate(dx, dy); fn(); g.restore(); }
  MONO = null; fn();
}
export function circle(cx, cy, r, c) {
  for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); R(cx - w, cy + dy, w * 2 + 1, 1, c); }
}
const FONT = '"Press Start 2P", monospace';
export function txt(s, x, y, c = '#fff', size = 8, align = 'left', shadow = '#000') {
  g.font = size + 'px ' + FONT; g.textAlign = align; g.textBaseline = 'top';
  if (shadow) { g.fillStyle = shadow; g.fillText(s, x + 1, y + 1); }
  g.fillStyle = c; g.fillText(s, x, y);
}
// Background art (sky + girders + ladders) is baked once per level instance.
const bgCache = new WeakMap();
export function levelBG(lv) {
  let c = bgCache.get(lv);
  if (!c) {
    c = buildBG(lv.theme, lv.themeIdx);
    const prev = g; g = c.getContext('2d'); g.setTransform(S, 0, 0, S, 0, 0);
    for (const l of lv.ladders) drawLadder(l, lv.theme);
    for (const p of lv.P) if (p.kind === 'girder') drawGirder(p, lv.theme.beam);
    g = prev; bgCache.set(lv, c);
  }
  return c;
}
// Debug overlay (H key): the exact boxes the collision code uses.
function box(b, col) { g.strokeStyle = col; g.lineWidth = 0.5; g.strokeRect(b.x + 0.25, b.y + 0.25, b.w - 0.5, b.h - 0.5); }
export function drawHitboxes() {
  g.save(); g.setTransform(S, 0, 0, S, 0, 0);
  for (const i of L.items) if (!i.taken) box(itemBox(i), '#7df9ff');
  for (const z of hazards) box(zbox(z), '#ff3b3b');
  if (!boss.cage) box(bossBox(boss), '#ff9f1a');
  if (hero.state !== 'dead') {
    box(heroBox(hero), '#3dff8a');
    if (hero.hammer > 0) box(hammerBox(hero), '#ffe14d');
  }
  g.fillStyle = '#ffffff';
  for (const p of L.P) { const x = clamp(hero.x, p.x1, p.x2); g.fillRect(x - 0.5, surf(p, x) - 0.5, 1, 1); }
  g.restore();
}

const HC = { F: '#f7f5ef', Fd: '#c9c3b6', K: '#16110e', P: '#ff8fa3', R: '#d6283b', Y: '#ffcf26', B: '#3b7be3', Bd: '#25509c', Wd: '#8b5a2b' };
const WALKF = [[-3, 1, 0, 0], [-2, 0, 1, 0], [1, -3, 0, 0], [0, -2, 0, 1]];
// Mac the Westie, drawn facing right with feet at (x,y). ham: 0 none, 1 hammer raised, 2 hammer down.
export function heroShape(x, y, face, pose, ph, ham = 0, hflash = false) {
  const c = HC; g.save(); g.translate(Math.round(x), Math.round(y));
  if (pose === 'lie') { g.translate(0, -3); g.rotate(-Math.PI / 2); pose = 'stand'; }
  if (face < 0) g.scale(-1, 1);
  const wag = (game.frame >> 3) & 1;
  if (pose === 'climb') {
    const a = ph ? 2 : 0, b = ph ? 0 : 2;
    R(-3, -4 - (a >> 1), 2, 3, c.Bd); R(-3, -1 - (a >> 1), 2, 1, c.F);
    R(1, -4 - (b >> 1), 2, 3, c.Bd); R(1, -1 - (b >> 1), 2, 1, c.F);
    R(-3, -8, 6, 4, c.B); R(-2, -8, 1, 2, c.Bd); R(1, -8, 1, 2, c.Bd);
    R(-1 + wag, -9, 2, 3, c.F);                                                    // carrot tail, wagging
    R(-5, -12 + a, 2, 4, c.F); R(-5, -13 + a, 2, 1, c.Fd);
    R(3, -12 + b, 2, 4, c.F); R(3, -13 + b, 2, 1, c.Fd);
    R(-3, -9, 6, 1, c.R);                                                          // collar
    R(-3, -14, 6, 5, c.F); R(-4, -13, 1, 3, c.F); R(3, -13, 1, 3, c.F); R(-3, -10, 6, 1, c.Fd);
    R(-3, -16, 1, 2, c.F); R(-2, -15, 1, 1, c.F); R(2, -16, 1, 2, c.F); R(1, -15, 1, 1, c.F);  // ears
    g.restore(); return;
  }
  R(-5, -7, 2, 1, c.F); R(-6, -10 - wag, 2, 3, c.F); R(-6, -10 - wag, 1, 1, c.Fd);   // upright carrot tail
  if (pose === 'jump') {
    R(-3, -5, 2, 3, c.Bd); R(-4, -3, 3, 1, c.F);
    R(1, -5, 3, 2, c.B); R(3, -6, 2, 2, c.F);
  } else {
    const f = pose === 'walk' ? WALKF[ph & 3] : WALKF[0];
    R(f[0], -4 - f[2], 2, 3, c.Bd); R(f[0], -1 - f[2], 3, 1, c.Fd);
    R(f[1], -4 - f[3], 2, 3, c.B); R(f[1], -1 - f[3], 3, 1, c.F);
  }
  R(-3, -8, 6, 4, c.B); R(-3, -8, 1, 4, c.Bd); R(1, -7, 1, 1, c.Y);                 // overalls
  R(-3, -9, 6, 1, c.R); R(1, -9, 1, 1, c.Y);                                       // red collar + tag
  R(-3, -14, 6, 5, c.F); R(-4, -13, 1, 3, c.F); R(-3, -14, 1, 5, c.Fd);            // round fluffy head
  R(3, -12, 2, 3, c.F); R(5, -12, 1, 1, c.K); R(3, -10, 2, 1, c.Fd);               // muzzle + nose
  R(1, -12, 1, 1, c.K); R(0, -13, 2, 1, '#ffffff');                                // eye + bushy brow
  if (pose === 'jump' || ham) R(4, -9, 1, 1, c.P);                                 // tongue out when excited
  R(-3, -16, 1, 2, c.F); R(-2, -15, 1, 1, c.F); R(0, -16, 1, 2, c.F); R(1, -15, 1, 1, c.F); R(0, -15, 1, 1, c.P);  // pricked ears
  const hc = hflash ? '#ff5a5a' : '#cfd6e0';
  if (ham === 1) { R(0, -12, 2, 3, c.F); R(0, -13, 2, 1, c.Fd); R(0, -21, 1, 8, c.Wd); R(-3, -24, 7, 3, hc); R(-3, -24, 7, 1, '#fff'); }
  else if (ham === 2) { R(2, -8, 3, 2, c.F); R(4, -8, 7, 1, c.Wd); R(10, -12, 3, 7, hc); R(10, -12, 1, 7, '#fff'); }
  else if (pose === 'jump') { R(1, -12, 2, 3, c.F); R(1, -13, 2, 1, c.Fd); }
  else { const sw = pose === 'walk' ? [-1, 0, 1, 0][ph & 3] : 0; R(-1 + sw, -8, 2, 3, c.F); R(-1 + sw, -5, 2, 1, c.Fd); }
  g.restore();
}

const BP = { M: '#a5adbf', D: '#68718a', K: '#2a2f3d', L: '#e3e8f2' };
const ARMS = {
  down: [[16, -36, 7, 10, 'M'], [17, -27, 8, 9, 'D'], [16, -19, 3, 4, 'K'], [22, -19, 3, 4, 'K']],
  up: [[16, -46, 6, 12, 'M'], [10, -53, 8, 8, 'D'], [6, -56, 3, 4, 'K']],
  out: [[16, -36, 11, 7, 'M'], [26, -38, 8, 9, 'D'], [34, -40, 2, 4, 'K'], [34, -32, 2, 4, 'K']],
  flex: [[16, -38, 9, 7, 'M'], [20, -50, 8, 13, 'D'], [19, -53, 3, 4, 'K'], [25, -53, 3, 4, 'K']],
  reach: [[16, -35, 8, 7, 'M'], [22, -31, 7, 11, 'D'], [22, -21, 3, 4, 'K'], [26, -21, 3, 4, 'K']],
};
export function bossArm(side, pose) { for (const [x, y, w, h, c] of ARMS[pose]) R(side > 0 ? x : -x - w, y, w, h, BP[c]); }
// KRANK, the junkyard robot: ~34px wide, 53px tall, feet at (x,y).
export function bossShape(x, y, face, pose, t, o = {}) {
  const p = BP; g.save(); g.translate(Math.round(x), Math.round(y)); if (face < 0) g.scale(-1, 1);
  const bob = (pose === 'idle' || pose === 'flex') ? ((t >> 4) & 1) : 0;
  R(-14, -13, 9, 11, p.D); R(5, -13, 9, 11, p.D); R(-14, -13, 2, 11, p.M); R(5, -13, 2, 11, p.M);
  R(-17, -3, 14, 3, p.K); R(3, -3, 14, 3, p.K); R(-17, -3, 14, 1, p.D); R(3, -3, 14, 1, p.D);
  g.translate(0, bob);
  let aL = 'down', aR = 'down';
  if (pose === 'flex') { if ((t >> 3) & 1) aL = 'flex'; else aR = 'flex'; }
  else if (pose === 'grab') aL = 'reach';
  else if (pose === 'hold') { aL = 'up'; aR = 'up'; }
  else if (pose === 'throw') aR = 'out';
  R(-17, -36, 34, 23, p.M); R(-17, -36, 34, 1, p.L); R(-17, -36, 1, 23, p.L); R(16, -36, 1, 23, p.D); R(-17, -14, 34, 1, p.K);
  R(-11, -32, 22, 11, p.D); R(-11, -32, 22, 1, p.K);
  for (let i = 0; i < 3; i++) R(-8 + i * 6, -29, 4, 3, i === ((t >> 3) % 3) ? '#7dffb2' : '#1f5e3b');
  R(-8, -25, 16, 1, p.K); R(-8, -23, 16, 1, p.K);
  for (let i = 0; i < 8; i++) R(-16 + i * 4, -18, 2, 2, '#f2c230');
  for (const [a, b] of [[-15, -34], [14, -34], [-15, -16], [14, -16]]) R(a, b, 1, 1, p.K);
  R(-11, -47, 22, 11, p.M); R(-11, -47, 22, 1, p.L); R(10, -47, 1, 11, p.D);
  R(-9, -44, 18, 4, '#0b0b12');
  if (o.dizzy) {
    for (const ex of [-6, 4]) { R(ex, -44, 1, 1, '#fff'); R(ex + 2, -44, 1, 1, '#fff'); R(ex + 1, -43, 1, 1, '#fff'); R(ex, -42, 1, 1, '#fff'); R(ex + 2, -42, 1, 1, '#fff'); }
  } else {
    const ec = o.angry ? '#ffe14d' : '#ff3d2e';
    if ((t % 150) < 6) { R(-7, -42, 4, 1, ec); R(3, -42, 4, 1, ec); } else { R(-7, -43, 4, 2, ec); R(3, -43, 4, 2, ec); }
  }
  R(-8, -38, 16, 2, p.D); for (let k = 0; k < 5; k++) R(-7 + k * 3, -38, 2, 1, p.L);
  R(-1, -51, 2, 4, p.D); R(-2, -53, 4, 2, ((t >> 4) & 1) ? '#ff4d6d' : '#5a1a28');
  bossArm(-1, aL); bossArm(1, aR);
  if (o.carry) {
    const [cx, cy] = pose === 'hold' ? [0, -53] : [-26, -17];
    drawCarried(o.carry, cx, cy, t);
  }
  g.restore();
}
export function drawCarried(kind, x, y, t) {
  if (kind === 'barrel') drawDrumFront(x, y, DRUM, 0);
  else if (kind === 'wild') drawDrumFront(x, y, TOX, 0);
  else if (kind === 'crate') drawCrate(x, y);
  else if (kind === 'spring') drawSpring(x, y, 0);
  else if (kind === 'cage') drawCage(x, y, t, false);
}

const DRUM = { main: '#e8612c', dk: '#7a2a10', hi: '#ffb08a' };
const TOX = { main: '#35d07f', dk: '#146b3a', hi: '#b6ffd6' };
export function drawDrumSide(x, y, rot, pal) {
  R(x - 3, y - 10, 6, 1, pal.dk); R(x - 4, y - 9, 8, 1, pal.main); R(x - 5, y - 8, 10, 6, pal.main);
  R(x - 4, y - 2, 8, 1, pal.main); R(x - 3, y - 1, 6, 1, pal.dk);
  R(x - 5, y - 8, 1, 6, pal.dk); R(x + 4, y - 8, 1, 6, pal.dk); R(x - 4, y - 9, 1, 1, pal.dk); R(x + 3, y - 9, 1, 1, pal.dk);
  R(x - 4, y - 2, 1, 1, pal.dk); R(x + 3, y - 2, 1, 1, pal.dk);
  for (let k = 0; k < 3; k++) { const a = rot + k * 2.094; R(x - 1 + Math.round(Math.cos(a) * 3), y - 6 + Math.round(Math.sin(a) * 3), 2, 2, pal.dk); }
  R(x - 1, y - 6, 2, 2, pal.hi);
}
export function drawDrumFront(x, y, pal, ph) {
  R(x - 5, y - 9, 10, 9, pal.main); R(x - 5, y - 9, 10, 1, pal.hi); R(x - 5, y - 1, 10, 1, pal.dk);
  R(x - 5, y - 6 - ph, 10, 1, pal.dk); R(x - 5, y - 3 + ph, 10, 1, pal.dk); R(x - 3, y - 8, 1, 6, pal.hi);
}
export function drawCrate(x, y) {
  const d = '#6b4419';
  R(x - 4, y - 9, 9, 9, '#c8893f'); R(x - 4, y - 9, 9, 1, '#e8b070');
  R(x - 4, y - 1, 9, 1, d); R(x - 4, y - 9, 1, 9, d); R(x + 4, y - 9, 1, 9, d);
  for (let i = 0; i < 7; i++) { R(x - 3 + i, y - 8 + i, 1, 1, d); R(x + 3 - i, y - 8 + i, 1, 1, d); }
}
export function drawSpring(x, y, sq) {
  const h = sq > 0 ? 5 : 9;
  R(x - 5, y - 1, 10, 1, '#7f8c8d');
  for (let i = 0; i < h - 2; i++) R(x - 4 + (i & 1), y - 2 - i, 8, 1, (i & 1) ? '#e74c3c' : '#ff8a65');
  R(x - 5, y - h, 10, 1, '#dfe6e9');
}
export function drawFire(z, T) {
  const blue = hero && hero.hammer > 0;
  const c1 = blue ? '#3d7bff' : '#ff6a00', c2 = blue ? '#9fd0ff' : '#ffd000', c3 = blue ? '#1d3fb0' : '#ff2d00';
  const ph = T + z.t, fl = (ph >> 2) & 1, x = Math.round(z.x), y = Math.round(z.y) + ((ph >> 3) & 1);
  R(x - 4, y - 6, 8, 6, c1); R(x - 3, y - 7, 6, 1, c1); R(x - 2, y - 4, 4, 3, c2);
  R(x - 3 + fl, y - 9, 2, 2, c3); R(x + 1 - fl, y - 10, 2, 3, c1); R(x - 1, y - 8, 2, 1, c2);
  const d = z.dir > 0 ? 1 : 0;
  R(x - 2, y - 5, 2, 2, '#fff'); R(x + 1, y - 5, 2, 2, '#fff'); R(x - 2 + d, y - 4, 1, 1, '#111'); R(x + 1 + d, y - 4, 1, 1, '#111');
}
export function drawBird(x, y, t, f = 1, fly = false) {
  g.save(); g.translate(Math.round(x), Math.round(y)); if (f < 0) g.scale(-1, 1);
  const fl = (t >> (fly ? 2 : 4)) & 1;
  R(-3, -6, 6, 4, '#5fd3ff'); R(-1, -9, 4, 3, '#5fd3ff'); R(-2, -5, 4, 2, '#d9f6ff');
  R(3, -8, 2, 1, '#ff9f1a'); R(1, -8, 1, 1, '#102030'); R(-5, -5, 2, 1, '#2b8fd6');
  if (fl) R(-2, -9, 3, 2, '#2b8fd6'); else R(-2, -4, 3, 2, '#2b8fd6');
  if (!fly) { R(-1, -2, 1, 2, '#ff9f1a'); R(1, -2, 1, 2, '#ff9f1a'); }
  g.restore();
}
export function drawCage(x, y, t, empty) {
  const c = '#e8b830', d = '#8f6a10';
  if (!empty) drawBird(x, y - 3, t, 1);
  R(x - 9, y - 2, 18, 2, d); R(x - 8, y - 19, 16, 2, c); R(x - 6, y - 20, 12, 1, c); R(x, y - 23, 1, 3, d);
  for (const bx of [-8, -5, -2, 1, 4, 7]) if (!(empty && (bx === 1 || bx === 4))) R(x + bx, y - 17, 1, 15, c);
}
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
export function drawHeart(x, y, col, half = 0) {
  HEART.forEach((row, j) => {
    for (let i = 0; i < 7; i++) if (row[i] === 'X' && (half === 0 || (half < 0 ? i <= 3 : i >= 3))) R(x - 3 + i, y + j, 1, 1, col);
  });
}

// ---- level furniture ----
export function drawGirder(p, c) {
  for (let x = p.x1; x < p.x2; x += 4) {
    const w = Math.min(4, p.x2 - x), y = Math.round(surf(p, x + w / 2)), k = ((x - p.x1) >> 2) & 1;
    R(x, y, w, 1, c.hi); R(x, y + 1, w, 1, c.main); R(x, y + 2, w, 2, c.dk); R(x, y + 4, w, 2, c.main);
    R(x + (k ? 0 : 2), y + 2, Math.min(2, w), 1, c.main); R(x + (k ? 2 : 0), y + 3, Math.min(2, w), 1, c.main);
  }
}
export function drawLadder(l, th) {
  const c = th.ladder, top = Math.round(l.top) + 6, bot = Math.round(l.bot);
  const seg = (y1, y2) => {
    if (y2 <= y1) return;
    R(l.x - 4, y1, 1, y2 - y1, c); R(l.x + 3, y1, 1, y2 - y1, c);
    for (let y = y2 - 3; y >= y1; y -= 4) R(l.x - 4, y, 8, 1, c);
  };
  if (!l.broken) seg(top, bot); else { seg(Math.round(l.brokenTop) - 2, bot); seg(top, top + 5); }
}
export function drawBelt(p) {
  const y = Math.round(p.y1), len = p.x2 - p.x1, d = Math.sign(p.conv), T = game.frame;
  R(p.x1, y, len, 6, '#2a2630'); R(p.x1, y, len, 1, '#8a8296'); R(p.x1, y + 5, len, 1, '#151219');
  const warn = p.flip && game.state === 'play' && (game.t % 360) > 300 && ((T >> 3) & 1);
  const col = warn ? '#ff3b3b' : '#f39c12';
  const off = Math.floor(T * Math.abs(p.conv)) % len;
  for (let i = 0; i < len; i += 8) {
    const cx = p.x1 + (d > 0 ? (i + off) % len : (i - off + len * 4) % len);
    if (cx > p.x2 - 3) continue;
    if (d > 0) { R(cx, y + 2, 1, 1, col); R(cx + 1, y + 3, 1, 1, col); R(cx, y + 4, 1, 1, col); }
    else { R(cx + 1, y + 2, 1, 1, col); R(cx, y + 3, 1, 1, col); R(cx + 1, y + 4, 1, 1, col); }
  }
  for (const rx of [p.x1 - 2, p.x2 - 2]) {
    R(rx, y, 4, 6, '#5a5566'); const a = T * 0.2 * d;
    R(rx + 1 + Math.round(Math.cos(a)), y + 2 + Math.round(Math.sin(a)), 2, 2, '#c9c2d6');
  }
}
export function drawColumn(c) {
  const len = c.x2 - c.x1, T = game.frame;
  R(c.x1 - 2, c.minY - 2, 1, H, '#2f4d57'); R(c.x2 + 1, c.minY - 2, 1, H, '#2f4d57');
  R(c.x1 - 4, c.minY - 12, len + 8, 10, '#2e3640'); R(c.x1 - 4, c.minY - 12, len + 8, 1, '#5c6b7a');
  for (let i = 0; i < len + 8; i += 4) R(c.x1 - 4 + i, c.minY - 4, 2, 2, ((i >> 2) & 1) ? '#111' : '#f1c40f');
  const cx = c.x1 + len / 2, cy = c.minY - 8, a = -T * 0.06 * c.dir;
  for (let k = 0; k < 6; k++) { const an = a + k * Math.PI / 3; R(cx + Math.cos(an) * 3 - 1, cy + Math.sin(an) * 3 - 1, 2, 2, '#9aa8b4'); }
  R(cx - 1, cy - 1, 2, 2, '#e0e8f0');
  const ay = c.minY + ((T >> 1) % 16) * (c.dir > 0 ? 1 : -1) + (c.dir > 0 ? 4 : 140);
  R(cx - 1, ay, 2, 1, 'rgba(120,255,240,0.35)');
}
export function drawLift(p) {
  const y = Math.round(p.y1), len = p.x2 - p.x1; if (y > H || y < p.col.minY - 2) return;
  R(p.x1 + (len >> 1), p.col.minY - 2, 1, y - p.col.minY + 2, 'rgba(190,200,210,0.35)');
  R(p.x1, y, len, 4, '#e8b923'); R(p.x1, y, len, 1, '#fff1a0'); R(p.x1, y + 4, len, 1, '#6b5200');
  for (let i = 2; i < len - 2; i += 6) R(p.x1 + i, y + 1, 3, 2, '#3a2e00');
}
export function drawFurnace(f, T) {
  const x = f.x, y = Math.round(f.y);
  R(x - 9, y - 16, 18, 16, '#5a3a2e');
  for (const ry of [-12, -8, -4]) R(x - 9, y + ry, 18, 1, '#3b241b');
  for (const [rx, ry] of [[-5, -16], [3, -16], [-1, -12], [-7, -8], [5, -8], [-3, -4], [3, -4]]) R(x + rx, y + ry, 1, 4, '#3b241b');
  R(x - 10, y - 18, 20, 2, '#7a5040'); R(x - 10, y - 18, 20, 1, '#a0705a');
  R(x - 6, y - 11, 12, 8, '#140806');
  const fl = (T >> 2) & 3;
  R(x - 5, y - 5 - (fl & 1), 10, 2, '#ff5a1f'); R(x - 3, y - 7 - (fl >> 1), 6, 2, '#ffb21f'); R(x - 1, y - 8, 2, 1, '#fff1a0');
  if (f.flare > 0) {
    const hgt = f.flare / 3;
    for (let k = 0; k < 4; k++) R(x - 7 + k * 4, y - 18 - vrnd(hgt), 3, 2 + vrnd(hgt) | 0, vpick(['#ff5a1f', '#ffb21f', '#ffe066']));
  }
}
export function drawItem(i, T) {
  const x = i.x, y = Math.round(i.y);
  if (i.type === 'hammer') {
    R(x, y - 24, 1, 7, HC.Wd); R(x - 3, y - 27, 7, 3, '#c9d1dc'); R(x - 3, y - 27, 7, 1, '#fff');
    const gl = T % 90; if (gl < 7) R(x - 3 + gl, y - 28, 1, 1, '#fff');
  } else if (i.type === 'gem') {
    const b = (T >> 4) & 1, c1 = ['#7df9ff', '#c9a2ff', '#ffe14d'][(T >> 5) % 3];
    R(x - 1, y - 11 - b, 2, 1, '#fff'); R(x - 3, y - 10 - b, 6, 2, c1); R(x - 2, y - 8 - b, 4, 1, c1); R(x - 1, y - 7 - b, 2, 1, c1);
    R(x - 2, y - 10 - b, 1, 1, '#fff');
  } else if (i.type === 'cell') {
    const glow = (T >> 3) & 3;
    if (glow === 0) { R(x - 5, y - 12, 1, 1, '#7dffb2'); R(x + 4, y - 4, 1, 1, '#7dffb2'); }
    if (glow === 2) { R(x + 4, y - 11, 1, 1, '#7dffb2'); R(x - 5, y - 3, 1, 1, '#7dffb2'); }
    R(x - 1, y - 12, 2, 1, '#cfd6e0'); R(x - 3, y - 11, 6, 11, '#1e1e28');
    const lvl = 2 + ((T >> 3) % 7);
    R(x - 2, y - 1 - lvl, 4, lvl, '#3dff8a'); R(x - 2, y - 1 - lvl, 1, lvl, '#b6ffd6');
  }
}
export function drawPile() {
  if (!L.pile) return;
  const b = L.boss, x0 = b.x - 29, x1 = b.x - 18, y0 = surf(b.plat, x0), y1 = surf(b.plat, x1), mx = (x0 + x1) / 2;
  outlined(() => {
    if (L.pile === 'drums') { drawDrumFront(x0, y0, DRUM, 0); drawDrumFront(x1, y1, DRUM, 0); drawDrumFront(mx, Math.min(y0, y1) - 9, DRUM, 0); }
    else if (L.pile === 'crates') { drawCrate(x0, y0); drawCrate(x1, y1); drawCrate(mx, Math.min(y0, y1) - 9); }
    else { drawSpring(x0, y0, 0); drawSpring(x1, y1, 0); drawSpring(mx, Math.min(y0, y1) - 9, 0); }
  });
}
export function drawHazard(z, T) {
  switch (z.type) {
    case 'barrel':
      if (z.state === 'ladder') drawDrumFront(z.x, z.y, DRUM, (T >> 3) & 1);
      else drawDrumSide(z.x, z.y - (z.bounce > 0 ? Math.round(Math.sin((4 - z.bounce) / 4 * Math.PI) * 3) : 0), z.rot, DRUM);
      break;
    case 'wild': drawDrumFront(z.x, z.y, TOX, (T >> 2) & 1); break;
    case 'crate': drawCrate(z.x, z.y); break;
    case 'spring': drawSpring(z.x, z.y, z.squash); break;
    case 'fire': drawFire(z, T); break;
  }
}

// ==================================================================
// DRAWING — scenes
// ==================================================================
export function buildBG(th, ti) {
  const c = gfx.makeCanvas(W * S, H * S);
  const prev = g; g = c.getContext('2d'); g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
  let seed = ti * 7919 + 17; const sr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [a, b, cc] = th.sky;
  for (let y = 0; y < H; y += 4) { const k = y / H; R(0, y, W, 4, k < 0.55 ? mix(a, b, k / 0.55) : mix(b, cc, (k - 0.55) / 0.45)); }
  for (let i = 0; i < 70; i++) R(sr() * W | 0, sr() * H * 0.75 | 0, 1, 1, `rgba(255,255,255,${0.12 + sr() * 0.3})`);
  if (ti === 0) {
    circle(186, 52, 11, '#f6eed2'); R(181, 47, 3, 2, '#ddd2b0'); R(189, 55, 3, 3, '#ddd2b0'); R(183, 58, 2, 1, '#ddd2b0');
    let x = -4; while (x < W) { const w = 8 + (sr() * 14 | 0), h = 50 + (sr() * 80 | 0); R(x, H - h, w, h, '#17143a'); x += w; }
    x = -2; while (x < W) {
      const w = 12 + (sr() * 16 | 0), h = 24 + (sr() * 60 | 0); R(x, H - h, w, h, th.city);
      for (let wy = H - h + 4; wy < H - 3; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (sr() < 0.22) R(wx, wy, 2, 2, th.winA);
      x += w + 1;
    }
    R(200, 40, 3, 216, '#1b1840'); R(150, 40, 70, 2, '#1b1840'); R(158, 42, 1, 26, '#1b1840');
    for (let i = 0; i < 14; i++) R(201, 44 + i * 15, 1, 8, '#2a2660');
  } else if (ti === 1) {
    const gear = (cx, cy, r, col) => {
      for (let k = 0; k < 10; k++) { const an = k / 10 * Math.PI * 2; R(cx + Math.cos(an) * (r + 1) - 2, cy + Math.sin(an) * (r + 1) - 2, 4, 4, col); }
      circle(cx, cy, r, col); circle(cx, cy, Math.max(2, r * 0.3 | 0), '#3d1a10');
    };
    gear(40, 60, 22, '#2a110b'); gear(186, 110, 30, '#2a110b'); gear(120, 30, 12, '#301510'); gear(70, 190, 16, '#2a110b');
    R(0, 100, W, 5, '#2c1410'); R(0, 101, W, 1, '#4a2418'); R(150, 0, 6, H, '#2c1410'); R(151, 0, 1, H, '#4a2418');
    for (let i = 0; i < 10; i++) R(0, H - 50 + i * 5, W, 5, `rgba(255,110,30,${0.025 * i})`);
  } else if (ti === 2) {
    for (let x = 0; x < W; x += 28) { R(x, 0, 2, H, '#04242a'); for (let y = 6; y < H; y += 12) R(x + 4, y, 1, 1, '#0f5560'); }
    for (let i = 0; i < 9; i++) { const lx = sr() * W | 0, ly = sr() * H | 0; R(lx, ly, 2, 2, '#6ff0ff'); R(lx - 1, ly - 1, 4, 4, 'rgba(110,240,255,0.12)'); }
  } else {
    for (let i = 0; i < 16; i++) circle(sr() * W | 0, 10 + sr() * 40 | 0, 8 + sr() * 12 | 0, i % 2 ? '#1e1236' : '#2a1846');
    R(96, 120, 32, 136, '#150a28'); R(104, 90, 16, 30, '#150a28'); R(111, 60, 2, 30, '#150a28');
    for (let y = 130; y < H; y += 8) R(100 + (sr() * 24 | 0), y, 2, 2, th.winA);
  }
  g = prev; return c;
}
let scan = null, titleBG = null;
export function buildScan() {
  scan = gfx.makeCanvas(W * S, H * S);
  const s = scan.getContext('2d'); s.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 2; y < H * S; y += S) s.fillRect(0, y, W * S, 1);
}

export function drawWorld() {
  const th = L.theme, T = game.frame;
  g.drawImage(levelBG(L), 0, 0, W, H);
  for (const s of L.stars) if (((T + s.p) >> 4) % 6) R(s.x, s.y, 1, 1, s.c);
  if (th.rain) {
    g.fillStyle = 'rgba(170,180,255,0.3)';
    for (let i = 0; i < 40; i++) g.fillRect(((i * 53 + T * 1.5) % W) | 0, ((i * 97 + T * 4) % H) | 0, 1, 3);
  }
  for (const c of L.cols) drawColumn(c);
  for (const p of L.P) { if (p.kind === 'belt') drawBelt(p); else if (p.kind === 'lift') drawLift(p); }
  if (L.furnace) drawFurnace(L.furnace, T);
  for (const i of L.items) if (!i.taken) drawItem(i, T);
  drawPile();
  drawCageScene(T);
  drawBossScene(T);
  for (const z of hazards) outlined(() => drawHazard(z, T));
  drawHeroScene(T);
  for (const p of particles) {
    if (p.ring) { const r = (p.max - p.life) * 1.3; for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4; R(p.x + Math.cos(an) * r - 1, p.y + Math.sin(an) * r - 1, 2, 2, p.col); } }
    else if (p.heart) drawHeart(p.x, p.y, p.col);
    else if (p.life > 6 || (T & 1)) R(p.x, p.y, p.s, p.s, p.col);
  }
  for (const p of popups) txt(p.text, p.x, p.y, p.col, 6, 'center');
  if (th.rain && (T % 377) < 4) { g.fillStyle = 'rgba(220,200,255,0.25)'; g.fillRect(0, 0, W, H); }
}
export function drawCageScene(T) {
  if (boss.cage) return;
  const c = L.cage;
  if (c.hang) R(c.x, 24, 1, c.y - 23 - 24, '#8a8a9a');
  const empty = game.state === 'win' && game.birdT > 0;
  drawCage(c.x, c.y, T, empty);
  if (game.bird) drawBird(game.bird.x, game.bird.y, T, game.bird.k < 1 ? Math.sign(hero.x - c.x) || 1 : -hero.face, game.bird.k < 1);
  if (game.state === 'play' && (T % 240) < 70) {
    const right = c.x > 160, bx = right ? c.x - 42 : c.x + 9, by = c.y - 36;
    R(bx, by, 34, 11, '#fff'); R(bx + (right ? 30 : 2), by + 11, 3, 3, '#fff');
    txt('HELP!', bx + 17, by + 3, '#e0245e', 6, 'center', null);
  }
  if (game.state === 'clear') {
    const t = game.stateT, mx = (hero.x + c.x) / 2, my = Math.min(hero.y, c.y) - 30;
    if (t < 140) { if ((t >> 3) % 4) drawHeart(mx, my - ((t >> 4) & 1), '#ff4d6d'); }
    else if (t < 200) { const s = (t - 140) / 6; drawHeart(mx - s, my + s * 0.8, '#ff4d6d', -1); drawHeart(mx + s, my + s * 0.8, '#ff4d6d', 1); }
  }
}
export function drawBossScene(T) {
  const b = boss;
  if (game.state === 'win' && game.stateT < 100 && (game.stateT % 8) < 4) {
    g.strokeStyle = vpick(['#fff', '#7df9ff', '#ffe14d']); g.lineWidth = 1;
    for (const i of L.items) {
      if (i.type !== 'cell') continue;
      g.beginPath(); let x = i.x, y = i.y - 6; g.moveTo(x, y);
      for (let k = 1; k <= 6; k++) { x = lerp(i.x, b.x, k / 6) + (k < 6 ? vrnd(-6, 6) : 0); y = lerp(i.y - 6, b.y - 30, k / 6) + (k < 6 ? vrnd(-6, 6) : 0); g.lineTo(x, y); }
      g.stroke();
    }
  }
  const carry = b.cage ? 'cage' : ((b.act === 'grab' || b.act === 'hold') ? b.carry : null);
  outlined(() => bossShape(b.x + (b.jx || 0), b.y + (b.dropY || 0), b.face, b.pose, b.t, { carry, angry: b.act !== 'idle' || game.state === 'clear', dizzy: b.dizzy }));
  if (b.dizzy) {
    for (let k = 0; k < 3; k++) {
      const an = T / 10 + k * 2.094, sx = b.x + Math.cos(an) * 14, sy = b.y - 56 + Math.sin(an) * 3;
      R(sx - 1, sy, 3, 1, '#ffe14d'); R(sx, sy - 1, 1, 3, '#ffe14d');
    }
  }
}
export function drawHeroScene(T) {
  const h = hero;
  if (game.state === 'dying') {
    const t = game.stateT;
    if (t < 40) outlined(() => heroShape(h.x, h.y, h.face, 'stand', 0));
    else if (t < 110) { const f = (t >> 2) & 3; outlined(() => heroShape(h.x, h.y, f === 2 ? -1 : 1, (f & 1) ? 'climb' : 'stand', 0)); }
    else {
      outlined(() => heroShape(h.x, h.y, 1, 'lie', 0));
      const hx = h.x - 15, hy = h.y - 12;
      R(hx - 3, hy, 7, 1, '#ffe14d'); R(hx - 4, hy + 1, 1, 1, '#ffe14d'); R(hx + 4, hy + 1, 1, 1, '#ffe14d'); R(hx - 3, hy + 2, 7, 1, '#ffe14d');
      for (let k = 0; k < 3; k++) { const an = T / 8 + k * 2.094; R(hx + Math.cos(an) * 8, hy - 3 + Math.sin(an) * 2, 1, 1, '#fff'); }
    }
    return;
  }
  let pose = 'stand', ph = 0, ham = 0, yo = 0;
  if (h.state === 'climb') { pose = 'climb'; ph = (h.climbT >> 3) & 1; }
  else if (h.state === 'air') pose = 'jump';
  else if (h.walkT > 0) { pose = 'walk'; ph = (h.walkT >> 3) & 3; }
  if (h.hammer > 0 && h.state !== 'climb') { ham = ((h.hammer >> 3) & 1) ? 2 : 1; if (pose === 'jump') pose = 'stand'; }
  if (game.state === 'clear' && game.stateT < 90) { pose = 'jump'; yo = -Math.round(Math.abs(Math.sin(game.stateT / 6)) * 4); }
  if (game.state === 'win' && game.bird && game.bird.k >= 1) { pose = 'jump'; yo = -Math.round(Math.abs(Math.sin(game.stateT / 6)) * 3); }
  outlined(() => heroShape(h.x, h.y + yo, h.face, pose, ph, ham, h.hammer > 0 && h.hammer < 150 && ((h.hammer >> 2) & 1)));
}
export function lifeIcon(x, y) {
  R(x, y, 1, 2, HC.F); R(x + 3, y, 1, 2, HC.F); R(x, y + 2, 5, 4, HC.F); R(x + 5, y + 3, 2, 2, HC.F);
  R(x + 6, y + 3, 1, 1, HC.K); R(x + 3, y + 3, 1, 1, HC.K); R(x, y + 6, 5, 1, HC.R);
}
export function drawHUD() {
  txt('1UP', 4, 3, '#ff5a5a', 7); txt(pad(game.score, 6), 4, 12, '#fff', 8);
  for (let i = 0; i < Math.min(game.lives - 1, 4); i++) lifeIcon(56 + i * 9, 12);
  txt('HIGH', 112, 3, '#ff5a5a', 7, 'center'); txt(pad(Math.max(game.hi, game.score), 6), 112, 12, '#fff', 8, 'center');
  const c = L ? L.theme.accent : '#2fb8c6';
  R(171, 1, 51, 22, c); R(172, 2, 49, 20, '#05040c');
  txt('BONUS', 196, 4, c, 6, 'center', null);
  const low = game.bonus <= 1000 && ((game.frame >> 4) & 1);
  txt(pad(game.bonus, 4), 196, 12, low ? '#ff4040' : '#fff', 8, 'center', null);
  txt(`R${game.round}-${game.levelIdx + 1}`, 221, 25, '#9a96b8', 5, 'right');
  if (A.muted) txt('MUTE', 221, 32, '#ff8a8a', 5, 'right');
}
export function band(y, h) {
  g.fillStyle = 'rgba(5,4,15,0.82)'; g.fillRect(0, y, W, h);
  const c = L ? L.theme.accent : '#2fb8c6'; R(0, y, W, 1, c); R(0, y + h - 1, W, 1, c);
}
export function drawOverlay() {
  const t = game.stateT, blink = (game.frame >> 4) & 1;
  if (game.state === 'intro') {
    band(150, 52);
    txt(`STAGE ${game.levelIdx + 1}`, 112, 157, '#ffe14d', 8, 'center');
    txt(L.name, 112, 170, '#fff', 8, 'center');
    txt(`ROUND ${game.round}` + (L.type === 'cells' ? '  GRAB 6 CELLS!' : '  REACH HARLEY!'), 112, 184, '#9a96b8', 5, 'center');
    if (blink && t > 60) txt('GET READY!', 112, 192, '#7dffb2', 5, 'center', null);
  } else if (game.state === 'play' && game.paused) {
    band(110, 30); txt('PAUSED', 112, 117, '#ffe14d', 8, 'center'); txt('P / ENTER TO RESUME', 112, 130, '#9a96b8', 5, 'center');
  } else if (game.state === 'clear' && t > 160) {
    band(150, 34); txt('STAGE CLEAR!', 112, 156, '#7dffb2', 8, 'center'); txt(`BONUS ${game.bonus}`, 112, 170, '#fff', 6, 'center');
  } else if (game.state === 'win' && game.birdT && t > game.birdT + 60) {
    band(150, 44); txt('TOWER CLEARED!', 112, 156, '#ffe14d', 8, 'center');
    txt('HARLEY IS SAFE!', 112, 169, '#7df9ff', 6, 'center'); txt(`BONUS ${game.bonus}`, 112, 181, '#fff', 6, 'center');
  } else if (game.state === 'gameover') {
    band(110, 40); txt('GAME OVER', 112, 117, '#ff4d6d', 8, 'center');
    txt(`SCORE ${pad(game.score, 6)}`, 112, 131, '#fff', 6, 'center');
    if (blink && t > 60) txt('PRESS ENTER', 112, 141, '#9a96b8', 5, 'center', null);
  }
}
export function drawTitle() {
  const T = game.frame;
  if (!titleBG) titleBG = buildBG(THEMES[0], 0);
  g.drawImage(titleBG, 0, 0, W, H);
  const cols = ['#ffcf26', '#ff7a2a', '#ff4d6d', '#7dffb2', '#4dd2ff'];
  ['SAVE', 'HARLEY'].forEach((word, row) => {
    const x0 = 112 - (word.length * 27 - 3) / 2;
    for (let i = 0; i < word.length; i++) {
      const x = x0 + i * 27, y = 30 + row * 30 + Math.round(Math.sin(T / 10 + i * 0.8 + row) * 2);
      txt(word[i], x + 2, y + 2, '#000', 24, 'left', null);
      txt(word[i], x, y, cols[(i + row + (T >> 4)) % 5], 24, 'left', null);
    }
  });
  txt('MAC MUST SAVE HARLEY!', 112, 94, '#fff', 6, 'center');
  txt(`HI-SCORE ${pad(game.hi, 6)}`, 92, 112, '#ff5a5a', 6, 'center');
  const th = THEMES[0];
  drawGirder(plat(0, 160, 62, 160), th.beam); drawGirder(plat(132, 160, 224, 160), th.beam);
  drawCage(30, 160, T, false);
  outlined(() => bossShape(180, 160, -1, ((T >> 5) & 1) ? 'flex' : 'idle', T, {}));
  if ((T >> 5) & 1) txt('PRESS ENTER', 92, 136, '#7dffb2', 6, 'center');
  txt('OR TAP TO START', 92, 146, '#7dffb2', 5, 'center', null);
  drawGirder(plat(0, 205, 224, 205), th.beam);
  outlined(() => drawDrumSide(demo.bx, 205, demo.rot, DRUM));
  outlined(() => heroShape(demo.hx, demo.hy, 1, demo.air ? 'jump' : 'walk', (demo.walkT >> 3) & 3));
  txt('ARROWS/WASD  MOVE & CLIMB', 112, 220, '#cfd6e0', 5, 'center');
  txt('SPACE/Z  JUMP', 112, 230, '#cfd6e0', 5, 'center');
  txt('P  PAUSE     M  MUTE', 112, 240, '#cfd6e0', 5, 'center');
}

export function render(ctx) {
  g = ctx; g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
  if (game.state === 'title') drawTitle();
  else {
    g.save();
    if (game.shake > 0) g.translate(Math.round(vrnd(-2, 2)), Math.round(vrnd(-2, 2)));
    drawWorld(); g.restore();
    drawHUD(); drawOverlay();
  }
  if (game.hitboxes && game.state !== 'title') drawHitboxes();
  if (game.flash > 0) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 0, W, H); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!scan) buildScan();
  g.drawImage(scan, 0, 0);
}
