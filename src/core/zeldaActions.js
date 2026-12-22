// ============================================================
// Classic Zelda Action Mechanics (Pass 9 / M29 — P2.7)
// Pure ESM module (zero Phaser / DOM imports; 100% Node unit-tested):
//   - Roc's Feather Jump (U / Z): parabolic lift clearing floor spikes & crawlers
//   - Astral Recurve Bow (I / X): chasm-crossing arrows that light Dungeon Braziers
//   - Coastal Shallow-Water Swim: T.WATER2 wading on coastal field chapters (C9F / C11F)
//   - Dungeon Brazier Puzzle state evaluation
// ============================================================
import { T } from '../data/maps.js';

export const JUMP_DURATION_MS = 420;
export const JUMP_COOLDOWN_MS = 560;
export const JUMP_APEX_PX = 54;
export const JUMP_CLEAR_THRESHOLD_PX = 10;

export const BOW_COOLDOWN_MS = 460;
export const BOW_ANIM_MS = 230;
export const ARROW_SPEED = 1280;
export const ARROW_LIFE_MS = 760;

export const SWIM_SPEED_MULT = 0.74;

/** Compute parabolic Roc's Feather jump elevation & contact-shadow shrink */
export function computeJumpState(nowMs, jumpStartAt, durationMs = JUMP_DURATION_MS) {
  const elapsed = nowMs - jumpStartAt;
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= durationMs) {
    return { airborne: false, progress: 0, zPx: 0, shadowScale: 1, clearsGroundHazards: false };
  }
  const progress = elapsed / durationMs;
  const normArc = 4 * progress * (1 - progress); // 0 -> 1 -> 0 smooth parabola
  const zPx = normArc * JUMP_APEX_PX;
  const shadowScale = Math.max(0.62, 1 - 0.32 * normArc);
  return {
    airborne: true,
    progress,
    zPx,
    shadowScale,
    clearsGroundHazards: zPx >= JUMP_CLEAR_THRESHOLD_PX,
  };
}

/** Directional arrow velocity, rotation & damage for Astral Recurve Bow */
export function computeArrowSpec(facing = 'down', empowered = false) {
  const dirs = {
    right: { dx: 1, dy: 0, angleDeg: 0 },
    left: { dx: -1, dy: 0, angleDeg: 180 },
    down: { dx: 0, dy: 1, angleDeg: 90 },
    up: { dx: 0, dy: -1, angleDeg: -90 },
  };
  const d = dirs[facing] || dirs.down;
  return {
    vx: d.dx * ARROW_SPEED,
    vy: d.dy * ARROW_SPEED,
    dx: d.dx,
    dy: d.dy,
    angleDeg: d.angleDeg,
    dmg: empowered ? 2 : 1,
    speed: ARROW_SPEED,
    lifeMs: ARROW_LIFE_MS,
  };
}

/** Arrows cross T.VOID abyssal chasms & water freely, stopping only on solid walls / OOB */
export function doesTileBlockArrow(def, tile) {
  if (tile === undefined || tile === null) return true;
  if (tile === T.VOID || tile === T.WATER || tile === T.WATER2 || tile === T.WATER3) return false;
  return tile === T.DWALL || tile === T.WALL || tile === T.WALL_TOP || (Array.isArray(def?.colliding) && def.colliding.includes(tile));
}

/** True when hero is wading/swimming in coastal shallow water (C9F / C11F only) */
export function isShallowSwimTile(def, tile) {
  return Boolean(def?.allowShallowSwim && tile === T.WATER2);
}

/** Pure Dungeon Brazier chamber ignition helper */
export function igniteBrazierState(braziers, targetId, nowMs = 0) {
  if (!Array.isArray(braziers) || !braziers.length) {
    return { ignited: false, allLit: false, litCount: 0, totalCount: 0 };
  }
  let ignited = false;
  for (const br of braziers) {
    if (br && br.id === targetId && !br.lit) {
      br.lit = true;
      br.litAt = nowMs;
      ignited = true;
    }
  }
  const litCount = braziers.filter((b) => b?.lit).length;
  const totalCount = braziers.length;
  return {
    ignited,
    allLit: totalCount > 0 && litCount === totalCount,
    litCount,
    totalCount,
  };
}

// Pass 26 (M46): Classic Zelda Hold-J / Space Hurricane Spin-Charge Attack
export const SPIN_CHARGE_HOLD_MS = 460;
export const SPIN_SLASH_RADIUS = 236;

/** Pure spin-charge progress evaluator (zero Phaser/DOM dependency) */
export function computeSpinChargeState({
  holdingAttack = false,
  chargeStartAt = 0,
  nowMs = 0,
  blocked = false,
} = {}) {
  if (!holdingAttack || blocked || !chargeStartAt || nowMs < chargeStartAt) {
    return { charging: false, progress: 0, ready: false };
  }
  const elapsed = nowMs - chargeStartAt;
  const progress = Math.max(0, Math.min(1, elapsed / SPIN_CHARGE_HOLD_MS));
  return {
    charging: true,
    progress,
    ready: progress >= 1,
  };
}
