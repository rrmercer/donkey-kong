// Collision scenarios run through the real game loop, frame by frame.
import { describe, it, expect, beforeEach } from 'vitest';
import * as E from '../src/engine.js';
import { heroBox, zbox } from '../src/physics.js';
import { overlap, surf } from '../src/util.js';
import { DEATH_DROP, HAMMER_TIME, H } from '../src/config.js';
import { setupLevel, placeHero, hold, tap, frames, until, alive, barrel } from './helpers.js';

const STAGE = { girders: 0, foundry: 1, lifts: 2, tower: 3 };

describe('barrels vs Mac (flat floor)', () => {
  let floor;
  beforeEach(() => { const L = setupLevel(STAGE.tower); floor = L.P[0]; placeHero(floor, 100); });

  it('a barrel rolling into a standing dog kills him on first contact', () => {
    const b = barrel(floor, 140, -1);
    const n = until(() => !alive(), 120);
    // Boxes first overlap when the barrel centre is within 7px of Mac (3px half-width + 4px half-width).
    expect(n).toBe(34);
    expect(b.x).toBeCloseTo(106);
  });

  // The jump-timing window: Mac's feet must be 8px up while the barrel passes. Worked out by hand:
  // the barrel overlaps Mac's column on frames 34–46, a jump keeps him 8px+ up on air frames 6–29,
  // so a jump pressed on frames 17–28 clears it.
  const jumpOn = f => { barrel(floor, 140, -1); frames(90, i => { if (i === f - 1) tap('jump'); }); };
  it.each([17, 22, 28])('a jump on frame %i clears the barrel and scores 100', f => {
    jumpOn(f);
    expect(alive()).toBe(true);
    expect(E.game.score).toBe(100);
  });
  it.each([5, 16, 29, 33])('a jump on frame %i is mistimed and Mac is hit', f => {
    jumpOn(f);
    expect(alive()).toBe(false);
  });

  it('a barrel passing just out of reach behind Mac does not hit him', () => {
    placeHero(floor, 100);
    const b = barrel(floor, 114, 1);   // rolling away
    frames(30);
    expect(alive()).toBe(true);
    expect(b.x).toBeGreaterThan(114);
  });

  it('every frame of a run, an overlap of boxes and a death happen on the same frame', () => {
    barrel(floor, 60, 1); barrel(floor, 180, -1);
    for (let i = 0; i < 200 && alive(); i++) {
      E.update();
      const touching = E.hazards.some(z => overlap(heroBox(E.hero), zbox(z)));
      expect(touching).toBe(!alive());
    }
  });
});

describe('hammer', () => {
  let floor;
  beforeEach(() => { const L = setupLevel(STAGE.tower); floor = L.P[0]; placeHero(floor, 100, { hammer: HAMMER_TIME, face: 1 }); });

  it('smashes a barrel rolling in from the front', () => {
    const b = barrel(floor, 130, -1);
    frames(40);
    expect(b.dead).toBe(true);
    expect(alive()).toBe(true);
    expect([300, 800]).toContain(E.game.score);
  });
  it('does not protect Mac from behind', () => {
    barrel(floor, 70, 1);
    until(() => !alive(), 60);
    expect(alive()).toBe(false);
  });
  it('smashes fires for 500', () => {
    E.hazards.push(Object.assign(E.newFire(floor, 125), { dir: -1, t: 1 }));
    frames(60);
    expect(E.hazards.length).toBe(0);
    expect(E.game.score).toBe(500);
  });
  it('cannot smash springs — they still hit', () => {
    E.hazards.push({ type: 'spring', state: 'drop', x: 100, y: 200, vx: 0, vy: 0, w: 10, h: 9, squash: 0 });
    until(() => !alive(), 60);
    expect(alive()).toBe(false);
  });
  it('blocks jumping and climbing while held', () => {
    tap('jump'); frames(1);
    expect(E.hero.state).toBe('ground');
    const l = E.L.ladders.find(l => l.lo === floor);
    placeHero(floor, l.x, { hammer: HAMMER_TIME });
    hold('up'); frames(5);
    expect(E.hero.state).toBe('ground');
  });
  it('runs out after HAMMER_TIME frames', () => {
    frames(HAMMER_TIME);
    expect(E.hero.hammer).toBe(0);
  });
});

