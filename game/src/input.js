// Keyboard and pointer input. Held keys give the driving input; one-shot
// presses (confirm, pause, menu moves, setup picks) are queued as bit flags
// and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Pointer clicks on buttons set the same flags.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_UP = 4;
export const ACTION_DOWN = 8;
export const ACTION_LEFT = 16;
export const ACTION_RIGHT = 32;
export const ACTION_ONE = 64;
export const ACTION_TWO = 128;
export const ACTION_THREE = 256;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const DRIFT = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let drift = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    // Held keys drive the car; the same presses also raise one-shot action
    // flags (non-repeat) so the menu and the setup screen can read them.
    // (v1 bug, found by the v2 track picker: UP/DOWN/LEFT/RIGHT never set
    // their flags, so keyboard menu navigation and setup Left/Right were
    // dead — only Enter and clicks worked.)
    if (UP.has(event.code)) {
      up = true;
      if (!event.repeat) actions |= ACTION_UP;
    } else if (DOWN.has(event.code)) {
      down = true;
      if (!event.repeat) actions |= ACTION_DOWN;
    } else if (LEFT.has(event.code)) {
      left = true;
      if (!event.repeat) actions |= ACTION_LEFT;
    } else if (RIGHT.has(event.code)) {
      right = true;
      if (!event.repeat) actions |= ACTION_RIGHT;
    } else if (DRIFT.has(event.code)) drift = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_ONE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_TWO;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_THREE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (DRIFT.has(event.code)) drift = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    drift = false;
  });
  // Clicks are for buttons; the main loop maps the click position to a button.
  let click = null;
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Driving input for the race: accel, brake, steer -1..1, drift. */
    drive() {
      return {
        accel: up,
        brake: down,
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        drift,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Last click position in canvas CSS pixels, or null. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
  };
}
