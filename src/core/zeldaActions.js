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

// Pass 28 (M48): Classic Zelda Gale Boomerang (O / V)
export const BOOMERANG_RANGE = 470;
export const BOOMERANG_FLIGHT_MS = 640;
export const BOOMERANG_COOLDOWN_MS = 420;
export const BOOMERANG_STUN_MS = 1900;

/** Pure outbound-and-return boomerang flight curve with live hero homing */
export function computeBoomerangPose({
  originX = 0,
  originY = 0,
  heroX = originX,
  heroY = originY,
  dirX = 0,
  dirY = 1,
  elapsedMs = 0,
  durationMs = BOOMERANG_FLIGHT_MS,
  range = BOOMERANG_RANGE,
} = {}) {
  const safeDur = Math.max(1, Number(durationMs) || BOOMERANG_FLIGHT_MS);
  const t = Math.max(0, Math.min(1, (Number(elapsedMs) || 0) / safeDur));
  const apexX = originX + dirX * range;
  const apexY = originY + dirY * range;
  let x;
  let y;
  let returning = false;
  if (t <= 0.5) {
    const u = Math.sin(t * Math.PI);
    x = originX + (apexX - originX) * u;
    y = originY + (apexY - originY) * u;
  } else {
    returning = true;
    const r = (t - 0.5) / 0.5;
    const ease = r * r * (3 - 2 * r);
    x = apexX + (heroX - apexX) * ease;
    y = apexY + (heroY - apexY) * ease;
  }
  return {
    x,
    y,
    t,
    returning,
    done: t >= 1,
    angleDeg: ((Number(elapsedMs) || 0) * 1.15) % 360,
  };
}

// Pass 54 (M74): Classic Link's Awakening Pegasus Boots Sprint-Charge & Roc's Feather Aerial Jump-Slash
export const PEGASUS_CHARGE_HOLD_MS = 320;
export const PEGASUS_SPRINT_MS = 520;
export const PEGASUS_SPRINT_SPEED_MULT = 2.05;
export const PEGASUS_IMPACT_DMG = 2;

/** Pure Pegasus Boots hold-to-charge state evaluator (zero Phaser/DOM dependency) */
export function computePegasusChargeState({
  holdingDash = false,
  chargeStartAt = 0,
  nowMs = 0,
  blocked = false,
} = {}) {
  if (!holdingDash || blocked || !chargeStartAt || nowMs < chargeStartAt) {
    return { charging: false, progress: 0, ready: false };
  }
  const elapsed = nowMs - chargeStartAt;
  const progress = Math.max(0, Math.min(1, elapsed / PEGASUS_CHARGE_HOLD_MS));
  return {
    charging: true,
    progress,
    ready: progress >= 1,
  };
}

/** Pure Roc's Feather Aerial Jump-Slash bonus evaluator */
export function evaluateAerialJumpSlash({
  isAirborne = false,
  baseDmg = 1,
  baseReachMult = 1,
} = {}) {
  const safeDmg = Math.max(1, Math.floor(Number(baseDmg) || 1));
  const safeReach = Math.max(0.5, Number(baseReachMult) || 1);
  if (!isAirborne) {
    return { isAerial: false, dmgBonus: 0, totalDmg: safeDmg, reachMult: safeReach };
  }
  return {
    isAerial: true,
    dmgBonus: 1,
    totalDmg: safeDmg + 1,
    reachMult: Math.max(1.24, Number((safeReach * 1.18).toFixed(3))),
  };
}
