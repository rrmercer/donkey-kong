// Game simulation: state, hero, boss, hazards and the state machine. No drawing in here.
import { W, H, WALK, JUMPV, GRAV, MAXFALL, CLIMB, DEATH_DROP, HAMMER_TIME, LADDER_SNAP } from './config.js';
import { rnd, pick, clamp, lerp, surf, overlap } from './util.js';
import { landCheck, platformAt, heroBox, pickupBox, hammerBox, zbox, bossBox, itemBox, jumpedOver } from './physics.js';
import { buildLevel, LEVELS } from './levels.js';
import { A, sfx, music } from './audio.js';
import { keys, pressed, clearPressed } from './input.js';

// ---- state (live bindings: other modules read these, only this module reassigns them) ----
export let L = null, hero = null, boss = null, hazards = [], particles = [], popups = [];
export const game = {
  state: 'title', frame: 0, t: 0, stateT: 0, score: 0, hi: 7650, lives: 3, round: 1, levelIdx: 0,
  bonus: 5000, shake: 0, flash: 0, paused: false, nextExtra: 10000, doneT: 0, birdT: 0, bird: null, hitboxes: false,
};
// Attract-mode actors on the title screen.
export const demo = { hx: -10, hy: 205, vy: 0, vx: 0, air: false, bx: 260, rot: 0, walkT: 0 };

const HI_KEY = 'saveHarleyHi';
export function loadHi() { try { return parseInt(globalThis.localStorage.getItem(HI_KEY), 10) || 7650; } catch (e) { return 7650; } }
export function saveHi() { game.hi = Math.max(game.hi, game.score); try { globalThis.localStorage.setItem(HI_KEY, game.hi); } catch (e) { /* storage blocked */ } }
export function addScore(n) {
  game.score += n; if (game.score > game.hi) game.hi = game.score;
  if (game.score >= game.nextExtra) {
    game.lives++; game.nextExtra = game.nextExtra * 2 + 10000;
    popup(hero.x, hero.y - 26, '1UP', '#7dffb2'); sfx.extra();
  }
}
export function popup(x, y, text, col = '#fff') { popups.push({ x, y, text, col, life: 50 }); }
export function puff(x, y, n, col, spd = 1, gr = 0.03, life = 26) {
  for (let i = 0; i < n && particles.length < 500; i++) {
    particles.push({ x, y, vx: rnd(-spd, spd), vy: rnd(-spd, spd * 0.3), g: gr, life: (life + rnd(10)) | 0, col: Array.isArray(col) ? pick(col) : col, s: rnd() < 0.4 ? 2 : 1 });
  }
}
export function burst(x, y, col) { particles.push({ x, y, ring: true, life: 12, max: 12, col, vx: 0, vy: 0, g: 0 }); }
export const countType = t => hazards.reduce((n, z) => n + (z.type === t ? 1 : 0), 0);

export function startGame() {
  game.score = 0; game.lives = 3; game.round = 1; game.levelIdx = 0; game.nextExtra = 10000;
  startLevel();
}
export function startLevel(retry = false) {
  if (!retry) L = buildLevel(game.levelIdx);
  hazards = []; particles = []; popups = [];
  for (const i of L.items) if (i.type === 'hammer') i.taken = false;
  hero = newHero(); boss = newBoss(); boss.dropY = retry ? 0 : -200;
  for (const [pi, x] of L.fires) hazards.push(newFire(L.P[pi], x));
  if (L.furnace) L.furnace.flare = 0;
  game.bonus = Math.min(8000, 4000 + 1000 * game.round);
  game.t = 0; game.state = 'intro'; game.stateT = retry ? 60 : 0; game.paused = false;
  game.doneT = 0; game.birdT = 0; game.bird = null;
  music.reset();
}
export function toTitle() { saveHi(); game.state = 'title'; game.stateT = 0; L = null; }

