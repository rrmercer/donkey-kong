(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // src/config.js
  var W = 224;
  var H = 256;
  var SCALE = 3;
  var WALK = 0.85;
  var JUMPV = 1.8;
  var GRAV = 0.1;
  var MAXFALL = 3.5;
  var CLIMB = 0.6;
  var DEATH_DROP = 26;
  var HAMMER_TIME = 600;
  var LADDER_SNAP = 4;
  var STEP = 1e3 / 60;

  // src/util.js
  var seed = null;
  function seedRandom(s) {
    seed = s == null ? null : s >>> 0;
  }
  function random() {
    if (seed === null) return Math.random();
    seed = seed + 1831565813 >>> 0;
    let t = seed;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  var rnd = (a = 1, b) => b === void 0 ? random() * a : a + random() * (b - a);
  var pick = (a) => a[Math.floor(random() * a.length)];
  var vrnd = (a = 1, b) => b === void 0 ? Math.random() * a : a + Math.random() * (b - a);
  var vpick = (a) => a[Math.floor(Math.random() * a.length)];
  var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  var lerp = (a, b, k) => a + (b - a) * k;
  var surf = (p, x) => p.x2 === p.x1 ? p.y1 : p.y1 + (p.y2 - p.y1) * (x - p.x1) / (p.x2 - p.x1);
  var overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  var pad = (n, l) => String(n).padStart(l, "0");
  var hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  function mix(a, b, k) {
    const A2 = hex(a), B = hex(b);
    return `rgb(${A2.map((v, i) => Math.round(v + (B[i] - v) * k)).join(",")})`;
  }

  // src/engine.js
  var engine_exports = {};
  __export(engine_exports, {
    L: () => L,
    LEVELS: () => LEVELS,
    addScore: () => addScore,
    boss: () => boss,
    burst: () => burst,
    chooseCarry: () => chooseCarry,
    clearHazards: () => clearHazards,
    collect: () => collect,
    countType: () => countType,
    demo: () => demo,
    furnaceFlare: () => furnaceFlare,
    game: () => game,
    hazards: () => hazards,
    hero: () => hero,
    heroCollisions: () => heroCollisions,
    killHero: () => killHero,
    launch: () => launch,
    levelTick: () => levelTick,
    liftSpeed: () => liftSpeed,
    loadHi: () => loadHi,
    maxThrown: () => maxThrown,
    newBoss: () => newBoss,
    newFire: () => newFire,
    newHero: () => newHero,
    particles: () => particles,
    popup: () => popup,
    popups: () => popups,
    puff: () => puff,
    saveHi: () => saveHi,
    smash: () => smash,
    spawnFireAt: () => spawnFireAt,
    startClear: () => startClear,
    startGame: () => startGame,
    startLevel: () => startLevel,
    startWin: () => startWin,
    tallyBonus: () => tallyBonus,
    throwInterval: () => throwInterval,
    toTitle: () => toTitle,
    updBarrel: () => updBarrel,
    updBoss: () => updBoss,
    updCrate: () => updCrate,
    updFire: () => updFire,
    updHazard: () => updHazard,
    updHero: () => updHero,
    updLifts: () => updLifts,
    updParticles: () => updParticles,
    updSpring: () => updSpring,
    updWild: () => updWild,
    update: () => update,
    updateClear: () => updateClear,
    updateDying: () => updateDying,
    updateIntro: () => updateIntro,
    updatePlay: () => updatePlay,
    updateTitle: () => updateTitle,
    updateWin: () => updateWin
  });

  // src/physics.js
  function landCheck(P, x, py, ny) {
    let best = null, by = 1e9;
    for (const p of P) {
      if (x < p.x1 || x > p.x2) continue;
      const s = surf(p, x), tol = p.kind === "lift" ? 2 : 0.5;
      if (py <= s + tol && ny >= s && s < by) {
        best = p;
        by = s;
      }
    }
    return best;
  }
  function platformAt(P, x, y, tol, not) {
    for (const p of P) {
      if (p === not || x < p.x1 || x > p.x2) continue;
      if (Math.abs(surf(p, x) - y) <= tol) return p;
    }
    return null;
  }
  var heroBox = (h) => ({ x: h.x - 3, y: h.y - 13, w: 6, h: 12 });
  var pickupBox = (h) => ({ x: h.x - 4, y: h.y - 16, w: 8, h: 16 });
  var hammerUp = (h) => (h.hammer >> 3 & 1) === 0;
  function hammerBox(h) {
    return hammerUp(h) ? { x: h.x - 5, y: h.y - 26, w: 10, h: 11 } : { x: h.face > 0 ? h.x + 3 : h.x - 16, y: h.y - 13, w: 13, h: 13 };
  }
  var zbox = (z) => ({ x: z.x - z.w / 2 + 1, y: z.y - z.h + 1, w: z.w - 2, h: z.h - 2 });
  var bossBox = (b) => ({ x: b.x - 16, y: b.y - 44, w: 32, h: 44 });
  function itemBox(i) {
    if (i.type === "hammer") return { x: i.x - 4, y: i.y - 28, w: 8, h: 11 };
    if (i.type === "cell") return { x: i.x - 4, y: i.y - 12, w: 8, h: 12 };
    return { x: i.x - 4, y: i.y - 11, w: 8, h: 10 };
  }
  var jumpedOver = (h, z) => Math.abs(z.x - h.x) < 7 && h.y <= z.y - z.h + 1 && z.y - h.y < 30;

  // src/levels.js
  function plat(x1, y1, x2, y2, o = {}) {
    return Object.assign({ x1, y1, x2, y2, conv: 0, kind: "girder" }, o);
  }
  function lad(x, lo, up, broken = false) {
    return { x, lo, up, broken };
  }
  function it(type, p, x) {
    return { type, p, x };
  }
  var THEMES = [
    { sky: ["#0b0d2a", "#1b1650", "#40205f"], beam: { hi: "#a6f6f8", main: "#2fb8c6", dk: "#126a78" }, ladder: "#ffd34d", city: "#100e2c", winA: "rgba(255,215,106,0.45)", accent: "#2fb8c6" },
    { sky: ["#160806", "#33110a", "#5a2310"], beam: { hi: "#ffd8a0", main: "#d4852f", dk: "#6e3a10" }, ladder: "#8fd3ff", city: "#1e0c07", winA: "rgba(255,140,60,0.4)", accent: "#d4852f" },
    { sky: ["#03141a", "#062b34", "#0d4650"], beam: { hi: "#d8ffb8", main: "#7cc94f", dk: "#356b1e" }, ladder: "#ffd166", city: "#04181c", winA: "rgba(110,240,255,0.35)", accent: "#7cc94f" },
    { sky: ["#0b0617", "#23103d", "#3f1c5c"], beam: { hi: "#f2d0ff", main: "#b46ee6", dk: "#5a2c84" }, ladder: "#7ef0c0", city: "#120822", winA: "rgba(200,160,255,0.35)", accent: "#b46ee6", rain: true }
  ];
  var LEVELS = [
    {
      name: "GIRDER RUN",
      theme: 0,
      type: "barrels",
      tempo: 9,
      music: [0, null, 12, null, 7, null, 12, null, 5, null, 12, null, 7, null, 3, 5],
      build: () => ({
        P: [
          plat(0, 248, 224, 244),
          plat(0, 211, 204, 215),
          plat(20, 181, 224, 177),
          plat(0, 141, 204, 145),
          plat(20, 111, 224, 107),
          plat(0, 71, 204, 75),
          plat(84, 46, 140, 46)
        ],
        ladders: [
          lad(184, 0, 1),
          lad(96, 0, 1, true),
          lad(36, 1, 2),
          lad(84, 1, 2),
          lad(150, 1, 2, true),
          lad(60, 2, 3, true),
          lad(110, 2, 3),
          lad(188, 2, 3),
          lad(40, 3, 4),
          lad(96, 3, 4, true),
          lad(150, 3, 4),
          lad(168, 4, 5),
          lad(96, 4, 5, true),
          lad(124, 5, 6)
        ],
        items: [it("hammer", 1, 160), it("hammer", 4, 52), it("gem", 3, 176), it("gem", 5, 150)],
        start: [0, 44],
        boss: [5, 40],
        goal: 6,
        cage: [6, 100],
        furnace: [0, 14],
        pile: "drums"
      })
    },
    {
      name: "CRATE FOUNDRY",
      theme: 1,
      type: "crates",
      tempo: 8,
      music: [0, 0, null, 0, 12, null, 10, null, 0, 0, null, 0, 15, null, 12, 10],
      build: () => ({
        P: [
          plat(0, 248, 224, 248),
          plat(8, 208, 96, 208, { kind: "belt", conv: 0.5 }),
          plat(128, 208, 216, 208, { kind: "belt", conv: -0.5 }),
          plat(24, 168, 200, 168, { kind: "belt", conv: 0.5, flip: true }),
          plat(8, 128, 96, 128, { kind: "belt", conv: 0.5 }),
          plat(128, 128, 216, 128, { kind: "belt", conv: -0.5 }),
          plat(0, 88, 72, 88),
          plat(152, 88, 224, 88),
          plat(160, 56, 208, 56)
        ],
        ladders: [
          lad(24, 0, 1),
          lad(80, 0, 1),
          lad(144, 0, 2),
          lad(200, 0, 2),
          lad(40, 1, 3),
          lad(88, 1, 3),
          lad(136, 2, 3, true),
          lad(184, 2, 3),
          lad(32, 3, 4),
          lad(72, 3, 4, true),
          lad(152, 3, 5),
          lad(192, 3, 5),
          lad(64, 4, 6),
          lad(176, 5, 7),
          lad(196, 7, 8)
        ],
        items: [it("hammer", 1, 56), it("hammer", 5, 204), it("gem", 3, 112), it("gem", 6, 58)],
        start: [0, 44],
        boss: [6, 34],
        goal: 8,
        cage: [8, 176],
        furnace: [0, 112],
        pile: "crates"
      })
    },
    {
      name: "LIFT SHAFT",
      theme: 2,
      type: "springs",
      tempo: 10,
      music: [0, 7, 12, 7, 3, 10, 15, 10, 5, 12, 17, 12, 7, 14, 19, 14],
      build: () => ({
        P: [
          plat(0, 248, 52, 248),
          plat(84, 196, 124, 196),
          plat(84, 136, 124, 136),
          plat(156, 222, 224, 222),
          plat(156, 172, 224, 172),
          plat(156, 122, 224, 122),
          plat(8, 72, 192, 72),
          plat(92, 44, 128, 44)
        ],
        cols: [{ x1: 56, x2: 80, dir: -1, minY: 100, maxY: 262, n: 3 }, { x1: 128, x2: 152, dir: 1, minY: 100, maxY: 262, n: 3 }],
        ladders: [lad(104, 1, 2), lad(214, 3, 4), lad(170, 4, 5), lad(188, 5, 6), lad(100, 6, 7)],
        items: [it("gem", 2, 94), it("gem", 5, 214)],
        start: [0, 24],
        boss: [6, 36],
        goal: 7,
        cage: [7, 118],
        top: 6,
        dropX: 200,
        pile: "springs",
        fires: [[4, 200]]
      })
    },
    {
      name: "POWER TOWER",
      theme: 3,
      type: "cells",
      tempo: 9,
      music: [0, null, 1, null, 0, null, 6, null, 0, null, 1, null, 7, 6, 5, 3],
      build: () => ({
        P: [
          plat(0, 248, 224, 248),
          plat(8, 208, 100, 208),
          plat(116, 208, 216, 208),
          plat(16, 168, 208, 168),
          plat(24, 128, 96, 128),
          plat(112, 128, 200, 128),
          plat(32, 88, 192, 88)
        ],
        ladders: [
          lad(40, 0, 1),
          lad(88, 0, 1),
          lad(136, 0, 2),
          lad(184, 0, 2),
          lad(24, 1, 3),
          lad(72, 1, 3, true),
          lad(152, 2, 3),
          lad(200, 2, 3),
          lad(48, 3, 4),
          lad(88, 3, 4),
          lad(136, 3, 5),
          lad(176, 3, 5),
          lad(40, 4, 6),
          lad(184, 5, 6)
        ],
        items: [
          it("cell", 1, 16),
          it("cell", 2, 208),
          it("cell", 3, 112),
          it("cell", 4, 64),
          it("cell", 5, 160),
          it("cell", 6, 48),
          it("hammer", 2, 168),
          it("hammer", 4, 80)
        ],
        start: [0, 112],
        boss: [6, 112, 76, 148],
        cage: { hang: true, x: 208, y: 70 },
        fires: [[3, 30], [3, 194]]
      })
    }
  ];
  function buildLevel(idx, levels = LEVELS) {
    const def = levels[idx], d = def.build();
    const lv = { idx, name: def.name, type: def.type, theme: THEMES[def.theme], themeIdx: def.theme, music: def.music, tempo: def.tempo, P: d.P, cols: [], problems: [] };
    lv.ladders = d.ladders.map((l) => {
      const lo = d.P[l.lo], up = d.P[l.up], top = surf(up, l.x), bot2 = surf(lo, l.x);
      if (l.x < lo.x1 || l.x > lo.x2 || l.x < up.x1 || l.x > up.x2) lv.problems.push(`ladder at x=${l.x} hangs off a platform`);
      return { x: l.x, lo, up, top, bot: bot2, broken: l.broken, brokenTop: bot2 - (bot2 - top) * 0.45 };
    });
    lv.items = d.items.map((i) => ({ type: i.type, x: i.x, y: surf(d.P[i.p], i.x), taken: false }));
    for (const c of d.cols || []) {
      const col = Object.assign({}, c, { lifts: [] }), span2 = c.maxY - c.minY;
      for (let k = 0; k < c.n; k++) {
        const y = c.minY + span2 * k / c.n, p = plat(c.x1, y, c.x2, y, { kind: "lift", col });
        col.lifts.push(p);
        lv.P.push(p);
      }
      lv.cols.push(col);
    }
    lv.start = { plat: d.P[d.start[0]], x: d.start[1] };
    const bp = d.P[d.boss[0]];
    lv.boss = { plat: bp, x: d.boss[1], y: surf(bp, d.boss[1]), min: d.boss[2], max: d.boss[3] };
    lv.goal = d.goal != null ? d.P[d.goal] : null;
    lv.cage = d.cage.hang ? Object.assign({}, d.cage) : { x: d.cage[1], y: surf(d.P[d.cage[0]], d.cage[1]) };
    if (d.furnace) {
      const fp = d.P[d.furnace[0]];
      lv.furnace = { plat: fp, x: d.furnace[1], y: surf(fp, d.furnace[1]), flare: 0 };
    }
    lv.bottom = d.P[0];
    lv.top = d.top != null ? d.P[d.top] : null;
    lv.dropX = d.dropX;
    lv.pile = d.pile;
    lv.fires = d.fires || [];
    lv.cellsLeft = lv.items.filter((i) => i.type === "cell").length;
    lv.stars = Array.from({ length: 26 }, () => ({ x: rnd(W) | 0, y: rnd(150) | 0, p: rnd(200) | 0, c: pick(["#fff", "#cfe8ff", "#ffe9b0"]) }));
    return lv;
  }

  // src/audio.js
  var vpick2 = (a) => a[Math.floor(Math.random() * a.length)];
  var A = {
    ac: null,
    out: null,
    muted: false,
    nbuf: null,
    init() {
      if (this.ac) {
        if (this.ac.state === "suspended") this.ac.resume();
        return;
      }
      try {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return;
        this.ac = new AC();
        this.out = this.ac.createGain();
        this.out.gain.value = 0.35;
        this.out.connect(this.ac.destination);
        const n = this.ac.sampleRate;
        this.nbuf = this.ac.createBuffer(1, n, n);
        const d = this.nbuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) {
        this.ac = null;
      }
    },
    tone(f, d, type = "square", v = 0.1, f2 = 0, delay = 0) {
      if (!this.ac || this.muted) return;
      const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), gn = this.ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      gn.gain.setValueAtTime(v, t);
      gn.gain.exponentialRampToValueAtTime(5e-4, t + d);
      o.connect(gn);
      gn.connect(this.out);
      o.start(t);
      o.stop(t + d + 0.03);
    },
    noise(d, v = 0.2, lp = 1500, delay = 0) {
      if (!this.ac || this.muted) return;
      const t = this.ac.currentTime + delay, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), gn = this.ac.createGain();
      s.buffer = this.nbuf;
      f.type = "lowpass";
      f.frequency.value = lp;
      gn.gain.setValueAtTime(v, t);
      gn.gain.exponentialRampToValueAtTime(5e-4, t + d);
      s.connect(f);
      f.connect(gn);
      gn.connect(this.out);
      s.start(t);
      s.stop(t + d + 0.03);
    },
    seq(notes, step2, type = "square", v = 0.08) {
      notes.forEach((n, i) => {
        if (n) this.tone(n, step2 * 0.95, type, v, 0, i * step2);
      });
    }
  };
  var NT = (s) => 220 * Math.pow(2, s / 12);
  var sfx = {
    jump() {
      A.tone(280, 0.14, "square", 0.07, 560);
    },
    land() {
      A.tone(120, 0.05, "triangle", 0.18);
    },
    step() {
      A.tone(vpick2([150, 175]), 0.03, "square", 0.035);
    },
    climb() {
      A.tone(vpick2([300, 340]), 0.03, "square", 0.035);
    },
    thud() {
      A.tone(95, 0.08, "triangle", 0.14, 55);
    },
    throw() {
      A.noise(0.12, 0.12, 900);
      A.tone(180, 0.15, "sawtooth", 0.05, 90);
    },
    score() {
      A.seq([NT(19), NT(24)], 0.06, "square", 0.06);
    },
    item() {
      A.seq([NT(12), NT(16), NT(19), NT(24)], 0.05, "square", 0.06);
    },
    hammer() {
      A.seq([NT(7), NT(12), NT(16), NT(19), NT(24)], 0.05, "square", 0.07);
    },
    smash() {
      A.noise(0.25, 0.25, 2500);
      A.tone(800, 0.22, "square", 0.06, 120);
    },
    die() {
      A.seq([12, 11, 10, 9, 8, 7, 3, 0, -5, -12].map(NT), 0.09, "square", 0.07);
    },
    stomp() {
      A.noise(0.35, 0.35, 400);
      A.tone(70, 0.35, "sine", 0.3, 35);
    },
    boing() {
      A.tone(180, 0.16, "sine", 0.12, 720);
    },
    clear() {
      A.seq([NT(12), NT(16), NT(19), NT(24), 0, NT(19), NT(24), NT(28)], 0.1, "square", 0.07);
    },
    zap() {
      A.noise(0.3, 0.18, 5e3);
      A.tone(1400, 0.3, "sawtooth", 0.04, 150);
    },
    tick() {
      A.tone(1400, 0.02, "square", 0.03);
    },
    flip() {
      A.tone(200, 0.12, "square", 0.05, 140);
    },
    flare() {
      A.noise(0.3, 0.15, 800);
      A.tone(300, 0.3, "sawtooth", 0.04, 900);
    },
    extra() {
      A.seq([NT(12), NT(19), NT(24), NT(31)], 0.08, "triangle", 0.1);
    },
    crush() {
      A.noise(0.3, 0.3, 600);
    },
    warn() {
      A.tone(880, 0.05, "square", 0.04);
    },
    cell() {
      A.seq([NT(19), NT(24), NT(28), NT(31), NT(36)], 0.05, "triangle", 0.1);
    },
    pause() {
      A.seq([NT(24), NT(19)], 0.07, "square", 0.05);
    },
    win() {
      A.seq([0, 4, 7, 12, 7, 12, 16, 19, 24].map((n) => NT(n + 12)), 0.11, "square", 0.07);
    }
  };
  var HAMMER_PAT = [12, 19, 24, 19, 15, 22, 27, 22];
  var music = {
    f: 0,
    i: 0,
    reset() {
      this.f = 0;
      this.i = 0;
    },
    // One beat of the stage tune (or the frantic hammer tune) every `step` frames.
    tick(level, hammer) {
      const pat = hammer ? HAMMER_PAT : level.music, step2 = hammer ? 7 : level.tempo;
      if (++this.f < step2) return;
      this.f = 0;
      const n = pat[this.i++ % pat.length];
      if (n !== null) A.tone(NT(n - 12), step2 / 60 * 0.9, hammer ? "square" : "triangle", hammer ? 0.035 : 0.09);
    }
  };

  // src/input.js
  var keys = {};
  var pressed = {};
  var KEYMAP = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    Space: "jump",
    KeyZ: "jump",
    KeyX: "jump",
    Enter: "start",
    KeyP: "pause",
    Escape: "pause",
    KeyM: "mute",
    KeyH: "hitboxes"
  };
  function press(k) {
    if (!keys[k]) pressed[k] = true;
    keys[k] = true;
  }
  function release(k) {
    keys[k] = false;
  }
  function clearPressed() {
    for (const k in pressed) pressed[k] = false;
  }
  function releaseAll() {
    for (const k in keys) keys[k] = false;
  }
  function bindInput({ win, doc, canvas, onActivity = () => {
  }, onBlur = () => {
  } }) {
    win.addEventListener("keydown", (e) => {
      onActivity();
      const k = KEYMAP[e.code];
      if (!k) return;
      e.preventDefault();
      press(k);
    });
    win.addEventListener("keyup", (e) => {
      const k = KEYMAP[e.code];
      if (k) {
        release(k);
        e.preventDefault();
      }
    });
    win.addEventListener("blur", () => {
      releaseAll();
      onBlur();
    });
    doc.querySelectorAll("[data-k]").forEach((b) => {
      const k = b.dataset.k;
      const on = (e) => {
        e.preventDefault();
        onActivity();
        press(k);
        b.classList.add("on");
      };
      const off = (e) => {
        e.preventDefault();
        release(k);
        b.classList.remove("on");
      };
      b.addEventListener("pointerdown", on);
      b.addEventListener("pointerup", off);
      b.addEventListener("pointerleave", off);
      b.addEventListener("pointercancel", off);
    });
    canvas.addEventListener("pointerdown", () => {
      onActivity();
      pressed.tap = true;
    });
  }

  // src/engine.js
  var L = null;
  var hero = null;
  var boss = null;
  var hazards = [];
  var particles = [];
  var popups = [];
  var game = {
    state: "title",
    frame: 0,
    t: 0,
    stateT: 0,
    score: 0,
    hi: 7650,
    lives: 3,
    round: 1,
    levelIdx: 0,
    bonus: 5e3,
    shake: 0,
    flash: 0,
    paused: false,
    nextExtra: 1e4,
    doneT: 0,
    birdT: 0,
    bird: null,
    hitboxes: false
  };
  var demo = { hx: -10, hy: 205, vy: 0, vx: 0, air: false, bx: 260, rot: 0, walkT: 0 };
  var HI_KEY = "saveHarleyHi";
  function loadHi() {
    try {
      return parseInt(globalThis.localStorage.getItem(HI_KEY), 10) || 7650;
    } catch (e) {
      return 7650;
    }
  }
  function saveHi() {
    game.hi = Math.max(game.hi, game.score);
    try {
      globalThis.localStorage.setItem(HI_KEY, game.hi);
    } catch (e) {
    }
  }
  function addScore(n) {
    game.score += n;
    if (game.score > game.hi) game.hi = game.score;
    if (game.score >= game.nextExtra) {
      game.lives++;
      game.nextExtra = game.nextExtra * 2 + 1e4;
      popup(hero.x, hero.y - 26, "1UP", "#7dffb2");
      sfx.extra();
    }
  }
  function popup(x, y, text, col = "#fff") {
    popups.push({ x, y, text, col, life: 50 });
  }
  function puff(x, y, n, col, spd = 1, gr = 0.03, life = 26) {
    for (let i = 0; i < n && particles.length < 500; i++) {
      particles.push({ x, y, vx: rnd(-spd, spd), vy: rnd(-spd, spd * 0.3), g: gr, life: life + rnd(10) | 0, col: Array.isArray(col) ? pick(col) : col, s: rnd() < 0.4 ? 2 : 1 });
    }
  }
  function burst(x, y, col) {
    particles.push({ x, y, ring: true, life: 12, max: 12, col, vx: 0, vy: 0, g: 0 });
  }
  var countType = (t) => hazards.reduce((n, z) => n + (z.type === t ? 1 : 0), 0);
  function startGame() {
    game.score = 0;
    game.lives = 3;
    game.round = 1;
    game.levelIdx = 0;
    game.nextExtra = 1e4;
    startLevel();
  }
  function startLevel(retry = false) {
    if (!retry) L = buildLevel(game.levelIdx);
    hazards = [];
    particles = [];
    popups = [];
    for (const i of L.items) if (i.type === "hammer") i.taken = false;
    hero = newHero();
    boss = newBoss();
    boss.dropY = retry ? 0 : -200;
    for (const [pi, x] of L.fires) hazards.push(newFire(L.P[pi], x));
    if (L.furnace) L.furnace.flare = 0;
    game.bonus = Math.min(8e3, 4e3 + 1e3 * game.round);
    game.t = 0;
    game.state = "intro";
    game.stateT = retry ? 60 : 0;
    game.paused = false;
    game.doneT = 0;
    game.birdT = 0;
    game.bird = null;
    music.reset();
  }
  function toTitle() {
    saveHi();
    game.state = "title";
    game.stateT = 0;
    L = null;
  }
  function newHero() {
    const s = L.start;
    return { x: s.x, y: surf(s.plat, s.x), plat: s.plat, state: "ground", vx: 0, vy: 0, face: 1, walkT: 0, climbT: 0, ladder: null, peakY: 0, hammer: 0 };
  }
  function killHero() {
    if (hero.state === "dead") return;
    hero.state = "dead";
    hero.hammer = 0;
    game.state = "dying";
    game.stateT = 0;
  }
  function updHero() {
    const h = hero, dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (h.hammer > 0) {
      h.hammer--;
      if (h.hammer === 0) sfx.thud();
    }
    if (h.state === "ground") {
      const p = h.plat;
      if (pressed.jump && !h.hammer) {
        h.state = "air";
        h.vx = dir * WALK;
        h.vy = -JUMPV;
        h.peakY = h.y;
        h.plat = null;
        if (dir) h.face = dir;
        sfx.jump();
        return;
      }
      if (keys.up && !h.hammer) {
        const l = L.ladders.find((l2) => l2.lo === p && Math.abs(l2.x - h.x) <= LADDER_SNAP);
        if (l) {
          h.state = "climb";
          h.ladder = l;
          h.x = l.x;
          h.y = l.bot;
          h.walkT = 0;
          return;
        }
      }
      if (keys.down && !h.hammer) {
        const l = L.ladders.find((l2) => l2.up === p && !l2.broken && Math.abs(l2.x - h.x) <= LADDER_SNAP);
        if (l) {
          h.state = "climb";
          h.ladder = l;
          h.x = l.x;
          h.y = l.top + 1;
          h.walkT = 0;
          return;
        }
      }
      if (dir) {
        h.face = dir;
        h.x += dir * WALK;
        h.walkT++;
        if (h.walkT % 10 === 1) sfx.step();
      } else h.walkT = 0;
      h.x = clamp(h.x + p.conv, 5, W - 5);
      if (h.x < p.x1 || h.x > p.x2) {
        const np = platformAt(L.P, h.x, h.y, 3, p);
        if (np) h.plat = np;
        else {
          h.state = "air";
          h.vx = dir * 0.4;
          h.vy = 0;
          h.peakY = h.y;
          h.plat = null;
          return;
        }
      }
      h.y = surf(h.plat, h.x);
      if (h.y > H) killHero();
    } else if (h.state === "climb") {
      const l = h.ladder;
      let mv = false;
      if (keys.up) {
        const lim = l.broken ? l.brokenTop : l.top;
        if (h.y > lim) {
          h.y = Math.max(lim, h.y - CLIMB);
          mv = true;
        }
        if (!l.broken && h.y <= l.top) {
          h.y = l.top;
          h.plat = l.up;
          h.state = "ground";
          h.ladder = null;
        }
      } else if (keys.down) {
        h.y += CLIMB;
        mv = true;
        if (h.y >= l.bot) {
          h.y = l.bot;
          h.plat = l.lo;
          h.state = "ground";
          h.ladder = null;
        }
      }
      if (mv) {
        h.climbT++;
        if (h.climbT % 12 === 0) sfx.climb();
      }
    } else if (h.state === "air") {
      const py = h.y;
      h.vy = Math.min(h.vy + GRAV, MAXFALL);
      h.x += h.vx;
      h.y += h.vy;
      if (h.x < 5) {
        h.x = 5;
        h.vx = -h.vx;
      } else if (h.x > W - 5) {
        h.x = W - 5;
        h.vx = -h.vx;
      }
      if (h.y < h.peakY) h.peakY = h.y;
      if (h.vy > 0) {
        const p = landCheck(L.P, h.x, py, h.y);
        if (p) {
          h.y = surf(p, h.x);
          h.plat = p;
          h.state = "ground";
          h.vy = 0;
          h.vx = 0;
          h.walkT = 0;
          if (h.y - h.peakY > DEATH_DROP || h.y > H) {
            killHero();
            return;
          }
          sfx.land();
          puff(h.x, h.y - 1, 4, "#cfc6b8", 0.5, 0, 12);
        }
      }
      if (h.y > H + 10) killHero();
    }
  }
  function smash(z) {
    z.dead = true;
    const pts = z.type === "fire" ? 500 : rnd() < 0.15 ? 800 : 300;
    addScore(pts);
    popup(z.x, z.y - 14, String(pts), "#ffe14d");
    sfx.smash();
    burst(z.x, z.y - 5, "#fff");
    puff(z.x, z.y - 5, 14, ["#ffe14d", "#ff7a1a", "#fff", "#ff4d6d"], 1.4, 0.05, 22);
    game.shake = Math.max(game.shake, 4);
  }
  function collect(i) {
    i.taken = true;
    if (i.type === "hammer") {
      hero.hammer = HAMMER_TIME;
      sfx.hammer();
      burst(i.x, i.y - 24, "#ffe14d");
      return;
    }
    if (i.type === "cell") {
      L.cellsLeft--;
      addScore(250);
      popup(i.x, i.y - 16, "250", "#7dffb2");
      sfx.cell();
      burst(i.x, i.y - 6, "#7dffb2");
      puff(i.x, i.y - 6, 16, ["#7dffb2", "#d8ffe9", "#3dff8a"], 1.2, -0.01, 30);
      if (L.cellsLeft <= 0) startWin();
      return;
    }
    const pts = [300, 500, 800][Math.min(game.round - 1, 2)];
    addScore(pts);
    popup(i.x, i.y - 16, String(pts), "#7df9ff");
    sfx.item();
    puff(i.x, i.y - 6, 12, ["#7df9ff", "#fff", "#c9a2ff"], 1, -0.01, 26);
  }
  function heroCollisions() {
    const h = hero;
    if (h.state === "dead") return;
    if (h.hammer > 0) {
      const hb2 = hammerBox(h);
      for (const z of hazards) if (!z.dead && z.type !== "spring" && overlap(hb2, zbox(z))) smash(z);
    }
    const hb = heroBox(h);
    for (const z of hazards) if (!z.dead && overlap(hb, zbox(z))) {
      killHero();
      return;
    }
    if (overlap(hb, bossBox(boss))) {
      killHero();
      return;
    }
    if (h.state === "air") {
      for (const z of hazards) {
        if (z.dead || z.scored || z.type === "spring") continue;
        if (jumpedOver(h, z)) {
          z.scored = true;
          addScore(100);
          popup(h.x, h.y - 20, "100");
          sfx.score();
        }
      }
    }
    const ib = pickupBox(h);
    for (const i of L.items) if (!i.taken && overlap(ib, itemBox(i))) collect(i);
  }
  function newBoss() {
    const b = L.boss;
    return { x: b.x, y: b.y, face: 1, pose: "idle", t: 0, act: "idle", actT: 0, timer: L.type === "cells" ? 140 : 60, first: true, carry: null, walkDir: 1, dropY: 0, cage: false, vy: 0, jx: 0, dizzy: false, falling: false };
  }
  function throwInterval() {
    const r = game.round;
    switch (L.type) {
      case "barrels":
        return Math.max(40, 120 - 14 * r) + rnd(70);
      case "crates":
        return Math.max(60, 150 - 15 * r) + rnd(60);
      case "springs":
        return Math.max(50, 120 - 12 * r) + rnd(50);
      default:
        return Math.max(70, 170 - 20 * r) + rnd(80);
    }
  }
  var maxThrown = () => ({ barrels: 7, crates: 6, springs: 4, cells: 2 })[L.type] + game.round;
  function chooseCarry() {
    if (L.type === "barrels") {
      if (boss.first) {
        boss.first = false;
        return "wild";
      }
      return rnd() < 0.08 + 0.03 * game.round ? "wild" : "barrel";
    }
    return { crates: "crate", springs: "spring", cells: "wild" }[L.type];
  }
  function updBoss() {
    const b = boss;
    b.t++;
    if (L.type === "cells" && b.act === "idle") {
      b.x += b.walkDir * (0.35 + 0.05 * game.round);
      if (b.x < L.boss.min) {
        b.x = L.boss.min;
        b.walkDir = 1;
      }
      if (b.x > L.boss.max) {
        b.x = L.boss.max;
        b.walkDir = -1;
      }
      b.face = b.walkDir;
    }
    switch (b.act) {
      case "idle":
        b.pose = b.t >> 5 & 1 ? "flex" : "idle";
        if (--b.timer <= 0 && hazards.length - countType("fire") < maxThrown()) {
          b.carry = chooseCarry();
          b.actT = 0;
          if (L.type === "cells") {
            b.act = "hold";
            b.face = hero.x > b.x ? 1 : -1;
          } else b.act = "grab";
        }
        break;
      case "grab":
        b.pose = "grab";
        if (++b.actT >= 20) {
          b.act = "hold";
          b.actT = 0;
        }
        break;
      case "hold":
        b.pose = "hold";
        if (++b.actT >= 24) {
          b.act = "throw";
          b.actT = 0;
          launch(b.carry);
          b.carry = null;
        }
        break;
      case "throw":
        b.pose = "throw";
        if (b.actT === 0) puff(b.x + 4 * b.face, b.y - 50, 5, "#cfd6e0", 0.5, -0.02, 20);
        if (++b.actT >= 16) {
          b.act = "idle";
          b.timer = throwInterval();
        }
        break;
    }
  }
  function launch(kind) {
    const b = boss, f = b.face;
    sfx.throw();
    if (kind === "barrel") {
      const x = b.x + 24 * f;
      hazards.push({ type: "barrel", x, y: surf(L.boss.plat, x), plat: L.boss.plat, state: "roll", dir: f, vx: 0, vy: 0, rot: 0, w: 10, h: 10, bounce: 0 });
    } else if (kind === "wild") {
      hazards.push({ type: "wild", x: b.x + 14 * f, y: b.y - 40, vx: clamp((hero.x - b.x) / 120, -0.9, 0.9), vy: -0.6, rot: 0, w: 10, h: 10, ignore: null });
    } else if (kind === "crate") {
      const tx = rnd() < 0.5 ? rnd(80, 94) : rnd(132, 152), x0 = b.x + 14, y0 = b.y - 50, ty = 128;
      const T = (1.6 + Math.sqrt(1.6 * 1.6 + 0.2 * (ty - y0))) / 0.1;
      hazards.push({ type: "crate", state: "fall", x: x0, y: y0, vx: (tx - x0) / T, vy: -1.6, w: 9, h: 9, plat: null });
    } else if (kind === "spring") {
      hazards.push({ type: "spring", state: "hop", x: b.x + 22, y: L.top.y1, vx: 0.9 + 0.1 * game.round, vy: -2.4, w: 10, h: 9, squash: 0 });
    }
  }
  function newFire(p, x) {
    return { type: "fire", state: "walk", x, y: surf(p, x), plat: p, dir: pick([-1, 1]), t: rnd(90) | 0, w: 8, h: 9, cool: 0, vx: 0, vy: 0 };
  }
  function furnaceFlare() {
    const f = L.furnace;
    f.flare = 40;
    sfx.flare();
    if (countType("fire") >= Math.min(4, 1 + game.round)) return;
    const z = newFire(f.plat, f.x);
    z.state = "emerge";
    z.y = f.y - 14;
    z.vx = L.type === "crates" ? pick([-0.55, 0.55]) : 0.55;
    z.vy = -1.6;
    hazards.push(z);
  }
  function spawnFireAt(p, x) {
    const f = newFire(p, x);
    hazards.push(f);
    puff(x, f.y - 4, 10, "#8a8296", 0.7, -0.01, 24);
  }
  function updBarrel(b) {
    const spd = Math.min(1.8, 1 + 0.12 * (game.round - 1));
    if (b.state === "roll") {
      const p = b.plat, slope = p.y2 - p.y1;
      if (slope > 0.5) b.dir = 1;
      else if (slope < -0.5) b.dir = -1;
      b.x += b.dir * spd;
      b.rot += b.dir * spd * 0.35;
      for (const l of L.ladders) {
        if (l.up !== p || l === b.lastLad || Math.abs(b.x - l.x) > spd * 0.6) continue;
        b.lastLad = l;
        let ch = 0.2 + game.round * 0.04;
        if (hero.y > b.y + 8 && Math.abs(hero.x - l.x) < 70) ch += 0.3;
        if (rnd() < ch) {
          b.state = "ladder";
          b.x = l.x;
          b.lad = l;
        }
        break;
      }
      if (b.state === "roll") {
        if (b.x < p.x1 || b.x > p.x2) {
          b.state = "fall";
          b.vx = b.dir * 0.55;
          b.vy = 0;
        } else b.y = surf(p, b.x);
      }
      if (L.furnace && p === L.furnace.plat && Math.abs(b.x - L.furnace.x) < 8) {
        b.dead = true;
        furnaceFlare();
      }
    } else if (b.state === "ladder") {
      b.y += 0.9;
      b.rot += 0.25;
      if (b.y >= b.lad.bot) {
        b.y = b.lad.bot;
        b.plat = b.lad.lo;
        b.state = "roll";
        b.bounce = 4;
      }
    } else {
      const py = b.y;
      b.vy = Math.min(b.vy + GRAV, 4);
      b.x += b.vx;
      b.y += b.vy;
      b.rot += b.vx * 0.4;
      const p = landCheck(L.P, b.x, py, b.y);
      if (p) {
        b.y = surf(p, b.x);
        b.plat = p;
        b.state = "roll";
        b.bounce = 4;
        sfx.thud();
        puff(b.x, b.y, 3, "#9a8f86", 0.6, 0, 14);
      }
      if (b.y > H + 20) b.dead = true;
    }
    if (b.bounce > 0) b.bounce -= 0.25;
  }
  function updWild(b) {
    const py = b.y;
    b.vy = Math.min(b.vy + 0.08, 3);
    b.x += b.vx;
    b.y += b.vy;
    b.rot += 0.3;
    if (b.x < 6) {
      b.x = 6;
      b.vx = Math.abs(b.vx);
    } else if (b.x > W - 6) {
      b.x = W - 6;
      b.vx = -Math.abs(b.vx);
    }
    if (b.vy > 0) {
      const p = landCheck(L.P, b.x, py, b.y);
      if (p && p !== b.ignore) {
        b.y = surf(p, b.x);
        if (p === L.bottom) {
          b.type = "barrel";
          b.state = "roll";
          b.plat = p;
          b.dir = b.vx >= 0 ? 1 : -1;
          b.bounce = 4;
        } else {
          b.vy = -1.3;
          b.ignore = p;
          b.vx = clamp((hero.x - b.x) * 0.012, -0.8, 0.8) + rnd(-0.25, 0.25);
        }
        sfx.thud();
        game.shake = Math.max(game.shake, 2);
        puff(b.x, b.y, 4, "#9a8f86", 0.7, 0, 14);
      }
    }
    if (b.y > H + 20) b.dead = true;
  }
  function updCrate(c) {
    if (c.state === "ride") {
      const p = c.plat;
      if (!p.conv) {
        c.dead = true;
        sfx.thud();
        puff(c.x, c.y - 4, 12, ["#c8893f", "#6b4419", "#e8b070"], 1.2, 0.08, 26);
        return;
      }
      c.x += p.conv;
      if (c.x < p.x1 || c.x > p.x2) {
        c.state = "fall";
        c.vx = Math.sign(p.conv) * 0.4;
        c.vy = 0;
      } else c.y = surf(p, c.x);
    } else {
      const py = c.y;
      c.vy = Math.min(c.vy + 0.1, 3.5);
      c.x += c.vx;
      c.y += c.vy;
      if (c.vy > 0) {
        const p = landCheck(L.P, c.x, py, c.y);
        if (p) {
          c.y = surf(p, c.x);
          c.plat = p;
          c.state = "ride";
          c.vx = 0;
          sfx.thud();
          puff(c.x, c.y, 3, "#8a7a6a", 0.6, 0, 12);
        }
      }
      if (c.y > H + 20) c.dead = true;
    }
  }
  function updSpring(s) {
    const py = s.y;
    s.vy += 0.12;
    s.x += s.vx;
    s.y += s.vy;
    if (s.squash > 0) s.squash--;
    if (s.state === "hop") {
      const T = L.top;
      if (s.vy > 0 && py <= T.y1 && s.y >= T.y1 && s.x >= T.x1 && s.x <= T.x2) {
        s.y = T.y1;
        s.vy = -2.4;
        s.squash = 6;
        sfx.boing();
      }
      if (s.x > T.x2 + 2) {
        s.state = "drop";
        s.vx = 0;
        s.x = L.dropX;
      }
    }
    if (s.y > H + 20) s.dead = true;
  }
  function updFire(f) {
    f.t++;
    const spd = 0.35 + game.round * 0.05;
    if (f.state === "emerge") {
      const py = f.y;
      f.vy += 0.08;
      f.x += f.vx;
      f.y += f.vy;
      if (f.vy > 0) {
        const p = landCheck(L.P, f.x, py, f.y);
        if (p) {
          f.plat = p;
          f.y = surf(p, f.x);
          f.state = "walk";
          f.dir = Math.sign(f.vx) || 1;
        }
      }
      if (f.y > H + 10) f.dead = true;
      return;
    }
    if (f.state === "walk") {
      const p = f.plat;
      if (f.cool > 0) f.cool--;
      if (f.t % 90 === 0) {
        if (hero.plat === p && rnd() < 0.6) f.dir = Math.sign(hero.x - f.x) || f.dir;
        else if (rnd() < 0.3) f.dir *= -1;
      }
      f.x += f.dir * spd;
      if (f.x < p.x1 + 3) {
        f.x = p.x1 + 3;
        f.dir = 1;
      }
      if (f.x > p.x2 - 3) {
        f.x = p.x2 - 3;
        f.dir = -1;
      }
      f.y = surf(p, f.x);
      if (!f.cool) {
        for (const l of L.ladders) {
          if (l.broken || Math.abs(f.x - l.x) > spd) continue;
          f.cool = 40;
          if (l.lo === p && rnd() < (hero.y < f.y - 10 ? 0.5 : 0.15)) {
            f.state = "climb";
            f.lad = l;
            f.cdir = -1;
            f.x = l.x;
          } else if (l.up === p && rnd() < (hero.y > f.y + 10 ? 0.5 : 0.1)) {
            f.state = "climb";
            f.lad = l;
            f.cdir = 1;
            f.x = l.x;
          }
          break;
        }
      }
    } else if (f.state === "climb") {
      f.y += f.cdir * spd * 0.8;
      if (f.cdir < 0 && f.y <= f.lad.top) {
        f.y = f.lad.top;
        f.plat = f.lad.up;
        f.state = "walk";
        f.cool = 40;
      }
      if (f.cdir > 0 && f.y >= f.lad.bot) {
        f.y = f.lad.bot;
        f.plat = f.lad.lo;
        f.state = "walk";
        f.cool = 40;
      }
    }
  }
  function updHazard(z) {
    switch (z.type) {
      case "barrel":
        updBarrel(z);
        break;
      case "wild":
        updWild(z);
        break;
      case "crate":
        updCrate(z);
        break;
      case "spring":
        updSpring(z);
        break;
      case "fire":
        updFire(z);
        break;
    }
  }
  var liftSpeed = () => 0.4 + 0.05 * Math.min(game.round, 4);
  function updLifts() {
    const spd = liftSpeed();
    for (const c of L.cols) {
      const span2 = c.maxY - c.minY;
      for (const p2 of c.lifts) {
        let y = p2.y1 + c.dir * spd;
        if (c.dir < 0 && y < c.minY) y += span2;
        if (c.dir > 0 && y > c.maxY) y -= span2;
        p2.y1 = p2.y2 = y;
      }
    }
    const p = hero.plat;
    if (hero.state === "ground" && p && p.kind === "lift" && p.col.dir < 0 && p.y1 < p.col.minY + 4) {
      sfx.crush();
      game.shake = 10;
      puff(hero.x, hero.y - 14, 10, ["#fff", "#aaa"], 1, 0.05, 20);
      killHero();
    }
  }
  function updParticles() {
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.g;
      p.life--;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const p of popups) {
      p.y -= 0.4;
      p.life--;
    }
    popups = popups.filter((p) => p.life > 0);
  }
  function levelTick() {
    const t = game.t, r = game.round;
    if (L.furnace && rnd() < 0.08) {
      particles.push({ x: L.furnace.x + rnd(-4, 4), y: L.furnace.y - 17, vx: rnd(-0.2, 0.2), vy: -rnd(0.3, 0.8), g: -5e-3, life: 30, col: pick(["#ff7a1a", "#ffb21f", "#ff4d1a"]), s: 1 });
    }
    if (L.type === "crates") {
      if (t % 360 === 0) {
        for (const p of L.P) if (p.flip) {
          p.conv = -p.conv;
          sfx.flip();
        }
      }
      if (t % 420 === 240 && countType("fire") < Math.min(4, 1 + r)) furnaceFlare();
    }
    if (L.type === "springs" && t % 720 === 360 && countType("fire") < Math.min(3, 1 + r)) {
      const p = L.P[pick([3, 4])];
      spawnFireAt(p, p.x1 + 8);
    }
    if (L.type === "cells" && t % 600 === 300 && countType("fire") < Math.min(5, 2 + r)) {
      const p = L.P[pick([0, 1, 2, 3, 4, 5])];
      spawnFireAt(p, hero.x < 112 ? p.x2 - 6 : p.x1 + 6);
    }
  }
  function update() {
    if (pressed.mute) A.muted = !A.muted;
    if (pressed.hitboxes) game.hitboxes = !game.hitboxes;
    game.frame++;
    switch (game.state) {
      case "title":
        updateTitle();
        break;
      case "intro":
        updateIntro();
        break;
      case "play":
        if (pressed.pause || pressed.start) {
          game.paused = !game.paused;
          sfx.pause();
        }
        if (!game.paused) updatePlay();
        break;
      case "dying":
        updateDying();
        break;
      case "clear":
        updateClear();
        break;
      case "win":
        updateWin();
        break;
      case "gameover":
        updParticles();
        if (++game.stateT > 60 && (pressed.start || pressed.jump || pressed.tap)) toTitle();
        else if (game.stateT > 480) toTitle();
        break;
    }
    if (game.shake > 0) game.shake--;
    if (game.flash > 0) game.flash--;
    clearPressed();
  }
  function updatePlay() {
    game.t++;
    updLifts();
    if (game.state !== "play") return;
    updBoss();
    updHero();
    if (game.state !== "play") return;
    for (const z of hazards) updHazard(z);
    hazards = hazards.filter((z) => !z.dead);
    heroCollisions();
    if (game.state !== "play") return;
    levelTick();
    if (L.furnace && L.furnace.flare > 0) L.furnace.flare--;
    updParticles();
    if (game.t % 120 === 0) {
      game.bonus = Math.max(0, game.bonus - 100);
      if (game.bonus <= 1e3 && game.bonus > 0) sfx.warn();
      if (game.bonus === 0) {
        killHero();
        return;
      }
    }
    if (L.goal && hero.state === "ground" && hero.plat === L.goal) {
      startClear();
      return;
    }
    music.tick(L, hero.hammer > 0);
  }
  function updateIntro() {
    const t = ++game.stateT;
    boss.t++;
    updParticles();
    if (t < 60) boss.dropY = -Math.pow((60 - t) / 60, 2) * 200;
    if (t === 60) {
      boss.dropY = 0;
      game.shake = 14;
      sfx.stomp();
      puff(boss.x - 14, boss.y, 8, "#bbb", 1.2, 0.02, 24);
      puff(boss.x + 14, boss.y, 8, "#bbb", 1.2, 0.02, 24);
    }
    if (t > 60) boss.pose = boss.t >> 4 & 1 ? "flex" : "idle";
    if (t >= 170) {
      game.state = "play";
      game.paused = false;
    }
  }
  function updateDying() {
    const t = ++game.stateT;
    updParticles();
    if (t === 40) sfx.die();
    if (t >= 210) {
      game.lives--;
      if (game.lives <= 0) {
        game.state = "gameover";
        game.stateT = 0;
        saveHi();
      } else startLevel(true);
    }
  }
  function clearHazards() {
    for (const z of hazards) {
      puff(z.x, z.y - 5, 6, "#fff", 0.8, 0, 18);
      burst(z.x, z.y - 5, "#fff");
    }
    hazards = [];
  }
  function startClear() {
    game.state = "clear";
    game.stateT = 0;
    clearHazards();
    sfx.clear();
    hero.face = Math.sign(L.cage.x - hero.x) || 1;
    hero.walkT = 0;
    hero.hammer = 0;
    boss.act = "idle";
    boss.carry = null;
  }
  function tallyBonus(t, start) {
    if (t < start) return false;
    if (game.bonus > 0) {
      if (t % 2 === 0) {
        const d = Math.min(100, game.bonus);
        game.bonus -= d;
        addScore(d);
        sfx.tick();
      }
      return false;
    }
    if (!game.doneT) game.doneT = t;
    return t - game.doneT > 80;
  }
  function updateClear() {
    const t = ++game.stateT;
    boss.t++;
    updParticles();
    if (t < 90) boss.pose = boss.t >> 3 & 1 ? "flex" : "idle";
    if (t === 90) {
      boss.from = { x: boss.x, y: boss.y };
      sfx.boing();
      boss.face = L.cage.x >= boss.x ? 1 : -1;
    }
    if (t >= 90 && t < 140) {
      const k = (t - 90) / 50;
      boss.pose = "hold";
      boss.x = lerp(boss.from.x, L.cage.x, k);
      boss.y = lerp(boss.from.y, L.cage.y, k) - Math.sin(k * Math.PI) * 30;
    }
    if (t === 140) {
      boss.cage = true;
      boss.vy = 0;
      game.shake = 8;
      sfx.stomp();
    }
    if (t > 140 && boss.y > -80) {
      boss.vy -= 0.12;
      boss.y += boss.vy;
      boss.pose = "hold";
    }
    if (tallyBonus(t, 200)) {
      game.doneT = 0;
      game.levelIdx++;
      startLevel();
    }
  }
  function startWin() {
    game.state = "win";
    game.stateT = 0;
    clearHazards();
    sfx.zap();
    boss.act = "idle";
    boss.carry = null;
    hero.hammer = 0;
    hero.walkT = 0;
    if (hero.state === "climb" || hero.state === "air") hero.state = "ground";
  }
  function updateWin() {
    const t = ++game.stateT;
    boss.t++;
    updParticles();
    if (t < 100) {
      boss.pose = "flex";
      boss.jx = rnd(-1.5, 1.5);
      if (t % 8 === 0) {
        sfx.zap();
        game.flash = 2;
        puff(boss.x + rnd(-14, 14), boss.y - rnd(8, 44), 5, ["#fff", "#ffe14d", "#7df9ff"], 1.3, 0.03, 20);
      }
    }
    if (t === 100) {
      boss.jx = 0;
      boss.vy = -2.2;
      boss.falling = true;
      sfx.boing();
    }
    if (boss.falling) {
      boss.vy += 0.14;
      boss.y += boss.vy;
      boss.pose = "hold";
      if (boss.y >= 248) {
        boss.y = 248;
        boss.falling = false;
        boss.dizzy = true;
        game.shake = 26;
        sfx.stomp();
        puff(boss.x - 16, 247, 14, ["#bbb", "#888"], 1.6, 0.02, 30);
        puff(boss.x + 16, 247, 14, ["#bbb", "#888"], 1.6, 0.02, 30);
        game.birdT = t;
      }
    }
    if (boss.dizzy) {
      boss.pose = "idle";
      if (t % 40 === 0) puff(boss.x + rnd(-10, 10), boss.y - 40, 3, "#666", 0.3, -0.02, 30);
    }
    if (game.birdT) {
      const k = clamp((t - game.birdT - 30) / 90, 0, 1);
      game.bird = { x: lerp(L.cage.x, hero.x + 7, k), y: lerp(L.cage.y - 4, hero.y - 17, k) - Math.sin(k * Math.PI) * 24, k };
      if (k === 1 && t % 12 === 0) particles.push({ x: hero.x + rnd(-6, 8), y: hero.y - 20, vx: rnd(-0.2, 0.2), vy: -0.5, g: 0, life: 50, col: "#ff4d6d", s: 1, heart: true });
      if (t === game.birdT + 120) sfx.win();
      if (tallyBonus(t, game.birdT + 170)) {
        game.doneT = 0;
        game.round++;
        game.levelIdx = 0;
        startLevel();
      }
    }
  }
  function updateTitle() {
    game.stateT++;
    demo.bx -= 1.2;
    demo.rot -= 0.42;
    if (demo.bx < -20) demo.bx = 240 + rnd(80);
    if (!demo.air) {
      demo.hx += 0.85;
      demo.walkT++;
      const d = demo.bx - demo.hx;
      if (d > 0 && d < 24) {
        demo.air = true;
        demo.vy = -JUMPV;
        demo.vx = 0.85;
        sfx.jump();
      }
    } else {
      demo.vy += GRAV;
      demo.hy += demo.vy;
      demo.hx += demo.vx;
      if (demo.hy >= 205) {
        demo.hy = 205;
        demo.air = false;
      }
    }
    if (demo.hx > 234) demo.hx = -10;
    if (pressed.start || pressed.jump || pressed.tap) {
      A.init();
      startGame();
    }
  }

  // src/render.js
  var gfx = { makeCanvas: (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  } };
  var g = null;
  var MONO = null;
  function R(x, y, w, h, c) {
    g.fillStyle = MONO || c;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function outlined(fn, col = "#0a0912") {
    MONO = col;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      g.save();
      g.translate(dx, dy);
      fn();
      g.restore();
    }
    MONO = null;
    fn();
  }
  function circle(cx, cy, r, c) {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy));
      R(cx - w, cy + dy, w * 2 + 1, 1, c);
    }
  }
  var FONT = '"Press Start 2P", monospace';
  function txt(s, x, y, c = "#fff", size = 8, align = "left", shadow = "#000") {
    g.font = size + "px " + FONT;
    g.textAlign = align;
    g.textBaseline = "top";
    if (shadow) {
      g.fillStyle = shadow;
      g.fillText(s, x + 1, y + 1);
    }
    g.fillStyle = c;
    g.fillText(s, x, y);
  }
  var bgCache = /* @__PURE__ */ new WeakMap();
  function levelBG(lv) {
    let c = bgCache.get(lv);
    if (!c) {
      c = buildBG(lv.theme, lv.themeIdx);
      const prev = g;
      g = c.getContext("2d");
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      for (const l of lv.ladders) drawLadder(l, lv.theme);
      for (const p of lv.P) if (p.kind === "girder") drawGirder(p, lv.theme.beam);
      g = prev;
      bgCache.set(lv, c);
    }
    return c;
  }
  function box(b, col) {
    g.strokeStyle = col;
    g.lineWidth = 0.5;
    g.strokeRect(b.x + 0.25, b.y + 0.25, b.w - 0.5, b.h - 0.5);
  }
  function drawHitboxes() {
    g.save();
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    for (const i of L.items) if (!i.taken) box(itemBox(i), "#7df9ff");
    for (const z of hazards) box(zbox(z), "#ff3b3b");
    if (!boss.cage) box(bossBox(boss), "#ff9f1a");
    if (hero.state !== "dead") {
      box(heroBox(hero), "#3dff8a");
      if (hero.hammer > 0) box(hammerBox(hero), "#ffe14d");
    }
    g.fillStyle = "#ffffff";
    for (const p of L.P) {
      const x = clamp(hero.x, p.x1, p.x2);
      g.fillRect(x - 0.5, surf(p, x) - 0.5, 1, 1);
    }
    g.restore();
  }
  var HC = { F: "#f7f5ef", Fd: "#c9c3b6", K: "#16110e", P: "#ff8fa3", R: "#d6283b", Y: "#ffcf26", B: "#3b7be3", Bd: "#25509c", Wd: "#8b5a2b" };
  var WALKF = [[-3, 1, 0, 0], [-2, 0, 1, 0], [1, -3, 0, 0], [0, -2, 0, 1]];
  function heroShape(x, y, face, pose, ph, ham = 0, hflash = false) {
    const c = HC;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (pose === "lie") {
      g.translate(0, -3);
      g.rotate(-Math.PI / 2);
      pose = "stand";
    }
    if (face < 0) g.scale(-1, 1);
    const wag = game.frame >> 3 & 1;
    if (pose === "climb") {
      const a = ph ? 2 : 0, b = ph ? 0 : 2;
      R(-3, -4 - (a >> 1), 2, 3, c.Bd);
      R(-3, -1 - (a >> 1), 2, 1, c.F);
      R(1, -4 - (b >> 1), 2, 3, c.Bd);
      R(1, -1 - (b >> 1), 2, 1, c.F);
      R(-3, -8, 6, 4, c.B);
      R(-2, -8, 1, 2, c.Bd);
      R(1, -8, 1, 2, c.Bd);
      R(-1 + wag, -9, 2, 3, c.F);
      R(-5, -12 + a, 2, 4, c.F);
      R(-5, -13 + a, 2, 1, c.Fd);
      R(3, -12 + b, 2, 4, c.F);
      R(3, -13 + b, 2, 1, c.Fd);
      R(-3, -9, 6, 1, c.R);
      R(-3, -14, 6, 5, c.F);
      R(-4, -13, 1, 3, c.F);
      R(3, -13, 1, 3, c.F);
      R(-3, -10, 6, 1, c.Fd);
      R(-3, -16, 1, 2, c.F);
      R(-2, -15, 1, 1, c.F);
      R(2, -16, 1, 2, c.F);
      R(1, -15, 1, 1, c.F);
      g.restore();
      return;
    }
    R(-5, -7, 2, 1, c.F);
    R(-6, -10 - wag, 2, 3, c.F);
    R(-6, -10 - wag, 1, 1, c.Fd);
    if (pose === "jump") {
      R(-3, -5, 2, 3, c.Bd);
      R(-4, -3, 3, 1, c.F);
      R(1, -5, 3, 2, c.B);
      R(3, -6, 2, 2, c.F);
    } else {
      const f = pose === "walk" ? WALKF[ph & 3] : WALKF[0];
      R(f[0], -4 - f[2], 2, 3, c.Bd);
      R(f[0], -1 - f[2], 3, 1, c.Fd);
      R(f[1], -4 - f[3], 2, 3, c.B);
      R(f[1], -1 - f[3], 3, 1, c.F);
    }
    R(-3, -8, 6, 4, c.B);
    R(-3, -8, 1, 4, c.Bd);
    R(1, -7, 1, 1, c.Y);
    R(-3, -9, 6, 1, c.R);
    R(1, -9, 1, 1, c.Y);
    R(-3, -14, 6, 5, c.F);
    R(-4, -13, 1, 3, c.F);
    R(-3, -14, 1, 5, c.Fd);
    R(3, -12, 2, 3, c.F);
    R(5, -12, 1, 1, c.K);
    R(3, -10, 2, 1, c.Fd);
    R(1, -12, 1, 1, c.K);
    R(0, -13, 2, 1, "#ffffff");
    if (pose === "jump" || ham) R(4, -9, 1, 1, c.P);
    R(-3, -16, 1, 2, c.F);
    R(-2, -15, 1, 1, c.F);
    R(0, -16, 1, 2, c.F);
    R(1, -15, 1, 1, c.F);
    R(0, -15, 1, 1, c.P);
    const hc = hflash ? "#ff5a5a" : "#cfd6e0";
    if (ham === 1) {
      R(0, -12, 2, 3, c.F);
      R(0, -13, 2, 1, c.Fd);
      R(0, -21, 1, 8, c.Wd);
      R(-3, -24, 7, 3, hc);
      R(-3, -24, 7, 1, "#fff");
    } else if (ham === 2) {
      R(2, -8, 3, 2, c.F);
      R(4, -8, 7, 1, c.Wd);
      R(10, -12, 3, 7, hc);
      R(10, -12, 1, 7, "#fff");
    } else if (pose === "jump") {
      R(1, -12, 2, 3, c.F);
      R(1, -13, 2, 1, c.Fd);
    } else {
      const sw = pose === "walk" ? [-1, 0, 1, 0][ph & 3] : 0;
      R(-1 + sw, -8, 2, 3, c.F);
      R(-1 + sw, -5, 2, 1, c.Fd);
    }
    g.restore();
  }
  var BP = { M: "#a5adbf", D: "#68718a", K: "#2a2f3d", L: "#e3e8f2" };
  var ARMS = {
    down: [[16, -36, 7, 10, "M"], [17, -27, 8, 9, "D"], [16, -19, 3, 4, "K"], [22, -19, 3, 4, "K"]],
    up: [[16, -46, 6, 12, "M"], [10, -53, 8, 8, "D"], [6, -56, 3, 4, "K"]],
    out: [[16, -36, 11, 7, "M"], [26, -38, 8, 9, "D"], [34, -40, 2, 4, "K"], [34, -32, 2, 4, "K"]],
    flex: [[16, -38, 9, 7, "M"], [20, -50, 8, 13, "D"], [19, -53, 3, 4, "K"], [25, -53, 3, 4, "K"]],
    reach: [[16, -35, 8, 7, "M"], [22, -31, 7, 11, "D"], [22, -21, 3, 4, "K"], [26, -21, 3, 4, "K"]]
  };
  function bossArm(side, pose) {
    for (const [x, y, w, h, c] of ARMS[pose]) R(side > 0 ? x : -x - w, y, w, h, BP[c]);
  }
  function bossShape(x, y, face, pose, t, o = {}) {
    const p = BP;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (face < 0) g.scale(-1, 1);
    const bob = pose === "idle" || pose === "flex" ? t >> 4 & 1 : 0;
    R(-14, -13, 9, 11, p.D);
    R(5, -13, 9, 11, p.D);
    R(-14, -13, 2, 11, p.M);
    R(5, -13, 2, 11, p.M);
    R(-17, -3, 14, 3, p.K);
    R(3, -3, 14, 3, p.K);
    R(-17, -3, 14, 1, p.D);
    R(3, -3, 14, 1, p.D);
    g.translate(0, bob);
    let aL = "down", aR = "down";
    if (pose === "flex") {
      if (t >> 3 & 1) aL = "flex";
      else aR = "flex";
    } else if (pose === "grab") aL = "reach";
    else if (pose === "hold") {
      aL = "up";
      aR = "up";
    } else if (pose === "throw") aR = "out";
    R(-17, -36, 34, 23, p.M);
    R(-17, -36, 34, 1, p.L);
    R(-17, -36, 1, 23, p.L);
    R(16, -36, 1, 23, p.D);
    R(-17, -14, 34, 1, p.K);
    R(-11, -32, 22, 11, p.D);
    R(-11, -32, 22, 1, p.K);
    for (let i = 0; i < 3; i++) R(-8 + i * 6, -29, 4, 3, i === (t >> 3) % 3 ? "#7dffb2" : "#1f5e3b");
    R(-8, -25, 16, 1, p.K);
    R(-8, -23, 16, 1, p.K);
    for (let i = 0; i < 8; i++) R(-16 + i * 4, -18, 2, 2, "#f2c230");
    for (const [a, b] of [[-15, -34], [14, -34], [-15, -16], [14, -16]]) R(a, b, 1, 1, p.K);
    R(-11, -47, 22, 11, p.M);
    R(-11, -47, 22, 1, p.L);
    R(10, -47, 1, 11, p.D);
    R(-9, -44, 18, 4, "#0b0b12");
    if (o.dizzy) {
      for (const ex of [-6, 4]) {
        R(ex, -44, 1, 1, "#fff");
        R(ex + 2, -44, 1, 1, "#fff");
        R(ex + 1, -43, 1, 1, "#fff");
        R(ex, -42, 1, 1, "#fff");
        R(ex + 2, -42, 1, 1, "#fff");
      }
    } else {
      const ec = o.angry ? "#ffe14d" : "#ff3d2e";
      if (t % 150 < 6) {
        R(-7, -42, 4, 1, ec);
        R(3, -42, 4, 1, ec);
      } else {
        R(-7, -43, 4, 2, ec);
        R(3, -43, 4, 2, ec);
      }
    }
    R(-8, -38, 16, 2, p.D);
    for (let k = 0; k < 5; k++) R(-7 + k * 3, -38, 2, 1, p.L);
    R(-1, -51, 2, 4, p.D);
    R(-2, -53, 4, 2, t >> 4 & 1 ? "#ff4d6d" : "#5a1a28");
    bossArm(-1, aL);
    bossArm(1, aR);
    if (o.carry) {
      const [cx, cy] = pose === "hold" ? [0, -53] : [-26, -17];
      drawCarried(o.carry, cx, cy, t);
    }
    g.restore();
  }
  function drawCarried(kind, x, y, t) {
    if (kind === "barrel") drawDrumFront(x, y, DRUM, 0);
    else if (kind === "wild") drawDrumFront(x, y, TOX, 0);
    else if (kind === "crate") drawCrate(x, y);
    else if (kind === "spring") drawSpring(x, y, 0);
    else if (kind === "cage") drawCage(x, y, t, false);
  }
  var DRUM = { main: "#e8612c", dk: "#7a2a10", hi: "#ffb08a" };
  var TOX = { main: "#35d07f", dk: "#146b3a", hi: "#b6ffd6" };
  function drawDrumSide(x, y, rot, pal) {
    R(x - 3, y - 10, 6, 1, pal.dk);
    R(x - 4, y - 9, 8, 1, pal.main);
    R(x - 5, y - 8, 10, 6, pal.main);
    R(x - 4, y - 2, 8, 1, pal.main);
    R(x - 3, y - 1, 6, 1, pal.dk);
    R(x - 5, y - 8, 1, 6, pal.dk);
    R(x + 4, y - 8, 1, 6, pal.dk);
    R(x - 4, y - 9, 1, 1, pal.dk);
    R(x + 3, y - 9, 1, 1, pal.dk);
    R(x - 4, y - 2, 1, 1, pal.dk);
    R(x + 3, y - 2, 1, 1, pal.dk);
    for (let k = 0; k < 3; k++) {
      const a = rot + k * 2.094;
      R(x - 1 + Math.round(Math.cos(a) * 3), y - 6 + Math.round(Math.sin(a) * 3), 2, 2, pal.dk);
    }
    R(x - 1, y - 6, 2, 2, pal.hi);
  }
  function drawDrumFront(x, y, pal, ph) {
    R(x - 5, y - 9, 10, 9, pal.main);
    R(x - 5, y - 9, 10, 1, pal.hi);
    R(x - 5, y - 1, 10, 1, pal.dk);
    R(x - 5, y - 6 - ph, 10, 1, pal.dk);
    R(x - 5, y - 3 + ph, 10, 1, pal.dk);
    R(x - 3, y - 8, 1, 6, pal.hi);
  }
  function drawCrate(x, y) {
    const d = "#6b4419";
    R(x - 4, y - 9, 9, 9, "#c8893f");
    R(x - 4, y - 9, 9, 1, "#e8b070");
    R(x - 4, y - 1, 9, 1, d);
    R(x - 4, y - 9, 1, 9, d);
    R(x + 4, y - 9, 1, 9, d);
    for (let i = 0; i < 7; i++) {
      R(x - 3 + i, y - 8 + i, 1, 1, d);
      R(x + 3 - i, y - 8 + i, 1, 1, d);
    }
  }
  function drawSpring(x, y, sq) {
    const h = sq > 0 ? 5 : 9;
    R(x - 5, y - 1, 10, 1, "#7f8c8d");
    for (let i = 0; i < h - 2; i++) R(x - 4 + (i & 1), y - 2 - i, 8, 1, i & 1 ? "#e74c3c" : "#ff8a65");
    R(x - 5, y - h, 10, 1, "#dfe6e9");
  }
  function drawFire(z, T) {
    const blue = hero && hero.hammer > 0;
    const c1 = blue ? "#3d7bff" : "#ff6a00", c2 = blue ? "#9fd0ff" : "#ffd000", c3 = blue ? "#1d3fb0" : "#ff2d00";
    const ph = T + z.t, fl = ph >> 2 & 1, x = Math.round(z.x), y = Math.round(z.y) + (ph >> 3 & 1);
    R(x - 4, y - 6, 8, 6, c1);
    R(x - 3, y - 7, 6, 1, c1);
    R(x - 2, y - 4, 4, 3, c2);
    R(x - 3 + fl, y - 9, 2, 2, c3);
    R(x + 1 - fl, y - 10, 2, 3, c1);
    R(x - 1, y - 8, 2, 1, c2);
    const d = z.dir > 0 ? 1 : 0;
    R(x - 2, y - 5, 2, 2, "#fff");
    R(x + 1, y - 5, 2, 2, "#fff");
    R(x - 2 + d, y - 4, 1, 1, "#111");
    R(x + 1 + d, y - 4, 1, 1, "#111");
  }
  function drawBird(x, y, t, f = 1, fly = false) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (f < 0) g.scale(-1, 1);
    const fl = t >> (fly ? 2 : 4) & 1;
    R(-3, -6, 6, 4, "#5fd3ff");
    R(-1, -9, 4, 3, "#5fd3ff");
    R(-2, -5, 4, 2, "#d9f6ff");
    R(3, -8, 2, 1, "#ff9f1a");
    R(1, -8, 1, 1, "#102030");
    R(-5, -5, 2, 1, "#2b8fd6");
    if (fl) R(-2, -9, 3, 2, "#2b8fd6");
    else R(-2, -4, 3, 2, "#2b8fd6");
    if (!fly) {
      R(-1, -2, 1, 2, "#ff9f1a");
      R(1, -2, 1, 2, "#ff9f1a");
    }
    g.restore();
  }
  function drawCage(x, y, t, empty) {
    const c = "#e8b830", d = "#8f6a10";
    if (!empty) drawBird(x, y - 3, t, 1);
    R(x - 9, y - 2, 18, 2, d);
    R(x - 8, y - 19, 16, 2, c);
    R(x - 6, y - 20, 12, 1, c);
    R(x, y - 23, 1, 3, d);
    for (const bx of [-8, -5, -2, 1, 4, 7]) if (!(empty && (bx === 1 || bx === 4))) R(x + bx, y - 17, 1, 15, c);
  }
  var HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
  function drawHeart(x, y, col, half = 0) {
    HEART.forEach((row, j) => {
      for (let i = 0; i < 7; i++) if (row[i] === "X" && (half === 0 || (half < 0 ? i <= 3 : i >= 3))) R(x - 3 + i, y + j, 1, 1, col);
    });
  }
  function drawGirder(p, c) {
    for (let x = p.x1; x < p.x2; x += 4) {
      const w = Math.min(4, p.x2 - x), y = Math.round(surf(p, x + w / 2)), k = x - p.x1 >> 2 & 1;
      R(x, y, w, 1, c.hi);
      R(x, y + 1, w, 1, c.main);
      R(x, y + 2, w, 2, c.dk);
      R(x, y + 4, w, 2, c.main);
      R(x + (k ? 0 : 2), y + 2, Math.min(2, w), 1, c.main);
      R(x + (k ? 2 : 0), y + 3, Math.min(2, w), 1, c.main);
    }
  }
  function drawLadder(l, th) {
    const c = th.ladder, top = Math.round(l.top) + 6, bot2 = Math.round(l.bot);
    const seg = (y1, y2) => {
      if (y2 <= y1) return;
      R(l.x - 4, y1, 1, y2 - y1, c);
      R(l.x + 3, y1, 1, y2 - y1, c);
      for (let y = y2 - 3; y >= y1; y -= 4) R(l.x - 4, y, 8, 1, c);
    };
    if (!l.broken) seg(top, bot2);
    else {
      seg(Math.round(l.brokenTop) - 2, bot2);
      seg(top, top + 5);
    }
  }
  function drawBelt(p) {
    const y = Math.round(p.y1), len = p.x2 - p.x1, d = Math.sign(p.conv), T = game.frame;
    R(p.x1, y, len, 6, "#2a2630");
    R(p.x1, y, len, 1, "#8a8296");
    R(p.x1, y + 5, len, 1, "#151219");
    const warn = p.flip && game.state === "play" && game.t % 360 > 300 && T >> 3 & 1;
    const col = warn ? "#ff3b3b" : "#f39c12";
    const off = Math.floor(T * Math.abs(p.conv)) % len;
    for (let i = 0; i < len; i += 8) {
      const cx = p.x1 + (d > 0 ? (i + off) % len : (i - off + len * 4) % len);
      if (cx > p.x2 - 3) continue;
      if (d > 0) {
        R(cx, y + 2, 1, 1, col);
        R(cx + 1, y + 3, 1, 1, col);
        R(cx, y + 4, 1, 1, col);
      } else {
        R(cx + 1, y + 2, 1, 1, col);
        R(cx, y + 3, 1, 1, col);
        R(cx + 1, y + 4, 1, 1, col);
      }
    }
    for (const rx of [p.x1 - 2, p.x2 - 2]) {
      R(rx, y, 4, 6, "#5a5566");
      const a = T * 0.2 * d;
      R(rx + 1 + Math.round(Math.cos(a)), y + 2 + Math.round(Math.sin(a)), 2, 2, "#c9c2d6");
    }
  }
  function drawColumn(c) {
    const len = c.x2 - c.x1, T = game.frame;
    R(c.x1 - 2, c.minY - 2, 1, H, "#2f4d57");
    R(c.x2 + 1, c.minY - 2, 1, H, "#2f4d57");
    R(c.x1 - 4, c.minY - 12, len + 8, 10, "#2e3640");
    R(c.x1 - 4, c.minY - 12, len + 8, 1, "#5c6b7a");
    for (let i = 0; i < len + 8; i += 4) R(c.x1 - 4 + i, c.minY - 4, 2, 2, i >> 2 & 1 ? "#111" : "#f1c40f");
    const cx = c.x1 + len / 2, cy = c.minY - 8, a = -T * 0.06 * c.dir;
    for (let k = 0; k < 6; k++) {
      const an = a + k * Math.PI / 3;
      R(cx + Math.cos(an) * 3 - 1, cy + Math.sin(an) * 3 - 1, 2, 2, "#9aa8b4");
    }
    R(cx - 1, cy - 1, 2, 2, "#e0e8f0");
    const ay = c.minY + (T >> 1) % 16 * (c.dir > 0 ? 1 : -1) + (c.dir > 0 ? 4 : 140);
    R(cx - 1, ay, 2, 1, "rgba(120,255,240,0.35)");
  }
  function drawLift(p) {
    const y = Math.round(p.y1), len = p.x2 - p.x1;
    if (y > H || y < p.col.minY - 2) return;
    R(p.x1 + (len >> 1), p.col.minY - 2, 1, y - p.col.minY + 2, "rgba(190,200,210,0.35)");
    R(p.x1, y, len, 4, "#e8b923");
    R(p.x1, y, len, 1, "#fff1a0");
    R(p.x1, y + 4, len, 1, "#6b5200");
    for (let i = 2; i < len - 2; i += 6) R(p.x1 + i, y + 1, 3, 2, "#3a2e00");
  }
  function drawFurnace(f, T) {
    const x = f.x, y = Math.round(f.y);
    R(x - 9, y - 16, 18, 16, "#5a3a2e");
    for (const ry of [-12, -8, -4]) R(x - 9, y + ry, 18, 1, "#3b241b");
    for (const [rx, ry] of [[-5, -16], [3, -16], [-1, -12], [-7, -8], [5, -8], [-3, -4], [3, -4]]) R(x + rx, y + ry, 1, 4, "#3b241b");
    R(x - 10, y - 18, 20, 2, "#7a5040");
    R(x - 10, y - 18, 20, 1, "#a0705a");
    R(x - 6, y - 11, 12, 8, "#140806");
    const fl = T >> 2 & 3;
    R(x - 5, y - 5 - (fl & 1), 10, 2, "#ff5a1f");
    R(x - 3, y - 7 - (fl >> 1), 6, 2, "#ffb21f");
    R(x - 1, y - 8, 2, 1, "#fff1a0");
    if (f.flare > 0) {
      const hgt = f.flare / 3;
      for (let k = 0; k < 4; k++) R(x - 7 + k * 4, y - 18 - vrnd(hgt), 3, 2 + vrnd(hgt) | 0, vpick(["#ff5a1f", "#ffb21f", "#ffe066"]));
    }
  }
  function drawItem(i, T) {
    const x = i.x, y = Math.round(i.y);
    if (i.type === "hammer") {
      R(x, y - 24, 1, 7, HC.Wd);
      R(x - 3, y - 27, 7, 3, "#c9d1dc");
      R(x - 3, y - 27, 7, 1, "#fff");
      const gl = T % 90;
      if (gl < 7) R(x - 3 + gl, y - 28, 1, 1, "#fff");
    } else if (i.type === "gem") {
      const b = T >> 4 & 1, c1 = ["#7df9ff", "#c9a2ff", "#ffe14d"][(T >> 5) % 3];
      R(x - 1, y - 11 - b, 2, 1, "#fff");
      R(x - 3, y - 10 - b, 6, 2, c1);
      R(x - 2, y - 8 - b, 4, 1, c1);
      R(x - 1, y - 7 - b, 2, 1, c1);
      R(x - 2, y - 10 - b, 1, 1, "#fff");
    } else if (i.type === "cell") {
      const glow = T >> 3 & 3;
      if (glow === 0) {
        R(x - 5, y - 12, 1, 1, "#7dffb2");
        R(x + 4, y - 4, 1, 1, "#7dffb2");
      }
      if (glow === 2) {
        R(x + 4, y - 11, 1, 1, "#7dffb2");
        R(x - 5, y - 3, 1, 1, "#7dffb2");
      }
      R(x - 1, y - 12, 2, 1, "#cfd6e0");
      R(x - 3, y - 11, 6, 11, "#1e1e28");
      const lvl = 2 + (T >> 3) % 7;
      R(x - 2, y - 1 - lvl, 4, lvl, "#3dff8a");
      R(x - 2, y - 1 - lvl, 1, lvl, "#b6ffd6");
    }
  }
  function drawPile() {
    if (!L.pile) return;
    const b = L.boss, x0 = b.x - 29, x1 = b.x - 18, y0 = surf(b.plat, x0), y1 = surf(b.plat, x1), mx = (x0 + x1) / 2;
    outlined(() => {
      if (L.pile === "drums") {
        drawDrumFront(x0, y0, DRUM, 0);
        drawDrumFront(x1, y1, DRUM, 0);
        drawDrumFront(mx, Math.min(y0, y1) - 9, DRUM, 0);
      } else if (L.pile === "crates") {
        drawCrate(x0, y0);
        drawCrate(x1, y1);
        drawCrate(mx, Math.min(y0, y1) - 9);
      } else {
        drawSpring(x0, y0, 0);
        drawSpring(x1, y1, 0);
        drawSpring(mx, Math.min(y0, y1) - 9, 0);
      }
    });
  }
  function drawHazard(z, T) {
    switch (z.type) {
      case "barrel":
        if (z.state === "ladder") drawDrumFront(z.x, z.y, DRUM, T >> 3 & 1);
        else drawDrumSide(z.x, z.y - (z.bounce > 0 ? Math.round(Math.sin((4 - z.bounce) / 4 * Math.PI) * 3) : 0), z.rot, DRUM);
        break;
      case "wild":
        drawDrumFront(z.x, z.y, TOX, T >> 2 & 1);
        break;
      case "crate":
        drawCrate(z.x, z.y);
        break;
      case "spring":
        drawSpring(z.x, z.y, z.squash);
        break;
      case "fire":
        drawFire(z, T);
        break;
    }
  }
  function buildBG(th, ti) {
    const c = gfx.makeCanvas(W * SCALE, H * SCALE);
    const prev = g;
    g = c.getContext("2d");
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    g.imageSmoothingEnabled = false;
    let seed2 = ti * 7919 + 17;
    const sr = () => (seed2 = seed2 * 16807 % 2147483647) / 2147483647;
    const [a, b, cc] = th.sky;
    for (let y = 0; y < H; y += 4) {
      const k = y / H;
      R(0, y, W, 4, k < 0.55 ? mix(a, b, k / 0.55) : mix(b, cc, (k - 0.55) / 0.45));
    }
    for (let i = 0; i < 70; i++) R(sr() * W | 0, sr() * H * 0.75 | 0, 1, 1, `rgba(255,255,255,${0.12 + sr() * 0.3})`);
    if (ti === 0) {
      circle(186, 52, 11, "#f6eed2");
      R(181, 47, 3, 2, "#ddd2b0");
      R(189, 55, 3, 3, "#ddd2b0");
      R(183, 58, 2, 1, "#ddd2b0");
      let x = -4;
      while (x < W) {
        const w = 8 + (sr() * 14 | 0), h = 50 + (sr() * 80 | 0);
        R(x, H - h, w, h, "#17143a");
        x += w;
      }
      x = -2;
      while (x < W) {
        const w = 12 + (sr() * 16 | 0), h = 24 + (sr() * 60 | 0);
        R(x, H - h, w, h, th.city);
        for (let wy = H - h + 4; wy < H - 3; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (sr() < 0.22) R(wx, wy, 2, 2, th.winA);
        x += w + 1;
      }
      R(200, 40, 3, 216, "#1b1840");
      R(150, 40, 70, 2, "#1b1840");
      R(158, 42, 1, 26, "#1b1840");
      for (let i = 0; i < 14; i++) R(201, 44 + i * 15, 1, 8, "#2a2660");
    } else if (ti === 1) {
      const gear = (cx, cy, r, col) => {
        for (let k = 0; k < 10; k++) {
          const an = k / 10 * Math.PI * 2;
          R(cx + Math.cos(an) * (r + 1) - 2, cy + Math.sin(an) * (r + 1) - 2, 4, 4, col);
        }
        circle(cx, cy, r, col);
        circle(cx, cy, Math.max(2, r * 0.3 | 0), "#3d1a10");
      };
      gear(40, 60, 22, "#2a110b");
      gear(186, 110, 30, "#2a110b");
      gear(120, 30, 12, "#301510");
      gear(70, 190, 16, "#2a110b");
      R(0, 100, W, 5, "#2c1410");
      R(0, 101, W, 1, "#4a2418");
      R(150, 0, 6, H, "#2c1410");
      R(151, 0, 1, H, "#4a2418");
      for (let i = 0; i < 10; i++) R(0, H - 50 + i * 5, W, 5, `rgba(255,110,30,${0.025 * i})`);
    } else if (ti === 2) {
      for (let x = 0; x < W; x += 28) {
        R(x, 0, 2, H, "#04242a");
        for (let y = 6; y < H; y += 12) R(x + 4, y, 1, 1, "#0f5560");
      }
      for (let i = 0; i < 9; i++) {
        const lx = sr() * W | 0, ly = sr() * H | 0;
        R(lx, ly, 2, 2, "#6ff0ff");
        R(lx - 1, ly - 1, 4, 4, "rgba(110,240,255,0.12)");
      }
    } else {
      for (let i = 0; i < 16; i++) circle(sr() * W | 0, 10 + sr() * 40 | 0, 8 + sr() * 12 | 0, i % 2 ? "#1e1236" : "#2a1846");
      R(96, 120, 32, 136, "#150a28");
      R(104, 90, 16, 30, "#150a28");
      R(111, 60, 2, 30, "#150a28");
      for (let y = 130; y < H; y += 8) R(100 + (sr() * 24 | 0), y, 2, 2, th.winA);
    }
    g = prev;
    return c;
  }
  var scan = null;
  var titleBG = null;
  function buildScan() {
    scan = gfx.makeCanvas(W * SCALE, H * SCALE);
    const s = scan.getContext("2d");
    s.fillStyle = "rgba(0,0,0,0.13)";
    for (let y = 2; y < H * SCALE; y += SCALE) s.fillRect(0, y, W * SCALE, 1);
  }
  function drawWorld() {
    const th = L.theme, T = game.frame;
    g.drawImage(levelBG(L), 0, 0, W, H);
    for (const s of L.stars) if ((T + s.p >> 4) % 6) R(s.x, s.y, 1, 1, s.c);
    if (th.rain) {
      g.fillStyle = "rgba(170,180,255,0.3)";
      for (let i = 0; i < 40; i++) g.fillRect((i * 53 + T * 1.5) % W | 0, (i * 97 + T * 4) % H | 0, 1, 3);
    }
    for (const c of L.cols) drawColumn(c);
    for (const p of L.P) {
      if (p.kind === "belt") drawBelt(p);
      else if (p.kind === "lift") drawLift(p);
    }
    if (L.furnace) drawFurnace(L.furnace, T);
    for (const i of L.items) if (!i.taken) drawItem(i, T);
    drawPile();
    drawCageScene(T);
    drawBossScene(T);
    for (const z of hazards) outlined(() => drawHazard(z, T));
    drawHeroScene(T);
    for (const p of particles) {
      if (p.ring) {
        const r = (p.max - p.life) * 1.3;
        for (let k = 0; k < 8; k++) {
          const an = k * Math.PI / 4;
          R(p.x + Math.cos(an) * r - 1, p.y + Math.sin(an) * r - 1, 2, 2, p.col);
        }
      } else if (p.heart) drawHeart(p.x, p.y, p.col);
      else if (p.life > 6 || T & 1) R(p.x, p.y, p.s, p.s, p.col);
    }
    for (const p of popups) txt(p.text, p.x, p.y, p.col, 6, "center");
    if (th.rain && T % 377 < 4) {
      g.fillStyle = "rgba(220,200,255,0.25)";
      g.fillRect(0, 0, W, H);
    }
  }
  function drawCageScene(T) {
    if (boss.cage) return;
    const c = L.cage;
    if (c.hang) R(c.x, 24, 1, c.y - 23 - 24, "#8a8a9a");
    const empty = game.state === "win" && game.birdT > 0;
    drawCage(c.x, c.y, T, empty);
    if (game.bird) drawBird(game.bird.x, game.bird.y, T, game.bird.k < 1 ? Math.sign(hero.x - c.x) || 1 : -hero.face, game.bird.k < 1);
    if (game.state === "play" && T % 240 < 70) {
      const right = c.x > 160, bx = right ? c.x - 42 : c.x + 9, by = c.y - 36;
      R(bx, by, 34, 11, "#fff");
      R(bx + (right ? 30 : 2), by + 11, 3, 3, "#fff");
      txt("HELP!", bx + 17, by + 3, "#e0245e", 6, "center", null);
    }
    if (game.state === "clear") {
      const t = game.stateT, mx = (hero.x + c.x) / 2, my = Math.min(hero.y, c.y) - 30;
      if (t < 140) {
        if ((t >> 3) % 4) drawHeart(mx, my - (t >> 4 & 1), "#ff4d6d");
      } else if (t < 200) {
        const s = (t - 140) / 6;
        drawHeart(mx - s, my + s * 0.8, "#ff4d6d", -1);
        drawHeart(mx + s, my + s * 0.8, "#ff4d6d", 1);
      }
    }
  }
  function drawBossScene(T) {
    const b = boss;
    if (game.state === "win" && game.stateT < 100 && game.stateT % 8 < 4) {
      g.strokeStyle = vpick(["#fff", "#7df9ff", "#ffe14d"]);
      g.lineWidth = 1;
      for (const i of L.items) {
        if (i.type !== "cell") continue;
        g.beginPath();
        let x = i.x, y = i.y - 6;
        g.moveTo(x, y);
        for (let k = 1; k <= 6; k++) {
          x = lerp(i.x, b.x, k / 6) + (k < 6 ? vrnd(-6, 6) : 0);
          y = lerp(i.y - 6, b.y - 30, k / 6) + (k < 6 ? vrnd(-6, 6) : 0);
          g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    const carry = b.cage ? "cage" : b.act === "grab" || b.act === "hold" ? b.carry : null;
    outlined(() => bossShape(b.x + (b.jx || 0), b.y + (b.dropY || 0), b.face, b.pose, b.t, { carry, angry: b.act !== "idle" || game.state === "clear", dizzy: b.dizzy }));
    if (b.dizzy) {
      for (let k = 0; k < 3; k++) {
        const an = T / 10 + k * 2.094, sx = b.x + Math.cos(an) * 14, sy = b.y - 56 + Math.sin(an) * 3;
        R(sx - 1, sy, 3, 1, "#ffe14d");
        R(sx, sy - 1, 1, 3, "#ffe14d");
      }
    }
  }
  function drawHeroScene(T) {
    const h = hero;
    if (game.state === "dying") {
      const t = game.stateT;
      if (t < 40) outlined(() => heroShape(h.x, h.y, h.face, "stand", 0));
      else if (t < 110) {
        const f = t >> 2 & 3;
        outlined(() => heroShape(h.x, h.y, f === 2 ? -1 : 1, f & 1 ? "climb" : "stand", 0));
      } else {
        outlined(() => heroShape(h.x, h.y, 1, "lie", 0));
        const hx = h.x - 15, hy = h.y - 12;
        R(hx - 3, hy, 7, 1, "#ffe14d");
        R(hx - 4, hy + 1, 1, 1, "#ffe14d");
        R(hx + 4, hy + 1, 1, 1, "#ffe14d");
        R(hx - 3, hy + 2, 7, 1, "#ffe14d");
        for (let k = 0; k < 3; k++) {
          const an = T / 8 + k * 2.094;
          R(hx + Math.cos(an) * 8, hy - 3 + Math.sin(an) * 2, 1, 1, "#fff");
        }
      }
      return;
    }
    let pose = "stand", ph = 0, ham = 0, yo = 0;
    if (h.state === "climb") {
      pose = "climb";
      ph = h.climbT >> 3 & 1;
    } else if (h.state === "air") pose = "jump";
    else if (h.walkT > 0) {
      pose = "walk";
      ph = h.walkT >> 3 & 3;
    }
    if (h.hammer > 0 && h.state !== "climb") {
      ham = h.hammer >> 3 & 1 ? 2 : 1;
      if (pose === "jump") pose = "stand";
    }
    if (game.state === "clear" && game.stateT < 90) {
      pose = "jump";
      yo = -Math.round(Math.abs(Math.sin(game.stateT / 6)) * 4);
    }
    if (game.state === "win" && game.bird && game.bird.k >= 1) {
      pose = "jump";
      yo = -Math.round(Math.abs(Math.sin(game.stateT / 6)) * 3);
    }
    outlined(() => heroShape(h.x, h.y + yo, h.face, pose, ph, ham, h.hammer > 0 && h.hammer < 150 && h.hammer >> 2 & 1));
  }
  function lifeIcon(x, y) {
    R(x, y, 1, 2, HC.F);
    R(x + 3, y, 1, 2, HC.F);
    R(x, y + 2, 5, 4, HC.F);
    R(x + 5, y + 3, 2, 2, HC.F);
    R(x + 6, y + 3, 1, 1, HC.K);
    R(x + 3, y + 3, 1, 1, HC.K);
    R(x, y + 6, 5, 1, HC.R);
  }
  function drawHUD() {
    txt("1UP", 4, 3, "#ff5a5a", 7);
    txt(pad(game.score, 6), 4, 12, "#fff", 8);
    for (let i = 0; i < Math.min(game.lives - 1, 4); i++) lifeIcon(56 + i * 9, 12);
    txt("HIGH", 112, 3, "#ff5a5a", 7, "center");
    txt(pad(Math.max(game.hi, game.score), 6), 112, 12, "#fff", 8, "center");
    const c = L ? L.theme.accent : "#2fb8c6";
    R(171, 1, 51, 22, c);
    R(172, 2, 49, 20, "#05040c");
    txt("BONUS", 196, 4, c, 6, "center", null);
    const low = game.bonus <= 1e3 && game.frame >> 4 & 1;
    txt(pad(game.bonus, 4), 196, 12, low ? "#ff4040" : "#fff", 8, "center", null);
    txt(`R${game.round}-${game.levelIdx + 1}`, 221, 25, "#9a96b8", 5, "right");
    if (A.muted) txt("MUTE", 221, 32, "#ff8a8a", 5, "right");
  }
  function band(y, h) {
    g.fillStyle = "rgba(5,4,15,0.82)";
    g.fillRect(0, y, W, h);
    const c = L ? L.theme.accent : "#2fb8c6";
    R(0, y, W, 1, c);
    R(0, y + h - 1, W, 1, c);
  }
  function drawOverlay() {
    const t = game.stateT, blink = game.frame >> 4 & 1;
    if (game.state === "intro") {
      band(150, 52);
      txt(`STAGE ${game.levelIdx + 1}`, 112, 157, "#ffe14d", 8, "center");
      txt(L.name, 112, 170, "#fff", 8, "center");
      txt(`ROUND ${game.round}` + (L.type === "cells" ? "  GRAB 6 CELLS!" : "  REACH HARLEY!"), 112, 184, "#9a96b8", 5, "center");
      if (blink && t > 60) txt("GET READY!", 112, 192, "#7dffb2", 5, "center", null);
    } else if (game.state === "play" && game.paused) {
      band(110, 30);
      txt("PAUSED", 112, 117, "#ffe14d", 8, "center");
      txt("P / ENTER TO RESUME", 112, 130, "#9a96b8", 5, "center");
    } else if (game.state === "clear" && t > 160) {
      band(150, 34);
      txt("STAGE CLEAR!", 112, 156, "#7dffb2", 8, "center");
      txt(`BONUS ${game.bonus}`, 112, 170, "#fff", 6, "center");
    } else if (game.state === "win" && game.birdT && t > game.birdT + 60) {
      band(150, 44);
      txt("TOWER CLEARED!", 112, 156, "#ffe14d", 8, "center");
      txt("HARLEY IS SAFE!", 112, 169, "#7df9ff", 6, "center");
      txt(`BONUS ${game.bonus}`, 112, 181, "#fff", 6, "center");
    } else if (game.state === "gameover") {
      band(110, 40);
      txt("GAME OVER", 112, 117, "#ff4d6d", 8, "center");
      txt(`SCORE ${pad(game.score, 6)}`, 112, 131, "#fff", 6, "center");
      if (blink && t > 60) txt("PRESS ENTER", 112, 141, "#9a96b8", 5, "center", null);
    }
  }
  function drawTitle() {
    const T = game.frame;
    if (!titleBG) titleBG = buildBG(THEMES[0], 0);
    g.drawImage(titleBG, 0, 0, W, H);
    const cols = ["#ffcf26", "#ff7a2a", "#ff4d6d", "#7dffb2", "#4dd2ff"];
    ["SAVE", "HARLEY"].forEach((word, row) => {
      const x0 = 112 - (word.length * 27 - 3) / 2;
      for (let i = 0; i < word.length; i++) {
        const x = x0 + i * 27, y = 30 + row * 30 + Math.round(Math.sin(T / 10 + i * 0.8 + row) * 2);
        txt(word[i], x + 2, y + 2, "#000", 24, "left", null);
        txt(word[i], x, y, cols[(i + row + (T >> 4)) % 5], 24, "left", null);
      }
    });
    txt("MAC MUST SAVE HARLEY!", 112, 94, "#fff", 6, "center");
    txt(`HI-SCORE ${pad(game.hi, 6)}`, 92, 112, "#ff5a5a", 6, "center");
    const th = THEMES[0];
    drawGirder(plat(0, 160, 62, 160), th.beam);
    drawGirder(plat(132, 160, 224, 160), th.beam);
    drawCage(30, 160, T, false);
    outlined(() => bossShape(180, 160, -1, T >> 5 & 1 ? "flex" : "idle", T, {}));
    if (T >> 5 & 1) txt("PRESS ENTER", 92, 136, "#7dffb2", 6, "center");
    txt("OR TAP TO START", 92, 146, "#7dffb2", 5, "center", null);
    drawGirder(plat(0, 205, 224, 205), th.beam);
    outlined(() => drawDrumSide(demo.bx, 205, demo.rot, DRUM));
    outlined(() => heroShape(demo.hx, demo.hy, 1, demo.air ? "jump" : "walk", demo.walkT >> 3 & 3));
    txt("ARROWS/WASD  MOVE & CLIMB", 112, 220, "#cfd6e0", 5, "center");
    txt("SPACE/Z  JUMP", 112, 230, "#cfd6e0", 5, "center");
    txt("P  PAUSE     M  MUTE", 112, 240, "#cfd6e0", 5, "center");
  }
  function render(ctx2) {
    g = ctx2;
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    g.imageSmoothingEnabled = false;
    if (game.state === "title") drawTitle();
    else {
      g.save();
      if (game.shake > 0) g.translate(Math.round(vrnd(-2, 2)), Math.round(vrnd(-2, 2)));
      drawWorld();
      g.restore();
      drawHUD();
      drawOverlay();
    }
    if (game.hitboxes && game.state !== "title") drawHitboxes();
    if (game.flash > 0) {
      g.fillStyle = "rgba(255,255,255,0.5)";
      g.fillRect(0, 0, W, H);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!scan) buildScan();
    g.drawImage(scan, 0, 0);
  }

  // src/autopilot.js
  var K = 100;
  var MARGIN = 1;
  function nodeOf(L2, p) {
    return p && p.kind === "lift" ? p.col : p;
  }
  var span = (n) => n.lifts ? [n.minY, n.maxY] : [Math.min(n.y1, n.y2), Math.max(n.y1, n.y2)];
  function buildGraph(L2) {
    const nodes = [...L2.P.filter((p) => p.kind !== "lift"), ...L2.cols];
    const edges = new Map(nodes.map((n) => [n, []]));
    for (const l of L2.ladders) {
      if (l.broken) continue;
      const h = l.bot - l.top;
      edges.get(l.lo).push({ kind: "climb", dir: -1, x: l.x, ladder: l, to: l.up, cost: h / CLIMB });
      edges.get(l.up).push({ kind: "climb", dir: 1, x: l.x, ladder: l, to: l.lo, cost: h / CLIMB });
    }
    for (const a of nodes) {
      for (const b of nodes) {
        if (a === b || !a.lifts && !b.lifts && !jumpableStatic(a, b)) continue;
        const [a0, a1] = span(a), [b0, b1] = span(b);
        if (a.lifts || b.lifts) {
          if (b1 < a0 - 20 || b0 > a1 + 26) continue;
        }
        const cost = 40 + (a.lifts || b.lifts ? 120 : 0);
        if (b.x1 - a.x2 >= 0 && b.x1 - a.x2 <= 16) edges.get(a).push({ kind: "jump", dir: 1, x: a.x2 - 1, to: b, cost });
        if (a.x1 - b.x2 >= 0 && a.x1 - b.x2 <= 16) edges.get(a).push({ kind: "jump", dir: -1, x: a.x1 + 1, to: b, cost });
      }
    }
    return { nodes, edges };
  }
  function jumpableStatic(a, b) {
    const ya = b.x1 >= a.x2 ? surf(a, a.x2) : surf(a, a.x1), yb = b.x1 >= a.x2 ? surf(b, b.x1) : surf(b, b.x2);
    return yb - ya >= -6 && yb - ya <= 18;
  }
  function plan(graph, from, x, targets) {
    var _a;
    const best = /* @__PURE__ */ new Map(), q = [{ n: from, x, cost: 0, first: null }];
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
      if (((_a = best.get(s.n)) != null ? _a : Infinity) <= s.cost) continue;
      best.set(s.n, s.cost);
      for (const e of graph.edges.get(s.n) || []) {
        const walk = s.n.lifts ? 0 : Math.abs(e.x - s.x) * 1.2;
        const nx = e.kind === "climb" ? e.x : e.dir > 0 ? e.to.x1 + 3 : e.to.x2 - 3;
        q.push({ n: e.to, x: nx, cost: s.cost + walk + e.cost, first: s.first || e });
      }
    }
    return win;
  }
  var liftY = (p, t) => {
    const c = p.col, sp = c.maxY - c.minY;
    let y = p.y1 + c.dir * liftSpeed() * t;
    while (y < c.minY) y += sp;
    while (y > c.maxY) y -= sp;
    return y;
  };
  function platformsAt(L2, t) {
    if (!L2.cols.length) return L2.P;
    return L2.P.map((p) => p.kind === "lift" ? Object.assign({}, p, { y1: liftY(p, t), y2: liftY(p, t) }) : p);
  }
  function trajectories(L2, z, hx) {
    const out = [], P = L2.P;
    const run = (s, t0, path) => {
      for (let t = t0; t <= K; t++) {
        if (s.mode === "roll") {
          const p = s.plat, sl = p.y2 - p.y1, spd = Math.min(1.8, 1 + 0.12 * (game.round - 1));
          if (sl > 0.5) s.dir = 1;
          else if (sl < -0.5) s.dir = -1;
          s.x += s.dir * spd;
          const l = L2.ladders.find((l2) => l2.up === p && l2 !== s.lastLad && Math.abs(s.x - l2.x) <= spd * 0.6);
          if (l && !s.branched) {
            s.lastLad = l;
            run({ ...s, mode: "ladder", x: l.x, lad: l, branched: true }, t + 1, [...path, { x: l.x, y: s.y }]);
          }
          if (s.x < p.x1 || s.x > p.x2) {
            s.mode = "fall";
            s.vx = s.dir * 0.55;
            s.vy = 0;
          } else s.y = surf(p, s.x);
        } else if (s.mode === "ladder") {
          s.y += 0.9;
          if (s.y >= s.lad.bot) {
            s.y = s.lad.bot;
            s.plat = s.lad.lo;
            s.mode = "roll";
          }
        } else if (s.mode === "ride") {
          if (!s.plat.conv) {
            path.push(null);
            continue;
          }
          s.x += s.plat.conv;
          if (s.x < s.plat.x1 || s.x > s.plat.x2) {
            s.mode = "fall";
            s.vx = Math.sign(s.plat.conv) * 0.4;
            s.vy = 0;
          }
        } else if (s.mode === "walk") {
          s.x += s.dir * s.spd;
          if (s.x < s.plat.x1 + 3) {
            s.x = s.plat.x1 + 3;
            s.dir = 1;
          }
          if (s.x > s.plat.x2 - 3) {
            s.x = s.plat.x2 - 3;
            s.dir = -1;
          }
          s.y = surf(s.plat, s.x);
        } else if (s.mode === "line") {
          s.x += s.vx;
          s.y += s.vy;
        } else {
          const py = s.y;
          s.vy = Math.min(s.vy + s.g, s.max);
          s.x += s.vx;
          s.y += s.vy;
          if (s.mode === "wild") {
            if (s.x < 6) {
              s.x = 6;
              s.vx = Math.abs(s.vx);
            } else if (s.x > W - 6) {
              s.x = W - 6;
              s.vx = -Math.abs(s.vx);
            }
          }
          if (s.mode === "spring") {
            const T = L2.top;
            if (s.hop && s.vy > 0 && py <= T.y1 && s.y >= T.y1 && s.x >= T.x1 && s.x <= T.x2) {
              s.y = T.y1;
              s.vy = -2.4;
            }
            if (s.hop && s.x > T.x2 + 2) {
              s.hop = false;
              s.vx = 0;
              s.x = L2.dropX;
            }
          } else if (s.vy > 0) {
            const p = landCheck(P, s.x, py, s.y);
            if (p && p !== s.ignore) {
              s.y = surf(p, s.x);
              if (s.mode === "wild" && p !== L2.bottom) {
                s.vy = -1.3;
                s.ignore = p;
                s.vx = Math.max(-0.8, Math.min(0.8, (hx - s.x) * 0.012));
              } else if (s.mode === "fall" && z.type === "crate") {
                s.mode = "ride";
                s.plat = p;
              } else if (s.mode === "emerge") {
                s.mode = "walk";
                s.plat = p;
                s.dir = Math.sign(s.vx) || 1;
              } else {
                s.mode = "roll";
                s.plat = p;
                s.dir = s.vx >= 0 ? 1 : -1;
              }
            }
          }
        }
        path.push({ x: s.x, y: s.y });
      }
      out.push(path);
    };
    const base = { x: z.x, y: z.y, vx: z.vx || 0, vy: z.vy || 0, plat: z.plat, dir: z.dir, lastLad: z.lastLad, ignore: z.ignore };
    if (z.type === "barrel") run({ ...base, mode: z.state === "ladder" ? "ladder" : z.state === "roll" ? "roll" : "fall", lad: z.lad, g: GRAV, max: 4 }, 1, []);
    else if (z.type === "wild") run({ ...base, mode: "wild", g: 0.08, max: 3 }, 1, []);
    else if (z.type === "crate") run({ ...base, mode: z.state === "ride" ? "ride" : "fall", g: 0.1, max: 3.5 }, 1, []);
    else if (z.type === "spring") run({ ...base, mode: "spring", hop: z.state === "hop", g: 0.12, max: 99 }, 1, []);
    else if (z.state === "emerge") run({ ...base, mode: "emerge", g: 0.08, max: 99 }, 1, []);
    else if (z.state === "climb") run({ ...base, mode: "line", vx: 0, vy: z.cdir * (0.35 + game.round * 0.05) * 0.8 }, 1, []);
    else {
      const spd = 0.35 + game.round * 0.05;
      run({ ...base, mode: "walk", spd }, 1, []);
      run({ ...base, mode: "walk", spd, dir: -z.dir }, 1, []);
    }
    return out;
  }
  function predictThreats(L2, memo, hx) {
    const threats = Array.from({ length: K }, () => []);
    for (const z of hazards) {
      for (const path of trajectories(L2, z, hx)) {
        path.forEach((p, i) => {
          if (!p) return;
          const b = zbox({ x: p.x, y: p.y, w: z.w, h: z.h });
          threats[i].push({ x: b.x - MARGIN, y: b.y - MARGIN, w: b.w + 2 * MARGIN, h: b.h + 2 * MARGIN, z });
        });
      }
    }
    const bm = memo.get(boss) || { vx: 0 };
    for (let t = 1; t <= K; t++) {
      const bb = bossBox({ x: boss.x + bm.vx * t, y: boss.y });
      threats[t - 1].push({ x: bb.x - 2, y: bb.y, w: bb.w + 4, h: bb.h, boss: true });
    }
    return threats;
  }
  function simJump(L2, h, dir, maxT = 90) {
    let x = h.x, y = h.y, vx = dir * WALK, vy = -JUMPV, peak = y;
    const path = [{ x, y }];
    for (let t = 2; t <= maxT; t++) {
      const py = y;
      vy = Math.min(vy + GRAV, MAXFALL);
      x += vx;
      y += vy;
      if (x < 5) {
        x = 5;
        vx = -vx;
      } else if (x > W - 5) {
        x = W - 5;
        vx = -vx;
      }
      if (y < peak) peak = y;
      path.push({ x, y });
      if (vy > 0) {
        const P = platformsAt(L2, t), p = landCheck(P, x, py, y);
        if (p) {
          const ly = surf(p, x), real = p.kind === "lift" ? L2.P[P.indexOf(p)] : p;
          path[path.length - 1].y = ly;
          return { path, plat: real, landT: t, fatal: ly - peak > DEATH_DROP || ly > H };
        }
      }
      if (y > H + 10) break;
    }
    return { path, plat: null, landT: maxT, fatal: true };
  }
  function walkPath(L2, h, dir, stopX) {
    const path = [];
    let x = h.x, conv = h.plat.conv || 0, p = h.plat;
    for (let t = 1; t <= K; t++) {
      if (p.flip && (game.t + t) % 360 === 0) conv = -conv;
      if (dir && (stopX == null || Math.abs(x - stopX) > 0.5)) x += dir * WALK;
      x = Math.max(5, Math.min(W - 5, x + conv));
      let y = p.kind === "lift" ? liftY(p, t) : surf(p, x);
      if (x < p.x1 || x > p.x2) {
        const np = platformAt(L2.P, x, y, 3, p);
        if (!np) {
          path.fatal = t;
          break;
        }
        p = np;
        conv = p.conv || 0;
        y = surf(p, x);
      }
      if (p.kind === "lift") {
        const raw = p.y1 + p.col.dir * liftSpeed() * t;
        if (raw > H || raw < p.col.minY + 4) {
          path.fatal = t;
          break;
        }
      }
      path.push({ x, y });
    }
    return path;
  }
  function climbPath(h, l, dir) {
    const path = [];
    let y = h.state === "climb" ? h.y : dir < 0 ? l.bot : l.top + 1;
    const lim = l.broken ? l.brokenTop : l.top;
    for (let t = 1; t <= K; t++) {
      if (dir < 0) y = Math.max(lim, y - CLIMB);
      else if (dir > 0) y = Math.min(l.bot, y + CLIMB);
      path.push({ x: l.x, y });
    }
    return path;
  }
  function jumpPath(L2, h, dir) {
    const j = simJump(L2, h, dir);
    const path = j.path.slice(0, K), last2 = path[path.length - 1];
    while (path.length < K) path.push(j.plat && j.plat.kind === "lift" ? { x: last2.x, y: liftY(j.plat, path.length + 1) } : last2);
    return { path, j };
  }
  function firstHit(path, threats, hammer) {
    if (path.fatal) return path.fatal;
    for (let t = 0; t < path.length; t++) {
      const hb = heroBox(path[t]);
      for (const b of threats[t]) {
        if (hammer && !b.boss && b.z.type !== "spring") continue;
        if (overlap(hb, b)) return t + 1;
      }
    }
    return Infinity;
  }
  var grabsHammer = (L2, path) => L2.items.some((i) => i.type === "hammer" && !i.taken && path.some((p) => overlap(pickupBox(p), itemBox(i))));
  function createAutopilot() {
    let graph = null, level = null, climbing = 0, lastEdge = null;
    const memo = /* @__PURE__ */ new WeakMap();
    const bot2 = { decisions: 0, deaths: 0 };
    function remember() {
      for (const z of hazards) {
        const m2 = memo.get(z);
        memo.set(z, { px: z.x, py: z.y, vx: m2 ? z.x - m2.px : 0, vy: m2 ? z.y - m2.py : 0 });
      }
      const m = memo.get(boss);
      memo.set(boss, { px: boss.x, vx: m ? boss.x - m.px : 0 });
    }
    function targets(L2) {
      if (L2.goal) return [{ node: L2.goal, x: null }];
      return L2.items.filter((i) => i.type === "cell" && !i.taken).map((i) => ({ node: L2.P.find((p) => p.kind !== "lift" && i.x >= p.x1 && i.x <= p.x2 && Math.abs(surf(p, i.x) - i.y) < 0.01), x: i.x }));
    }
    function choose(L2, h) {
      const here = nodeOf(L2, h.plat);
      const route = plan(graph, here, h.x, targets(L2));
      if (!route) return { walk: 0 };
      const e = route.first;
      if (!e) return { walk: Math.sign(route.target.x - h.x) * (Math.abs(route.target.x - h.x) > 1), stopX: route.target.x };
      lastEdge = e;
      if (e.kind === "climb") {
        if (Math.abs(h.x - e.x) <= 1) return { climb: e.dir, ladder: e.ladder };
        return { walk: Math.sign(e.x - h.x), stopX: e.x };
      }
      const options = here.lifts ? graph.edges.get(here).filter((o) => o.kind === "jump") : [e];
      const doomed = here.lifts && (here.dir > 0 ? h.y > H - 30 : h.y < here.minY + 30);
      for (const o of options) {
        if (here.lifts && o !== e && !doomed) {
          const r = plan(graph, o.to, o.dir > 0 ? o.to.x1 + 3 : o.to.x2 - 3, targets(L2));
          if (!r || r.cost > route.cost) continue;
        }
        if (Math.abs(h.x - o.x) > 6 && !here.lifts) continue;
        const j = simJump(L2, h, o.dir);
        if (j.plat && !j.fatal && nodeOf(L2, j.plat) === o.to) return { jump: o.dir, landing: j };
      }
      return { walk: Math.sign(e.x - h.x) * (Math.abs(e.x - h.x) > 0.6), stopX: e.x };
    }
    function act(a) {
      if (a.jump !== void 0) {
        if (a.jump > 0) keys.right = true;
        else if (a.jump < 0) keys.left = true;
        pressed.jump = true;
        return;
      }
      if (a.climb) {
        if (a.climb < 0) keys.up = true;
        else keys.down = true;
        return;
      }
      if (a.walk > 0) keys.right = true;
      else if (a.walk < 0) keys.left = true;
    }
    bot2.tick = function tick() {
      for (const k of ["left", "right", "up", "down", "jump"]) keys[k] = false;
      const g2 = game;
      if (g2.state === "title") {
        pressed.start = true;
        return;
      }
      if (g2.state !== "play" || g2.paused) {
        climbing = 0;
        return;
      }
      const L2 = L, h = hero;
      if (L2 !== level) {
        level = L2;
        graph = buildGraph(L2);
      }
      remember();
      if (h.state === "air" || h.state === "dead") return;
      bot2.decisions++;
      const threats = predictThreats(L2, memo, h.x);
      const hammer = h.hammer > 30;
      const cands = [];
      if (h.state === "climb") {
        const l = h.ladder;
        const dir = climbing || -1;
        cands.push({ a: { climb: dir }, path: climbPath(h, l, dir) });
        cands.push({ a: { climb: 0 }, path: climbPath(h, l, 0) });
        cands.push({ a: { climb: -dir }, path: climbPath(h, l, -dir) });
      } else {
        climbing = 0;
        const want = choose(L2, h);
        if (want.climb && !h.hammer) cands.push({ a: want, path: climbPath(h, want.ladder, want.climb) });
        else if (want.jump !== void 0) cands.push({ a: want, path: jumpPath(L2, h, want.jump).path });
        else if (want.walk) cands.push({ a: want, path: walkPath(L2, h, want.walk, want.stopX) });
        cands.push({ a: { walk: 0 }, path: walkPath(L2, h, 0) });
        if (!h.hammer) {
          for (const d of [0, 1, -1]) {
            const { path, j } = jumpPath(L2, h, d);
            if (j.fatal || !j.plat) continue;
            cands.push({ a: { jump: d }, path, lazy: grabsHammer(L2, path) || nodeOf(L2, j.plat) !== nodeOf(L2, h.plat) });
          }
        }
        const away = -(want.walk || want.jump || 1);
        cands.push({ a: { walk: away }, path: walkPath(L2, h, away) });
      }
      for (const c of cands) c.hit = firstHit(c.path, threats, hammer);
      const safe = cands.filter((c) => c.hit === Infinity);
      const pickC = safe.find((c) => !c.lazy) || safe[0] || cands.reduce((a, b) => b.hit > a.hit ? b : a);
      if (pickC.a.climb && h.state !== "climb") climbing = pickC.a.climb;
      act(pickC.a);
    };
    return bot2;
  }

  // src/main.js
  var cv = document.getElementById("game");
  cv.width = W * SCALE;
  cv.height = H * SCALE;
  var ctx = cv.getContext("2d");
  if (document.fonts && document.fonts.load) document.fonts.load('8px "Press Start 2P"').catch(() => {
  });
  game.hi = loadHi();
  bindInput({
    win: window,
    doc: document,
    canvas: cv,
    onActivity: () => A.init(),
    onBlur: () => {
      if (game.state === "play") game.paused = true;
    }
  });
  var opts = new URLSearchParams(location.hash.slice(1));
  if (opts.has("seed")) seedRandom(+opts.get("seed"));
  if (opts.has("hitboxes")) game.hitboxes = true;
  var bot = opts.has("auto") ? createAutopilot() : null;
  if (opts.has("level")) {
    game.levelIdx = clamp(+opts.get("level") - 1, 0, LEVELS.length - 1);
    startLevel();
  }
  function step() {
    if (bot) bot.tick();
    update();
  }
  for (let i = 0, n = +opts.get("ff") || 0; i < n; i++) step();
  var last = performance.now();
  var acc = 0;
  function frame(now) {
    acc += Math.min(100, now - last);
    last = now;
    while (acc >= STEP) {
      step();
      acc -= STEP;
    }
    render(ctx);
    requestAnimationFrame(frame);
  }
  if (opts.has("rec")) render(ctx);
  else requestAnimationFrame(frame);
  window.KT = {
    game,
    engine: engine_exports,
    keys,
    pressed,
    bot,
    canvas: cv,
    step,
    advance(n = 1) {
      for (let i = 0; i < n; i++) step();
      render(ctx);
    },
    render: () => render(ctx)
  };
})();
