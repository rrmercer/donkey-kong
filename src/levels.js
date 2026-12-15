import { W } from './config.js';
import { rnd, pick, surf } from './util.js';

export function plat(x1, y1, x2, y2, o = {}) { return Object.assign({ x1, y1, x2, y2, conv: 0, kind: 'girder' }, o); }
export function lad(x, lo, up, broken = false) { return { x, lo, up, broken }; }
export function it(type, p, x) { return { type, p, x }; }

export const THEMES = [
  { sky: ['#0b0d2a', '#1b1650', '#40205f'], beam: { hi: '#a6f6f8', main: '#2fb8c6', dk: '#126a78' }, ladder: '#ffd34d', city: '#100e2c', winA: 'rgba(255,215,106,0.45)', accent: '#2fb8c6' },
  { sky: ['#160806', '#33110a', '#5a2310'], beam: { hi: '#ffd8a0', main: '#d4852f', dk: '#6e3a10' }, ladder: '#8fd3ff', city: '#1e0c07', winA: 'rgba(255,140,60,0.4)', accent: '#d4852f' },
  { sky: ['#03141a', '#062b34', '#0d4650'], beam: { hi: '#d8ffb8', main: '#7cc94f', dk: '#356b1e' }, ladder: '#ffd166', city: '#04181c', winA: 'rgba(110,240,255,0.35)', accent: '#7cc94f' },
  { sky: ['#0b0617', '#23103d', '#3f1c5c'], beam: { hi: '#f2d0ff', main: '#b46ee6', dk: '#5a2c84' }, ladder: '#7ef0c0', city: '#120822', winA: 'rgba(200,160,255,0.35)', accent: '#b46ee6', rain: true },
];

export const LEVELS = [
  {
    name: 'GIRDER RUN', theme: 0, type: 'barrels', tempo: 9,
    music: [0, null, 12, null, 7, null, 12, null, 5, null, 12, null, 7, null, 3, 5],
    build: () => ({
      P: [plat(0, 248, 224, 244), plat(0, 211, 204, 215), plat(20, 181, 224, 177), plat(0, 141, 204, 145),
        plat(20, 111, 224, 107), plat(0, 71, 204, 75), plat(84, 46, 140, 46)],
      ladders: [lad(184, 0, 1), lad(96, 0, 1, true), lad(36, 1, 2), lad(84, 1, 2), lad(150, 1, 2, true), lad(60, 2, 3, true),
        lad(110, 2, 3), lad(188, 2, 3), lad(40, 3, 4), lad(96, 3, 4, true), lad(150, 3, 4), lad(168, 4, 5), lad(96, 4, 5, true), lad(124, 5, 6)],
      items: [it('hammer', 1, 160), it('hammer', 4, 52), it('gem', 3, 176), it('gem', 5, 150)],
      start: [0, 44], boss: [5, 40], goal: 6, cage: [6, 100], furnace: [0, 14], pile: 'drums',
    }),
  },
  {
    name: 'CRATE FOUNDRY', theme: 1, type: 'crates', tempo: 8,
    music: [0, 0, null, 0, 12, null, 10, null, 0, 0, null, 0, 15, null, 12, 10],
    build: () => ({
      P: [plat(0, 248, 224, 248),
        plat(8, 208, 96, 208, { kind: 'belt', conv: 0.5 }), plat(128, 208, 216, 208, { kind: 'belt', conv: -0.5 }),
        plat(24, 168, 200, 168, { kind: 'belt', conv: 0.5, flip: true }),
        plat(8, 128, 96, 128, { kind: 'belt', conv: 0.5 }), plat(128, 128, 216, 128, { kind: 'belt', conv: -0.5 }),
        plat(0, 88, 72, 88), plat(152, 88, 224, 88), plat(160, 56, 208, 56)],
      ladders: [lad(24, 0, 1), lad(80, 0, 1), lad(144, 0, 2), lad(200, 0, 2), lad(40, 1, 3), lad(88, 1, 3), lad(136, 2, 3, true), lad(184, 2, 3),
        lad(32, 3, 4), lad(72, 3, 4, true), lad(152, 3, 5), lad(192, 3, 5), lad(64, 4, 6), lad(176, 5, 7), lad(196, 7, 8)],
      items: [it('hammer', 1, 56), it('hammer', 5, 204), it('gem', 3, 112), it('gem', 6, 58)],
      start: [0, 44], boss: [6, 34], goal: 8, cage: [8, 176], furnace: [0, 112], pile: 'crates',
    }),
  },
  {
    name: 'LIFT SHAFT', theme: 2, type: 'springs', tempo: 10,
    music: [0, 7, 12, 7, 3, 10, 15, 10, 5, 12, 17, 12, 7, 14, 19, 14],
    build: () => ({
      P: [plat(0, 248, 52, 248), plat(84, 196, 124, 196), plat(84, 136, 124, 136), plat(156, 222, 224, 222),
        plat(156, 172, 224, 172), plat(156, 122, 224, 122), plat(8, 72, 192, 72), plat(92, 44, 128, 44)],
      cols: [{ x1: 56, x2: 80, dir: -1, minY: 100, maxY: 262, n: 3 }, { x1: 128, x2: 152, dir: 1, minY: 100, maxY: 262, n: 3 }],
      ladders: [lad(104, 1, 2), lad(214, 3, 4), lad(170, 4, 5), lad(188, 5, 6), lad(100, 6, 7)],
      items: [it('gem', 2, 94), it('gem', 5, 214)],
      start: [0, 24], boss: [6, 36], goal: 7, cage: [7, 118], top: 6, dropX: 200, pile: 'springs', fires: [[4, 200]],
    }),
  },
  {
    name: 'POWER TOWER', theme: 3, type: 'cells', tempo: 9,
    music: [0, null, 1, null, 0, null, 6, null, 0, null, 1, null, 7, 6, 5, 3],
    build: () => ({
      P: [plat(0, 248, 224, 248), plat(8, 208, 100, 208), plat(116, 208, 216, 208), plat(16, 168, 208, 168),
        plat(24, 128, 96, 128), plat(112, 128, 200, 128), plat(32, 88, 192, 88)],
      ladders: [lad(40, 0, 1), lad(88, 0, 1), lad(136, 0, 2), lad(184, 0, 2), lad(24, 1, 3), lad(72, 1, 3, true), lad(152, 2, 3), lad(200, 2, 3),
        lad(48, 3, 4), lad(88, 3, 4), lad(136, 3, 5), lad(176, 3, 5), lad(40, 4, 6), lad(184, 5, 6)],
      items: [it('cell', 1, 16), it('cell', 2, 208), it('cell', 3, 112), it('cell', 4, 64), it('cell', 5, 160), it('cell', 6, 48),
        it('hammer', 2, 168), it('hammer', 4, 80)],
      start: [0, 112], boss: [6, 112, 76, 148], cage: { hang: true, x: 208, y: 70 }, fires: [[3, 30], [3, 194]],
    }),
  },
];

