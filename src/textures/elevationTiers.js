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
 * Group contiguous horizontal southEdges into seamless cliff runs `[txStart .. txEnd]`
 * so internal tile boundaries can be cross-faded with zero vertical ink seams and capped
 * cleanly on BOTH left and right endpoints (including stair junctions).
 */
export function groupCliffRuns(southEdges = []) {
  const byRow = new Map();
  for (const e of southEdges) {
    const k = `${e.ty}:${e.tier}`;
    if (!byRow.has(k)) byRow.set(k, []);
    byRow.get(k).push(e);
  }
  const runs = [];
  for (const list of byRow.values()) {
    list.sort((a, b) => a.tx - b.tx);
    let cur = [list[0]];
    for (let i = 1; i < list.length; i++) {
      if (list[i].tx === list[i - 1].tx + 1) {
        cur.push(list[i]);
      } else {
        runs.push(cur);
        cur = [list[i]];
      }
    }
    runs.push(cur);
  }
  return runs;
}

/**
 * Render 2.5D south-facing cliff walls as continuous seamless horizontal runs:
 *   - Crops internal dark vertical ink borders of sf_cliff_face so interior joints vanish
 *   - Feathers the top grassy lip softly into the upper meadow (zero horizontal black cut line!)
 *   - Caps BOTH left and right run endpoints cleanly with rounded earthen cheek corners
 *   - Bridges tiers with seamless zero-gap carved stone stairs & unified SE cast shadows
 */
