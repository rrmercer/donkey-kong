// Shared test helpers: deterministic setup, input control and a fake 2D canvas.
import * as E from '../src/engine.js';
import { keys, pressed, releaseAll, clearPressed } from '../src/input.js';
import { seedRandom, surf } from '../src/util.js';

// Load a stage, skip the intro, and make it quiet: no hazards, boss never throws.
export function setupLevel(idx, { seed = 1, quiet = true } = {}) {
  seedRandom(seed);
  releaseAll(); clearPressed();
  E.game.round = 1; E.game.levelIdx = idx; E.game.score = 0; E.game.lives = 3; E.game.nextExtra = 10000;
  E.startLevel();
  E.game.state = 'play';
  if (quiet) { E.hazards.length = 0; E.boss.timer = 1e9; }
  return E.L;
}
// Stand the hero on platform p at x.
export function placeHero(p, x, extra = {}) {
  Object.assign(E.hero, { x, y: surf(p, x), plat: p, state: 'ground', vx: 0, vy: 0, ladder: null, hammer: 0, walkT: 0 }, extra);
  return E.hero;
}
export function hold(...ks) { releaseAll(); for (const k of ks) keys[k] = true; }
export function tap(k) { pressed[k] = true; }
export function frames(n, each) { for (let i = 0; i < n; i++) { if (each) each(i); E.update(); } }
// Step until cond() is true (or give up), returning the number of frames taken.
export function until(cond, max = 2000) { let n = 0; while (!cond() && n < max) { E.update(); n++; } return n; }
export const alive = () => E.hero.state !== 'dead' && E.game.state !== 'dying';
export function barrel(p, x, dir, extra = {}) {
  const b = { type: 'barrel', x, y: surf(p, x), plat: p, state: 'roll', dir, vx: 0, vy: 0, rot: 0, w: 10, h: 10, bounce: 0, ...extra };
  E.hazards.push(b); return b;
}

// A do-nothing 2D context that records how many draw calls were made.
export function fakeContext() {
  const calls = { fillRect: 0, fillText: 0, drawImage: 0, strokeRect: 0 };
  const ctx = new Proxy({ calls }, {
    get(t, k) {
      if (k in t) return t[k];
      return (...a) => { if (k in calls) calls[k]++; return undefined; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}
export function fakeCanvas(w = 1, h = 1) {
  const ctx = fakeContext();
  return { width: w, height: h, getContext: () => ctx, ctx };
}
