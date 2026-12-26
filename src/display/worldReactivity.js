// ============================================================
// Nintendo-Style Environmental Micro-Reactivity
// - Walk-through bending meadow grass tufts (elastic spring-back + painted leaf kick)
// - Sword-slash grass trimming & nearby tree canopy leaf-drop rustle
// - Walk-cycle-synced terrain-aware footfalls (dirt dust / meadow leaf / pond ripple)
// - Pure-ESM import safe in headless Node tests (no import-time Phaser/DOM dependency)
// ============================================================
import { T } from '../data/maps.js';
import { eachGroupMember } from '../core/groupIter.js';
import { fixedFxDepth } from './nliDisplay.js';

const TILE = 128;
const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;
const randBetween = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rectContains = (r, x, y) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;

function hash2(x, y, seed = 4099) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Pure cooldown/bend decision helper (exported for unit tests) */
export function shouldTriggerTuftBend(tuft, actorX, actorY, now, radius = 68) {
  if (!tuft || tuft.trimmed || now < (tuft.cdUntil || 0)) return false;
  return Math.hypot(actorX - tuft.x, actorY - tuft.y) <= radius;
}

/** Spawn `count` fluttering painted leaves or blossom petals */
export function spawnPaintedLeafBurst(scene, x, y, { count = 2, key = 'sf_leaf_mote', tint = null, spread = 78 } = {}) {
  if (!scene?.add || !scene?.textures?.exists(key)) return;
  for (let i = 0; i < count; i++) {
    const lf = scene.add.image(
      x + randBetween(-16, 16),
      y + randBetween(-12, 8),
      key,
    )
      .setDisplaySize(26 + (i % 2) * 8, 26 + (i % 2) * 8)
      .setAngle(randBetween(-35, 35))
      .setAlpha(0.95)
      .setDepth(fixedFxDepth(scene, 1480));
    if (tint) lf.setTint(tint);
    const dx = randBetween(-spread, spread);
    const dy = randBetween(-64, -22);
    scene.tweens?.add({
      targets: lf,
      x: lf.x + dx,
      y: lf.y + dy,
      angle: lf.angle + randBetween(-140, 140),
      alpha: 0,
      duration: 540 + i * 90,
      ease: 'Cubic.easeOut',
      onComplete: () => lf.destroy(),
    });
  }
}

/** True when `(wx, wy)` stands on the sunlit golden beach sand apron of coastal maps (C9F / C11F) */
export function isCoastalSandAt(def, wx, wy) {
  if (!def?.grid || (def.key !== 'C9F' && def.key !== 'C11F')) return false;
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor(wy / TILE);
  const v = def.grid[ty]?.[tx];
  if (v === undefined || v === T.PATH || isWater(v)) return false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (isWater(def.grid[ty + dy]?.[tx + dx])) return true;
    }
  }
  return false;
}

/** Leave a subtle Switch Link's Awakening fading footprint pair in sunlit coastal beach sand */
export function spawnSandFootprint(scene, x, y, facing = 'down', stepParity = 0) {
  if (!scene?.add || typeof scene.add.ellipse !== 'function') return null;
  const side = stepParity % 2 === 0 ? -1 : 1;
  const horiz = facing === 'left' || facing === 'right';
  const ox = horiz ? 0 : side * 11;
  const oy = horiz ? side * 7 : 0;
  const print = scene.add.ellipse(
    x + ox,
    y + oy,
    horiz ? 20 : 14,
    horiz ? 13 : 18,
    0x7a5428,
    0.42,
  ).setDepth(-5.2);
  scene.tweens?.add({
    targets: print,
    alpha: 0,
    delay: 1300,
    duration: 1600,
    ease: 'Quad.easeOut',
    onComplete: () => { if (print.active) print.destroy(); },
  });
  return print;
}

/** Spawn an expanding painted turquoise-white ripple ring + P3 4f water splash near water edges */
export function spawnWaterRipple(scene, x, y, depth = -4) {
  if (!scene?.add) return;
  if (scene.textures?.exists?.('sf_vfx_water_splash') && scene.anims?.exists?.('sf_fx_water_splash') && typeof scene.add.sprite === 'function') {
    const sp = scene.add.sprite(x, y - 10, 'sf_vfx_water_splash')
      .setDisplaySize(104, 104)
      .setAlpha(0.86)
      .setDepth(depth + 0.2);
    sp.play('sf_fx_water_splash');
    sp.once?.('animationcomplete', () => { if (sp.active) sp.destroy(); });
    scene.time?.delayedCall?.(520, () => { if (sp.active) sp.destroy(); });
  }
  if (!scene.textures?.exists('sf_water_ripple')) return;
  const rip = scene.add.image(x, y, 'sf_water_ripple')
    .setDisplaySize(44, 26)
    .setAlpha(0.86)
    .setDepth(depth);
  scene.tweens?.add({
    targets: rip,
    scaleX: rip.scaleX * 2.1,
    scaleY: rip.scaleY * 2.1,
    alpha: 0,
    duration: 560,
    ease: 'Quad.easeOut',
    onComplete: () => rip.destroy(),
  });
}