// ==================================================================
// HERO — Mac the Westie
// ==================================================================
export function newHero() {
  const s = L.start;
  return { x: s.x, y: surf(s.plat, s.x), plat: s.plat, state: 'ground', vx: 0, vy: 0, face: 1, walkT: 0, climbT: 0, ladder: null, peakY: 0, hammer: 0 };
}
export function killHero() {
  if (hero.state === 'dead') return;
  hero.state = 'dead'; hero.hammer = 0; game.state = 'dying'; game.stateT = 0;
}
export function updHero() {
  const h = hero, dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (h.hammer > 0) { h.hammer--; if (h.hammer === 0) sfx.thud(); }

  if (h.state === 'ground') {
    const p = h.plat;
    // Jump: fixed arc, horizontal speed locked at take-off. No jumping while holding the hammer.
    if (pressed.jump && !h.hammer) {
      h.state = 'air'; h.vx = dir * WALK; h.vy = -JUMPV; h.peakY = h.y; h.plat = null;
      if (dir) h.face = dir; sfx.jump(); return;
    }
    if (keys.up && !h.hammer) {
      const l = L.ladders.find(l => l.lo === p && Math.abs(l.x - h.x) <= LADDER_SNAP);
      if (l) { h.state = 'climb'; h.ladder = l; h.x = l.x; h.y = l.bot; h.walkT = 0; return; }
    }
    if (keys.down && !h.hammer) {
      const l = L.ladders.find(l => l.up === p && !l.broken && Math.abs(l.x - h.x) <= LADDER_SNAP);
      if (l) { h.state = 'climb'; h.ladder = l; h.x = l.x; h.y = l.top + 1; h.walkT = 0; return; }
    }
    if (dir) { h.face = dir; h.x += dir * WALK; h.walkT++; if (h.walkT % 10 === 1) sfx.step(); } else h.walkT = 0;
    h.x = clamp(h.x + p.conv, 5, W - 5);
    if (h.x < p.x1 || h.x > p.x2) {
      const np = platformAt(L.P, h.x, h.y, 3, p);
      if (np) h.plat = np;
      else { h.state = 'air'; h.vx = dir * 0.4; h.vy = 0; h.peakY = h.y; h.plat = null; return; }
    }
    h.y = surf(h.plat, h.x);
    // Carried below the floor (e.g. riding a descending lift into the pit).
    if (h.y > H) killHero();
  } else if (h.state === 'climb') {
    const l = h.ladder; let mv = false;
    if (keys.up) {
      const lim = l.broken ? l.brokenTop : l.top;
      if (h.y > lim) { h.y = Math.max(lim, h.y - CLIMB); mv = true; }
      if (!l.broken && h.y <= l.top) { h.y = l.top; h.plat = l.up; h.state = 'ground'; h.ladder = null; }
    } else if (keys.down) {
      h.y += CLIMB; mv = true;
      if (h.y >= l.bot) { h.y = l.bot; h.plat = l.lo; h.state = 'ground'; h.ladder = null; }
    }
    if (mv) { h.climbT++; if (h.climbT % 12 === 0) sfx.climb(); }
  } else if (h.state === 'air') {
    const py = h.y;
    h.vy = Math.min(h.vy + GRAV, MAXFALL); h.x += h.vx; h.y += h.vy;
    // bounce off the side walls like an arcade cabinet edge
    if (h.x < 5) { h.x = 5; h.vx = -h.vx; } else if (h.x > W - 5) { h.x = W - 5; h.vx = -h.vx; }
    if (h.y < h.peakY) h.peakY = h.y;
    if (h.vy > 0) {
      const p = landCheck(L.P, h.x, py, h.y);
      if (p) {
        h.y = surf(p, h.x); h.plat = p; h.state = 'ground'; h.vy = 0; h.vx = 0; h.walkT = 0;
        if (h.y - h.peakY > DEATH_DROP || h.y > H) { killHero(); return; }   // fell too far
        sfx.land(); puff(h.x, h.y - 1, 4, '#cfc6b8', 0.5, 0, 12);
      }
    }
    if (h.y > H + 10) killHero();
  }
}
export function smash(z) {
  z.dead = true;
  const pts = z.type === 'fire' ? 500 : (rnd() < 0.15 ? 800 : 300);
  addScore(pts); popup(z.x, z.y - 14, String(pts), '#ffe14d'); sfx.smash();
  burst(z.x, z.y - 5, '#fff'); puff(z.x, z.y - 5, 14, ['#ffe14d', '#ff7a1a', '#fff', '#ff4d6d'], 1.4, 0.05, 22);
  game.shake = Math.max(game.shake, 4);
}
export function collect(i) {
  i.taken = true;
  if (i.type === 'hammer') { hero.hammer = HAMMER_TIME; sfx.hammer(); burst(i.x, i.y - 24, '#ffe14d'); return; }
  if (i.type === 'cell') {
    L.cellsLeft--; addScore(250); popup(i.x, i.y - 16, '250', '#7dffb2'); sfx.cell();
    burst(i.x, i.y - 6, '#7dffb2'); puff(i.x, i.y - 6, 16, ['#7dffb2', '#d8ffe9', '#3dff8a'], 1.2, -0.01, 30);
    if (L.cellsLeft <= 0) startWin();
    return;
  }
  const pts = [300, 500, 800][Math.min(game.round - 1, 2)];
  addScore(pts); popup(i.x, i.y - 16, String(pts), '#7df9ff'); sfx.item();
  puff(i.x, i.y - 6, 12, ['#7df9ff', '#fff', '#c9a2ff'], 1, -0.01, 26);
}
export function heroCollisions() {
  const h = hero; if (h.state === 'dead') return;
  if (h.hammer > 0) {
    const hb = hammerBox(h);
    for (const z of hazards) if (!z.dead && z.type !== 'spring' && overlap(hb, zbox(z))) smash(z);
  }
  const hb = heroBox(h);
  for (const z of hazards) if (!z.dead && overlap(hb, zbox(z))) { killHero(); return; }
  if (overlap(hb, bossBox(boss))) { killHero(); return; }
  // points for clearing a hazard with a jump
  if (h.state === 'air') {
    for (const z of hazards) {
      if (z.dead || z.scored || z.type === 'spring') continue;
      if (jumpedOver(h, z)) { z.scored = true; addScore(100); popup(h.x, h.y - 20, '100'); sfx.score(); }
    }
  }
  const ib = pickupBox(h);
  for (const i of L.items) if (!i.taken && overlap(ib, itemBox(i))) collect(i);
}

