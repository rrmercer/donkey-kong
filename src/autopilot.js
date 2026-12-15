// A bot that plays the game through the normal inputs (no cheats): it path-finds up the tower,
// and before every move it predicts where the hazards will be and picks an action that keeps
// Mac's hit box clear of theirs. Used for the attract/recording mode and the end-to-end tests.
import { W, H, WALK, JUMPV, GRAV, MAXFALL, CLIMB, DEATH_DROP } from './config.js';
import { surf, overlap } from './util.js';
import { landCheck, platformAt, heroBox, pickupBox, zbox, bossBox, itemBox } from './physics.js';
import * as E from './engine.js';
import { keys, pressed } from './input.js';

const K = 100;           // prediction horizon (frames) — longer than a jump or a full ladder climb
const MARGIN = 1;        // extra pixels around hazard boxes

// ---------- navigation graph: nodes are static platforms and lift columns ----------
export function nodeOf(L, p) { return p && p.kind === 'lift' ? p.col : p; }
const span = n => n.lifts ? [n.minY, n.maxY] : [Math.min(n.y1, n.y2), Math.max(n.y1, n.y2)];

export function buildGraph(L) {
  const nodes = [...L.P.filter(p => p.kind !== 'lift'), ...L.cols];
  const edges = new Map(nodes.map(n => [n, []]));
  for (const l of L.ladders) {
    if (l.broken) continue;
    const h = l.bot - l.top;
    edges.get(l.lo).push({ kind: 'climb', dir: -1, x: l.x, ladder: l, to: l.up, cost: h / CLIMB });
    edges.get(l.up).push({ kind: 'climb', dir: 1, x: l.x, ladder: l, to: l.lo, cost: h / CLIMB });
  }
  for (const a of nodes) {
    for (const b of nodes) {
      if (a === b || (!a.lifts && !b.lifts && !jumpableStatic(a, b))) continue;
      const [a0, a1] = span(a), [b0, b1] = span(b);
      if (a.lifts || b.lifts) { if (b1 < a0 - 20 || b0 > a1 + 26) continue; }
      const cost = 40 + (a.lifts || b.lifts ? 120 : 0);
      if (b.x1 - a.x2 >= 0 && b.x1 - a.x2 <= 16) edges.get(a).push({ kind: 'jump', dir: 1, x: a.x2 - 1, to: b, cost });
      if (a.x1 - b.x2 >= 0 && a.x1 - b.x2 <= 16) edges.get(a).push({ kind: 'jump', dir: -1, x: a.x1 + 1, to: b, cost });
    }
  }
  return { nodes, edges };
}
function jumpableStatic(a, b) {
  const ya = b.x1 >= a.x2 ? surf(a, a.x2) : surf(a, a.x1), yb = b.x1 >= a.x2 ? surf(b, b.x1) : surf(b, b.x2);
  return yb - ya >= -6 && yb - ya <= 18;
}

// Cheapest route from (node, x) to any target; returns the first edge to take (null = already there).
export function plan(graph, from, x, targets) {
  const best = new Map(), q = [{ n: from, x, cost: 0, first: null }];
  let win = null;
  while (q.length) {
    q.sort((a, b) => a.cost - b.cost);
    const s = q.shift();
    if (win && s.cost >= win.cost) break;
    for (const t of targets) {
      if (t.node !== s.n) continue;
      const c = s.cost + (t.x == null ? 0 : Math.abs(t.x - s.x) * 1.2);
      if (!win || c < win.cost) win = { cost: c, first: s.first, target: t };
    }
    if ((best.get(s.n) ?? Infinity) <= s.cost) continue;
    best.set(s.n, s.cost);
    for (const e of graph.edges.get(s.n) || []) {
      const walk = s.n.lifts ? 0 : Math.abs(e.x - s.x) * 1.2;
      const nx = e.kind === 'climb' ? e.x : (e.dir > 0 ? e.to.x1 + 3 : e.to.x2 - 3);
      q.push({ n: e.to, x: nx, cost: s.cost + walk + e.cost, first: s.first || e });
    }
  }
  return win;
}

