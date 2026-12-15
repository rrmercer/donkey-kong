// Level data sanity: every ladder, item and route actually works.
import { describe, it, expect } from 'vitest';
import { LEVELS, THEMES, buildLevel } from '../src/levels.js';
import { surf } from '../src/util.js';
import { buildGraph, plan, nodeOf } from '../src/autopilot.js';

describe.each(LEVELS.map((l, i) => [l.name, i]))('%s', (_, idx) => {
  const L = buildLevel(idx);
  it('has no ladders hanging off platforms', () => expect(L.problems).toEqual([]));
  it('ladders join the surfaces they claim to', () => {
    for (const l of L.ladders) {
      expect(l.top).toBeCloseTo(surf(l.up, l.x));
      expect(l.bot).toBeCloseTo(surf(l.lo, l.x));
      expect(l.bot).toBeGreaterThan(l.top);
      expect(l.brokenTop).toBeGreaterThan(l.top);
    }
  });
  it('every item sits on a platform surface', () => {
    for (const i of L.items) expect(L.P.some(p => i.x >= p.x1 && i.x <= p.x2 && Math.abs(surf(p, i.x) - i.y) < 1e-9)).toBe(true);
  });
  it('the boss, start and cage are on screen', () => {
    for (const [x, y] of [[L.start.x, surf(L.start.plat, L.start.x)], [L.boss.x, L.boss.y], [L.cage.x, L.cage.y]]) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(224);
      expect(y).toBeGreaterThan(0); expect(y).toBeLessThanOrEqual(256);
    }
  });
  it('the goal (or every power cell) is reachable from the start', () => {
    const g = buildGraph(L), from = nodeOf(L, L.start.plat);
    const targets = L.goal ? [{ node: L.goal }] : L.items.filter(i => i.type === 'cell').map(i => ({ node: L.P.find(p => p.kind !== 'lift' && i.x >= p.x1 && i.x <= p.x2 && Math.abs(surf(p, i.x) - i.y) < 1e-9), x: i.x }));
    for (const t of targets) expect(plan(g, from, L.start.x, [t])).not.toBe(null);
  });
  it('uses a real theme', () => expect(THEMES).toContain(L.theme));
});

it('every build is a fresh copy (retries cannot leak state between games)', () => {
  const a = buildLevel(0), b = buildLevel(0);
  a.items[0].taken = true; a.P[0].y1 = 0;
  expect(b.items[0].taken).toBe(false);
  expect(b.P[0].y1).toBe(248);
});
it('reports ladders that hang off a platform', () => {
  const bad = [{ ...LEVELS[0], build: () => ({ ...LEVELS[0].build(), ladders: [{ x: 300, lo: 0, up: 1, broken: false }] }) }];
  expect(buildLevel(0, bad).problems.length).toBe(1);
});