export function drawHeightTierCliffsAndShadows(ctx, def, tierData, assets = {}) {
  if (!ctx || !tierData || tierData.maxTier <= 0) return;
  const cliffFace = assets.cliffFace || null;
  const cliffCorner = assets.cliffCorner || null;
  const cliffLedge = assets.cliffLedge || null;
  const cliffStairs = assets.cliffStairs || null;
  const stairKeys = new Set(tierData.stairs.map((s) => `${s.tx},${s.ty}`));
  const runs = groupCliffRuns(tierData.southEdges);

  // 1. Unified upper-left -> lower-right (-14°) cool sky-bounce cast shadows onto the lower tier
  ctx.save();
  for (const e of tierData.eastDropEdges) {
    const x0 = (e.tx + 1) * TILE;
    const y0 = e.ty * TILE;
    const grad = ctx.createLinearGradient(x0, y0, x0 + 36, y0 + 12);
    grad.addColorStop(0, 'rgba(18, 28, 52, 0.28)');
    grad.addColorStop(0.55, 'rgba(18, 28, 52, 0.12)');
    grad.addColorStop(1, 'rgba(18, 28, 52, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, y0 + 10, 36, TILE - 10);
  }
  for (const run of runs) {
    const xStart = run[0].tx * TILE;
    const runW = run.length * TILE;
    const baseY = (run[0].ty + 1) * TILE + 4;
    const shGrad = ctx.createLinearGradient(xStart, baseY, xStart + 14, baseY + 54);
    shGrad.addColorStop(0, 'rgba(16, 24, 48, 0.44)');
    shGrad.addColorStop(0.42, 'rgba(16, 24, 48, 0.20)');
    shGrad.addColorStop(1, 'rgba(16, 24, 48, 0)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(xStart + 4, baseY, runW + 8, 56);
  }
  ctx.restore();

  // 2. Seamless Continuous 3/4 South-Facing Cliff Runs (offscreen strip with feathered top grass lip & rounded end caps)
  const canOffscreen = typeof document !== 'undefined';
  const stripH = CLIFF_H + 16;

  for (const run of runs) {
    const first = run[0];
    const last = run[run.length - 1];
    const xStart = first.tx * TILE;
    const topY = (first.ty + 1) * TILE - CLIFF_H + 6;
    const runW = run.length * TILE;
    const hasLeftStair = stairKeys.has(`${first.tx - 1},${first.ty}`);
    const hasRightStair = stairKeys.has(`${last.tx + 1},${last.ty}`);

    const drawRunInto = (g, ox, oy) => {
      const sw = cliffFace?.width || 268;
      const sh = cliffFace?.height || 173;
      // Crop 10px off outer dark vertical borders of sf_cliff_face when tiling seamlessly
      const cropX = Math.round(sw * 0.04);
      const cropW = sw - cropX * 2;
      const topCropY = Math.round(sh * 0.06);
      const cropH = sh - topCropY;

      for (let i = 0; i < run.length; i++) {
        const e = run[i];
        const lx = ox + i * TILE;
        const isRunLeft = i === 0;
        const isRunRight = i === run.length - 1;

        if (isRunLeft && !hasLeftStair && cliffCorner) {
          g.drawImage(cliffCorner, 0, Math.round(cliffCorner.height * 0.06), cliffCorner.width, cliffCorner.height * 0.94, lx - 4, oy, TILE + 12, CLIFF_H + 10);
        } else if (isRunRight && !hasRightStair && cliffCorner) {
          g.save();
          g.translate(lx + TILE + 4, oy);
          g.scale(-1, 1);
          g.drawImage(cliffCorner, 0, Math.round(cliffCorner.height * 0.06), cliffCorner.width, cliffCorner.height * 0.94, 0, 0, TILE + 12, CLIFF_H + 10);
          g.restore();
        } else if (cliffFace) {
          // Slight 6px horizontal overlap with internal cropped edges eliminates vertical tile seams completely
          g.drawImage(cliffFace, cropX, topCropY, cropW, cropH, lx - 4, oy, TILE + 8, CLIFF_H + 10);
          if (e.jumpable && cliffLedge) {
            const lw = cliffLedge.width;
            const lh = cliffLedge.height;
            g.drawImage(cliffLedge, Math.round(lw * 0.04), Math.round(lh * 0.08), Math.round(lw * 0.92), Math.round(lh * 0.72), lx - 2, oy + 2, TILE + 4, Math.round(CLIFF_H * 0.62));
          }
        } else {
          const wallGrad = g.createLinearGradient(lx, oy, lx, oy + CLIFF_H);
          wallGrad.addColorStop(0, '#9c7c57');
          wallGrad.addColorStop(0.55, '#7e5f3f');
          wallGrad.addColorStop(1, '#58402b');
          g.fillStyle = wallGrad;
          g.fillRect(lx, oy + 12, TILE, CLIFF_H - 12);
        }
      }
    };

    if (canOffscreen) {
      const pad = 12;
      const strip = document.createElement('canvas');
      strip.width = runW + pad * 2;
      strip.height = stripH;
      const sg = strip.getContext('2d');
      sg.imageSmoothingEnabled = true;
      sg.imageSmoothingQuality = 'high';
      drawRunInto(sg, pad, 0);

      // Feather ONLY the top 20px grassy crest softly into transparency so upper meadow joins seamlessly!
      sg.save();
      sg.globalCompositeOperation = 'destination-in';
      const fadeTop = sg.createLinearGradient(0, 0, 0, stripH);
      fadeTop.addColorStop(0, 'rgba(0,0,0,0)');
      fadeTop.addColorStop(0.18, 'rgba(0,0,0,1)');
      fadeTop.addColorStop(1, 'rgba(0,0,0,1)');
      sg.fillStyle = fadeTop;
      sg.fillRect(0, 0, strip.width, stripH);
      sg.restore();

      // Softly round off any exposed right/left outer cheek edge so endpoints never read as a hard cropped line
      if (!hasLeftStair || !hasRightStair) {
        sg.save();
        sg.globalCompositeOperation = 'destination-in';
        const fadeH = sg.createLinearGradient(0, 0, strip.width, 0);
        fadeH.addColorStop(0, hasLeftStair ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
        fadeH.addColorStop(Math.min(0.12, 18 / strip.width), 'rgba(0,0,0,1)');
        fadeH.addColorStop(Math.max(0.88, 1 - 18 / strip.width), 'rgba(0,0,0,1)');
        fadeH.addColorStop(1, hasRightStair ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
        sg.fillStyle = fadeH;
        sg.fillRect(0, 0, strip.width, stripH);
        sg.restore();
      }
      ctx.drawImage(strip, xStart - pad, topY);
    } else {
      drawRunInto(ctx, xStart, topY);
    }

    // Switch Link's Awakening scalloped emerald grass overhang crest & curved lip shadow along cliff top
    if (typeof ctx.ellipse === 'function') {
      ctx.save();
      const crestY = topY + 13;
      const scallopStep = 28;
      const xMin = xStart + (hasLeftStair ? 2 : 14);
      const xMax = xStart + runW - (hasRightStair ? 2 : 14);
      // Soft shadow right underneath overhanging turf lip
      ctx.fillStyle = 'rgba(20, 26, 38, 0.28)';
      for (let sx = xMin; sx < xMax; sx += scallopStep) {
        const wSeg = Math.min(scallopStep + 4, xMax - sx);
        ctx.beginPath();
        ctx.ellipse(sx + wSeg * 0.5, crestY + 5, wSeg * 0.56, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sunlit scalloped grass-blade lip overhanging top rock blocks
      ctx.fillStyle = 'rgba(124, 186, 74, 0.72)';
      for (let sx = xMin; sx < xMax; sx += scallopStep) {
        const wSeg = Math.min(scallopStep + 4, xMax - sx);
        ctx.beginPath();
        ctx.ellipse(sx + wSeg * 0.5, crestY + 1, wSeg * 0.54, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(186, 232, 112, 0.44)';
      for (let sx = xMin + 4; sx < xMax - 6; sx += scallopStep) {
        ctx.fillRect(sx, crestY - 2, 14, 2.5);
      }
      ctx.restore();
    }

    // Soft dark ambient-occlusion base strip grounding the cliff run into the lower meadow
    const aoY = topY + CLIFF_H + 2;
    const aoGrad = ctx.createLinearGradient(xStart, aoY - 6, xStart, aoY + 12);
    aoGrad.addColorStop(0, 'rgba(20, 14, 24, 0)');
    aoGrad.addColorStop(0.48, 'rgba(20, 14, 24, 0.34)');
    aoGrad.addColorStop(1, 'rgba(20, 14, 24, 0)');
    ctx.fillStyle = aoGrad;
    ctx.fillRect(xStart + 2, aoY - 6, runW - 4, 18);
  }

  // 3. Seamless Carved Stone Stairs bridging height tiers cleanly (contiguous stair runs join as 1 staircase!)
  const stairRuns = groupCliffRuns(tierData.stairs.map((s) => ({ ...s, tier: s.fromTier })));
  for (const sRun of stairRuns) {
    const xStart = sRun[0].tx * TILE;
    const runW = sRun.length * TILE;
    const topY = (sRun[0].ty + 1) * TILE - CLIFF_H + 4;
    if (cliffStairs) {
      // Soft side cheek shadows anchoring the staircase cleanly into flanking cliff rocks
      ctx.save();
      ctx.fillStyle = 'rgba(22, 16, 26, 0.28)';
      ctx.fillRect(xStart - 6, topY + 10, 10, CLIFF_H + 4);
      ctx.fillRect(xStart + runW - 4, topY + 10, 10, CLIFF_H + 4);
      const sw = cliffStairs.width;
      const sh = cliffStairs.height;
      for (let i = 0; i < sRun.length; i++) {
        const lx = xStart + i * TILE;
        const cropL = i > 0 ? Math.round(sw * 0.08) : 0;
        const cropR = i < sRun.length - 1 ? Math.round(sw * 0.08) : 0;
        const padL = i > 0 ? -4 : -2;
        const padR = i < sRun.length - 1 ? -4 : -2;
        ctx.drawImage(
          cliffStairs,
          cropL, 0, sw - cropL - cropR, sh,
          lx + padL, topY, TILE - padL - padR, CLIFF_H + 16,
        );
      }
      // Subtle riser micro-shadows & top-step catchlights for tactile stone depth
      for (let st = 1; st <= 4; st++) {
        const sy = topY + Math.round((CLIFF_H + 12) * (st / 4.6));
        ctx.fillStyle = 'rgba(22, 18, 32, 0.16)';
        ctx.fillRect(xStart + 6, sy, runW - 12, 3);
        ctx.fillStyle = 'rgba(255, 250, 232, 0.22)';
        ctx.fillRect(xStart + 8, sy - 2, runW - 16, 2);
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(22, 18, 28, 0.28)';
      ctx.fillRect(xStart + 6, topY + 4, runW - 12, CLIFF_H + 8);
      for (let step = 0; step < 4; step++) {
        const sy = topY + step * 22;
        ctx.fillStyle = step % 2 === 0 ? '#d9cbb0' : '#cfc0a3';
        ctx.fillRect(xStart + 10, sy, runW - 20, 17);
        ctx.fillStyle = 'rgba(255, 250, 232, 0.55)';
        ctx.fillRect(xStart + 10, sy, runW - 20, 3);
        ctx.fillStyle = 'rgba(68, 52, 38, 0.45)';
        ctx.fillRect(xStart + 10, sy + 17, runW - 20, 5);
      }
      ctx.restore();
    }
  }
}
