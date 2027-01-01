/** Mutable, per-frame input state (never triggers React renders). */
export const input = {
  keys: new Set<string>(),
  /** Virtual joystick, each axis -1..1. joyY > 0 means "forward". */
  joyX: 0,
  joyY: 0,
  /** Toggle from the mobile run button. */
  run: false,
  /** Accumulated look deltas in pixels since the last frame. */
  lookDX: 0,
  lookDY: 0,
};

export function clearInput(): void {
  input.keys.clear();
  input.joyX = 0;
  input.joyY = 0;
  input.lookDX = 0;
  input.lookDY = 0;
}

export const MOVE_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
]);
