// Keyboard and mouse input. Held keys steer the ship; one-shot presses (start,
// pause, scan, dock) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. A mouse
// click sets a waypoint on the map, or targets the planet under the cursor.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_DOCK = 8;

const THRUST_KEYS = new Set(['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS', 'ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN_KEY = new Set(['Space']);
const DOCK_KEY = new Set(['KeyE']);

export function createInput(target, onClick) {
  const held = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (THRUST_KEYS.has(event.code)) held.add(event.code);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (DOCK_KEY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DOCK;
    } else return;
    if (SCAN_KEY.has(event.code)) held.add(event.code);
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', (event) => {
    onClick(event.clientX, event.clientY);
  });

  return {
    /** Unit thrust vector from the held keys: x right, y down. */
    thrustVector() {
      let x = 0;
      let y = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
      if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
      if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
      return { x, y };
    },
    /** True while the pilot holds the scan key. */
    scanning() {
      return held.has('Space');
    },
    /** True while the pilot holds the dock key. */
    docking() {
      return held.has('KeyE');
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