// Turn a level definition into runtime data. Art (background canvas) is attached lazily by the renderer.
export function buildLevel(idx, levels = LEVELS) {
  const def = levels[idx], d = def.build();
  const lv = { idx, name: def.name, type: def.type, theme: THEMES[def.theme], themeIdx: def.theme, music: def.music, tempo: def.tempo, P: d.P, cols: [], problems: [] };
  lv.ladders = d.ladders.map(l => {
    const lo = d.P[l.lo], up = d.P[l.up], top = surf(up, l.x), bot = surf(lo, l.x);
    if (l.x < lo.x1 || l.x > lo.x2 || l.x < up.x1 || l.x > up.x2) lv.problems.push(`ladder at x=${l.x} hangs off a platform`);
    return { x: l.x, lo, up, top, bot, broken: l.broken, brokenTop: bot - (bot - top) * 0.45 };
  });
  lv.items = d.items.map(i => ({ type: i.type, x: i.x, y: surf(d.P[i.p], i.x), taken: false }));
  for (const c of d.cols || []) {
    const col = Object.assign({}, c, { lifts: [] }), span = c.maxY - c.minY;
    for (let k = 0; k < c.n; k++) {
      const y = c.minY + span * k / c.n, p = plat(c.x1, y, c.x2, y, { kind: 'lift', col });
      col.lifts.push(p); lv.P.push(p);
    }
    lv.cols.push(col);
  }
  lv.start = { plat: d.P[d.start[0]], x: d.start[1] };
  const bp = d.P[d.boss[0]];
  lv.boss = { plat: bp, x: d.boss[1], y: surf(bp, d.boss[1]), min: d.boss[2], max: d.boss[3] };
  lv.goal = d.goal != null ? d.P[d.goal] : null;
  lv.cage = d.cage.hang ? Object.assign({}, d.cage) : { x: d.cage[1], y: surf(d.P[d.cage[0]], d.cage[1]) };
  if (d.furnace) { const fp = d.P[d.furnace[0]]; lv.furnace = { plat: fp, x: d.furnace[1], y: surf(fp, d.furnace[1]), flare: 0 }; }
  lv.bottom = d.P[0]; lv.top = d.top != null ? d.P[d.top] : null; lv.dropX = d.dropX; lv.pile = d.pile; lv.fires = d.fires || [];
  lv.cellsLeft = lv.items.filter(i => i.type === 'cell').length;
  lv.stars = Array.from({ length: 26 }, () => ({ x: rnd(W) | 0, y: rnd(150) | 0, p: rnd(200) | 0, c: pick(['#fff', '#cfe8ff', '#ffe9b0']) }));
  return lv;
}
