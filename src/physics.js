// Pure collision geometry. Everything here takes its inputs explicitly so it can be tested alone.
import { surf } from './util.js';

// The platform an object falling from py to ny lands on at x (one-way platforms: only from above).
// Lifts get a little extra tolerance because they move up into a falling object.
export function landCheck(P, x, py, ny) {
  let best = null, by = 1e9;
  for (const p of P) {
    if (x < p.x1 || x > p.x2) continue;
    const s = surf(p, x), tol = p.kind === 'lift' ? 2 : 0.5;
    if (py <= s + tol && ny >= s && s < by) { best = p; by = s; }
  }
  return best;
}
// A platform whose surface is within tol of y at x (used to walk from one platform onto a touching one).
export function platformAt(P, x, y, tol, not) {
  for (const p of P) {
    if (p === not || x < p.x1 || x > p.x2) continue;
    if (Math.abs(surf(p, x) - y) <= tol) return p;
  }
  return null;
}

// Hit boxes. Positions are feet-centred: (x, y) is the middle of the bottom edge.
export const heroBox = h => ({ x: h.x - 3, y: h.y - 13, w: 6, h: 12 });
export const pickupBox = h => ({ x: h.x - 4, y: h.y - 16, w: 8, h: 16 });
// The hammer alternates between raised (over the head) and swung down (in front) every 8 frames.
export const hammerUp = h => ((h.hammer >> 3) & 1) === 0;
export function hammerBox(h) {
  return hammerUp(h) ? { x: h.x - 5, y: h.y - 26, w: 10, h: 11 }
    : { x: h.face > 0 ? h.x + 3 : h.x - 16, y: h.y - 13, w: 13, h: 13 };
}
// Hazard boxes are inset by a pixel so grazes feel fair.
export const zbox = z => ({ x: z.x - z.w / 2 + 1, y: z.y - z.h + 1, w: z.w - 2, h: z.h - 2 });
export const bossBox = b => ({ x: b.x - 16, y: b.y - 44, w: 32, h: 44 });
export function itemBox(i) {
  if (i.type === 'hammer') return { x: i.x - 4, y: i.y - 28, w: 8, h: 11 };
  if (i.type === 'cell') return { x: i.x - 4, y: i.y - 12, w: 8, h: 12 };
  return { x: i.x - 4, y: i.y - 11, w: 8, h: 10 };
}
// Did the hero clear hazard z with a jump? (feet above its top, close horizontally)
export const jumpedOver = (h, z) => Math.abs(z.x - h.x) < 7 && h.y <= z.y - z.h + 1 && z.y - h.y < 30;
