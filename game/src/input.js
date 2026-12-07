// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (launch, scan pulse, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. A mouse
// click sets a nav beacon the ship's autopilot steers toward.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

const THRUST_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  /** Nav beacon in canvas CSS pixels, or null. Set by a click, cleared on arrival. */
  let beacon = null;
  /** Whether the scan key/button is currently held. */
  let scanHeld = false;

  window.addEventListener('keydown', (event) => {
    if (event.code in THRUST_KEYS) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SCAN.has(event.code)) {
      scanHeld = true;
      if (!event.repeat) actions |= ACTION_SCAN;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (SCAN.has(event.code)) scanHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    held.clear();
    scanHeld = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    beacon = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Thrust vector from held keys, each component -1..1. */
    thrust() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const [dx, dy] = THRUST_KEYS[code];
        x += dx;
        y += dy;
      }
      return { x, y };
    },
    scanHeld() {
      return scanHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The click beacon (canvas CSS pixels), or null. */
    takeBeacon() {
      const taken = beacon;
      beacon = null;
      return taken;
    },
  };
}
