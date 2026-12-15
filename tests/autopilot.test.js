// End-to-end: the autopilot plays the whole game through the normal controls.
// If collision, physics or level layout regress, these runs stop winning.
import { describe, it, expect } from 'vitest';
import * as E from '../src/engine.js';
import { seedRandom } from '../src/util.js';
import { createAutopilot, simJump } from '../src/autopilot.js';
import { setupLevel, placeHero } from './helpers.js';
import { keys, pressed } from '../src/input.js';
import { WALK } from '../src/config.js';

function playthrough(seed, maxFrames = 20000) {
  seedRandom(seed); E.toTitle();
  const bot = createAutopilot(); let deaths = 0, prev = '', frames = 0;
  const stages = new Set();
  while (frames++ < maxFrames && E.game.round === 1 && E.game.state !== 'gameover') {
    bot.tick(); E.update();
    if (E.game.state === 'dying' && prev !== 'dying') deaths++;
    if (E.game.state === 'play') stages.add(E.game.levelIdx);
    prev = E.game.state;
  }
  return { won: E.game.round === 2, deaths, frames, score: E.game.score, stages: [...stages] };
}

describe('full playthrough', () => {
  it('seed 13 clears all four stages without losing a life (the recorded run)', () => {
    const r = playthrough(13);
    expect(r).toMatchObject({ won: true, deaths: 0, stages: [0, 1, 2, 3] });
  });
  it('seed 1 also wins flawlessly', () => {
    expect(playthrough(1)).toMatchObject({ won: true, deaths: 0 });
  });
  it('is deterministic for a given seed', () => {
    expect(playthrough(13).score).toBe(playthrough(13).score);
  });
});

describe('jump prediction', () => {
  it('matches the real jump arc frame for frame', () => {
    const L = setupLevel(3);
    placeHero(L.P[0], 100);
    const pred = simJump(L, E.hero, 1);
    keys.right = true; pressed.jump = true;
    const real = [];
    for (let i = 0; i < pred.landT; i++) { E.update(); real.push({ x: E.hero.x, y: E.hero.y }); }
    keys.right = false;
    expect(real.at(-1).x).toBeCloseTo(pred.path.at(-1).x);
    expect(real.at(-1).y).toBeCloseTo(pred.path.at(-1).y);
    expect(pred.plat).toBe(L.P[0]);
    expect(pred.path.at(-1).x - 100).toBeCloseTo(WALK * (pred.landT - 1));
  });
  it('flags a jump off a high ledge as fatal', () => {
    const L = setupLevel(3);
    placeHero(L.P[1], 98);
    expect(simJump(L, E.hero, 1).fatal).toBe(false);   // lands on the next ledge
    const G = setupLevel(0);
    placeHero(G.P[5], 200);
    expect(simJump(G, E.hero, 1).fatal).toBe(true);    // off the girder end, down to the next one
  });
});