// ---------- prediction ----------
const liftY = (p, t) => {
  const c = p.col, sp = c.maxY - c.minY;
  let y = p.y1 + c.dir * E.liftSpeed() * t;
  while (y < c.minY) y += sp;
  while (y > c.maxY) y -= sp;
  return y;
};
function platformsAt(L, t) {
  if (!L.cols.length) return L.P;
  return L.P.map(p => p.kind === 'lift' ? Object.assign({}, p, { y1: liftY(p, t), y2: liftY(p, t) }) : p);
}
// Future positions of one hazard for K frames, mirroring the hazard rules in engine.js minus the dice rolls.
// Random choices (a barrel taking a ladder) are covered pessimistically by also predicting that branch.
function trajectories(L, z, hx) {
  const out = [], P = L.P;
  const run = (s, t0, path) => {
    for (let t = t0; t <= K; t++) {
      if (s.mode === 'roll') {
        const p = s.plat, sl = p.y2 - p.y1, spd = Math.min(1.8, 1 + 0.12 * (E.game.round - 1));
        if (sl > 0.5) s.dir = 1; else if (sl < -0.5) s.dir = -1;
        s.x += s.dir * spd;
        const l = L.ladders.find(l => l.up === p && l !== s.lastLad && Math.abs(s.x - l.x) <= spd * 0.6);
        if (l && !s.branched) { s.lastLad = l; run({ ...s, mode: 'ladder', x: l.x, lad: l, branched: true }, t + 1, [...path, { x: l.x, y: s.y }]); }
        if (s.x < p.x1 || s.x > p.x2) { s.mode = 'fall'; s.vx = s.dir * 0.55; s.vy = 0; } else s.y = surf(p, s.x);
      } else if (s.mode === 'ladder') {
        s.y += 0.9; if (s.y >= s.lad.bot) { s.y = s.lad.bot; s.plat = s.lad.lo; s.mode = 'roll'; }
      } else if (s.mode === 'ride') {
        if (!s.plat.conv) { path.push(null); continue; }
        s.x += s.plat.conv;
        if (s.x < s.plat.x1 || s.x > s.plat.x2) { s.mode = 'fall'; s.vx = Math.sign(s.plat.conv) * 0.4; s.vy = 0; }
      } else if (s.mode === 'walk') {
        s.x += s.dir * s.spd;
        if (s.x < s.plat.x1 + 3) { s.x = s.plat.x1 + 3; s.dir = 1; }
        if (s.x > s.plat.x2 - 3) { s.x = s.plat.x2 - 3; s.dir = -1; }
        s.y = surf(s.plat, s.x);
      } else if (s.mode === 'line') {
        s.x += s.vx; s.y += s.vy;
      } else {   // airborne: fall | wild | spring | emerge
        const py = s.y;
        s.vy = Math.min(s.vy + s.g, s.max); s.x += s.vx; s.y += s.vy;
        if (s.mode === 'wild') {
          if (s.x < 6) { s.x = 6; s.vx = Math.abs(s.vx); } else if (s.x > W - 6) { s.x = W - 6; s.vx = -Math.abs(s.vx); }
        }
        if (s.mode === 'spring') {
          const T = L.top;
          if (s.hop && s.vy > 0 && py <= T.y1 && s.y >= T.y1 && s.x >= T.x1 && s.x <= T.x2) { s.y = T.y1; s.vy = -2.4; }
          if (s.hop && s.x > T.x2 + 2) { s.hop = false; s.vx = 0; s.x = L.dropX; }
        } else if (s.vy > 0) {
          const p = landCheck(P, s.x, py, s.y);
          if (p && p !== s.ignore) {
            s.y = surf(p, s.x);
            if (s.mode === 'wild' && p !== L.bottom) { s.vy = -1.3; s.ignore = p; s.vx = Math.max(-0.8, Math.min(0.8, (hx - s.x) * 0.012)); }
            else if (s.mode === 'fall' && z.type === 'crate') { s.mode = 'ride'; s.plat = p; }
            else if (s.mode === 'emerge') { s.mode = 'walk'; s.plat = p; s.dir = Math.sign(s.vx) || 1; }
            else { s.mode = 'roll'; s.plat = p; s.dir = s.vx >= 0 ? 1 : -1; }
          }
        }
      }
      path.push({ x: s.x, y: s.y });
    }
    out.push(path);
  };
  const base = { x: z.x, y: z.y, vx: z.vx || 0, vy: z.vy || 0, plat: z.plat, dir: z.dir, lastLad: z.lastLad, ignore: z.ignore };
  if (z.type === 'barrel') run({ ...base, mode: z.state === 'ladder' ? 'ladder' : z.state === 'roll' ? 'roll' : 'fall', lad: z.lad, g: GRAV, max: 4 }, 1, []);
  else if (z.type === 'wild') run({ ...base, mode: 'wild', g: 0.08, max: 3 }, 1, []);
  else if (z.type === 'crate') run({ ...base, mode: z.state === 'ride' ? 'ride' : 'fall', g: 0.1, max: 3.5 }, 1, []);
  else if (z.type === 'spring') run({ ...base, mode: 'spring', hop: z.state === 'hop', g: 0.12, max: 99 }, 1, []);
  else if (z.state === 'emerge') run({ ...base, mode: 'emerge', g: 0.08, max: 99 }, 1, []);
  else if (z.state === 'climb') run({ ...base, mode: 'line', vx: 0, vy: z.cdir * (0.35 + E.game.round * 0.05) * 0.8 }, 1, []);
  else {
    // Fires wander: assume either direction.
    const spd = 0.35 + E.game.round * 0.05;
    run({ ...base, mode: 'walk', spd }, 1, []); run({ ...base, mode: 'walk', spd, dir: -z.dir }, 1, []);
  }
  return out;
}
// threats[t-1] = boxes the hero must avoid t frames from now.
function predictThreats(L, memo, hx) {
  const threats = Array.from({ length: K }, () => []);
  for (const z of E.hazards) {
    for (const path of trajectories(L, z, hx)) {
      path.forEach((p, i) => {
        if (!p) return;
        const b = zbox({ x: p.x, y: p.y, w: z.w, h: z.h });
        threats[i].push({ x: b.x - MARGIN, y: b.y - MARGIN, w: b.w + 2 * MARGIN, h: b.h + 2 * MARGIN, z });
      });
    }
  }
  const bm = memo.get(E.boss) || { vx: 0 };
  for (let t = 1; t <= K; t++) {
    const bb = bossBox({ x: E.boss.x + bm.vx * t, y: E.boss.y });
    threats[t - 1].push({ x: bb.x - 2, y: bb.y, w: bb.w + 4, h: bb.h, boss: true });
  }
  return threats;
}

