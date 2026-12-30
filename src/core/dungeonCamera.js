// ============================================================
// Zelda Link's Awakening Room-Locked Dungeon Camera (Pure Core)
// Computes active chamber geometry, smooth doorway-transition bounds,
// and 4 non-overlapping architectural veil rects outside the active
// chamber for 32x26 multi-room Zelda dungeons. Zero Phaser/DOM imports.
// ============================================================

export const DUNGEON_TILE_PX = 128;
export const DUNGEON_ROOM_PAN_MS = 280;
export const DUNGEON_ROOM_HYSTERESIS_PX = 22;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function easeOutCubic(t) {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

/**
 * Return the 5 architectural chambers for a hand-built multi-room dungeon
 * (`def.multiRoom === true`, 32x26 tiles from src/data/dungeons.js).
 * Each chamber includes its enclosing masonry perimeter walls so the
 * viewport frames the chamber cleanly and veils all neighboring rooms.
 */
export function getDungeonChambers(def) {
  if (!def?.multiRoom || !def.w || !def.h) return null;
  const T = DUNGEON_TILE_PX;
  const w = def.w;
  const h = def.h;
  const bossWallY = Math.min(h - 4, 9);
  const entryWallY = Math.min(h - 2, 19);
  const westDivX = Math.min(w - 6, 10);
  const eastDivX = Math.min(w - 3, 21);

  return {
    dividers: {
      bossCutY: (bossWallY + 0.5) * T,
      entryCutY: (entryWallY + 0.5) * T,
      westCutX: (westDivX + 0.5) * T,
      eastCutX: (eastDivX + 0.5) * T,
    },
    rooms: {
      boss: {
        id: 'boss',
        x: 0,
        y: 0,
        w: w * T,
        h: (bossWallY + 1) * T,
      },
      west: {
        id: 'west',
        x: 0,
        y: bossWallY * T,
        w: (westDivX + 1) * T,
        h: (entryWallY - bossWallY + 1) * T,
      },
      center: {
        id: 'center',
        x: westDivX * T,
        y: bossWallY * T,
        w: (eastDivX - westDivX + 1) * T,
        h: (entryWallY - bossWallY + 1) * T,
      },
      east: {
        id: 'east',
        x: eastDivX * T,
        y: bossWallY * T,
        w: (w - eastDivX) * T,
        h: (entryWallY - bossWallY + 1) * T,
      },
      entry: {
        id: 'entry',
        x: 0,
        y: entryWallY * T,
        w: w * T,
        h: (h - entryWallY) * T,
      },
    },
  };
}

/**
 * Determine which chamber owns `(playerX, playerY)` in a multi-room dungeon,
 * applying doorway hysteresis around `prevChamberId` so hovering on a threshold
 * never flickers between adjacent chambers.
 */
export function resolveDungeonChamber(
  playerX,
  playerY,
  def,
  prevChamberId = null,
  hysteresisPx = DUNGEON_ROOM_HYSTERESIS_PX,
) {
  const layout = getDungeonChambers(def);
  if (!layout) return null;
  const { dividers, rooms } = layout;
  const { bossCutY, entryCutY, westCutX, eastCutX } = dividers;
  const h = Math.max(0, Number(hysteresisPx) || 0);

  if (prevChamberId && rooms[prevChamberId]) {
    if (prevChamberId === 'boss' && playerY < bossCutY + h) return rooms.boss;
    if (prevChamberId === 'entry' && playerY >= entryCutY - h) return rooms.entry;
    if (playerY >= bossCutY - h && playerY < entryCutY + h) {
      if (prevChamberId === 'west' && playerX < westCutX + h) return rooms.west;
      if (prevChamberId === 'east' && playerX >= eastCutX - h) return rooms.east;
      if (prevChamberId === 'center' && playerX >= westCutX - h && playerX < eastCutX + h) return rooms.center;
    }
  }

  if (playerY < bossCutY) return rooms.boss;
  if (playerY >= entryCutY) return rooms.entry;
  if (playerX < westCutX) return rooms.west;
  if (playerX >= eastCutX) return rooms.east;
  return rooms.center;
}

/**
 * Compute Phaser camera bounds rect locking the viewport cleanly inside `chamber`.
 * If the viewport is wider or taller than the chamber, pads symmetrically so
 * Phaser centers the room and the chamber veil frames the exterior cleanly.
 */
export function computeRoomCameraBounds(chamber, viewW, viewH) {
  if (!chamber) return null;
  const vw = Math.max(1, Number(viewW) || 1280);
  const vh = Math.max(1, Number(viewH) || 800);
  const x = chamber.w >= vw
    ? chamber.x
    : Math.round(chamber.x + (chamber.w - vw) * 0.5);
  const w = chamber.w >= vw ? chamber.w : Math.ceil(vw);
  const y = chamber.h >= vh
    ? chamber.y
    : Math.round(chamber.y + (chamber.h - vh) * 0.5);
  const h = chamber.h >= vh ? chamber.h : Math.ceil(vh);
  return { x, y, w, h };
}

/** Interpolate two `{ x, y, w, h }` rectangles cleanly via left/top/right/bottom edges. */
export function lerpRect(a, b, t) {
  const k = clamp01(t);
  const x = a.x + (b.x - a.x) * k;
  const y = a.y + (b.y - a.y) * k;
  const r = (a.x + a.w) + ((b.x + b.w) - (a.x + a.w)) * k;
  const bot = (a.y + a.h) + ((b.y + b.h) - (a.y + a.h)) * k;
  return {
    x,
    y,
    w: Math.max(0, r - x),
    h: Math.max(0, bot - y),
  };
}

/**
 * Compute 4 non-overlapping exterior veil rectangles covering everything outside
 * `[chamber.x, chamber.x + chamber.w] x [chamber.y, chamber.y + chamber.h]`,
 * padded by `pad` px beyond the map border so ultrawide/tall viewports never expose gaps.
 */
export function computeChamberVeilRects(chamber, worldW, worldH, pad = 1024) {
  if (!chamber) return null;
  const p = Math.max(0, Number(pad) || 0);
  const fullW = worldW + p * 2;
  const cx = chamber.x;
  const cy = chamber.y;
  const cw = Math.max(0, chamber.w);
  const ch = Math.max(0, chamber.h);
  const cr = cx + cw;
  const cb = cy + ch;

  return {
    top: {
      x: -p,
      y: -p,
      w: fullW,
      h: Math.max(0, cy + p),
    },
    bottom: {
      x: -p,
      y: cb,
      w: fullW,
      h: Math.max(0, worldH + p - cb),
    },
    left: {
      x: -p,
      y: cy,
      w: Math.max(0, cx + p),
      h: ch,
    },
    right: {
      x: cr,
      y: cy,
      w: Math.max(0, worldW + p - cr),
      h: ch,
    },
  };
}