describe('the boss and fires', () => {
  it('touching KRANK is fatal', () => {
    const L = setupLevel(STAGE.tower);
    placeHero(L.boss.plat, E.boss.x + 18);
    E.boss.x = L.boss.max; E.boss.walkDir = -1;
    hold('left');
    until(() => !alive(), 120);
    expect(alive()).toBe(false);
    expect(overlap(heroBox(E.hero), { x: E.boss.x - 16, y: E.boss.y - 44, w: 32, h: 44 })).toBe(true);
  });
  it('a fire walking into Mac kills him', () => {
    const L = setupLevel(STAGE.tower);
    placeHero(L.P[0], 100);
    E.hazards.push(Object.assign(E.newFire(L.P[0], 120), { dir: -1, t: 1 }));
    until(() => !alive(), 200);
    expect(alive()).toBe(false);
  });
});

describe('falling', () => {
  let floor;
  beforeEach(() => { floor = setupLevel(STAGE.tower).P[0]; });
  const dropFrom = h => {
    placeHero(floor, 60);
    Object.assign(E.hero, { state: 'air', plat: null, y: floor.y1 - h, peakY: floor.y1 - h, vy: 0, vx: 0 });
    until(() => E.hero.state !== 'air', 200);
  };
  it(`survives a drop of exactly DEATH_DROP (${DEATH_DROP}px)`, () => {
    dropFrom(DEATH_DROP);
    expect(alive()).toBe(true);
    expect(E.hero.y).toBe(floor.y1);
  });
  it('dies from a drop 1px further', () => {
    dropFrom(DEATH_DROP + 1);
    expect(alive()).toBe(false);
  });
  it('walking off a ledge drops him and a long fall kills', () => {
    const L = E.L, ledge = L.P[1];               // 8..100 at y=208, floor 40px below
    placeHero(ledge, 96); hold('right');
    until(() => E.hero.state !== 'ground', 30);
    expect(E.hero.state).toBe('air');
    until(() => E.hero.state !== 'air', 200);
    expect(alive()).toBe(false);
  });
  it('a gap jump between level ledges lands safely on the far side', () => {
    const L = E.L, a = L.P[1], b = L.P[2];      // 8..100 and 116..216, both y=208
    placeHero(a, 98); hold('right'); tap('jump');
    until(() => E.hero.state === 'ground' && E.hero.plat !== a, 120);
    expect(alive()).toBe(true);
    expect(E.hero.plat).toBe(b);
  });
  it('platforms are one-way: jumping up through one lands on top of it', () => {
    const L = E.L, ledge = L.P[1];
    placeHero(floor, 50);
    Object.assign(E.hero, { state: 'air', plat: null, y: ledge.y1 + 5, peakY: ledge.y1 + 5, vy: -2.2, vx: 0 });
    until(() => E.hero.state !== 'air', 200);
    expect(E.hero.plat).toBe(ledge);
    expect(E.hero.y).toBe(ledge.y1);
    expect(alive()).toBe(true);
  });
  it('bounces off the side walls mid-jump', () => {
    placeHero(floor, 8); hold('left'); tap('jump');
    frames(8);
    expect(E.hero.vx).toBeGreaterThan(0);
    expect(E.hero.x).toBeGreaterThanOrEqual(5);
  });
  it('landing on a sloped girder puts the feet exactly on the slope', () => {
    const L = setupLevel(STAGE.girders), g = L.P[2];     // 20..224, 181 → 177
    placeHero(g, 120); tap('jump'); hold('right');
    until(() => E.hero.state === 'ground', 100);
    expect(E.hero.plat).toBe(g);
    expect(E.hero.y).toBeCloseTo(surf(g, E.hero.x), 10);
  });
});