// Simulate a jump from the hero's current spot. Returns per-frame positions and where/how it lands.
export function simJump(L, h, dir, maxT = 90) {
  let x = h.x, y = h.y, vx = dir * WALK, vy = -JUMPV, peak = y;
  const path = [{ x, y }];          // frame 1: take-off frame, hero hasn't moved yet
  for (let t = 2; t <= maxT; t++) {
    const py = y;
    vy = Math.min(vy + GRAV, MAXFALL); x += vx; y += vy;
    if (x < 5) { x = 5; vx = -vx; } else if (x > W - 5) { x = W - 5; vx = -vx; }
    if (y < peak) peak = y;
    path.push({ x, y });
    if (vy > 0) {
      const P = platformsAt(L, t), p = landCheck(P, x, py, y);
      if (p) {
        const ly = surf(p, x), real = p.kind === 'lift' ? L.P[P.indexOf(p)] : p;
        path[path.length - 1].y = ly;
        return { path, plat: real, landT: t, fatal: ly - peak > DEATH_DROP || ly > H };
      }
    }
    if (y > H + 10) break;
  }
  return { path, plat: null, landT: maxT, fatal: true };
}

// Hero positions over the next K frames for a ground/ladder action. null entries = unchanged.
function walkPath(L, h, dir, stopX) {
  const path = []; let x = h.x, conv = h.plat.conv || 0, p = h.plat;
  for (let t = 1; t <= K; t++) {
    if (p.flip && (E.game.t + t) % 360 === 0) conv = -conv;
    if (dir && (stopX == null || Math.abs(x - stopX) > 0.5)) x += dir * WALK;
    x = Math.max(5, Math.min(W - 5, x + conv));
    let y = p.kind === 'lift' ? liftY(p, t) : surf(p, x);
    if (x < p.x1 || x > p.x2) {
      // Stepping off an edge (or being carried off by a belt) — fine only onto a touching platform.
      const np = platformAt(L.P, x, y, 3, p);
      if (!np) { path.fatal = t; break; }
      p = np; conv = p.conv || 0; y = surf(p, x);
    }
    if (p.kind === 'lift') {
      const raw = p.y1 + p.col.dir * E.liftSpeed() * t;
      if (raw > H || raw < p.col.minY + 4) { path.fatal = t; break; }   // into the floor / crushed at the top
    }
    path.push({ x, y });
  }
  return path;
}
function climbPath(h, l, dir) {
  const path = []; let y = h.state === 'climb' ? h.y : (dir < 0 ? l.bot : l.top + 1);
  const lim = l.broken ? l.brokenTop : l.top;
  for (let t = 1; t <= K; t++) {
    if (dir < 0) y = Math.max(lim, y - CLIMB); else if (dir > 0) y = Math.min(l.bot, y + CLIMB);
    path.push({ x: l.x, y });
  }
  return path;
}
function jumpPath(L, h, dir) {
  const j = simJump(L, h, dir);
  const path = j.path.slice(0, K), last = path[path.length - 1];
  while (path.length < K) path.push(j.plat && j.plat.kind === 'lift' ? { x: last.x, y: liftY(j.plat, path.length + 1) } : last);
  return { path, j };
}
// First frame at which a path runs into a predicted threat (Infinity if never).
function firstHit(path, threats, hammer) {
  if (path.fatal) return path.fatal;
  for (let t = 0; t < path.length; t++) {
    const hb = heroBox(path[t]);
    for (const b of threats[t]) {
      if (hammer && !b.boss && b.z.type !== 'spring') continue;
      if (overlap(hb, b)) return t + 1;
    }
  }
  return Infinity;
}
const grabsHammer = (L, path) => L.items.some(i => i.type === 'hammer' && !i.taken && path.some(p => overlap(pickupBox(p), itemBox(i))));

