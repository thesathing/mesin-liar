// Input: keyboard and mouse, read fresh every frame. One file, one job:
// which keys are down, where the pointer is, and what was clicked.
import { PARTS, PART_ORDER } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false };
  const pressed = new Set();

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => keys.clear());

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }
  canvas.addEventListener('pointermove', (e) => { const p = pos(e); mouse.x = p.x; mouse.y = p.y; });
  canvas.addEventListener('pointerdown', (e) => { const p = pos(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.button = e.button; });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  function takePressed(k) {
    if (pressed.has(k)) { pressed.delete(k); return true; }
    return false;
  }

  function numberSelected() {
    for (const id of PART_ORDER) {
      if (takePressed(PARTS[id].key)) return id;
    }
    return null;
  }

  function endFrame() { pressed.clear(); }

  return {
    keys, mouse, pressed, takePressed, numberSelected, endFrame,
    get left() { return keys.has('ArrowLeft') || keys.has('a'); },
    get right() { return keys.has('ArrowRight') || keys.has('d'); },
    get rockets() { return keys.has(' ') || keys.has('ArrowUp') || keys.has('w'); },
  };
}
