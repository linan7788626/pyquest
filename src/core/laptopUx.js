// ============================================================
// Laptop-First Ergonomics & Input-Device Prompt Adaptation (Pass 6 / M26)
// Pure ESM module (zero Phaser / DOM dependencies; unit-tested in Node).
// - Defaults to 'keyboard' for UCAS laptop classrooms
// - Seamlessly adapts world prompt badges to 'gamepad' only when a controller sends input
// ============================================================

export const PROMPT_BADGES = Object.freeze({
  keyboard: Object.freeze({
    interact: 'E',
    lift: 'F',
    attack: 'J',
    dash: 'Shift',
    shield: 'L',
    help: 'H',
  }),
  gamepad: Object.freeze({
    interact: 'A',
    lift: 'X',
    attack: 'B',
    dash: 'RB',
    shield: 'LB',
    help: 'Start',
  }),
});

export function createInputModeTracker(initialMode = 'keyboard') {
  let mode = initialMode === 'gamepad' ? 'gamepad' : 'keyboard';
  return {
    getMode() {
      return mode;
    },
    recordKeyboard() {
      mode = 'keyboard';
      return mode;
    },
    recordGamepad(active = true) {
      if (active) mode = 'gamepad';
      return mode;
    },
    promptBadge(action = 'interact') {
      const table = PROMPT_BADGES[mode] || PROMPT_BADGES.keyboard;
      return table[action] || PROMPT_BADGES.keyboard.interact;
    },
  };
}