// ---------- the bot ----------
export function createAutopilot() {
  let graph = null, level = null, climbing = 0, lastEdge = null;
  const memo = new WeakMap();
  const bot = { decisions: 0, deaths: 0 };

  function remember() {
    for (const z of E.hazards) {
      const m = memo.get(z);
      memo.set(z, { px: z.x, py: z.y, vx: m ? z.x - m.px : 0, vy: m ? z.y - m.py : 0 });
    }
    const m = memo.get(E.boss);
    memo.set(E.boss, { px: E.boss.x, vx: m ? E.boss.x - m.px : 0 });
  }

  function targets(L) {
    if (L.goal) return [{ node: L.goal, x: null }];
    return L.items.filter(i => i.type === 'cell' && !i.taken).map(i => ({ node: L.P.find(p => p.kind !== 'lift' && i.x >= p.x1 && i.x <= p.x2 && Math.abs(surf(p, i.x) - i.y) < 0.01), x: i.x }));
  }

  function choose(L, h) {
    const here = nodeOf(L, h.plat);
    const route = plan(graph, here, h.x, targets(L));
    if (!route) return { walk: 0 };
    const e = route.first;
    if (!e) return { walk: Math.sign(route.target.x - h.x) * (Math.abs(route.target.x - h.x) > 1), stopX: route.target.x };
    lastEdge = e;
    if (e.kind === 'climb') {
      if (Math.abs(h.x - e.x) <= 1) return { climb: e.dir, ladder: e.ladder };
      return { walk: Math.sign(e.x - h.x), stopX: e.x };
    }
    // Jump edge. On a lift, any jump that lands somewhere closer to the goal will do.
    const options = here.lifts ? graph.edges.get(here).filter(o => o.kind === 'jump') : [e];
    // A lift about to carry Mac into the floor or the ceiling: take any landing at all.
    const doomed = here.lifts && (here.dir > 0 ? h.y > H - 30 : h.y < here.minY + 30);
    for (const o of options) {
      if (here.lifts && o !== e && !doomed) {
        const r = plan(graph, o.to, o.dir > 0 ? o.to.x1 + 3 : o.to.x2 - 3, targets(L));
        if (!r || r.cost > route.cost) continue;
      }
      if (Math.abs(h.x - o.x) > 6 && !here.lifts) continue;
      const j = simJump(L, h, o.dir);
      if (j.plat && !j.fatal && nodeOf(L, j.plat) === o.to) return { jump: o.dir, landing: j };
    }
    return { walk: Math.sign(e.x - h.x) * (Math.abs(e.x - h.x) > 0.6), stopX: e.x };
  }

  function act(a) {
    if (a.jump !== undefined) { if (a.jump > 0) keys.right = true; else if (a.jump < 0) keys.left = true; pressed.jump = true; return; }
    if (a.climb) { if (a.climb < 0) keys.up = true; else keys.down = true; return; }
    if (a.walk > 0) keys.right = true; else if (a.walk < 0) keys.left = true;
  }

  bot.tick = function tick() {
    for (const k of ['left', 'right', 'up', 'down', 'jump']) keys[k] = false;
    const g = E.game;
    if (g.state === 'title') { pressed.start = true; return; }
    if (g.state !== 'play' || g.paused) { climbing = 0; return; }
    const L = E.L, h = E.hero;
    if (L !== level) { level = L; graph = buildGraph(L); }
    remember();
    if (h.state === 'air' || h.state === 'dead') return;
    bot.decisions++;

    const threats = predictThreats(L, memo, h.x);
    const hammer = h.hammer > 30;
    const cands = [];
    if (h.state === 'climb') {
      const l = h.ladder;
      const dir = climbing || -1;
      cands.push({ a: { climb: dir }, path: climbPath(h, l, dir) });
      cands.push({ a: { climb: 0 }, path: climbPath(h, l, 0) });
      cands.push({ a: { climb: -dir }, path: climbPath(h, l, -dir) });
    } else {
      climbing = 0;
      const want = choose(L, h);
      if (want.climb && !h.hammer) cands.push({ a: want, path: climbPath(h, want.ladder, want.climb) });
      else if (want.jump !== undefined) cands.push({ a: want, path: jumpPath(L, h, want.jump).path });
      else if (want.walk) cands.push({ a: want, path: walkPath(L, h, want.walk, want.stopX) });
      cands.push({ a: { walk: 0 }, path: walkPath(L, h, 0) });
      if (!h.hammer) {
        for (const d of [0, 1, -1]) {
          const { path, j } = jumpPath(L, h, d);
          if (j.fatal || !j.plat) continue;
          cands.push({ a: { jump: d }, path, lazy: grabsHammer(L, path) || nodeOf(L, j.plat) !== nodeOf(L, h.plat) });
        }
      }
      const away = -(want.walk || want.jump || 1);
      cands.push({ a: { walk: away }, path: walkPath(L, h, away) });
    }
    for (const c of cands) c.hit = firstHit(c.path, threats, hammer);
    const safe = cands.filter(c => c.hit === Infinity);
    const pickC = safe.find(c => !c.lazy) || safe[0] || cands.reduce((a, b) => (b.hit > a.hit ? b : a));
    if (pickC.a.climb && h.state !== 'climb') climbing = pickC.a.climb;
    act(pickC.a);
  };
  return bot;
}
