// Newest point first. Samples are measured in world distance, not frame count.
const TILE_SIZE = 128;

// Named parameters for BossSnake initial trail folding (Issue #15):
// - SEG_COUNT: 6 body segments (each drops every 2 HP lost from 12 HP).
// - SEG_GAP: 184px world spacing along trail (matches BossSnake runtime update).
// - TRAIL_HEAD_OFFSET_Y: -32px anchor offset from head origin (matches recordTrail).
// - TRAIL_STEP: 8px sampling step for smooth polyline interpolation.
// - TRAIL_LENGTH: SEG_GAP * (SEG_COUNT + 1) = 1288px (all 6 segments + 1-segment tail buffer).
// - WALL_MARGIN: 80px clearance from colliding wall tiles & map borders (> ~60px visual radius).
export const SNAKE_SEG_COUNT = 6;
export const SNAKE_SEG_GAP = 184;
export const SNAKE_TRAIL_HEAD_OFFSET_Y = -32;
export const SNAKE_TRAIL_STEP = 8;
export const SNAKE_TRAIL_LENGTH = SNAKE_SEG_GAP * (SNAKE_SEG_COUNT + 1);
export const SNAKE_WALL_MARGIN = 80;

export function pointAlongTrail(points, distance) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length >= distance && length > 0) {
      const t = distance / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    distance -= length;
  }
  return points.at(-1);
}

export function recordTrail(points, point, maxDistance) {
  if (!points.length || Math.hypot(points[0].x - point.x, points[0].y - point.y) >= 1) points.unshift(point);
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    distance += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (distance > maxDistance) { points.length = i + 1; break; }
  }
}

/**
 * Returns true if a box of half-size `margin` centered at (x, y)
 * stays inside world bounds and does not overlap any colliding map tile.
 */
export function isTrailPointSafe(def, x, y, margin = SNAKE_WALL_MARGIN) {
  if (!def || !def.grid) return true;
  const maxW = def.w * TILE_SIZE;
  const maxH = def.h * TILE_SIZE;
  if (x < margin || x > maxW - margin || y < margin || y > maxH - margin) return false;
  const minTx = Math.max(0, Math.floor((x - margin) / TILE_SIZE));
  const maxTx = Math.min(def.w - 1, Math.floor((x + margin) / TILE_SIZE));
  const minTy = Math.max(0, Math.floor((y - margin) / TILE_SIZE));
  const maxTy = Math.min(def.h - 1, Math.floor((y + margin) / TILE_SIZE));
  const colliding = def.colliding || [];
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (colliding.includes(def.grid[ty]?.[tx])) return false;
    }
  }
  return true;
}

/**
 * Build a wall-safe, non-overlapping initial trail folded inside the boss chamber.
 * Walks horizontally first so the snake coils inside its upper chamber without
 * crossing the southern interior wall, doorway, boss rune, or exit portal.
 */
export function buildInitialSnakeTrail(def, headX, headY, {
  length = SNAKE_TRAIL_LENGTH,
  step = SNAKE_TRAIL_STEP,
  segGap = SNAKE_SEG_GAP,
  margin = SNAKE_WALL_MARGIN,
  headOffsetY = SNAKE_TRAIL_HEAD_OFFSET_Y,
} = {}) {
  let tx = headX;
  let ty = headY + headOffsetY;
  const trail = [{ x: tx, y: ty }];
  let dirX = -1;
  let remaining = length;

  const freeSpace = (vx, vy, maxDist) => {
    let d = 0;
    while (d + step <= maxDist && isTrailPointSafe(def, tx + vx * (d + step), ty + vy * (d + step), margin)) {
      d += step;
    }
    return d;
  };

  while (remaining > 0) {
    const nx = tx + dirX * step;
    if (isTrailPointSafe(def, nx, ty, margin)) {
      tx = nx;
      trail.push({ x: tx, y: ty });
      remaining -= step;
      continue;
    }
    // Hit a horizontal wall: fold vertically toward the side with more clearance, then reverse X.
    const upRoom = freeSpace(0, -1, segGap);
    const downRoom = freeSpace(0, 1, segGap);
    const dirY = downRoom >= upRoom ? 1 : -1;
    const shift = Math.min(remaining, Math.max(upRoom, downRoom));
    if (shift >= step) {
      let moved = 0;
      while (moved + step <= shift) {
        ty += dirY * step;
        trail.push({ x: tx, y: ty });
        moved += step;
        remaining -= step;
      }
      dirX = -dirX;
      continue;
    }
    // Tight corridor fallback: reverse direction if clear, otherwise stop cleanly inside safe space.
    dirX = -dirX;
    if (!isTrailPointSafe(def, tx + dirX * step, ty, margin)) break;
  }
  return trail;
}
