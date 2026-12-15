import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { A, sfx, music, NT } from '../src/audio.js';

// Minimal WebAudio stand-in that counts the voices started.
class FakeParam { setValueAtTime() {} exponentialRampToValueAtTime() {} }
class FakeNode { constructor() { this.gain = new FakeParam(); this.frequency = new FakeParam(); } connect() {} start() { FakeAC.started++; } stop() {} }
class FakeAC {
  static started = 0;
  constructor() { this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 100; this.destination = {}; }
  resume() { this.state = 'running'; }
  createGain() { return new FakeNode(); } createOscillator() { return new FakeNode(); }
  createBiquadFilter() { return new FakeNode(); } createBufferSource() { return new FakeNode(); }
  createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
}

describe('audio', () => {
  it('is silent and harmless with no WebAudio', () => {
    A.init();
    expect(A.ac).toBe(null);
    expect(() => sfx.jump()).not.toThrow();
  });
  describe('with WebAudio', () => {
    beforeAll(() => { globalThis.AudioContext = FakeAC; A.init(); });
    afterAll(() => { delete globalThis.AudioContext; });
    it('creates one context and resumes it on later gestures', () => {
      const ac = A.ac; A.init();
      expect(A.ac).toBe(ac); expect(ac.state).toBe('running');
    });
    it('every sound effect plays at least one voice', () => {
      for (const [name, fn] of Object.entries(sfx)) {
        const before = FakeAC.started; fn();
        expect(FakeAC.started, name).toBeGreaterThan(before);
      }
    });
    it('mute silences everything', () => {
      A.muted = true; const before = FakeAC.started; sfx.win(); sfx.smash();
      expect(FakeAC.started).toBe(before); A.muted = false;
    });
    it('music plays a note every tempo frames, faster with the hammer', () => {
      const level = { music: [0, null, 7], tempo: 4 };
      music.reset(); let before = FakeAC.started;
      for (let i = 0; i < 12; i++) music.tick(level, false);
      expect(FakeAC.started - before).toBe(2);           // 3 beats, one is a rest
      music.reset(); before = FakeAC.started;
      for (let i = 0; i < 14; i++) music.tick(level, true);
      expect(FakeAC.started - before).toBe(2);
    });
  });
  it('NT maps semitones to frequency', () => {
    expect(NT(0)).toBe(220); expect(NT(12)).toBe(440);
  });
});