/** Scatter interactive bending grass tufts across open outdoor meadow tiles */
export function initReactiveFoliage(scene, def) {
  const tufts = [];
  if (!scene?.textures?.exists('sf_grass_tuft') || !def || def.ambient) return tufts;
  const seed = def.key.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 91);
  const keepClear = (def.props || []).map((p) => ({
    x: p.x,
    y: p.y,
    r: p.type === 'house' || p.type === 'cottage' || p.type === 'cliff_plateau' ? 235
      : p.type === 'gate' || p.type === 'door' || p.type === 'doorlink' ? 185 : 108,
  }));
  const maxTufts = 20;

  for (let ty = 2; ty < def.h - 2 && tufts.length < maxTufts; ty++) {
    for (let tx = 2; tx < def.w - 2 && tufts.length < maxTufts; tx++) {
      const v = def.grid[ty][tx];
      if (isWater(v) || v === T.PATH || def.colliding.includes(v)) continue;
      if (hash2(tx, ty, seed) > 0.08) continue;
      const wx = tx * TILE + 34 + hash2(tx, ty, seed + 5) * 60;
      const wy = ty * TILE + 40 + hash2(tx, ty, seed + 9) * 52;
      if (keepClear.some((k) => Math.hypot(wx - k.x, wy - k.y) < k.r)) continue;

      const sz = 48 + Math.round(hash2(tx, ty, seed + 13) * 18);
      const sp = scene.add.image(wx, wy, 'sf_grass_tuft')
        .setOrigin(0.5, 0.88)
        .setDisplaySize(sz, Math.round(sz * 0.82))
        .setFlipX(hash2(tx, ty, seed + 17) > 0.5)
        .setAlpha(0.95)
        .setDepth(wy - 2);
      tufts.push({
        x: wx,
        y: wy,
        sprite: sp,
        baseScaleX: sp.scaleX,
        baseScaleY: sp.scaleY,
        cdUntil: 0,
        trimmed: false,
      });
    }
  }
  return tufts;
}

/** Bend meadow tufts organically whenever the hero or a moving enemy brushes past them */
export function updateReactiveFoliage(scene, tufts, now) {
  if (!tufts?.length || !scene?.player) return;
  const movers = [];
  const p = scene.player;
  if (p?.active && !p.dying && (Math.abs(p.body?.velocity?.x || 0) + Math.abs(p.body?.velocity?.y || 0) > 40)) {
    movers.push(p);
  }
  eachGroupMember(scene.slimeGroup, (s) => {
    if (s?.active && !s.dead && (Math.abs(s.body?.velocity?.x || 0) + Math.abs(s.body?.velocity?.y || 0) > 60)) {
      movers.push(s);
    }
  });
  if (!movers.length) return;

  for (const tuft of tufts) {
    if (tuft.trimmed || !tuft.sprite?.active || now < tuft.cdUntil) continue;
    for (const m of movers) {
      if (!shouldTriggerTuftBend(tuft, m.x, m.y, now, 68)) continue;
      tuft.cdUntil = now + 520;
      const pushDir = m.x <= tuft.x ? 1 : -1;
      scene.tweens?.add({
        targets: tuft.sprite,
        angle: pushDir * 18,
        scaleX: tuft.baseScaleX * 1.15,
        scaleY: tuft.baseScaleY * 0.78,
        duration: 130,
        yoyo: true,
        ease: 'Back.easeOut',
        onComplete: () => {
          if (tuft.sprite?.active) {
            tuft.sprite.setAngle(0);
            tuft.sprite.setScale(tuft.baseScaleX, tuft.baseScaleY);
          }
        },
      });
      if (m === p && Math.random() < 0.65) {
        spawnPaintedLeafBurst(scene, tuft.x, tuft.y - 16, { count: 1, spread: 48 });
      }
      break;
    }
  }
}

/** Trim grass tufts and rustle nearby trees on sword swing / Boss slam */
export function reactFoliageToAttack(scene, rect) {
  if (!scene || !rect) return;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;

  if (scene.reactiveTufts?.length) {
    for (const tuft of scene.reactiveTufts) {
      if (tuft.trimmed || !tuft.sprite?.active) continue;
      if (rectContains(rect, tuft.x, tuft.y)) {
        tuft.trimmed = true;
        spawnPaintedLeafBurst(scene, tuft.x, tuft.y - 14, { count: 3, spread: 84 });
        scene.tweens?.add({
          targets: tuft.sprite,
          scaleY: tuft.baseScaleY * 0.35,
          alpha: 0.42,
          duration: 180,
          ease: 'Quad.easeOut',
        });
      }
    }
  }

  if (scene.treeProps?.length) {
    const now = scene.time?.now || 0;
    for (const tr of scene.treeProps) {
      if (!tr.sprite?.active || now < (tr.rustleCd || 0)) continue;
      if (Math.hypot(tr.x - cx, tr.y - cy) < 210) {
        tr.rustleCd = now + 480;
        const dir = cx <= tr.x ? 1 : -1;
        scene.tweens?.add({
          targets: tr.sprite,
          angle: dir * 2.4,
          duration: 62,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
          onComplete: () => tr.sprite?.active && tr.sprite.setAngle(0),
        });
        const isAutumn = tr.tex === 'sf_tree_autumn';
        const isSnow = tr.tex === 'sf_tree_snow';
        spawnPaintedLeafBurst(scene, tr.x, tr.y - 80, {
          count: 3,
          key: isSnow ? 'sf_petal_mote' : 'sf_leaf_mote',
          tint: isAutumn ? 0xf59e42 : isSnow ? 0xe6f8ff : null,
          spread: 110,
        });
      }
    }
  }
}

/** Check if world coordinate (wx, wy) sits adjacent to a pond/water cell */
export function isNearWaterTile(def, wx, wy) {
  if (!def?.grid) return false;
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor(wy / TILE);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (isWater(def.grid[ty + dy]?.[tx + dx])) {
        const cx = (tx + dx) * TILE + 64;
        const cy = (ty + dy) * TILE + 64;
        if (Math.hypot(wx - cx, wy - cy) < 126) return true;
      }
    }
  }
  return false;
}