// ==================================================================
// BOSS — KRANK
// ==================================================================
export function newBoss() {
  const b = L.boss;
  return { x: b.x, y: b.y, face: 1, pose: 'idle', t: 0, act: 'idle', actT: 0, timer: L.type === 'cells' ? 140 : 60, first: true, carry: null, walkDir: 1, dropY: 0, cage: false, vy: 0, jx: 0, dizzy: false, falling: false };
}
export function throwInterval() {
  const r = game.round;
  switch (L.type) {
    case 'barrels': return Math.max(40, 120 - 14 * r) + rnd(70);
    case 'crates': return Math.max(60, 150 - 15 * r) + rnd(60);
    case 'springs': return Math.max(50, 120 - 12 * r) + rnd(50);
    default: return Math.max(70, 170 - 20 * r) + rnd(80);
  }
}
export const maxThrown = () => ({ barrels: 7, crates: 6, springs: 4, cells: 2 }[L.type] + game.round);
export function chooseCarry() {
  if (L.type === 'barrels') {
    if (boss.first) { boss.first = false; return 'wild'; }
    return rnd() < 0.08 + 0.03 * game.round ? 'wild' : 'barrel';
  }
  return { crates: 'crate', springs: 'spring', cells: 'wild' }[L.type];
}
export function updBoss() {
  const b = boss; b.t++;
  if (L.type === 'cells' && b.act === 'idle') {
    b.x += b.walkDir * (0.35 + 0.05 * game.round);
    if (b.x < L.boss.min) { b.x = L.boss.min; b.walkDir = 1; }
    if (b.x > L.boss.max) { b.x = L.boss.max; b.walkDir = -1; }
    b.face = b.walkDir;
  }
  switch (b.act) {
    case 'idle':
      b.pose = ((b.t >> 5) & 1) ? 'flex' : 'idle';
      if (--b.timer <= 0 && hazards.length - countType('fire') < maxThrown()) {
        b.carry = chooseCarry(); b.actT = 0;
        if (L.type === 'cells') { b.act = 'hold'; b.face = hero.x > b.x ? 1 : -1; } else b.act = 'grab';
      }
      break;
    case 'grab': b.pose = 'grab'; if (++b.actT >= 20) { b.act = 'hold'; b.actT = 0; } break;
    case 'hold': b.pose = 'hold'; if (++b.actT >= 24) { b.act = 'throw'; b.actT = 0; launch(b.carry); b.carry = null; } break;
    case 'throw':
      b.pose = 'throw';
      if (b.actT === 0) puff(b.x + 4 * b.face, b.y - 50, 5, '#cfd6e0', 0.5, -0.02, 20);
      if (++b.actT >= 16) { b.act = 'idle'; b.timer = throwInterval(); }
      break;
  }
}
export function launch(kind) {
  const b = boss, f = b.face; sfx.throw();
  if (kind === 'barrel') {
    const x = b.x + 24 * f;
    hazards.push({ type: 'barrel', x, y: surf(L.boss.plat, x), plat: L.boss.plat, state: 'roll', dir: f, vx: 0, vy: 0, rot: 0, w: 10, h: 10, bounce: 0 });
  } else if (kind === 'wild') {
    hazards.push({ type: 'wild', x: b.x + 14 * f, y: b.y - 40, vx: clamp((hero.x - b.x) / 120, -0.9, 0.9), vy: -0.6, rot: 0, w: 10, h: 10, ignore: null });
  } else if (kind === 'crate') {
    const tx = rnd() < 0.5 ? rnd(80, 94) : rnd(132, 152), x0 = b.x + 14, y0 = b.y - 50, ty = 128;
    const T = (1.6 + Math.sqrt(1.6 * 1.6 + 0.2 * (ty - y0))) / 0.1;
    hazards.push({ type: 'crate', state: 'fall', x: x0, y: y0, vx: (tx - x0) / T, vy: -1.6, w: 9, h: 9, plat: null });
  } else if (kind === 'spring') {
    hazards.push({ type: 'spring', state: 'hop', x: b.x + 22, y: L.top.y1, vx: 0.9 + 0.1 * game.round, vy: -2.4, w: 10, h: 9, squash: 0 });
  }
}

