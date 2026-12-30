// ============================================================
// Pure Dungeon Puzzle, Shield Guard & Diorama FX Preference Helpers
// Zero Phaser imports so plain Node unit tests can exercise every branch.
// ============================================================

export const PERFECT_GUARD_WINDOW_MS = 260;
export const STEADY_GUARD_CD_MS = 1100;
export const CRATE_PUSH_SPEED = 360;
export const PLATE_SNAP_RADIUS = 46;
export const FX_PREF_KEY = 'pyquest:fx';

export const SPIKE_CYCLE_MS = 3200;
export const SPIKE_WARN_AT_MS = 1550;
export const SPIKE_OUT_AT_MS = 2100;

export const BARREL_LIFT_RADIUS = 165;
export const BARREL_THROW_RANGE = 430;
export const BARREL_THROW_DURATION_MS = 270;
export const BARREL_SPLASH_RADIUS = 156;
export const BARREL_THROW_DMG = 3;

export const FACING_VECTORS = Object.freeze({
  down: [0, 1],
  up: [0, -1],
  right: [1, 0],
  left: [-1, 0],
});

/**
 * Returns true if an attack/projectile originating at (sourceX, sourceY) falls
 * within the hero's generous (~197 deg) frontal shield cone.
 */
export function isWithinShieldArc(facing, heroX, heroY, sourceX, sourceY) {
  if (!Number.isFinite(sourceX) || !Number.isFinite(sourceY)) return true;
  const dx = sourceX - heroX;
  const dy = sourceY - heroY;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return true;
  const [fx, fy] = FACING_VECTORS[facing] || FACING_VECTORS.down;
  return (dx / len) * fx + (dy / len) * fy >= -0.15;
}

/**
 * Evaluates a frontal shield block against an incoming melee hit:
 * - Raising the shield within PERFECT_GUARD_WINDOW_MS triggers a Perfect Guard
 *   (no guard cooldown penalty, rewards brief Starlight Empowerment).
 * - Holding the shield blocks once every STEADY_GUARD_CD_MS.
 */
export function evaluateShieldGuard({
  shielding,
  shieldRaisedAt = 0,
  guardCdUntil = 0,
  now = 0,
  facing = 'down',
  heroX = 0,
  heroY = 0,
  sourceX,
  sourceY,
  perfectWindowBonusMs = 0,
}) {
  if (!shielding || !isWithinShieldArc(facing, heroX, heroY, sourceX, sourceY)) {
    return { blocked: false, perfect: false };
  }
  const heldFor = now - shieldRaisedAt;
  if (heldFor >= 0 && heldFor <= PERFECT_GUARD_WINDOW_MS + Math.max(0, perfectWindowBonusMs || 0)) {
    return { blocked: true, perfect: true, nextGuardCdUntil: guardCdUntil };
  }
  if (now >= guardCdUntil) {
    return { blocked: true, perfect: false, nextGuardCdUntil: now + STEADY_GUARD_CD_MS };
  }
  return { blocked: false, perfect: false };
}

/**
 * Steps a pushable dungeon crate along the player's dominant movement axis when
 * the player is braced directly behind it, checking bounds, walkability, and
 * unpressed pressure-plate snapping.
 */