describe('ladders', () => {
  let L;
  beforeEach(() => { L = setupLevel(STAGE.girders); });
  const ladder = (x, lo) => L.ladders.find(l => l.x === x && l.lo === L.P[lo]);
  it('snaps onto a ladder within 4px and climbs to the platform above', () => {
    const l = ladder(184, 0);
    placeHero(L.P[0], l.x - 4); hold('up');
    frames(1);
    expect(E.hero.state).toBe('climb');
    expect(E.hero.x).toBe(l.x);
    until(() => E.hero.state === 'ground', 200);
    expect(E.hero.plat).toBe(l.up);
    expect(E.hero.y).toBe(l.top);
  });
  it('does not grab a ladder 5px away', () => {
    const l = ladder(184, 0);
    placeHero(L.P[0], l.x - 5); hold('up');
    frames(3);
    expect(E.hero.state).toBe('ground');
  });
  it('climbs down from the top', () => {
    const l = ladder(184, 0);
    placeHero(l.up, l.x + 2); hold('down');
    until(() => E.hero.state === 'ground' && E.hero.plat === l.lo, 200);
    expect(E.hero.plat).toBe(l.lo);
  });
  it('a broken ladder stops partway and never reaches the top', () => {
    const l = ladder(96, 0);
    expect(l.broken).toBe(true);
    placeHero(L.P[0], l.x); hold('up');
    frames(200);
    expect(E.hero.state).toBe('climb');
    expect(E.hero.y).toBeCloseTo(l.brokenTop);
  });
  it('a barrel coming down the ladder hits a climbing dog', () => {
    const l = ladder(184, 0);
    E.hero.x = l.x; E.hero.y = l.bot - 10; E.hero.state = 'climb'; E.hero.ladder = l; E.hero.plat = null;
    E.hazards.push({ type: 'barrel', state: 'ladder', x: l.x, y: l.top, lad: l, plat: l.up, dir: 1, vx: 0, vy: 0, rot: 0, w: 10, h: 10, bounce: 0 });
    until(() => !alive(), 60);
    expect(alive()).toBe(false);
  });
});

describe('items', () => {
  it('walking into a gem collects it', () => {
    const L = setupLevel(STAGE.girders), gem = L.items.find(i => i.type === 'gem');
    const p = L.P.find(p => gem.x >= p.x1 && gem.x <= p.x2 && Math.abs(surf(p, gem.x) - gem.y) < 0.01);
    placeHero(p, gem.x - 12); hold('right');
    until(() => gem.taken, 30);
    expect(gem.taken).toBe(true);
    expect(E.game.score).toBe(300);
  });
  it('walking under a hammer does not pick it up; jumping into it does', () => {
    const L = setupLevel(STAGE.girders), ham = L.items.find(i => i.type === 'hammer'), p = L.P[1];
    placeHero(p, ham.x - 10); hold('right');
    frames(24);
    expect(ham.taken).toBe(false);
    placeHero(p, ham.x); hold(); tap('jump');
    until(() => ham.taken, 40);
    expect(ham.taken).toBe(true);
    expect(E.hero.hammer).toBeGreaterThan(0);
  });
  it('the last power cell wins the tower stage', () => {
    const L = setupLevel(STAGE.tower);
    const cells = L.items.filter(i => i.type === 'cell');
    for (const c of cells.slice(1)) E.collect(c);
    expect(L.cellsLeft).toBe(1);
    const c = cells[0], p = L.P.find(p => c.x >= p.x1 && c.x <= p.x2 && Math.abs(surf(p, c.x) - c.y) < 0.01);
    placeHero(p, c.x + 10); hold('left');
    until(() => E.game.state === 'win', 30);
    expect(E.game.state).toBe('win');
  });
});

