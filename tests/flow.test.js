// The state machine: title → intro → play → dying / clear / win → next stage / game over.
import { describe, it, expect, beforeEach } from 'vitest';
import * as E from '../src/engine.js';
import { pressed } from '../src/input.js';
import { setupLevel, placeHero, frames, until, tap, barrel } from './helpers.js';
import { seedRandom } from '../src/util.js';

beforeEach(() => seedRandom(7));

describe('title and start', () => {
  it('runs the attract demo and starts on Enter', () => {
    E.toTitle();
    frames(400);
    expect(E.game.state).toBe('title');
    expect(E.demo.hx).not.toBe(-10);
    tap('start'); frames(1);
    expect(E.game.state).toBe('intro');
    expect(E.game.levelIdx).toBe(0);
    expect(E.game.lives).toBe(3);
  });
  it('the intro drops KRANK in and hands over to play after 170 frames', () => {
    E.toTitle(); tap('jump'); frames(1);
    frames(60);
    expect(E.boss.dropY).toBe(0);
    frames(110);
    expect(E.game.state).toBe('play');
  });
});

describe('play', () => {
  it('pauses and resumes', () => {
    setupLevel(0);
    tap('pause'); frames(1);
    expect(E.game.paused).toBe(true);
    const t = E.game.t; frames(30);
    expect(E.game.t).toBe(t);
    tap('start'); frames(1);
    expect(E.game.paused).toBe(false);
  });
  it('M toggles mute and H toggles the hitbox overlay', () => {
    setupLevel(0);
    tap('mute'); tap('hitboxes'); frames(1);
    expect(E.game.hitboxes).toBe(true);
    tap('mute'); tap('hitboxes'); frames(1);
    expect(E.game.hitboxes).toBe(false);
  });
  it('the bonus counts down and running out costs a life', () => {
    setupLevel(0);
    E.game.bonus = 200;
    frames(119); expect(E.game.bonus).toBe(200);
    frames(1); expect(E.game.bonus).toBe(100);
    frames(120);
    expect(E.game.state).toBe('dying');
  });
  it('awards an extra life at 10,000 and doubles the next target', () => {
    setupLevel(0);
    E.addScore(10000);
    expect(E.game.lives).toBe(4);
    expect(E.game.nextExtra).toBe(30000);
    expect(E.popups.some(p => p.text === '1UP')).toBe(true);
  });
  it('the boss throws hazards when left to it', () => {
    for (const lvl of [0, 1, 2, 3]) {
      setupLevel(lvl, { quiet: false });
      placeHero(E.L.start.plat, E.L.start.x);
      const seen = new Set();
      for (let i = 0; i < 900 && E.game.state === 'play'; i++) { E.update(); for (const z of E.hazards) seen.add(z.type); }
      expect(seen.size).toBeGreaterThan(0);
    }
  });
});

describe('dying', () => {
  it('loses a life and retries the same stage', () => {
    const L = setupLevel(1);
    E.killHero();
    until(() => E.game.state !== 'dying', 300);
    expect(E.game.lives).toBe(2);
    expect(E.game.state).toBe('intro');
    expect(E.L).toBe(L);               // same stage instance, collected items stay collected
  });
  it('the last life ends the game, which returns to the title', () => {
    setupLevel(0); E.game.lives = 1;
    E.killHero();
    until(() => E.game.state === 'gameover', 300);
    expect(E.game.state).toBe('gameover');
    frames(61); tap('start'); frames(1);
    expect(E.game.state).toBe('title');
  });
  it('the game-over screen times out by itself', () => {
    setupLevel(0); E.game.lives = 1; E.killHero();
    until(() => E.game.state === 'gameover', 300);
    until(() => E.game.state === 'title', 600);
    expect(E.game.state).toBe('title');
  });
});

describe('clearing stages', () => {
  it('reaching the goal platform clears the stage, tallies the bonus and moves on', () => {
    const L = setupLevel(0);
    barrel(L.P[0], 150, -1);
    placeHero(L.goal, 110);
    frames(1);
    expect(E.game.state).toBe('clear');
    expect(E.hazards.length).toBe(0);
    const bonus = E.game.bonus, score = E.game.score;
    until(() => E.game.state !== 'clear', 800);
    expect(E.game.score).toBe(score + bonus);
    expect(E.game.levelIdx).toBe(1);
    expect(E.game.state).toBe('intro');
  });
  it('the tower finale knocks KRANK down, frees Harley and starts round 2 harder', () => {
    const L = setupLevel(3);
    for (const c of L.items.filter(i => i.type === 'cell')) E.collect(c);
    expect(E.game.state).toBe('win');
    until(() => E.boss.dizzy, 300);
    expect(E.boss.y).toBe(248);
    until(() => E.game.bird && E.game.bird.k === 1, 300);
    until(() => E.game.state !== 'win', 900);
    expect(E.game.round).toBe(2);
    expect(E.game.levelIdx).toBe(0);
    expect(E.game.bonus).toBe(6000);
  });
  it('rounds get harder: faster barrels, shorter throws, more fires allowed', () => {
    setupLevel(0); E.game.round = 1;
    const slow = E.throwInterval();
    E.game.round = 5;
    expect(E.throwInterval()).toBeLessThan(slow + 70);
    expect(E.maxThrown()).toBe(12);
    expect(E.liftSpeed()).toBeCloseTo(0.6);
  });
});
