// Game-logic randomness is seedable so a run can be replayed exactly (tests, recordings).
// Rendering uses its own unseeded random so drawing never perturbs the simulation.
let seed = null;
export function seedRandom(s) { seed = s == null ? null : s >>> 0; }
export function random() {
  if (seed === null) return Math.random();
  // mulberry32
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rnd = (a = 1, b) => b === undefined ? random() * a : a + random() * (b - a);
export const pick = a => a[Math.floor(random() * a.length)];
export const vrnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const vpick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
// Height of a (possibly sloped) platform's top surface at x.
export const surf = (p, x) => p.x2 === p.x1 ? p.y1 : p.y1 + (p.y2 - p.y1) * (x - p.x1) / (p.x2 - p.x1);
export const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const pad = (n, l) => String(n).padStart(l, '0');
export const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export function mix(a, b, k) {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
