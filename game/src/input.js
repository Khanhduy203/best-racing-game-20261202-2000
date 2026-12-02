// Keyboard + mouse/touch input. Menus are clickable; holding the left or
// right side of the screen steers while racing.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    keys,
    mouseSteer: 0,
    down(...codes) { return codes.some((c) => keys.has(c)); },
    get left() { return input.down('ArrowLeft', 'KeyA') || input.mouseSteer < 0; },
    get right() { return input.down('ArrowRight', 'KeyD') || input.mouseSteer > 0; },
    get up() { return input.down('ArrowUp', 'KeyW'); },
    get downKey() { return input.down('ArrowDown', 'KeyS'); },
    get handbrake() { return input.down('Space'); },
    get boost() { return input.down('ShiftLeft', 'ShiftRight'); },
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) hooks.onKey(event.code);
    keys.add(event.code);
    hooks.onGesture();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); input.mouseSteer = 0; });

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * canvas.width,
      y: (event.clientY - rect.top) / rect.height * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    hooks.onGesture();
    const p = toCanvas(event);
    if (hooks.onClick(p.x, p.y)) return;
    input.mouseSteer = p.x < canvas.width / 2 ? -1 : 1;
  });
  const release = () => { input.mouseSteer = 0; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', release);
  return input;
}