// ==================================================================
// HAZARDS
// ==================================================================
export function newFire(p, x) {
  return { type: 'fire', state: 'walk', x, y: surf(p, x), plat: p, dir: pick([-1, 1]), t: rnd(90) | 0, w: 8, h: 9, cool: 0, vx: 0, vy: 0 };
}
export function furnaceFlare() {
  const f = L.furnace; f.flare = 40; sfx.flare();
  if (countType('fire') >= Math.min(4, 1 + game.round)) return;
  const z = newFire(f.plat, f.x);
  z.state = 'emerge'; z.y = f.y - 14; z.vx = L.type === 'crates' ? pick([-0.55, 0.55]) : 0.55; z.vy = -1.6;
  hazards.push(z);
}
export function spawnFireAt(p, x) { const f = newFire(p, x); hazards.push(f); puff(x, f.y - 4, 10, '#8a8296', 0.7, -0.01, 24); }

export function updBarrel(b) {
  const spd = Math.min(1.8, 1 + 0.12 * (game.round - 1));
  if (b.state === 'roll') {
    const p = b.plat, slope = p.y2 - p.y1;
    if (slope > 0.5) b.dir = 1; else if (slope < -0.5) b.dir = -1;
    b.x += b.dir * spd; b.rot += b.dir * spd * 0.35;
    // barrels sometimes take a ladder down — more often when Mac is below
    for (const l of L.ladders) {
      if (l.up !== p || l === b.lastLad || Math.abs(b.x - l.x) > spd * 0.6) continue;
      b.lastLad = l;
      let ch = 0.2 + game.round * 0.04;
      if (hero.y > b.y + 8 && Math.abs(hero.x - l.x) < 70) ch += 0.3;
      if (rnd() < ch) { b.state = 'ladder'; b.x = l.x; b.lad = l; }
      break;
    }
    if (b.state === 'roll') {
      if (b.x < p.x1 || b.x > p.x2) { b.state = 'fall'; b.vx = b.dir * 0.55; b.vy = 0; } else b.y = surf(p, b.x);
    }
    if (L.furnace && p === L.furnace.plat && Math.abs(b.x - L.furnace.x) < 8) { b.dead = true; furnaceFlare(); }
  } else if (b.state === 'ladder') {
    b.y += 0.9; b.rot += 0.25;
    if (b.y >= b.lad.bot) { b.y = b.lad.bot; b.plat = b.lad.lo; b.state = 'roll'; b.bounce = 4; }
  } else {
    const py = b.y; b.vy = Math.min(b.vy + GRAV, 4); b.x += b.vx; b.y += b.vy; b.rot += b.vx * 0.4;
    const p = landCheck(L.P, b.x, py, b.y);
    if (p) { b.y = surf(p, b.x); b.plat = p; b.state = 'roll'; b.bounce = 4; sfx.thud(); puff(b.x, b.y, 3, '#9a8f86', 0.6, 0, 14); }
    if (b.y > H + 20) b.dead = true;
  }
  if (b.bounce > 0) b.bounce -= 0.25;
}
export function updWild(b) {
  const py = b.y;
  b.vy = Math.min(b.vy + 0.08, 3); b.x += b.vx; b.y += b.vy; b.rot += 0.3;
  if (b.x < 6) { b.x = 6; b.vx = Math.abs(b.vx); } else if (b.x > W - 6) { b.x = W - 6; b.vx = -Math.abs(b.vx); }
  if (b.vy > 0) {
    const p = landCheck(L.P, b.x, py, b.y);
    if (p && p !== b.ignore) {
      b.y = surf(p, b.x);
      if (p === L.bottom) { b.type = 'barrel'; b.state = 'roll'; b.plat = p; b.dir = b.vx >= 0 ? 1 : -1; b.bounce = 4; }
      else { b.vy = -1.3; b.ignore = p; b.vx = clamp((hero.x - b.x) * 0.012, -0.8, 0.8) + rnd(-0.25, 0.25); }
      sfx.thud(); game.shake = Math.max(game.shake, 2); puff(b.x, b.y, 4, '#9a8f86', 0.7, 0, 14);
    }
  }
  if (b.y > H + 20) b.dead = true;
}
export function updCrate(c) {
  if (c.state === 'ride') {
    const p = c.plat;
    if (!p.conv) { c.dead = true; sfx.thud(); puff(c.x, c.y - 4, 12, ['#c8893f', '#6b4419', '#e8b070'], 1.2, 0.08, 26); return; }
    c.x += p.conv;
    if (c.x < p.x1 || c.x > p.x2) { c.state = 'fall'; c.vx = Math.sign(p.conv) * 0.4; c.vy = 0; } else c.y = surf(p, c.x);
  } else {
    const py = c.y; c.vy = Math.min(c.vy + 0.1, 3.5); c.x += c.vx; c.y += c.vy;
    if (c.vy > 0) {
      const p = landCheck(L.P, c.x, py, c.y);
      if (p) { c.y = surf(p, c.x); c.plat = p; c.state = 'ride'; c.vx = 0; sfx.thud(); puff(c.x, c.y, 3, '#8a7a6a', 0.6, 0, 12); }
    }
    if (c.y > H + 20) c.dead = true;
  }
}
export function updSpring(s) {
  const py = s.y; s.vy += 0.12; s.x += s.vx; s.y += s.vy; if (s.squash > 0) s.squash--;
  if (s.state === 'hop') {
    const T = L.top;
    if (s.vy > 0 && py <= T.y1 && s.y >= T.y1 && s.x >= T.x1 && s.x <= T.x2) { s.y = T.y1; s.vy = -2.4; s.squash = 6; sfx.boing(); }
    if (s.x > T.x2 + 2) { s.state = 'drop'; s.vx = 0; s.x = L.dropX; }
  }
  if (s.y > H + 20) s.dead = true;
}
export function updFire(f) {
  f.t++;
  const spd = 0.35 + game.round * 0.05;
  if (f.state === 'emerge') {
    const py = f.y; f.vy += 0.08; f.x += f.vx; f.y += f.vy;
    if (f.vy > 0) { const p = landCheck(L.P, f.x, py, f.y); if (p) { f.plat = p; f.y = surf(p, f.x); f.state = 'walk'; f.dir = Math.sign(f.vx) || 1; } }
    if (f.y > H + 10) f.dead = true;
    return;
  }
  if (f.state === 'walk') {
    const p = f.plat;
    if (f.cool > 0) f.cool--;
    if (f.t % 90 === 0) {
      if (hero.plat === p && rnd() < 0.6) f.dir = Math.sign(hero.x - f.x) || f.dir;
      else if (rnd() < 0.3) f.dir *= -1;
    }
    f.x += f.dir * spd;
    if (f.x < p.x1 + 3) { f.x = p.x1 + 3; f.dir = 1; }
    if (f.x > p.x2 - 3) { f.x = p.x2 - 3; f.dir = -1; }
    f.y = surf(p, f.x);
    if (!f.cool) {
      for (const l of L.ladders) {
        if (l.broken || Math.abs(f.x - l.x) > spd) continue;
        f.cool = 40;
        if (l.lo === p && rnd() < (hero.y < f.y - 10 ? 0.5 : 0.15)) { f.state = 'climb'; f.lad = l; f.cdir = -1; f.x = l.x; }
        else if (l.up === p && rnd() < (hero.y > f.y + 10 ? 0.5 : 0.1)) { f.state = 'climb'; f.lad = l; f.cdir = 1; f.x = l.x; }
        break;
      }
    }
  } else if (f.state === 'climb') {
    f.y += f.cdir * spd * 0.8;
    if (f.cdir < 0 && f.y <= f.lad.top) { f.y = f.lad.top; f.plat = f.lad.up; f.state = 'walk'; f.cool = 40; }
    if (f.cdir > 0 && f.y >= f.lad.bot) { f.y = f.lad.bot; f.plat = f.lad.lo; f.state = 'walk'; f.cool = 40; }
  }
}
export function updHazard(z) {
  switch (z.type) {
    case 'barrel': updBarrel(z); break;
    case 'wild': updWild(z); break;
    case 'crate': updCrate(z); break;
    case 'spring': updSpring(z); break;
    case 'fire': updFire(z); break;
  }
}
export const liftSpeed = () => 0.4 + 0.05 * Math.min(game.round, 4);
export function updLifts() {
  const spd = liftSpeed();
  for (const c of L.cols) {
    const span = c.maxY - c.minY;
    for (const p of c.lifts) {
      let y = p.y1 + c.dir * spd;
      if (c.dir < 0 && y < c.minY) y += span;
      if (c.dir > 0 && y > c.maxY) y -= span;
      p.y1 = p.y2 = y;
    }
  }
  const p = hero.plat;
  if (hero.state === 'ground' && p && p.kind === 'lift' && p.col.dir < 0 && p.y1 < p.col.minY + 4) {
    sfx.crush(); game.shake = 10; puff(hero.x, hero.y - 14, 10, ['#fff', '#aaa'], 1, 0.05, 20); killHero();
  }
}
export function updParticles() {
  for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; }
  particles = particles.filter(p => p.life > 0);
  for (const p of popups) { p.y -= 0.4; p.life--; }
  popups = popups.filter(p => p.life > 0);
}
export function levelTick() {
  const t = game.t, r = game.round;
  if (L.furnace && rnd() < 0.08) {
    particles.push({ x: L.furnace.x + rnd(-4, 4), y: L.furnace.y - 17, vx: rnd(-0.2, 0.2), vy: -rnd(0.3, 0.8), g: -0.005, life: 30, col: pick(['#ff7a1a', '#ffb21f', '#ff4d1a']), s: 1 });
  }
  if (L.type === 'crates') {
    if (t % 360 === 0) for (const p of L.P) if (p.flip) { p.conv = -p.conv; sfx.flip(); }
    if (t % 420 === 240 && countType('fire') < Math.min(4, 1 + r)) furnaceFlare();
  }
  if (L.type === 'springs' && t % 720 === 360 && countType('fire') < Math.min(3, 1 + r)) {
    const p = L.P[pick([3, 4])]; spawnFireAt(p, p.x1 + 8);
  }
  if (L.type === 'cells' && t % 600 === 300 && countType('fire') < Math.min(5, 2 + r)) {
    const p = L.P[pick([0, 1, 2, 3, 4, 5])]; spawnFireAt(p, hero.x < 112 ? p.x2 - 6 : p.x1 + 6);
  }
}

