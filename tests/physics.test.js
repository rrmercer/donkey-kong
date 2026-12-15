// Pure collision geometry: boxes, overlap rules, landing and platform lookup.
import { describe, it, expect } from 'vitest';
import { landCheck, platformAt, heroBox, pickupBox, hammerBox, hammerUp, zbox, bossBox, itemBox, jumpedOver } from '../src/physics.js';
import { overlap, surf } from '../src/util.js';
import { plat } from '../src/levels.js';

describe('overlap()', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  it.each([
    ['identical', { x: 0, y: 0, w: 10, h: 10 }, true],
    ['contained', { x: 2, y: 2, w: 2, h: 2 }, true],
    ['one pixel in on the right', { x: 9, y: 0, w: 5, h: 5 }, true],
    ['touching right edge', { x: 10, y: 0, w: 5, h: 5 }, false],
    ['touching bottom edge', { x: 0, y: 10, w: 5, h: 5 }, false],
    ['touching left edge', { x: -5, y: 0, w: 5, h: 5 }, false],
    ['diagonal corner touch', { x: 10, y: 10, w: 5, h: 5 }, false],
    ['sub-pixel overlap', { x: 9.9, y: 9.9, w: 5, h: 5 }, true],
    ['far away', { x: 50, y: 50, w: 5, h: 5 }, false],
  ])('%s', (_, b, want) => {
    expect(overlap(a, b)).toBe(want);
    expect(overlap(b, a)).toBe(want);   // symmetric
  });
});

describe('hit boxes', () => {
  it('hero body box is 6x12, centred on x, sitting 1px above the feet', () => {
    expect(heroBox({ x: 100, y: 200 })).toEqual({ x: 97, y: 187, w: 6, h: 12 });
  });
  it('pickup box reaches the ground but is wider and taller than the body', () => {
    const b = pickupBox({ x: 100, y: 200 });
    expect(b).toEqual({ x: 96, y: 184, w: 8, h: 16 });
  });
  it('hazard boxes are inset 1px on every side', () => {
    expect(zbox({ x: 50, y: 100, w: 10, h: 10 })).toEqual({ x: 46, y: 91, w: 8, h: 8 });
  });
  it('boss box covers the robot body above its feet', () => {
    expect(bossBox({ x: 40, y: 75 })).toEqual({ x: 24, y: 31, w: 32, h: 44 });
  });
  it.each([
    ['hammer', { x: -4, y: -28, w: 8, h: 11 }],
    ['cell', { x: -4, y: -12, w: 8, h: 12 }],
    ['gem', { x: -4, y: -11, w: 8, h: 10 }],
  ])('%s item box', (type, rel) => {
    const b = itemBox({ type, x: 60, y: 100 });
    expect(b).toEqual({ x: 60 + rel.x, y: 100 + rel.y, w: rel.w, h: rel.h });
  });
  it('a hammer floating overhead is out of reach while walking but reachable mid-jump', () => {
    const item = itemBox({ type: 'hammer', x: 100, y: 200 });
    expect(overlap(pickupBox({ x: 100, y: 200 }), item)).toBe(false);
    expect(overlap(pickupBox({ x: 100, y: 190 }), item)).toBe(true);
  });
  it('a gem on the floor is collected by walking into it', () => {
    expect(overlap(pickupBox({ x: 106, y: 200 }), itemBox({ type: 'gem', x: 100, y: 200 }))).toBe(true);
    expect(overlap(pickupBox({ x: 108, y: 200 }), itemBox({ type: 'gem', x: 100, y: 200 }))).toBe(false);
  });
});

describe('hammer swing', () => {
  it('alternates raised/down every 8 frames', () => {
    const phases = [600, 599, 593, 592, 591, 584, 583].map(hammer => hammerUp({ hammer }));
    expect(phases).toEqual([false, true, true, true, false, false, true]);
  });
  it('raised hammer covers the space over the head', () => {
    expect(hammerBox({ x: 100, y: 200, face: 1, hammer: 16 })).toEqual({ x: 95, y: 174, w: 10, h: 11 });
  });
  it('swung hammer covers the ground in front, mirrored when facing left', () => {
    expect(hammerBox({ x: 100, y: 200, face: 1, hammer: 8 })).toEqual({ x: 103, y: 187, w: 13, h: 13 });
    expect(hammerBox({ x: 100, y: 200, face: -1, hammer: 8 })).toEqual({ x: 84, y: 187, w: 13, h: 13 });
  });
  it('a swung hammer hits a rolling barrel in front but not one behind', () => {
    const hero = { x: 100, y: 248, face: 1, hammer: 8 };
    expect(overlap(hammerBox(hero), zbox({ x: 112, y: 248, w: 10, h: 10 }))).toBe(true);
    expect(overlap(hammerBox(hero), zbox({ x: 88, y: 248, w: 10, h: 10 }))).toBe(false);
  });
});