export function stepPushCrate(
  crate,
  { playerX, playerY, intentX = 0, intentY = 0, dtSec = 0.016, plates = [], canOccupy = null } = {},
) {
  if (!crate || crate.locked || (intentX === 0 && intentY === 0)) {
    return { moved: false, snappedPlate: null, x: crate?.x ?? 0, y: crate?.y ?? 0 };
  }
  const horiz = Math.abs(intentX) >= Math.abs(intentY);
  let dx = 0;
  let dy = 0;
  if (horiz) {
    const dir = Math.sign(intentX);
    const correctSide = dir > 0 ? playerX < crate.x : playerX > crate.x;
    if (!correctSide || Math.abs(crate.x - playerX) > 136 || Math.abs(crate.y - playerY) > 72) {
      return { moved: false, snappedPlate: null, x: crate.x, y: crate.y };
    }
    dx = dir;
  } else {
    const dir = Math.sign(intentY);
    const correctSide = dir > 0 ? playerY < crate.y : playerY > crate.y;
    if (!correctSide || Math.abs(crate.y - playerY) > 104 || Math.abs(crate.x - playerX) > 76) {
      return { moved: false, snappedPlate: null, x: crate.x, y: crate.y };
    }
    dy = dir;
  }

  const step = CRATE_PUSH_SPEED * Math.min(0.05, Math.max(0, dtSec));
  const minX = crate.minX ?? -Infinity;
  const maxX = crate.maxX ?? Infinity;
  const minY = crate.minY ?? -Infinity;
  const maxY = crate.maxY ?? Infinity;
  let nx = Math.max(minX, Math.min(maxX, crate.x + dx * step));
  let ny = Math.max(minY, Math.min(maxY, crate.y + dy * step));

  if (typeof canOccupy === 'function' && !canOccupy(nx, ny)) {
    return { moved: false, snappedPlate: null, x: crate.x, y: crate.y };
  }

  for (const pl of plates) {
    if (!pl || pl.pressed) continue;
    if (Math.hypot(nx - pl.x, ny - pl.y) <= PLATE_SNAP_RADIUS) {
      nx = pl.x;
      ny = pl.y;
      return { moved: true, snappedPlate: pl, x: nx, y: ny };
    }
  }

  return {
    moved: Math.hypot(nx - crate.x, ny - crate.y) > 0.05,
    snappedPlate: null,
    x: nx,
    y: ny,
  };
}

/**
 * Loads the Diorama Tilt-Shift FX user preference from independent localStorage
 * key `pyquest:fx` (defaults to enabled; never mutates `pyquest:save:v2`).
 */