// ==================================================================
// STATE MACHINE
// ==================================================================
export function update() {
  if (pressed.mute) A.muted = !A.muted;
  if (pressed.hitboxes) game.hitboxes = !game.hitboxes;
  game.frame++;
  switch (game.state) {
    case 'title': updateTitle(); break;
    case 'intro': updateIntro(); break;
    case 'play':
      if (pressed.pause || pressed.start) { game.paused = !game.paused; sfx.pause(); }
      if (!game.paused) updatePlay();
      break;
    case 'dying': updateDying(); break;
    case 'clear': updateClear(); break;
    case 'win': updateWin(); break;
    case 'gameover':
      updParticles();
      if (++game.stateT > 60 && (pressed.start || pressed.jump || pressed.tap)) toTitle();
      else if (game.stateT > 480) toTitle();
      break;
  }
  if (game.shake > 0) game.shake--;
  if (game.flash > 0) game.flash--;
  clearPressed();
}
export function updatePlay() {
  game.t++;
  updLifts(); if (game.state !== 'play') return;
  updBoss();
  updHero(); if (game.state !== 'play') return;
  for (const z of hazards) updHazard(z);
  hazards = hazards.filter(z => !z.dead);
  heroCollisions(); if (game.state !== 'play') return;
  levelTick();
  if (L.furnace && L.furnace.flare > 0) L.furnace.flare--;
  updParticles();
  if (game.t % 120 === 0) {
    game.bonus = Math.max(0, game.bonus - 100);
    if (game.bonus <= 1000 && game.bonus > 0) sfx.warn();
    if (game.bonus === 0) { killHero(); return; }
  }
  if (L.goal && hero.state === 'ground' && hero.plat === L.goal) { startClear(); return; }
  music.tick(L, hero.hammer > 0);
}
export function updateIntro() {
  const t = ++game.stateT; boss.t++; updParticles();
  if (t < 60) boss.dropY = -Math.pow((60 - t) / 60, 2) * 200;
  if (t === 60) {
    boss.dropY = 0; game.shake = 14; sfx.stomp();
    puff(boss.x - 14, boss.y, 8, '#bbb', 1.2, 0.02, 24); puff(boss.x + 14, boss.y, 8, '#bbb', 1.2, 0.02, 24);
  }
  if (t > 60) boss.pose = ((boss.t >> 4) & 1) ? 'flex' : 'idle';
  if (t >= 170) { game.state = 'play'; game.paused = false; }
}
export function updateDying() {
  const t = ++game.stateT; updParticles();
  if (t === 40) sfx.die();
  if (t >= 210) {
    game.lives--;
    if (game.lives <= 0) { game.state = 'gameover'; game.stateT = 0; saveHi(); } else startLevel(true);
  }
}
export function clearHazards() {
  for (const z of hazards) { puff(z.x, z.y - 5, 6, '#fff', 0.8, 0, 18); burst(z.x, z.y - 5, '#fff'); }
  hazards = [];
}
export function startClear() {
  game.state = 'clear'; game.stateT = 0; clearHazards(); sfx.clear();
  hero.face = Math.sign(L.cage.x - hero.x) || 1; hero.walkT = 0; hero.hammer = 0;
  boss.act = 'idle'; boss.carry = null;
}
export function tallyBonus(t, start) {
  if (t < start) return false;
  if (game.bonus > 0) { if (t % 2 === 0) { const d = Math.min(100, game.bonus); game.bonus -= d; addScore(d); sfx.tick(); } return false; }
  if (!game.doneT) game.doneT = t;
  return t - game.doneT > 80;
}
export function updateClear() {
  const t = ++game.stateT; boss.t++; updParticles();
  if (t < 90) boss.pose = ((boss.t >> 3) & 1) ? 'flex' : 'idle';     // KRANK rages
  if (t === 90) { boss.from = { x: boss.x, y: boss.y }; sfx.boing(); boss.face = L.cage.x >= boss.x ? 1 : -1; }
  if (t >= 90 && t < 140) {
    const k = (t - 90) / 50; boss.pose = 'hold';
    boss.x = lerp(boss.from.x, L.cage.x, k); boss.y = lerp(boss.from.y, L.cage.y, k) - Math.sin(k * Math.PI) * 30;
  }
  if (t === 140) { boss.cage = true; boss.vy = 0; game.shake = 8; sfx.stomp(); }
  if (t > 140 && boss.y > -80) { boss.vy -= 0.12; boss.y += boss.vy; boss.pose = 'hold'; }
  if (tallyBonus(t, 200)) { game.doneT = 0; game.levelIdx++; startLevel(); }
}
export function startWin() {
  game.state = 'win'; game.stateT = 0; clearHazards(); sfx.zap();
  boss.act = 'idle'; boss.carry = null; hero.hammer = 0; hero.walkT = 0;
  if (hero.state === 'climb' || hero.state === 'air') hero.state = 'ground';
}
export function updateWin() {
  const t = ++game.stateT; boss.t++; updParticles();
  if (t < 100) {
    boss.pose = 'flex'; boss.jx = rnd(-1.5, 1.5);
    if (t % 8 === 0) {
      sfx.zap(); game.flash = 2;
      puff(boss.x + rnd(-14, 14), boss.y - rnd(8, 44), 5, ['#fff', '#ffe14d', '#7df9ff'], 1.3, 0.03, 20);
    }
  }
  if (t === 100) { boss.jx = 0; boss.vy = -2.2; boss.falling = true; sfx.boing(); }
  if (boss.falling) {
    boss.vy += 0.14; boss.y += boss.vy; boss.pose = 'hold';
    if (boss.y >= 248) {
      boss.y = 248; boss.falling = false; boss.dizzy = true; game.shake = 26; sfx.stomp();
      puff(boss.x - 16, 247, 14, ['#bbb', '#888'], 1.6, 0.02, 30); puff(boss.x + 16, 247, 14, ['#bbb', '#888'], 1.6, 0.02, 30);
      game.birdT = t;
    }
  }
  if (boss.dizzy) {
    boss.pose = 'idle';
    if (t % 40 === 0) puff(boss.x + rnd(-10, 10), boss.y - 40, 3, '#666', 0.3, -0.02, 30);
  }
  if (game.birdT) {
    const k = clamp((t - game.birdT - 30) / 90, 0, 1);
    game.bird = { x: lerp(L.cage.x, hero.x + 7, k), y: lerp(L.cage.y - 4, hero.y - 17, k) - Math.sin(k * Math.PI) * 24, k };
    if (k === 1 && t % 12 === 0) particles.push({ x: hero.x + rnd(-6, 8), y: hero.y - 20, vx: rnd(-0.2, 0.2), vy: -0.5, g: 0, life: 50, col: '#ff4d6d', s: 1, heart: true });
    if (t === game.birdT + 120) sfx.win();
    if (tallyBonus(t, game.birdT + 170)) { game.doneT = 0; game.round++; game.levelIdx = 0; startLevel(); }
  }
}
export function updateTitle() {
  game.stateT++;
  demo.bx -= 1.2; demo.rot -= 0.42; if (demo.bx < -20) demo.bx = 240 + rnd(80);
  if (!demo.air) {
    demo.hx += 0.85; demo.walkT++;
    const d = demo.bx - demo.hx;
    if (d > 0 && d < 24) { demo.air = true; demo.vy = -JUMPV; demo.vx = 0.85; sfx.jump(); }
  } else {
    demo.vy += GRAV; demo.hy += demo.vy; demo.hx += demo.vx;
    if (demo.hy >= 205) { demo.hy = 205; demo.air = false; }
  }
  if (demo.hx > 234) demo.hx = -10;
  if (pressed.start || pressed.jump || pressed.tap) { A.init(); startGame(); }
}
export { LEVELS };