describe('lifts', () => {
  let L, up, down;
  beforeEach(() => { L = setupLevel(STAGE.lifts); [up, down] = L.cols; });
  const ride = (col, y) => { const p = col.lifts[0]; p.y1 = p.y2 = y; placeHero(p, (p.x1 + p.x2) / 2); return p; };

  it('Mac moves with the lift he stands on', () => {
    const p = ride(up, 200);
    frames(20);
    expect(E.hero.plat).toBe(p);
    expect(E.hero.y).toBe(p.y1);
    expect(p.y1).toBeLessThan(200);
  });
  it('a rising lift crushes him at the top of the shaft', () => {
    ride(up, up.minY + 10);
    until(() => !alive(), 60);
    expect(alive()).toBe(false);
  });
  it('a descending lift carries him into the floor — he dies, he is not teleported to the top', () => {
    ride(down, H - 20);
    let minY = E.hero.y;
    for (let i = 0; i < 120 && alive(); i++) { E.update(); if (alive()) minY = Math.min(minY, E.hero.y); }
    expect(alive()).toBe(false);
    expect(minY).toBeGreaterThan(H - 21);   // never jumped back up the shaft
  });
  it('a falling dog lands on a lift that rises into him', () => {
    const p = up.lifts[0]; p.y1 = p.y2 = 200;
    placeHero(L.P[0], 30);
    Object.assign(E.hero, { state: 'air', plat: null, x: 68, y: 190, peakY: 190, vy: 0.5, vx: 0 });
    until(() => E.hero.state !== 'air', 60);
    expect(E.hero.plat).toBe(p);
    expect(alive()).toBe(true);
  });
});

describe('conveyors and crates', () => {
  it('a belt carries a standing dog along', () => {
    const L = setupLevel(STAGE.foundry), belt = L.P[1];
    placeHero(belt, 50);
    frames(10);
    expect(E.hero.x).toBeCloseTo(50 + 10 * belt.conv);
  });
  it('a crate riding off a belt lands on the belt below', () => {
    const L = setupLevel(STAGE.foundry), top = L.P[4], mid = L.P[3];
    const c = { type: 'crate', state: 'ride', x: 90, y: top.y1, plat: top, vx: 0, vy: 0, w: 9, h: 9 };
    E.hazards.push(c); placeHero(L.P[0], 200);
    until(() => c.state === 'ride' && c.plat === mid, 120);
    expect(c.plat).toBe(mid);
    expect(c.y).toBe(mid.y1);
  });
  it('a crate landing on solid floor smashes', () => {
    const L = setupLevel(STAGE.foundry);
    const c = { type: 'crate', state: 'fall', x: 112, y: 230, plat: null, vx: 0, vy: 0, w: 9, h: 9 };
    E.hazards.push(c); placeHero(L.P[7], 200);
    frames(30);
    expect(E.hazards.includes(c)).toBe(false);
  });
});

describe('barrels vs platforms', () => {
  it('a barrel rolling off a girder end falls and keeps rolling on the girder below', () => {
    const L = setupLevel(STAGE.girders), from = L.P[5], to = L.P[4];
    const b = barrel(from, 172, 1);
    placeHero(L.P[0], 200);
    until(() => b.state === 'roll' && b.plat === to, 200);
    expect(b.plat).toBe(to);
    expect(b.y).toBeCloseTo(surf(to, b.x), 10);
  });
});

describe('springs (lift shaft)', () => {
  it('bounce along the top girder, then drop clear of the climbing ladder', () => {
    const L = setupLevel(STAGE.lifts);
    const l = L.ladders.find(l => l.up === L.top);
    // The drop column must not touch a dog on that ladder at any height.
    for (let y = l.top; y <= l.bot; y += 1) {
      expect(overlap(heroBox({ x: l.x, y }), zbox({ x: L.dropX, y: y + 4, w: 10, h: 9 }))).toBe(false);
    }
    E.hero.x = l.x; E.hero.y = (l.top + l.bot) / 2; E.hero.state = 'climb'; E.hero.ladder = l; E.hero.plat = null;
    E.boss.timer = 1; E.boss.act = 'idle';
    let sawDrop = false;
    for (let i = 0; i < 400; i++) {
      E.update();
      if (E.hazards.some(z => z.type === 'spring' && z.state === 'drop' && z.y > l.top)) sawDrop = true;
      E.boss.timer = 1e9;
    }
    expect(sawDrop).toBe(true);
    expect(alive()).toBe(true);
  });
});
