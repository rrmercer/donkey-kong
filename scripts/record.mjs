// Record the autopilot playing in real (headless) Chrome and encode it with ffmpeg.
//   node scripts/record.mjs [--seed 13] [--out recordings/win.mp4] [--max 9000]
// Steps the game deterministically through the page's KT.advance() hook, so the video is
// frame-perfect regardless of machine speed.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const seed = +arg('seed', 13), out = arg('out', 'recordings/win.mp4'), maxFrames = +arg('max', 12000);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harley-rec-'));
const framesDir = path.join(tmp, 'frames'); fs.mkdirSync(framesDir);
const url = `file://${path.resolve('index.html')}#seed=${seed}&auto&rec`;

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${path.join(tmp, 'profile')}`,
  '--window-size=700,800', '--mute-audio', url], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => {
  let buf = ''; const t = setTimeout(() => rej(new Error('Chrome did not start')), 15000);
  chrome.stderr.on('data', d => { buf += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf); if (m) { clearTimeout(t); res(m[1]); } });
});
const port = new URL(wsUrl).port;
let page = null;
for (let i = 0; i < 50 && !page; i++) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  page = list.find(t => t.type === 'page' && t.url.startsWith('file:'));
  if (!page) await new Promise(r => setTimeout(r, 100));
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const waiting = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'page error');
  return r.result.result.value;
};

for (let i = 0; i < 100 && !(await evaluate('!!window.KT')); i++) await new Promise(r => setTimeout(r, 100));
await evaluate('document.fonts.ready.then(() => true)');
// Capture at 30fps (2 game frames per video frame) until the second round has been introduced.
let n = 0, doneAt = null;
const log = [];
while (n * 2 < maxFrames) {
  const s = await evaluate(`(() => { KT.advance(2); const g = KT.game; return { png: KT.canvas.toDataURL('image/png'), state: g.state, lvl: g.levelIdx, round: g.round, lives: g.lives, score: g.score }; })()`);
  fs.writeFileSync(path.join(framesDir, String(n++).padStart(5, '0') + '.png'), Buffer.from(s.png.split(',')[1], 'base64'));
  const tag = `R${s.round}-${s.lvl + 1} ${s.state}`;
  if (log.at(-1)?.tag !== tag) { log.push({ tag, t: (n / 30).toFixed(1), lives: s.lives, score: s.score }); console.log(`${(n / 30).toFixed(1).padStart(6)}s  ${tag.padEnd(16)} lives ${s.lives}  score ${s.score}`); }
  if (s.state === 'gameover') doneAt ??= n + 90;
  if (s.round === 2) doneAt ??= n + 120;
  if (doneAt && n >= doneAt) break;
}
ws.close(); chrome.kill();

fs.mkdirSync(path.dirname(out), { recursive: true });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(framesDir, '%05d.png'),
  '-vf', 'scale=672:768:flags=neighbor', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', out]);
console.log(`\n${n} frames → ${out}`);
fs.rmSync(tmp, { recursive: true, force: true });
