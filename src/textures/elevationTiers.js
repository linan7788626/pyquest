// ============================================================
// 2.5D Multi-Tier Elevation Engine (Option A Diorama — Step 5)
// Pure Node-testable height-map & cliff/stair builder + Canvas renderer.
// Gives Nova Village and outdoor fields genuine 2–3 tier topography:
//   - Per-tile heightGrid (0 = lowland/pond, 1 = terrace, 2 = high ridge)
//   - Auto-built 92px 3/4 south-facing cliff walls + beveled top grass lips
//   - Unified upper-left -> lower-right (-14°) cast shadows + dark base AO
//   - Carved Stone Stairs bridging tiers + 1-way jumpable south ledges
// ============================================================
import { T } from '../data/maps.js';

const TILE = 128;
const CLIFF_H = 92; // 3/4 south-facing tier height (~0.72:1 ratio per docs/art-direction.md)
const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;

/**
 * Deterministically construct a 2.5D heightGrid (0..2) and carved stair tiles
 * for any outdoor map, keeping ponds, spawns, portals, and paths traversable.
 */
export function buildOutdoorElevation(def) {
  if (!def?.grid || def.ambient) return null;
  const { w, h, grid } = def;
  const heightGrid = Array.from({ length: h }, () => Array(w).fill(0));
  const stairSet = new Set();
  const ledgeSet = new Set();

  const isWalkableNonWater = (tx, ty) => {
    const c = grid[ty]?.[tx];
    return c !== undefined && !isWater(c);
  };

  if (def.key === 'Village') {
    // Tier 1a: Northern Sanctum & Ancient Gate Terrace (rows 0..4; south cliff along row 4)
    for (let y = 0; y <= 4; y++) {
      for (let x = 0; x < w; x++) {
        if (isWalkableNonWater(x, y)) heightGrid[y][x] = 1;
      }
    }
    // Grand central avenue stairs (x=12..13) + guard patrol stairs (x=9..10) + west/east stairs
    for (const sx of [8, 9, 10, 12, 13, 26, 27]) {
      stairSet.add(`${sx},4`);
      stairSet.add(`${sx},5`);
    }
    // 1-way Link's Awakening jumpable cliff ledges overlooking open north meadow (clear of rune v1 at x=17)
    for (const lx of [19, 20, 21, 22]) {
      ledgeSet.add(`${lx},4`);
    }

    // Tier 2: Northeast High Astral Overlook Ridge (rows 0..2, x=23..31)
    for (let y = 0; y <= 2; y++) {
      for (let x = 23; x <= 31; x++) {
        if (isWalkableNonWater(x, y) && grid[y][x] !== T.PATH) heightGrid[y][x] = 2;
      }
    }
    stairSet.add('26,2');
    stairSet.add('27,2');

    // Tier 1b: Sunlit Cottage & Market Terrace (rows 11..15, x=16..30 — visible immediately on frame 1!)
    // Frames Blue Shop (19.5, 14.6), Rune v4 (24, 12.5), Flowers/Fence (row 15), and Orange Smithy (27.5, 14.4)
    for (let y = 11; y <= 15; y++) {
      for (let x = 16; x <= 30; x++) {
        if (isWalkableNonWater(x, y) && grid[y][x] !== T.PATH) heightGrid[y][x] = 1;
      }
    }
    // Carved stone steps right below Blue Shop door (18..19), center terrace (23..24), and Smithy door (27..28)
    for (const sx of [18, 19, 23, 24, 27, 28]) {
      stairSet.add(`${sx},15`);
      stairSet.add(`${sx},16`);
    }
    // 1-way jumpable south ledges facing the sunny central avenue
    ledgeSet.add('20,15');
    ledgeSet.add('21,15');
  } else {
    // Outdoor fields (Ch. 2–11): Northern Lair Approach Terrace (Tier 1) + optional NE Highland Ridge (Tier 2)
    const cx = Math.floor(w / 2) - 1;
    const northCut = Math.min(5, Math.floor(h * 0.24));
    for (let y = 0; y <= northCut; y++) {
      for (let x = 0; x < w; x++) {
        if (!isWalkableNonWater(x, y)) continue;
        let nearWater = false;
        for (let dy = -1; dy <= 1 && !nearWater; dy++) {
          for (let dx = -1; dx <= 1 && !nearWater; dx++) {
            if (isWater(grid[y + dy]?.[x + dx])) nearWater = true;
          }
        }
        if (!nearWater) heightGrid[y][x] = 1;
      }
    }
    // Carve stairs wherever PATH crosses the northern bluff + flanking paths
    for (let x = 2; x < w - 2; x++) {
      if (grid[northCut]?.[x] === T.PATH || grid[northCut + 1]?.[x] === T.PATH || x === cx || x === cx + 1) {
        stairSet.add(`${x},${northCut}`);
        stairSet.add(`${x},${northCut + 1}`);
      }
    }
    // Add clean jumpable south ledges overlooking the central field
    for (let x = Math.max(3, cx - 5); x <= Math.min(w - 4, cx - 3); x++) {
      if (heightGrid[northCut][x] === 1 && !stairSet.has(`${x},${northCut}`) && isWalkableNonWater(x, northCut + 1)) {
        ledgeSet.add(`${x},${northCut}`);
      }
    }
    // Mid-field scenic overlook knoll on large outdoor maps (so 2+ height tiers read in mid-map exploration!)
    if (w >= 30 && h >= 22) {
      const ky0 = Math.floor(h * 0.56);
      const ky1 = Math.min(h - 4, ky0 + 2);
      const kx0 = Math.min(w - 9, cx + 4);
      const kx1 = Math.min(w - 3, kx0 + 5);
      let okPatch = true;
      for (let y = ky0 - 1; y <= ky1 + 1 && okPatch; y++) {
        for (let x = kx0 - 1; x <= kx1 + 1 && okPatch; x++) {
          if (isWater(grid[y]?.[x])) okPatch = false;
        }
      }
      if (okPatch) {
        for (let y = ky0; y <= ky1; y++) {
          for (let x = kx0; x <= kx1; x++) {
            if (isWalkableNonWater(x, y) && grid[y][x] !== T.PATH) heightGrid[y][x] = 1;
          }
        }
        const stairX = Math.floor((kx0 + kx1) / 2);
        stairSet.add(`${stairX},${ky1}`);
        stairSet.add(`${stairX + 1},${ky1}`);
      }
    }
    // Second Tier (Tier 2) corner overlook on taller/Alpine/Highland fields (clear of water & paths)
    if (w >= 30 && h >= 22) {
      for (let y = 1; y <= 3; y++) {
        for (let x = w - 8; x <= w - 3; x++) {
          if (heightGrid[y][x] === 1 && grid[y][x] !== T.PATH) heightGrid[y][x] = 2;
        }
      }
      stairSet.add(`${w - 6},3`);
      stairSet.add(`${w - 5},3`);
    }
  }

  // Ensure every spawn, rune, chest, heart piece, portal, and NPC has a walkable stair if on a cliff edge
  const protectedTiles = [
    ...Object.values(def.spawns || {}).map((s) => [Math.floor(s.x / TILE), Math.floor(s.y / TILE)]),
    ...(def.props || [])
      .filter((p) => ['rune', 'npc', 'chest', 'heart_piece', 'doorlink', 'door', 'well', 'training_dummy'].includes(p.type))
      .map((p) => [Math.floor(p.x / TILE), Math.floor(p.y / TILE)]),
  ];
  for (const [tx, ty] of protectedTiles) {
    if (ty > 0 && ty < h - 1 && heightGrid[ty]?.[tx] > heightGrid[ty + 1]?.[tx]) {
      stairSet.add(`${tx},${ty}`);
      stairSet.add(`${tx},${ty + 1}`);
      ledgeSet.delete(`${tx},${ty}`);
    }
    if (ty > 0 && ty < h && heightGrid[ty - 1]?.[tx] > heightGrid[ty]?.[tx]) {
      stairSet.add(`${tx},${ty - 1}`);
      ledgeSet.delete(`${tx},${ty - 1}`);
    }
  }

  return computeTierTopology(def, heightGrid, stairSet, ledgeSet);
}

