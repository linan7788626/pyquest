// ============================================================
// Pure Game-Feel & Input Core (Milestone 21)
// Built following `input-systems` & `game-feel` skills:
//   - 115ms action input buffering (`createActionBuffer`)
//   - Quadratic decaying trauma camera shaker (`createTraumaShaker`)
//   - Overlapping-safe wall-clock hitstop clock (`createHitstopClock`)
//   - Persistent comfort preference (`pyquest:shake` + reduced-motion default)
//   - Radial-deadzone standard HTML5 Gamepad poller (`pollStandardGamepad`)
// Pure ESM: zero Phaser/DOM import-time dependency for Node tests.
// ============================================================

export const ACTION_BUFFER_MS = 115;
export const SHAKE_PREF_KEY = 'pyquest:shake';

export const TRAUMA_TIERS = Object.freeze({
  small: 0.16,
  medium: 0.34,
  large: 0.72,
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Discrete action buffer (e.g. attack / dash / skill / lift).
 * Remembers early presses made during hitstop or attack recovery so they fire
 * on the exact first legal frame within `windowMs`.
 */
export function createActionBuffer(windowMs = ACTION_BUFFER_MS) {
  const win = Math.max(1, Number(windowMs) || ACTION_BUFFER_MS);
  const pressedAt = new Map();

  return {
    windowMs: win,

    press(action, nowMs) {
      if (!action || !Number.isFinite(nowMs)) return;
      pressedAt.set(String(action), nowMs);
    },

    has(action, nowMs) {
      const ts = pressedAt.get(String(action));
      if (ts === undefined || !Number.isFinite(nowMs)) return false;
      const age = nowMs - ts;
      if (age < 0 || age > win) {
        if (age > win) pressedAt.delete(String(action));
        return false;
      }
      return true;
    },

    consume(action, nowMs) {
      if (!this.has(action, nowMs)) return false;
      pressedAt.delete(String(action));
      return true;
    },

    consumeIf(action, nowMs, canExecute) {
      if (!this.has(action, nowMs)) return false;
      if (typeof canExecute === 'function' && !canExecute()) return false;
      pressedAt.delete(String(action));
      return true;
    },

    clear() {
      pressedAt.clear();
    },

    size() {
      return pressedAt.size;
    },
  };
}

/**
 * Quadratic trauma-based camera shaker (`shake = trauma² * scale`).
 * Uses smooth non-repeating dual-sine oscillators stepped in real seconds
 * so it decays cleanly even during physics hitstop.
 */
export function createTraumaShaker({
  decayPerSec = 1.65,
  maxOffsetX = 11,
  maxOffsetY = 8,
} = {}) {
  let trauma = 0;
  let elapsed = 0;

  return {
    get trauma() {
      return trauma;
    },

    add(tierOrAmount = 'small') {
      const amt = typeof tierOrAmount === 'string'
        ? (TRAUMA_TIERS[tierOrAmount] ?? TRAUMA_TIERS.small)
        : Number(tierOrAmount);
      if (!Number.isFinite(amt) || amt <= 0) return trauma;
      trauma = clamp(trauma + amt, 0, 1);
      return trauma;
    },

    step(realDtSec = 0.016, scale = 1) {
      const dt = clamp(Number(realDtSec) || 0, 0, 0.1);
      const s = clamp(Number(scale) || 0, 0, 1);
      elapsed += dt;
      if (trauma <= 0.0001 || s <= 0) {
        trauma = Math.max(0, trauma - decayPerSec * dt);
        return { ox: 0, oy: 0, trauma };
      }
      const mag = trauma * trauma * s;
      const waveX = Math.sin(elapsed * 29.3) * 0.62 + Math.sin(elapsed * 47.7 + 1.1) * 0.38;
      const waveY = Math.cos(elapsed * 33.1 + 0.4) * 0.58 + Math.sin(elapsed * 53.9 + 2.2) * 0.42;
      const ox = waveX * maxOffsetX * mag;
      const oy = waveY * maxOffsetY * mag;
      trauma = Math.max(0, trauma - decayPerSec * dt);
      return { ox, oy, trauma };
    },

    reset() {
      trauma = 0;
    },
  };
}

/**
 * Overlapping-safe wall-clock hitstop owner.
 * Extending an active hitstop pushes the deadline forward instead of nesting
 * timers that resume physics prematurely.
 */
export function createHitstopClock() {
  let until = 0;

  return {
    get until() {
      return until;
    },

    trigger(durationMs = 45, nowMs = 0) {
      const dur = Math.max(0, Number(durationMs) || 0);
      const now = Number(nowMs) || 0;
      const nextUntil = now + dur;
      if (nextUntil > until) until = nextUntil;
      return {
        active: until > now,
        until,
        remainingMs: Math.max(0, until - now),
      };
    },

    isActive(nowMs = 0) {
      return (Number(nowMs) || 0) < until;
    },

    reset() {
      until = 0;
    },
  };
}

/** Load persistent screen-shake / flash comfort toggle (respects prefers-reduced-motion if unset) */
export function loadScreenShakeEnabled(
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  matchMediaFn = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia.bind(window)
    : null,
) {
  try {
    const raw = storage?.getItem?.(SHAKE_PREF_KEY);
    if (raw === '0' || raw === 'off' || raw === 'false') return false;
    if (raw === '1' || raw === 'on' || raw === 'true') return true;
  } catch { /* ignore storage errors */ }
  try {
    if (matchMediaFn?.('(prefers-reduced-motion: reduce)')?.matches) return false;
  } catch { /* ignore matchMedia errors */ }
  return true;
}

/** Save persistent screen-shake / flash comfort toggle */
export function saveScreenShakeEnabled(
  enabled,
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
) {
  const on = !!enabled;
  try {
    storage?.setItem?.(SHAKE_PREF_KEY, on ? '1' : '0');
  } catch { /* ignore storage errors */ }
  return on;
}

/** Apply radial deadzone to a 2D analog stick vector so diagonals are never clipped */
export function applyRadialDeadzone(x = 0, y = 0, deadzone = 0.24) {
  const mag = Math.hypot(x, y);
  if (!Number.isFinite(mag) || mag <= deadzone || deadzone >= 1) {
    return { x: 0, y: 0 };
  }
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return {
    x: (x / mag) * scaled,
    y: (y / mag) * scaled,
  };
}

const EMPTY_GAMEPAD = Object.freeze({
  connected: false,
  moveX: 0,
  moveY: 0,
  mask: 0,
  held: Object.freeze({ shield: false }),
  justPressed: Object.freeze({
    attack: false,
    dash: false,
    interact: false,
    skill: false,
    lift: false,
    pause: false,
  }),
});

/**
 * Pure-safe HTML5 standard Gamepad poller (buttons 0..15 + axes 0..1).
 * Standard layout: A(0)=attack, B(1)=dash, X(2)=interact, Y(3)=skill,
 * LB/RB(4,5)=shield hold, LT/RT(6,7)=lift/throw, Start(9)=pause, D-pad(12..15).
 */
export function pollStandardGamepad(
  nav = typeof navigator !== 'undefined' ? navigator : null,
  prevMask = 0,
) {
  let pad = null;
  try {
    const pads = nav?.getGamepads?.();
    if (pads) {
      for (let i = 0; i < pads.length; i++) {
        if (pads[i]?.connected) { pad = pads[i]; break; }
      }
    }
  } catch {
    return EMPTY_GAMEPAD;
  }
  if (!pad) return EMPTY_GAMEPAD;

  const btns = pad.buttons || [];
  const pressed = (idx) => !!(btns[idx]?.pressed || (btns[idx]?.value ?? 0) > 0.5);

  let mask = 0;
  for (let i = 0; i < Math.min(16, btns.length); i++) {
    if (pressed(i)) mask |= (1 << i);
  }
  const rising = mask & (~(prevMask | 0));
  const edge = (idx) => (rising & (1 << idx)) !== 0;

  const stick = applyRadialDeadzone(pad.axes?.[0] || 0, pad.axes?.[1] || 0, 0.24);
  let moveX = stick.x;
  let moveY = stick.y;
  if (pressed(14)) moveX = -1;
  else if (pressed(15)) moveX = 1;
  if (pressed(12)) moveY = -1;
  else if (pressed(13)) moveY = 1;

  return {
    connected: true,
    moveX,
    moveY,
    mask,
    held: {
      shield: pressed(4) || pressed(5),
    },
    justPressed: {
      attack: edge(0),
      dash: edge(1),
      interact: edge(2),
      skill: edge(3),
      lift: edge(6) || edge(7),
      pause: edge(9),
    },
  };
}
