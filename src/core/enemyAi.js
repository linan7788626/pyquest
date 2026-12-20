// ============================================================
// Fair Tactical Enemy AI Helpers (Pass 6 / M26)
// Pure ESM module (zero Phaser / DOM dependencies; unit-tested in Node):
//   - Grid DDA Line-of-Sight check (solid dungeon walls block sight; ponds stay see-through)
//   - Aggro enter/exit hysteresis + short memory window (eliminates range-boundary jitter)
//   - Tactical ranged kiting/strafing, melee anti-clumping flank & wall-slide recovery
// ============================================================
import { T } from '../data/maps.js';

const defaultOpaque = (v) => v === T.DWALL;

/**
 * Supercover grid line-of-sight check between world coordinates (x0, y0) and (x1, y1).
 * Only opaque solid walls (T.DWALL by default) block vision; water and abyss pits stay see-through.
 */
export function hasGridLineOfSight(grid, x0, y0, x1, y1, isOpaque = defaultOpaque, tileSize = 128) {
  if (!Array.isArray(grid) || !grid.length || !grid[0]?.length) return true;
  const h = grid.length;
  const w = grid[0].length;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < tileSize * 0.5) return true;

  const steps = Math.max(1, Math.ceil(dist / (tileSize * 0.35)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tx = Math.floor((x0 + dx * t) / tileSize);
    const ty = Math.floor((y0 + dy * t) / tileSize);
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false;
    if (isOpaque(grid[ty][tx])) return false;
  }
  return true;
}

/**
 * Aggro state transition with enter/exit range hysteresis & short LOS memory.
 * - Enters chase only when dist < chaseRange AND hasLos
 * - Exits chase only when dist > chaseRange * exitMult OR (!hasLos && nowMs >= memoryUntilMs)
 */
export function stepAggroHysteresis({
  chasing = false,
  dist = 9999,
  chaseRange = 840,
  hasLos = true,
  nowMs = 0,
  memoryUntilMs = 0,
  exitMult = 1.28,
  memoryMs = 1100,
} = {}) {
  if (hasLos && dist < chaseRange) {
    return { chasing: true, memoryUntilMs: nowMs + memoryMs };
  }
  if (chasing) {
    if (dist <= chaseRange * exitMult && (hasLos || nowMs < memoryUntilMs)) {
      return {
        chasing: true,
        memoryUntilMs: hasLos ? nowMs + memoryMs : memoryUntilMs,
      };
    }
  }
  return { chasing: false, memoryUntilMs };
}

/**
 * Compute tactical chase velocity (vx, vy) with:
 * - Ranged Goblin kiting (backstep when too close, lateral orbit at sweet-spot range)
 * - Subtle melee flanking offset (±0.18 rad) so squads fan out instead of stacking
 * - Tangent obstacle slide when Arcade physics body is blocked on one axis
 */
export function computeTacticalMove({
  x,
  y,
  targetX,
  targetY,
  speed = 420,
  ranged = false,
  flankSign = 1,
  blockedX = false,
  blockedY = false,
} = {}) {
  const dx = targetX - x;
  const dy = targetY - y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return { vx: 0, vy: 0 };

  let angle = Math.atan2(dy, dx);
  const sign = flankSign >= 0 ? 1 : -1;

  if (ranged) {
    if (dist < 300) {
      // Backstep at an oblique angle so Goblins don't walk into point-blank sword arcs
      angle = angle + Math.PI + sign * 0.35;
    } else if (dist <= 540) {
      // Lateral strafe orbit at mid-range rock-throwing sweet spot
      angle = angle + sign * 0.78;
    }
  } else if (dist > 150 && dist < 620) {
    angle += sign * 0.16;
  }

  let vx = Math.cos(angle) * speed;
  let vy = Math.sin(angle) * speed;

  // Pillar / wall-corner tangent slide recovery
  if (blockedX && !blockedY) {
    const sy = Math.abs(dy) > 12 ? Math.sign(dy) : sign;
    vx = 0;
    vy = sy * speed * 0.92;
  } else if (blockedY && !blockedX) {
    const sx = Math.abs(dx) > 12 ? Math.sign(dx) : sign;
    vx = sx * speed * 0.92;
    vy = 0;
  }

  return { vx, vy };
}
