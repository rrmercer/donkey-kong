// Tiny WebAudio synth — no sound files. Silently does nothing where WebAudio is unavailable.
const vpick = a => a[Math.floor(Math.random() * a.length)];
export const A = {
  ac: null, out: null, muted: false, nbuf: null,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      this.ac = new AC(); this.out = this.ac.createGain(); this.out.gain.value = 0.35; this.out.connect(this.ac.destination);
      const n = this.ac.sampleRate; this.nbuf = this.ac.createBuffer(1, n, n);
      const d = this.nbuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ac = null; }
  },
  tone(f, d, type = 'square', v = 0.1, f2 = 0, delay = 0) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), gn = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(gn); gn.connect(this.out); o.start(t); o.stop(t + d + 0.03);
  },
  noise(d, v = 0.2, lp = 1500, delay = 0) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime + delay, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), gn = this.ac.createGain();
    s.buffer = this.nbuf; f.type = 'lowpass'; f.frequency.value = lp;
    gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.0005, t + d);
    s.connect(f); f.connect(gn); gn.connect(this.out); s.start(t); s.stop(t + d + 0.03);
  },
  seq(notes, step, type = 'square', v = 0.08) { notes.forEach((n, i) => { if (n) this.tone(n, step * 0.95, type, v, 0, i * step); }); },
};
export const NT = s => 220 * Math.pow(2, s / 12);
export const sfx = {
  jump() { A.tone(280, 0.14, 'square', 0.07, 560); },
  land() { A.tone(120, 0.05, 'triangle', 0.18); },
  step() { A.tone(vpick([150, 175]), 0.03, 'square', 0.035); },
  climb() { A.tone(vpick([300, 340]), 0.03, 'square', 0.035); },
  thud() { A.tone(95, 0.08, 'triangle', 0.14, 55); },
  throw() { A.noise(0.12, 0.12, 900); A.tone(180, 0.15, 'sawtooth', 0.05, 90); },
  score() { A.seq([NT(19), NT(24)], 0.06, 'square', 0.06); },
  item() { A.seq([NT(12), NT(16), NT(19), NT(24)], 0.05, 'square', 0.06); },
  hammer() { A.seq([NT(7), NT(12), NT(16), NT(19), NT(24)], 0.05, 'square', 0.07); },
  smash() { A.noise(0.25, 0.25, 2500); A.tone(800, 0.22, 'square', 0.06, 120); },
  die() { A.seq([12, 11, 10, 9, 8, 7, 3, 0, -5, -12].map(NT), 0.09, 'square', 0.07); },
  stomp() { A.noise(0.35, 0.35, 400); A.tone(70, 0.35, 'sine', 0.3, 35); },
  boing() { A.tone(180, 0.16, 'sine', 0.12, 720); },
  clear() { A.seq([NT(12), NT(16), NT(19), NT(24), 0, NT(19), NT(24), NT(28)], 0.1, 'square', 0.07); },
  zap() { A.noise(0.3, 0.18, 5000); A.tone(1400, 0.3, 'sawtooth', 0.04, 150); },
  tick() { A.tone(1400, 0.02, 'square', 0.03); },
  flip() { A.tone(200, 0.12, 'square', 0.05, 140); },
  flare() { A.noise(0.3, 0.15, 800); A.tone(300, 0.3, 'sawtooth', 0.04, 900); },
  extra() { A.seq([NT(12), NT(19), NT(24), NT(31)], 0.08, 'triangle', 0.1); },
  crush() { A.noise(0.3, 0.3, 600); },
  warn() { A.tone(880, 0.05, 'square', 0.04); },
  cell() { A.seq([NT(19), NT(24), NT(28), NT(31), NT(36)], 0.05, 'triangle', 0.1); },
  pause() { A.seq([NT(24), NT(19)], 0.07, 'square', 0.05); },
  win() { A.seq([0, 4, 7, 12, 7, 12, 16, 19, 24].map(n => NT(n + 12)), 0.11, 'square', 0.07); },
};
const HAMMER_PAT = [12, 19, 24, 19, 15, 22, 27, 22];
export const music = {
  f: 0, i: 0,
  reset() { this.f = 0; this.i = 0; },
  // One beat of the stage tune (or the frantic hammer tune) every `step` frames.
  tick(level, hammer) {
    const pat = hammer ? HAMMER_PAT : level.music, step = hammer ? 7 : level.tempo;
    if (++this.f < step) return; this.f = 0;
    const n = pat[this.i++ % pat.length];
    if (n !== null) A.tone(NT(n - 12), step / 60 * 0.9, hammer ? 'square' : 'triangle', hammer ? 0.035 : 0.09);
  },
};
