// ============================================================
// Pass 25 (M45): Classic Link's Awakening 1-Way Jumpable South Cliff Ledges
// Pure ESM core module (zero Phaser / DOM imports; 100% Node unit-tested).
// ============================================================

export const LEDGE_PUSH_HOLD_MS = 135;
export const LEDGE_HOP_DURATION_MS = 380;

/**
 * Evaluate whether the hero is pushing South against the northern plateau rim
 * of a 1-way jumpable south cliff ledge.
 * - Pushing South from North (heroY in [ledge.y - 96, ledge.y - 10]) accumulates holdMs
 *   and triggers a deterministic parabolic hop down once holdMs >= LEDGE_PUSH_HOLD_MS.
 * - Approaching from South (heroY > ledge.y) NEVER triggers (blocked by ledge collider).
 */
export function evaluateSouthLedgeHop({
  heroX = 0,
  heroY = 0,
  moveY = 0,
  ledges = [],
  prevHoldMs = 0,
  dtMs = 16,
} = {}) {
  if (!Array.isArray(ledges) || !ledges.length || moveY <= 0.35) {
    return { triggered: false, holdMs: 0, ledge: null, hop: null };
  }
  let matched = null;
  for (let i = 0; i < ledges.length; i++) {
    const l = ledges[i];
    if (!l) continue;
    const halfW = (l.w || 256) * 0.38;
    if (
      Math.abs(heroX - l.x) <= halfW &&
      heroY >= l.y - 96 &&
      heroY <= l.y - 10
    ) {
      matched = l;
      break;
    }
  }
  if (!matched) {
    return { triggered: false, holdMs: 0, ledge: null, hop: null };
  }
  const nextHold = Math.max(0, Number(prevHoldMs) || 0) + Math.min(60, Math.max(0, Number(dtMs) || 16));
  if (nextHold < LEDGE_PUSH_HOLD_MS) {
    return { triggered: false, holdMs: nextHold, ledge: matched, hop: null };
  }
  return {
    triggered: true,
    holdMs: 0,
    ledge: matched,
    hop: {
      ledge: matched,
      startX: heroX,
      startY: heroY,
      targetX: heroX,
      targetY: matched.y + 84,
      elapsedMs: 0,
      durationMs: LEDGE_HOP_DURATION_MS,
    },
  };
}

/** Advance an active 1-way south ledge hop along a smooth parabolic arc */
export function stepLedgeHop(hop, dtMs = 16) {
  if (!hop) return { x: 0, y: 0, liftPx: 0, shadowScale: 1, progress: 1, done: true };
  hop.elapsedMs = (hop.elapsedMs || 0) + Math.min(50, Math.max(0, Number(dtMs) || 16));
  const dur = Math.max(1, hop.durationMs || LEDGE_HOP_DURATION_MS);
  const progress = Math.max(0, Math.min(1, hop.elapsedMs / dur));
  const ease = progress < 0.5
    ? 2 * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 2) / 2;
  const x = hop.startX + (hop.targetX - hop.startX) * ease;
  const y = hop.startY + (hop.targetY - hop.startY) * ease;
  const arc = Math.sin(Math.PI * progress);
  return {
    x,
    y,
    liftPx: arc * 52,
    shadowScale: Math.max(0.66, 1 - arc * 0.28),
    progress,
    done: progress >= 1,
  };
}
