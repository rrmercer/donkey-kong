// Rendering smoke tests: every scene, sprite and overlay draws without throwing, against a fake canvas.
import { describe, it, expect, beforeAll } from 'vitest';
import * as E from '../src/engine.js';
import * as R from '../src/render.js';
import { HAMMER_TIME } from '../src/config.js';
import { setupLevel, placeHero, fakeContext, fakeCanvas, frames, barrel } from './helpers.js';
import { A } from '../src/audio.js';

beforeAll(() => { R.gfx.makeCanvas = (w, h) => fakeCanvas(w, h); });
const draw = () => { const ctx = fakeContext(); R.render(ctx); return ctx.calls; };

function populate() {
  const L = E.L, p = L.P[0];
  barrel(p, 60, 1); barrel(p, 80, 1, { bounce: 2 }); barrel(p, 100, 1, { state: 'ladder', lad: L.ladders[0] });
  E.hazards.push({ type: 'wild', x: 120, y: 200, vx: 0, vy: 0, rot: 0, w: 10, h: 10 });
  E.hazards.push({ type: 'crate', state: 'ride', x: 140, y: 248, plat: p, vx: 0, vy: 0, w: 9, h: 9 });
  E.hazards.push({ type: 'spring', state: 'drop', x: 160, y: 200, vx: 0, vy: 0, w: 10, h: 9, squash: 3 });
  E.hazards.push(E.newFire(p, 180));
  E.puff(50, 50, 10, ['#fff', '#000']); E.burst(60, 60, '#fff'); E.popup(70, 70, '100');
  E.particles.push({ x: 1, y: 1, vx: 0, vy: 0, g: 0, life: 3, col: '#f00', s: 1, heart: true });
  E.particles.push({ x: 1, y: 1, vx: 0, vy: 0, g: 0, life: 3, col: '#f00', s: 1 });
}

describe('scenes', () => {
  it('title screen', () => {
    E.toTitle();
    for (let i = 0; i < 70; i++) { E.update(); expect(draw().fillText).toBeGreaterThan(5); }
  });
  it.each([0, 1, 2, 3])('stage %i: intro, play with every hazard type, hitboxes, pause', idx => {
    setupLevel(idx, { quiet: false });
    E.game.state = 'intro'; E.game.stateT = 0;
    for (let i = 0; i < 80; i += 10) { frames(10); draw(); }
    E.game.state = 'play';
    populate();
    placeHero(E.L.P[0], 30, { hammer: HAMMER_TIME });
    for (let i = 0; i < 40; i++) { E.update(); draw(); }
    E.hero.hammer = 100; draw();                        // flashing hammer
    E.hero.state = 'air'; draw();
    E.hero.hammer = 0; draw();
    E.hero.state = 'climb'; E.hero.climbT = 8; draw();
    E.hero.state = 'ground'; E.hero.walkT = 9; draw();
    E.game.hitboxes = true; const c = draw(); E.game.hitboxes = false;
    expect(c.strokeRect).toBeGreaterThan(3);
    E.game.paused = true; draw(); E.game.paused = false;
    E.game.shake = 5; E.game.flash = 2; draw();
    A.muted = true; draw(); A.muted = false;
    E.game.bonus = 900; E.game.frame = 16; draw();
  });
  it('dying animation, all phases', () => {
    setupLevel(0); E.killHero();
    for (let t = 0; t < 210; t += 5) { E.game.stateT = t; draw(); }
  });
  it('stage clear and the boss carrying the cage away', () => {
    setupLevel(0); placeHero(E.L.goal, 100); E.update();
    for (let i = 0; i < 300; i++) { E.update(); if (i % 7 === 0) draw(); }
  });
  it('tower finale with lightning, bird flight and hearts', () => {
    const L = setupLevel(3);
    for (const c of L.items.filter(i => i.type === 'cell')) E.collect(c);
    for (let i = 0; i < 450; i++) { E.update(); if (i % 3 === 0) draw(); }
  });
  it('game over', () => {
    setupLevel(0); E.game.lives = 1; E.killHero();
    for (let i = 0; i < 300; i++) { E.update(); if (i % 9 === 0) draw(); }
    expect(E.game.state).toBe('gameover');
  });
});

describe('background', () => {
  it('is baked once per stage instance and reused', () => {
    const L = setupLevel(0);
    expect(R.levelBG(L)).toBe(R.levelBG(L));
    expect(R.levelBG(setupLevel(0))).not.toBe(R.levelBG(L));
  });
});
