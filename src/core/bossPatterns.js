// ============================================================
// Pure Multi-Phase Boss Counterplay Math (Pass 14 / M34)
// Zero Phaser / DOM imports so Node unit tests exercise exact physics & timing.
// ============================================================

/**
 * Evaluate an expanding hollow shockwave ring against the hero's distance & state.
 * - Deals a hit only when `dist` lies inside [currentRadius - bandHalfWidth, currentRadius + bandHalfWidth].
 * - Airborne heroes (Roc's Feather Jump U/Z) cleanly vault over the shockwave -> { hit: false, vaulted: true }.
 * - Dashing heroes (Shift/K i-frames) phase safely through -> { hit: false, vaulted: false }.
 */
export function computeShockwaveRingHit({
  dist,
  elapsedMs,
  durationMs = 380,
  maxRadius = 350,
  bandHalfWidth = 54,
  isAirborne = false,
  isDashing = false,
} = {}) {
  const safeDur = Math.max(1, durationMs);
  if (elapsedMs < 0 || elapsedMs > safeDur) {
    return { hit: false, vaulted: false, currentRadius: 0 };
  }
  const progress = Math.max(0, Math.min(1, elapsedMs / safeDur));
  const currentRadius = progress * maxRadius;
  const inBand = Math.abs(dist - currentRadius) <= bandHalfWidth;
  if (!inBand) return { hit: false, vaulted: false, currentRadius };
  if (isAirborne) return { hit: false, vaulted: true, currentRadius };
  if (isDashing) return { hit: false, vaulted: false, currentRadius };
  return { hit: true, vaulted: false, currentRadius };
}

/**
 * Returns true when an Astral Bow arrow strikes a channeling BossCaster during `teleUntil`,
 * awarding a +1 Interrupt Crit bonus!
 */
export function isChannelInterruptCrit({ isArrow = false, teleUntil = 0, now = 0 } = {}) {
  return Boolean(isArrow && teleUntil > 0 && now < teleUntil);
}
