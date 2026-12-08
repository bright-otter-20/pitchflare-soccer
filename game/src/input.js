// Keyboard + mouse input. Keys are tracked by code so WASD and arrows both
// work; clicks are delivered as {x, y} in canvas pixels for the UI buttons.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: -1, y: -1, clicked: false, down: false },
    // Edge-triggered action: true for one frame when Space is pressed.
    shootPressed: false,
    shootReleased: false,
    anyKey: false,
  };

  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'ShiftLeft', 'ShiftRight', 'Space', 'Enter',
  ]);

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Space') input.shootPressed = true;
      if (e.code === 'Enter' || e.code === 'Space') input.anyKey = true;
    }
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    if (e.code === 'Space') input.shootReleased = true;
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  return input;
}

/** Movement vector from WASD / arrows, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function sprintHeld(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

export function shootHeld(input) {
  return input.keys.has('Space');
}

/** Clear one-frame edge flags at the end of each update. */
export function endFrame(input) {
  input.shootPressed = false;
  input.shootReleased = false;
  input.mouse.clicked = false;
  input.anyKey = false;
}

/** True when a click landed inside rect {x,y,w,h} this frame. */
export function clickedRect(input, rect) {
  if (!input.mouse.clicked) return false;
  const { x, y } = input.mouse;
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** True when the pointer hovers rect {x,y,w,h}. */
export function hoverRect(input, rect) {
  const { x, y } = input.mouse;
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