export function loadDioramaFxEnabled(storage = globalThis.localStorage) {
  try {
    return storage?.getItem?.(FX_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

/**
 * Persists the Diorama Tilt-Shift FX preference (`'on' | 'off'`) independently
 * of save v2.
 */
export function saveDioramaFxEnabled(enabled, storage = globalThis.localStorage) {
  const flag = !!enabled;
  try {
    storage?.setItem?.(FX_PREF_KEY, flag ? 'on' : 'off');
  } catch {
    /* ignore storage quota / privacy mode */
  }
  return flag;
}

/**
 * Evaluates a rhythmic 3-phase Link's Awakening floor spike trap:
 * - retracted (0..1549ms): safe recessed floor plate
 * - telegraph (1550..2099ms): golden metallic glint warning
 * - extended (2100..3199ms): lethal spikes extended (dash i-frames glide over safely)
 */
export function evaluateSpikeTrap(now = 0, phaseOffsetMs = 0) {
  const t = (((now + phaseOffsetMs) % SPIKE_CYCLE_MS) + SPIKE_CYCLE_MS) % SPIKE_CYCLE_MS;
  if (t < SPIKE_WARN_AT_MS) {
    return {
      phase: 'retracted',
      lethal: false,
      cycleMs: t,
      progress: t / SPIKE_WARN_AT_MS,
    };
  }
  if (t < SPIKE_OUT_AT_MS) {
    return {
      phase: 'telegraph',
      lethal: false,
      cycleMs: t,
      progress: (t - SPIKE_WARN_AT_MS) / (SPIKE_OUT_AT_MS - SPIKE_WARN_AT_MS),
    };
  }
  return {
    phase: 'extended',
    lethal: true,
    cycleMs: t,
    progress: (t - SPIKE_OUT_AT_MS) / (SPIKE_CYCLE_MS - SPIKE_OUT_AT_MS),
  };
}

/**
 * Finds the closest unbroken barrel within BARREL_LIFT_RADIUS of the hero.
 */
export function findNearestLiftableBarrel(
  breakables = [],
  heroX = 0,
  heroY = 0,
  maxDist = BARREL_LIFT_RADIUS,
) {
  let best = null;
  let bestDist = maxDist;
  for (const b of (breakables || [])) {
    if (!b || (b.kind !== 'barrel' && b.kind !== 'clay_pot') || b.broken) continue;
    const d = Math.hypot(b.x - heroX, b.y - heroY);
    if (d <= bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return best;
}

/**
 * Computes the parabolic trajectory of a hurled barrel from the hero's lifted
 * hands (arcLiftY=108 at t=0) across range pixels down to floor impact (t=1).
 */
export function computeThrownArc(
  startX,
  startY,
  facing = 'down',
  progress = 0,
  range = BARREL_THROW_RANGE,
) {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const [fx, fy] = FACING_VECTORS[facing] || FACING_VECTORS.down;
  const groundX = startX + fx * range * t;
  const groundY = startY + fy * range * t;
  const arcLiftY = (1 - t) * 186 + Math.sin(Math.PI * t) * 54;
  return {
    groundX,
    groundY,
    drawX: groundX,
    drawY: groundY - arcLiftY,
    arcLiftY,
    t,
  };
}

// Pass 29 (M49): Collapsing Cracked Dungeon Floor Slabs & Timed Hourglass Switches
export const CRACKED_SHAKE_MS = 420;
export const CRACKED_RESPAWN_MS = 3600;
export const TIMED_SWITCH_WINDOW_MS = 6500;

/**
 * Pure state machine for collapsing dungeon floor tiles:
 * intact -> shaking (420ms rumble) -> collapsed (3600ms pit hazard, jump/dash clears it) -> intact.
 */
export function stepCrackedFloorTile(
  state,
  { heroDist = 999, heroAirborne = false, heroDashing = false, dtMs = 16 } = {},
) {
  const s = state || { phase: 'intact', timerMs: 0 };
  const dt = Math.min(60, Math.max(0, Number(dtMs) || 0));
  let justCracked = false;
  let justCollapsed = false;
  let justReformed = false;
  let pitHazard = false;

  if (s.phase === 'intact') {
    if (heroDist <= 56 && !heroAirborne) {
      s.phase = 'shaking';
      s.timerMs = 0;
      justCracked = true;
    }
  } else if (s.phase === 'shaking') {
    s.timerMs = (s.timerMs || 0) + dt;
    if (s.timerMs >= CRACKED_SHAKE_MS) {
      s.phase = 'collapsed';
      s.timerMs = 0;
      justCollapsed = true;
    }
  } else if (s.phase === 'collapsed') {
    if (heroDist <= 48 && !heroAirborne && !heroDashing) {
      pitHazard = true;
    }
    s.timerMs = (s.timerMs || 0) + dt;
    if (s.timerMs >= CRACKED_RESPAWN_MS) {
      s.phase = 'intact';
      s.timerMs = 0;
      justReformed = true;
    }
  }

  return {
    phase: s.phase,
    timerMs: s.timerMs,
    justCracked,
    justCollapsed,
    justReformed,
    pitHazard,
  };
}

/** Pure countdown evaluator for Timed Hourglass dungeon floor switches */
export function evaluateTimedSwitch({
  activatedAt = 0,
  nowMs = 0,
  windowMs = TIMED_SWITCH_WINDOW_MS,
} = {}) {
  const safeWindow = Math.max(1, Number(windowMs) || TIMED_SWITCH_WINDOW_MS);
  if (!activatedAt || nowMs < activatedAt) {
    return { active: false, remainingMs: 0, progress: 0, urgent: false };
  }
  const elapsed = nowMs - activatedAt;
  const remainingMs = Math.max(0, safeWindow - elapsed);
  const active = remainingMs > 0;
  return {
    active,
    remainingMs,
    progress: active ? remainingMs / safeWindow : 0,
    urgent: active && remainingMs <= 2000,
  };
}