/** Pure topology summary of south cliff edges, east/west drops, stairs, and ledges */
export function computeTierTopology(def, heightGrid, stairSet, ledgeSet) {
  const { w, h } = def;
  const southEdges = [];
  const eastDropEdges = [];
  const westDropEdges = [];
  const stairs = [];
  const ledges = [];
  const cliffEdgeTileSet = new Set();
  let maxTier = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const cur = heightGrid[y][x];
      if (cur > maxTier) maxTier = cur;
      const key = `${x},${y}`;
      if (cur > 0 && y + 1 < h && heightGrid[y + 1][x] < cur) {
        cliffEdgeTileSet.add(key);
        if (stairSet.has(key)) {
          stairs.push({ tx: x, ty: y, fromTier: cur, toTier: heightGrid[y + 1][x] });
        } else {
          const jumpable = ledgeSet.has(key);
          southEdges.push({
            tx: x,
            ty: y,
            tier: cur,
            jumpable,
            leftCorner: x === 0 || heightGrid[y][x - 1] < cur,
            rightCorner: x === w - 1 || heightGrid[y][x + 1] < cur,
          });
          if (jumpable) ledges.push({ tx: x, ty: y, x: x * TILE + 64, y: (y + 1) * TILE - 18, w: TILE });
        }
      }
      if (cur > 0 && x + 1 < w && heightGrid[y][x + 1] < cur && !stairSet.has(key)) {
        eastDropEdges.push({ tx: x, ty: y, tier: cur });
      }
      if (cur > 0 && x > 0 && heightGrid[y][x - 1] < cur && !stairSet.has(key)) {
        westDropEdges.push({ tx: x, ty: y, tier: cur });
      }
    }
  }

  return {
    heightGrid,
    maxTier,
    southEdges,
    eastDropEdges,
    westDropEdges,
    stairs,
    ledges,
    cliffEdgeTileSet,
  };
}