describe('landCheck()', () => {
  const floor = plat(0, 200, 100, 200), slope = plat(0, 150, 100, 140), lift = plat(0, 120, 100, 120, { kind: 'lift' });
  const P = [floor, slope, lift];
  it('lands when crossing a surface from above', () => {
    expect(landCheck(P, 50, 198, 201)).toBe(floor);
    expect(landCheck(P, 50, 200, 200)).toBe(floor);    // already exactly on it
  });
  it('is one-way: rising up through a platform never lands', () => {
    expect(landCheck(P, 50, 202, 199)).toBe(null);
  });
  it('ignores platforms that are not under x', () => {
    expect(landCheck(P, 101, 198, 201)).toBe(null);
    expect(landCheck(P, -0.1, 198, 201)).toBe(null);
  });
  it('includes the very ends of a platform', () => {
    expect(landCheck(P, 0, 198, 201)).toBe(floor);
    expect(landCheck(P, 100, 198, 201)).toBe(floor);
  });
  it('uses the sloped surface height at x', () => {
    expect(surf(slope, 50)).toBe(145);
    expect(landCheck(P, 50, 144, 146)).toBe(slope);
    expect(landCheck(P, 10, 144, 146)).toBe(null);   // surface is at 149 there
  });
  it('allows a 0.5px tolerance on girders but 2px on lifts (they move up into you)', () => {
    expect(landCheck(P, 50, 200.4, 203)).toBe(floor);
    expect(landCheck(P, 50, 200.6, 203)).toBe(null);
    expect(landCheck(P, 50, 121.9, 124)).toBe(lift);
    expect(landCheck(P, 50, 122.1, 124)).toBe(null);
  });
  it('picks the highest surface when one step crosses two platforms', () => {
    const a = plat(0, 100, 50, 100), b = plat(0, 102, 50, 102);
    expect(landCheck([b, a], 10, 99, 103)).toBe(a);
  });
  it('never tunnels: a fall at max speed from any height lands on the first surface below', () => {
    const P2 = [plat(0, 248, 224, 244), plat(0, 211, 204, 215), plat(20, 181, 224, 177)];
    for (let x = 21; x < 204; x += 7) {
      for (let y0 = 150; y0 < 176; y0 += 1.3) {
        let y = y0, vy = 0, hit = null;
        while (!hit && y < 300) { const py = y; vy = Math.min(vy + 0.1, 3.5); y += vy; hit = landCheck(P2, x, py, y); }
        expect(hit).toBe(P2[2]);
      }
    }
  });
});

describe('platformAt()', () => {
  const a = plat(0, 100, 50, 100), b = plat(50, 102, 100, 102);
  it('finds a touching platform within tolerance', () => {
    expect(platformAt([a, b], 60, 100, 3, a)).toBe(b);
  });
  it('excludes the platform you are leaving', () => {
    expect(platformAt([a, b], 50, 100, 3, a)).toBe(b);
    expect(platformAt([a], 50, 100, 3, a)).toBe(null);
  });
  it('returns null when the step is bigger than the tolerance', () => {
    expect(platformAt([a, b], 60, 100, 1, a)).toBe(null);
  });
});

describe('jumpedOver()', () => {
  const z = { x: 100, y: 248, h: 10 };
  it('counts when the hero is above the hazard top and close horizontally', () => {
    expect(jumpedOver({ x: 103, y: 239 }, z)).toBe(true);
  });
  it('does not count when level with it, too far sideways, or way above', () => {
    expect(jumpedOver({ x: 103, y: 240 }, z)).toBe(false);
    expect(jumpedOver({ x: 107, y: 230 }, z)).toBe(false);
    expect(jumpedOver({ x: 100, y: 218 }, z)).toBe(false);
  });
});
