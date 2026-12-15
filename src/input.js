// Keyboard + touch input. `keys` = held, `pressed` = went down this frame (cleared after each update).
export const keys = {}, pressed = {};
export const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyZ: 'jump', KeyX: 'jump', Enter: 'start', KeyP: 'pause', Escape: 'pause', KeyM: 'mute', KeyH: 'hitboxes',
};
export function press(k) { if (!keys[k]) pressed[k] = true; keys[k] = true; }
export function release(k) { keys[k] = false; }
export function clearPressed() { for (const k in pressed) pressed[k] = false; }
export function releaseAll() { for (const k in keys) keys[k] = false; }

// Wire DOM events. `onActivity` runs on any user gesture (audio unlock); `onBlur` when the window loses focus.
export function bindInput({ win, doc, canvas, onActivity = () => {}, onBlur = () => {} }) {
  win.addEventListener('keydown', e => {
    onActivity(); const k = KEYMAP[e.code]; if (!k) return;
    e.preventDefault(); press(k);
  });
  win.addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) { release(k); e.preventDefault(); } });
  win.addEventListener('blur', () => { releaseAll(); onBlur(); });
  doc.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k;
    const on = e => { e.preventDefault(); onActivity(); press(k); b.classList.add('on'); };
    const off = e => { e.preventDefault(); release(k); b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  });
  canvas.addEventListener('pointerdown', () => { onActivity(); pressed.tap = true; });
}