/**
 * Build slim physics collider rectangles along solid south cliff drops
 * (blocking walking straight up non-stair cliff walls while keeping stairs & 1-way jump ledges smooth).
 */
export function buildTierColliderRects(tierData) {
  if (!tierData) return [];
  const rects = [];
  for (const e of tierData.southEdges) {
    if (e.jumpable) continue;
    rects.push({
      x: e.tx * TILE + TILE / 2,
      y: (e.ty + 1) * TILE - 18,
      w: TILE - 8,
      h: 34,
    });
  }
  return rects;
}

/**
 * Mount static cliff barriers and 1-way jumpable south ledges onto a WorldScene.
 * Safe in headless Node stubs (no-ops cleanly if scene.solids or scene.add.rectangle is missing).
 */
export function mountOutdoorElevation(scene, def) {
  if (!scene || !def || def.ambient) return null;
  const elevation = def.elevation || buildOutdoorElevation(def);
  def.elevation = elevation;
  if (!elevation || elevation.maxTier <= 0) return elevation;
  if (!scene.solids || typeof scene.add?.rectangle !== 'function') return elevation;

  for (const r of buildTierColliderRects(elevation)) {
    const barrier = scene.add.rectangle(r.x, r.y, r.w, r.h).setVisible(false);
    scene.solids.add(barrier);
  }
  if (!scene.cliffLedges) scene.cliffLedges = [];
  for (const ld of elevation.ledges) {
    const hitbox = scene.add.rectangle(ld.x, ld.y, TILE - 10, 36).setVisible(false);
    scene.solids.add(hitbox);
    scene.cliffLedges.push({
      id: `tier_ledge_${ld.tx}_${ld.ty}`,
      x: ld.x,
      y: ld.y,
      w: TILE,
      hitbox,
    });
  }
  return elevation;
}

/**
 * Render 2.5D south-facing cliff walls, unified upper-left->lower-right (-14°) cast shadows,
 * dark base AO strips, and seamless carved stone stairs onto the ground canvas.
 * Zero geometric ruler lines or flat tint rectangles — relies on hand-painted cliff art + soft shadows.
 */
