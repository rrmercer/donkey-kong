/* ==================================================================
   SAVE HARLEY — an original arcade girder-climber.
   Mac the Westie climbs the tower to rescue Harley from KRANK,
   a junkyard robot who hurls whatever it can grab.
   ================================================================== */
import { W, H, SCALE, STEP } from './config.js';
import { seedRandom, clamp } from './util.js';
import * as E from './engine.js';
import { render } from './render.js';
import { A } from './audio.js';
import { keys, pressed, bindInput } from './input.js';
import { createAutopilot } from './autopilot.js';

const cv = document.getElementById('game');
cv.width = W * SCALE; cv.height = H * SCALE;
const ctx = cv.getContext('2d');
if (document.fonts && document.fonts.load) document.fonts.load('8px "Press Start 2P"').catch(() => {});
E.game.hi = E.loadHi();
bindInput({
  win: window, doc: document, canvas: cv, onActivity: () => A.init(),
  onBlur: () => { if (E.game.state === 'play') E.game.paused = true; },
});

// URL hash options: #level=3 start on a stage · ff=600 fast-forward frames · seed=13 repeatable run
// · hitboxes  show collision boxes (also the H key) · auto  let the autopilot play · rec  don't run the clock (a recorder calls KT.advance)
const opts = new URLSearchParams(location.hash.slice(1));
if (opts.has('seed')) seedRandom(+opts.get('seed'));
if (opts.has('hitboxes')) E.game.hitboxes = true;
const bot = opts.has('auto') ? createAutopilot() : null;
if (opts.has('level')) { E.game.levelIdx = clamp(+opts.get('level') - 1, 0, E.LEVELS.length - 1); E.startLevel(); }
function step() { if (bot) bot.tick(); E.update(); }
for (let i = 0, n = +opts.get('ff') || 0; i < n; i++) step();

// Fixed 60Hz simulation, render every animation frame.
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  render(ctx);
  requestAnimationFrame(frame);
}
if (opts.has('rec')) render(ctx); else requestAnimationFrame(frame);

window.KT = {
  game: E.game, engine: E, keys, pressed, bot, canvas: cv, step,
  advance(n = 1) { for (let i = 0; i < n; i++) step(); render(ctx); },
  render: () => render(ctx),
};
