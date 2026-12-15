import { describe, it, expect, beforeEach } from 'vitest';
import { keys, pressed, bindInput, clearPressed, releaseAll } from '../src/input.js';

function target() {
  const h = {};
  return { h, addEventListener: (t, f) => { (h[t] ||= []).push(f); }, fire(t, e = {}) { for (const f of h[t] || []) f({ preventDefault() {}, ...e }); } };
}
describe('input', () => {
  let win, canvas, btn, activity, blurred;
  beforeEach(() => {
    releaseAll(); clearPressed(); activity = 0; blurred = 0;
    win = target(); canvas = target();
    btn = Object.assign(target(), { dataset: { k: 'jump' }, classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); } } });
    const doc = { querySelectorAll: () => [btn] };
    bindInput({ win, doc, canvas, onActivity: () => activity++, onBlur: () => blurred++ });
  });
  it('maps arrows/WASD/space and marks a fresh press only once per hold', () => {
    win.fire('keydown', { code: 'ArrowLeft' });
    expect(keys.left).toBe(true); expect(pressed.left).toBe(true);
    clearPressed(); win.fire('keydown', { code: 'ArrowLeft' });   // key repeat
    expect(pressed.left).toBe(false);
    win.fire('keyup', { code: 'ArrowLeft' }); expect(keys.left).toBe(false);
    win.fire('keydown', { code: 'KeyW' }); win.fire('keydown', { code: 'Space' }); win.fire('keydown', { code: 'KeyH' });
    expect(keys.up && keys.jump && keys.hitboxes).toBe(true);
    expect(activity).toBe(5);
  });
  it('ignores unmapped keys', () => {
    win.fire('keydown', { code: 'KeyQ' }); win.fire('keyup', { code: 'KeyQ' });
    expect(Object.values(keys).some(Boolean)).toBe(false);
  });
  it('releases everything when the window loses focus', () => {
    win.fire('keydown', { code: 'ArrowRight' }); win.fire('blur');
    expect(keys.right).toBe(false); expect(blurred).toBe(1);
  });
  it('touch buttons press, highlight and release', () => {
    btn.fire('pointerdown'); expect(keys.jump).toBe(true); expect(btn.classList.s.has('on')).toBe(true);
    btn.fire('pointerleave'); expect(keys.jump).toBe(false); expect(btn.classList.s.has('on')).toBe(false);
  });
  it('tapping the canvas counts as a tap', () => {
    canvas.fire('pointerdown'); expect(pressed.tap).toBe(true);
  });
});