export function drawHeightTierCliffsAndShadows(ctx, def, tierData, assets = {}) {
  if (!ctx || !tierData || tierData.maxTier <= 0) return;
  const cliffFace = assets.cliffFace || null;
  const cliffCorner = assets.cliffCorner || null;
  const cliffLedge = assets.cliffLedge || null;
  const cliffStairs = assets.cliffStairs || null;
  const stairKeys = new Set(tierData.stairs.map((s) => `${s.tx},${s.ty}`));

  // 1. Unified upper-left -> lower-right (-14°) soft cast shadows onto the lower tier
  ctx.save();
  for (const e of tierData.eastDropEdges) {
    const x0 = (e.tx + 1) * TILE;
    const y0 = e.ty * TILE;
    const grad = ctx.createLinearGradient(x0, y0, x0 + 26, y0 + 8);
    grad.addColorStop(0, 'rgba(18, 28, 34, 0.20)');
    grad.addColorStop(0.55, 'rgba(18, 28, 34, 0.08)');
    grad.addColorStop(1, 'rgba(18, 28, 34, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, y0 + 12, 26, TILE - 12);
  }
  for (const e of tierData.southEdges) {
    const x0 = e.tx * TILE;
    const baseY = (e.ty + 1) * TILE + 6;
    const shGrad = ctx.createLinearGradient(x0, baseY, x0 + 12, baseY + 38);
    shGrad.addColorStop(0, 'rgba(16, 22, 32, 0.34)');
    shGrad.addColorStop(0.45, 'rgba(16, 22, 32, 0.14)');
    shGrad.addColorStop(1, 'rgba(16, 22, 32, 0)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(x0 - 2, baseY, TILE + 10, 40);
  }
  ctx.restore();

  // 2. Crisp 3/4 South-Facing Cliff Walls (92px tall) + soft dark AO base strip
  for (const e of tierData.southEdges) {
    const x0 = e.tx * TILE;
    const topY = (e.ty + 1) * TILE - CLIFF_H + 8;

    ctx.save();
    if (e.leftCorner && cliffCorner) {
      ctx.drawImage(cliffCorner, x0 - 4, topY, TILE + 8, CLIFF_H + 8);
    } else if (e.rightCorner && cliffCorner) {
      ctx.translate(x0 + TILE + 4, topY);
      ctx.scale(-1, 1);
      ctx.drawImage(cliffCorner, 0, 0, TILE + 8, CLIFF_H + 8);
    } else if (e.jumpable && cliffLedge) {
      // Paint standard cliffFace underneath so jumpable ledges match rock-wall height 1:1
      if (cliffFace) ctx.drawImage(cliffFace, x0 - 2, topY, TILE + 4, CLIFF_H + 8);
      ctx.drawImage(cliffLedge, x0 - 2, topY + 2, TILE + 4, CLIFF_H * 0.72);
    } else if (cliffFace) {
      ctx.drawImage(cliffFace, x0 - 2, topY, TILE + 4, CLIFF_H + 8);
    } else {
      const wallGrad = ctx.createLinearGradient(x0, topY, x0, topY + CLIFF_H);
      wallGrad.addColorStop(0, '#9c7c57');
      wallGrad.addColorStop(0.55, '#7e5f3f');
      wallGrad.addColorStop(1, '#58402b');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(x0, topY + 12, TILE, CLIFF_H - 12);
    }
    ctx.restore();

    // Soft dark ambient-occlusion base strip grounding the cliff into the lower meadow
    const aoY = topY + CLIFF_H - 2;
    const aoGrad = ctx.createLinearGradient(x0, aoY - 6, x0, aoY + 12);
    aoGrad.addColorStop(0, 'rgba(20, 14, 24, 0)');
    aoGrad.addColorStop(0.48, 'rgba(20, 14, 24, 0.34)');
    aoGrad.addColorStop(1, 'rgba(20, 14, 24, 0)');
    ctx.fillStyle = aoGrad;
    ctx.fillRect(x0, aoY - 6, TILE, 18);
  }

  // 3. Seamless Carved Stone Stairs bridging height tiers (zero gaps between adjacent steps!)
  for (const st of tierData.stairs) {
    const x0 = st.tx * TILE;
    const topY = (st.ty + 1) * TILE - CLIFF_H + 4;
    const hasLeftStair = stairKeys.has(`${st.tx - 1},${st.ty}`);
    const hasRightStair = stairKeys.has(`${st.tx + 1},${st.ty}`);
    const padL = hasLeftStair ? -3 : 2;
    const padR = hasRightStair ? -3 : 2;
    if (cliffStairs) {
      ctx.drawImage(cliffStairs, x0 + padL, topY, TILE - padL - padR, CLIFF_H + 16);
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(22, 18, 28, 0.28)';
      ctx.fillRect(x0 + 8, topY + 4, TILE - 16, CLIFF_H + 8);
      for (let step = 0; step < 4; step++) {
        const sy = topY + step * 22;
        ctx.fillStyle = step % 2 === 0 ? '#d9cbb0' : '#cfc0a3';
        ctx.fillRect(x0 + 12, sy, TILE - 24, 17);
        ctx.fillStyle = 'rgba(255, 250, 232, 0.55)';
        ctx.fillRect(x0 + 12, sy, TILE - 24, 3);
        ctx.fillStyle = 'rgba(68, 52, 38, 0.45)';
        ctx.fillRect(x0 + 12, sy + 17, TILE - 24, 5);
      }
      ctx.restore();
    }
  }
}
