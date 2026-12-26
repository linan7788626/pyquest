// ============================================================
// Soft-Fantasy Painterly VFX & Diorama Dungeon Decor (Phaser 3)
// Layered smoothly on top of Phaser 3 entities & scenes using
// exported assets from public/vfx/ (graceful no-op if unloaded).
// ============================================================
import { T } from '../data/maps.js';
import { fixedFxDepth } from './nliDisplay.js';

const has = (scene, key) => !!scene?.textures?.exists(key);
const BLEND_ADD = 1; // Phaser.BlendModes.ADD === 1 (verified in Phaser 4.3.0)
const TINT_FILL = 1; // Phaser.TintModes.FILL === 1 (verified in Phaser 4.3.0)
const randInt = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;

// ============================================================
// Pooled Scene-Level Phaser 4.3 ParticleEmitters (Milestone 22)
// Built following official phaserjs/phaser `particles` skill:
//   - `scene.add.particles(0, 0, texKey, { emitting: false, ... })`
//     returns a ParticleEmitter Game Object directly (no manager)
//   - `emitter.explode(count, worldX, worldY)` bursts with 0 per-hit alloc
//   - Cleaned up automatically on Scene `shutdown`
// ============================================================
const _sceneEmitterPools = new WeakMap();

export function getSceneParticlePool(scene) {
  if (!scene || typeof scene.add?.particles !== 'function') return null;
  let pool = _sceneEmitterPools.get(scene);
  if (!pool) {
    pool = { emitters: new Map(), well: null };
    _sceneEmitterPools.set(scene, pool);
    scene.events?.once?.('shutdown', () => destroySceneParticlePool(scene));
  }
  return pool;
}

export function destroySceneParticlePool(scene) {
  const pool = scene ? _sceneEmitterPools.get(scene) : null;
  if (!pool) return;
  for (const em of pool.emitters.values()) {
    try { em?.destroy?.(); } catch {}
  }
  pool.emitters.clear();
  pool.well = null;
  _sceneEmitterPools.delete(scene);
}

function getOrCreateBurstEmitter(scene, name, texKey, config) {
  const pool = getSceneParticlePool(scene);
  if (!pool || !has(scene, texKey)) return null;
  const existing = pool.emitters.get(name);
  if (existing && existing.active !== false) return existing;
  const em = scene.add.particles(0, 0, texKey, { emitting: false, ...config });
  if (!em) return null;
  em.setDepth?.(fixedFxDepth(scene, config.depthOffset ?? 1860));
  pool.emitters.set(name, em);
  return em;
}

/** Burst pooled Phaser 4.3 star sparks at (x, y) — returns true if pooled emitter handled it */
export function burstPooledSparks(scene, x, y, { count = 5, tint = 0xffffff } = {}) {
  const texKey = has(scene, 'vfx_star_sparks') ? 'vfx_star_sparks' : (has(scene, 'particle') ? 'particle' : null);
  if (!texKey) return false;
  const em = getOrCreateBurstEmitter(scene, 'sparks', texKey, {
    lifespan: 380,
    speed: { min: 90, max: 250 },
    scale: texKey === 'particle' ? { start: 3.0, end: 0.4 } : { start: 0.22, end: 0.04 },
    alpha: { start: 0.92, end: 0 },
    rotate: { min: -140, max: 140 },
    blendMode: BLEND_ADD,
    depthOffset: 1858,
  });
  if (!em || typeof em.explode !== 'function') return false;
  if (tint != null && tint !== 0xffffff && typeof em.setParticleTint === 'function') {
    em.setParticleTint(tint);
  }
  em.explode(count, x, y);
  return true;
}

/** Burst pooled fiery embers at (x, y) for boss explosions */
function burstPooledEmbers(scene, x, y, count = 10) {
  const texKey = has(scene, 'vfx_fire_burst') ? 'vfx_fire_burst' : (has(scene, 'vfx_star_sparks') ? 'vfx_star_sparks' : null);
  if (!texKey) return false;
  const em = getOrCreateBurstEmitter(scene, 'embers', texKey, {
    lifespan: 460,
    speed: { min: 75, max: 230 },
    gravityY: -90,
    scale: { start: 0.24, end: 0.05 },
    alpha: { start: 0.9, end: 0 },
    rotate: { min: -120, max: 120 },
    blendMode: BLEND_ADD,
    depthOffset: 1878,
  });
  if (!em || typeof em.explode !== 'function') return false;
  em.explode(count, x, y);
  return true;
}

/**
 * Pooled Phaser 4.3 GravityWell dark-matter implosion burst for Ch. 6 NFW Boss
 * and Ch. 6+ Starfall Nova impacts.
 */
export function spawnDarkMatterBurst(scene, x, y, count = 14) {
  const texKey = has(scene, 'vfx_star_sparks') ? 'vfx_star_sparks' : (has(scene, 'particle') ? 'particle' : null);
  if (!texKey) return false;
  const pool = getSceneParticlePool(scene);
  const em = getOrCreateBurstEmitter(scene, 'darkMatter', texKey, {
    lifespan: 540,
    speed: { min: 140, max: 290 },
    scale: texKey === 'particle' ? { start: 3.4, end: 0.5 } : { start: 0.26, end: 0.04 },
    alpha: { start: 0.95, end: 0 },
    color: [0xe9d5ff, 0x8b5cf6, 0x38bdf8],
    rotate: { min: -180, max: 180 },
    blendMode: BLEND_ADD,
    depthOffset: 1882,
  });
  if (!em || typeof em.explode !== 'function') return false;
  if (pool && !pool.well && typeof em.createGravityWell === 'function') {
    pool.well = em.createGravityWell({ x, y, power: 2.6, epsilon: 80, gravity: 110 });
  }
  if (pool?.well) {
    pool.well.x = x;
    pool.well.y = y;
  }
  em.explode(count, x, y);
  return true;
}

/** Play a one-shot P3 multi-frame animated diorama VFX flipbook and auto-destroy safely */
function playOneShotFlipbook(
  scene,
  x,
  y,
  sheetKey,
  animKey,
  { size = 180, depth = 1850, tint = null, rotation = 0, flipX = false, flipY = false, alpha = 0.98 } = {},
) {
  if (!has(scene, sheetKey) || !scene?.anims?.exists?.(animKey) || typeof scene.add?.sprite !== 'function') return null;
  const sp = scene.add.sprite(x, y, sheetKey)
    .setDisplaySize(size, size)
    .setDepth(depth)
    .setAlpha(alpha)
    .setRotation(rotation)
    .setFlipX(flipX)
    .setFlipY(flipY);
  if (tint != null && tint !== 0xffffff) sp.setTint?.(tint);
  sp.play(animKey);
  sp.once?.('animationcomplete', () => { if (sp.active) sp.destroy(); });
  scene.time?.delayedCall?.(650, () => { if (sp.active) sp.destroy(); });
  return sp;
}

/** Painterly golden sword slash arc in front of the player (P3 4f flipbook + 3-hit combo & cloak tint) */
export function spawnSwordSlash(scene, x, y, facing, depth, { step = 1, tint = null } = {}) {
  const arcMult = step === 3 ? 1.32 : step === 2 ? 1.08 : 1.0;
  if (step === 3) {
    scene.dioramaLighting?.pulse(x, y, { tint: tint || 0xffe985, radius: 410, durationMs: 360 });
  }
  let baseRot = 0;
  let flipX = false;
  if (facing === 'left') { flipX = true; baseRot = 0.14; }
  else if (facing === 'right') { baseRot = -0.14; }
  else if (facing === 'up') { baseRot = -Math.PI / 2; }
  else { baseRot = Math.PI / 2; }
  const flipY = step === 2;
  const fb = playOneShotFlipbook(scene, x, y, 'sf_vfx_slash_arc', 'sf_fx_slash_arc', {
    size: 312 * arcMult,
    depth: depth + 12,
    tint: step === 3 ? (tint || 0xffe985) : tint,
    rotation: baseRot,
    flipX,
    flipY,
    alpha: step === 3 ? 1 : 0.98,
  });
  if (fb) {
    // Switch Link's Awakening crisp porcelain-white additive gleam core along the blade arc
    const gleam = playOneShotFlipbook(scene, x, y, 'sf_vfx_slash_arc', 'sf_fx_slash_arc', {
      size: 274 * arcMult,
      depth: depth + 13,
      tint: step === 3 ? 0xfff8c8 : 0xffffff,
      rotation: baseRot,
      flipX,
      flipY,
      alpha: step === 3 ? 0.85 : 0.62,
    });
    gleam?.setBlendMode?.(BLEND_ADD);
    return;
  }

  if (!has(scene, 'vfx_gold_sweep')) return;
  const img = scene.add.image(x, y, 'vfx_gold_sweep')
    .setDisplaySize(290 * arcMult, 290 * arcMult)
    .setDepth(depth + 12)
    .setAlpha(step === 3 ? 1 : 0.96);
  if (step === 3) img.setTint(tint || 0xffe985);
  else if (tint) img.setTint(tint);

  if (facing === 'left') { img.setFlipX(true); baseRot = 0.28; }
  else if (facing === 'right') { baseRot = -0.28; }
  else if (facing === 'up') { baseRot = -Math.PI / 2 - 0.25; }
  else { baseRot = Math.PI / 2 - 0.25; }

  const backhand = step === 2 ? -1 : 1;
  const dir = (facing === 'left' ? -1 : 1) * backhand;
  if (step === 2) img.setFlipY(true);
  img.setRotation(baseRot);
  img.setScale(img.scaleX * 0.72, img.scaleY * 0.72);

  scene.tweens.add({
    targets: img,
    rotation: baseRot + dir * (step === 3 ? 1.12 : 0.78),
    scaleX: img.scaleX * (step === 3 ? 1.62 : 1.52),
    scaleY: img.scaleY * (step === 3 ? 1.62 : 1.52),
    alpha: { from: 0.98, to: 0 },
    duration: step === 3 ? 320 : 280,
    ease: 'Cubic.easeOut',
    onComplete: () => img.destroy(),
  });
}

/** Soft painted dust cloud behind boots or enemy knockback */
export function spawnRunDust(scene, x, y, depth, size = 132) {
  if (!has(scene, 'vfx_dust_cloud')) return;
  const img = scene.add.image(
    x + randInt(-18, 18),
    y + randInt(-6, 10),
    'vfx_dust_cloud',
  )
    .setDisplaySize(size * 0.65, size * 0.65)
    .setDepth(depth)
    .setAlpha(0.76)
    .setAngle(randInt(-14, 14));

  scene.tweens.add({
    targets: img,
    y: img.y - 26,
    scaleX: img.scaleX * 1.55,
    scaleY: img.scaleY * 1.55,
    alpha: 0,
    duration: 420,
    ease: 'Quad.easeOut',
    onComplete: () => img.destroy(),
  });
}

/** Crisp painterly hit / pickup / rune-solve star sparks + snappy cartoon impact flash ring */
export function spawnHitSparks(scene, x, y, { tint = 0xffffff, size = 180, duration = 380 } = {}) {
  burstPooledSparks(scene, x, y, { count: 6, tint });
  if (typeof scene?.add?.circle === 'function') {
    const flash = scene.add.circle(x, y, Math.round(size * 0.14), 0xfffdf2, 0.90)
      .setDepth(fixedFxDepth(scene, 1852))
      .setBlendMode?.(BLEND_ADD);
    if (flash && scene.tweens) {
      scene.tweens.add({
        targets: flash,
        scaleX: 2.35,
        scaleY: 2.35,
        alpha: 0,
        duration: 155,
        ease: 'Cubic.easeOut',
        onComplete: () => { if (flash.active) flash.destroy(); },
      });
    } else if (flash?.destroy) {
      flash.destroy();
    }
  }
  if (!has(scene, 'vfx_star_sparks')) return;
  const img = scene.add.image(x, y, 'vfx_star_sparks')
    .setDisplaySize(size * 0.6, size * 0.6)
    .setDepth(fixedFxDepth(scene, 1850))
    .setAlpha(1)
    .setAngle(randInt(-30, 30));
  if (tint !== 0xffffff) img.setTint(tint);

  scene.tweens.add({
    targets: img,
    y: y - 34,
    angle: img.angle + 45,
    scaleX: img.scaleX * 1.75,
    scaleY: img.scaleY * 1.75,
    alpha: 0,
    duration,
    ease: 'Cubic.easeOut',
    onComplete: () => img.destroy(),
  });
}

/** Switch Link's Awakening stylized glossy cartoon defeat smoke puff bouquet */
export function spawnSmokePoof(scene, x, y, size = 210) {
  if (has(scene, 'vfx_smoke_small')) {
    const img = scene.add.image(x, y - 18, 'vfx_smoke_small')
      .setDisplaySize(size * 0.72, size * 0.72)
      .setDepth(fixedFxDepth(scene, 1820))
      .setAlpha(0.95);
    scene.tweens.add({
      targets: img,
      y: y - 78,
      scaleX: img.scaleX * 1.7,
      scaleY: img.scaleY * 1.7,
      alpha: 0,
      duration: 500,
      ease: 'Quad.easeOut',
      onComplete: () => img.destroy(),
    });
  }
  // 5 billowing toy-porcelain cartoon cloud puffs expanding outward (iconic LA pop!)
  if (typeof scene?.add?.circle === 'function' && scene.tweens) {
    const puffColors = [0xfffbf0, 0xfff1f6, 0xffffff, 0xf6ecff, 0xfff8e2];
    const baseR = Math.max(18, Math.round(size * 0.13));
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = baseR * (1.8 + Math.random() * 0.9);
      const puff = scene.add.circle(
        x + Math.cos(ang) * 8,
        y - 18 + Math.sin(ang) * 6,
        baseR * (0.88 + (i % 2) * 0.22),
        puffColors[i % puffColors.length],
        0.92,
      ).setDepth(fixedFxDepth(scene, 1824));
      scene.tweens.add({
        targets: puff,
        x: x + Math.cos(ang) * dist,
        y: y - 34 + Math.sin(ang) * dist * 0.78,
        scaleX: 1.55,
        scaleY: 1.55,
        alpha: 0,
        duration: 390 + (i % 3) * 55,
        ease: 'Cubic.easeOut',
        onComplete: () => { if (puff.active) puff.destroy(); },
      });
    }
  }
  spawnHitSparks(scene, x, y - 24, { tint: 0xffe49e, size: 190, duration: 420 });
}

/** Expanding painted magic ring + vertical shockwave burst (gate unlock / rune solved / boss lunge) */
export function spawnGroundImpact(scene, x, y, { tint = 0xffe07a, size = 280 } = {}) {
  scene?.dioramaLighting?.pulse(x, y, { tint, radius: Math.max(360, size * 1.35), durationMs: 480 });
  if (has(scene, 'vfx_gold_ring')) {
    const ring = scene.add.image(x, y + 18, 'vfx_gold_ring')
      .setDisplaySize(size * 0.55, size * 0.34)
      .setDepth(fixedFxDepth(scene, 1810))
      .setAlpha(0.95);
    if (tint !== 0xffffff) ring.setTint(tint);
    scene.tweens.add({
      targets: ring,
      scaleX: ring.scaleX * 2.1,
      scaleY: ring.scaleY * 2.1,
      angle: 65,
      alpha: 0,
      duration: 540,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }
  if (has(scene, 'vfx_ground_impact')) {
    const spike = scene.add.image(x, y - 22, 'vfx_ground_impact')
      .setDisplaySize(size * 0.65, size * 0.65)
      .setDepth(fixedFxDepth(scene, 1830))
      .setAlpha(0.96);
    if (tint !== 0xffffff) spike.setTint(tint);
    scene.tweens.add({
      targets: spike,
      y: y - 54,
      scaleX: spike.scaleX * 1.55,
      scaleY: spike.scaleY * 1.55,
      alpha: 0,
      duration: 460,
      ease: 'Quad.easeOut',
      onComplete: () => spike.destroy(),
    });
  }
}

/** Crystalline ice shatter + cyan ring + sparks when Boss rune shield breaks */
export function spawnShieldShatter(scene, x, y) {
  scene?.dioramaLighting?.pulse(x, y, { tint: 0x80e8ff, radius: 520, durationMs: 620, intensity: 1.15 });
  if (has(scene, 'vfx_ice_splash')) {
    const splash = scene.add.image(x, y - 48, 'vfx_ice_splash')
      .setDisplaySize(270, 270)
      .setDepth(fixedFxDepth(scene, 1860))
      .setAlpha(0.98);
    scene.tweens.add({
      targets: splash,
      y: y - 92,
      scaleX: splash.scaleX * 1.95,
      scaleY: splash.scaleY * 1.95,
      alpha: 0,
      duration: 680,
      ease: 'Cubic.easeOut',
      onComplete: () => splash.destroy(),
    });
  }
  spawnGroundImpact(scene, x, y, { tint: 0x74d4ff, size: 360 });
  spawnHitSparks(scene, x, y - 68, { tint: 0xaeeeff, size: 280, duration: 560 });
}

/** Fiery boss defeat / BossSnake segment shatter explosion (P3 4f bomb flipbook + shockwave) */
export function spawnBossExplosion(scene, x, y, scale = 1.0) {
  scene?.dioramaLighting?.pulse(x, y, { tint: 0xffb84d, radius: Math.round(520 * scale), durationMs: 600, intensity: 1.2 });
  playOneShotFlipbook(scene, x, y - 28, 'sf_vfx_bomb_explosion', 'sf_fx_bomb_explosion', {
    size: 300 * scale,
    depth: fixedFxDepth(scene, 1875),
  });
  if (has(scene, 'vfx_fire_burst')) {
    const fire = scene.add.image(x, y - 36, 'vfx_fire_burst')
      .setDisplaySize(240 * scale, 240 * scale)
      .setDepth(fixedFxDepth(scene, 1870))
      .setAlpha(0.98);
    scene.tweens.add({
      targets: fire,
      y: y - 86,
      scaleX: fire.scaleX * 1.8,
      scaleY: fire.scaleY * 1.8,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => fire.destroy(),
    });
  }
  spawnGroundImpact(scene, x, y, { tint: 0xffbe55, size: 300 * scale });
  spawnHitSparks(scene, x, y - 50, { tint: 0xffe484, size: 220 * scale, duration: 500 });
  burstPooledEmbers(scene, x, y - 34, Math.max(8, Math.round(10 * scale)));
}

/** P3/v1.2 4-frame animated cut-bush leaves, barrel burst or terracotta clay pot shards flipbook */
export function spawnBreakableFlipbook(scene, x, y, kind = 'bush') {
  if (kind === 'clay_pot') {
    const potFx = playOneShotFlipbook(scene, x, y, 'sf_vfx_pot_shards', 'sf_fx_pot_shards', {
      size: 185,
      depth: fixedFxDepth(scene, 1840),
    });
    if (potFx) return potFx;
  }
  if (kind === 'barrel' || kind === 'clay_pot') {
    return playOneShotFlipbook(scene, x, y, 'sf_vfx_bomb_explosion', 'sf_fx_bomb_explosion', {
      size: 175,
      depth: fixedFxDepth(scene, 1840),
    });
  }
  return playOneShotFlipbook(scene, x, y, 'sf_vfx_bush_leaves', 'sf_fx_bush_leaves', {
    size: 185,
    depth: fixedFxDepth(scene, 1840),
  });
}

/** P3 4-frame golden/cyan 4-point star item pickup & rune-solve sparkle flipbook */
export function spawnPickupFlipbook(scene, x, y, { tint = null, size = 180 } = {}) {
  return playOneShotFlipbook(scene, x, y, 'sf_vfx_pickup_sparkle', 'sf_fx_pickup_sparkle', {
    size,
    depth: fixedFxDepth(scene, 1890),
    tint,
  });
}

/** Glowing azure energy sweep for BossSnake telegraph / dash */
export function spawnBlueSweep(scene, x, y, angleRad = 0) {
  if (has(scene, 'vfx_blue_sweep')) {
    const sweep = scene.add.image(x, y - 16, 'vfx_blue_sweep')
      .setDisplaySize(260, 260)
      .setDepth(fixedFxDepth(scene, 1840))
      .setRotation(angleRad)
      .setAlpha(0.95);
    scene.tweens.add({
      targets: sweep,
      rotation: angleRad + 1.15,
      scaleX: sweep.scaleX * 1.65,
      scaleY: sweep.scaleY * 1.65,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => sweep.destroy(),
    });
  }
  spawnGroundImpact(scene, x, y, { tint: 0x74d4ff, size: 240 });
}

/** Persistent spinning magic aura + floor light pool for unsolved rune stones; returns array to destroy on solve */
export function attachRuneAura(scene, x, y, { bossRune = false, healRune = false, depth = 0 } = {}) {
  const handles = [];
  const tint = bossRune ? 0xff7aa8 : healRune ? 0x5effb8 : 0xffe066;

  if (has(scene, 'fx_light_pool')) {
    const poolSize = bossRune ? 310 : 272;
    const pool = scene.add.image(x, y + 10, 'fx_light_pool')
      .setDisplaySize(poolSize, Math.round(poolSize * 0.68))
      .setTint(tint)
      .setAlpha(0.24)
      .setBlendMode(BLEND_ADD)
      .setDepth(depth - 1.1);
    scene.tweens.add({
      targets: pool,
      scaleX: pool.scaleX * 1.09,
      scaleY: pool.scaleY * 1.09,
      alpha: 0.34,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    handles.push(pool);
  }
  if (has(scene, 'vfx_gold_ring')) {
    const ring = scene.add.image(x, y + 10, 'vfx_gold_ring')
      .setDisplaySize(252, 154)
      .setTint(tint)
      .setAlpha(0.90)
      .setDepth(depth - 0.8);
    scene.tweens.add({
      targets: ring,
      scaleX: ring.scaleX * 1.13,
      scaleY: ring.scaleY * 1.13,
      alpha: 0.60,
      duration: 1350,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    handles.push(ring);
  }
  if (has(scene, 'vfx_star_sparks')) {
    const spark = scene.add.image(x, y - 182, 'vfx_star_sparks')
      .setDisplaySize(166, 166)
      .setTint(tint)
      .setAlpha(0.78)
      .setDepth(depth + 0.4);
    scene.tweens.add({
      targets: spark,
      y: y - 198,
      angle: 28,
      alpha: 0.40,
      duration: 1450,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    handles.push(spark);
  }
  return handles;
}

/** Persistent swirling azure magic portal vortex + ground halo on unlocked portals */
export function attachPortalVortex(scene, x, y, depth) {
  const handles = [];
  if (has(scene, 'vfx_portal_vortex')) {
    const vortex = scene.add.image(x, y - 82, 'vfx_portal_vortex')
      .setDisplaySize(166, 166)
      .setAlpha(0.84)
      .setBlendMode(BLEND_ADD)
      .setDepth(depth + 0.3);
    scene.tweens.add({
      targets: vortex,
      angle: 360,
      duration: 4200,
      repeat: -1,
    });
    scene.tweens.add({
      targets: vortex,
      scaleX: vortex.scaleX * 1.08,
      scaleY: vortex.scaleY * 1.08,
      alpha: 0.96,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    handles.push(vortex);
  }
  if (has(scene, 'vfx_gold_ring')) {
    const halo = scene.add.image(x, y + 18, 'vfx_gold_ring')
      .setDisplaySize(230, 126)
      .setTint(0x63e8ff)
      .setAlpha(0.75)
      .setDepth(depth - 1.2);
    scene.tweens.add({
      targets: halo,
      scaleX: halo.scaleX * 1.1,
      scaleY: halo.scaleY * 1.1,
      alpha: 0.45,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    handles.push(halo);
  }
  return handles;
}

/** Smooth flickering warm radial amber halo on dungeon wall torches (keeps painted flame sharp!) */
export function attachTorchHalo(scene, x, y, depth) {
  const key = has(scene, 'fx_light_pool') ? 'fx_light_pool' : (has(scene, 'vfx_fire_burst') ? 'vfx_fire_burst' : null);
  if (!key) return null;
  const glow = scene.add.image(x, y - 6, key)
    .setDisplaySize(148, 148)
    .setTint(0xffbe5c)
    .setBlendMode(BLEND_ADD)
    .setAlpha(0.46)
    .setDepth(depth);
  scene.tweens.add({
    targets: glow,
    scaleX: glow.scaleX * 1.14,
    scaleY: glow.scaleY * 1.16,
    alpha: 0.64,
    duration: 460,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inout',
  });
  return glow;
}

/** Only Royal Sanctum / Shrine / Cottage interiors receive the cobalt astronomical carpet. */
export function shouldPlaceRoyalRug(def) {
  if (!def) return false;
  if (def.interiorStyle === 'cottage') return true;
  if (def.floorTexture === 'sf_tile_sanctum_marble') return true;
  const key = def.key || '';
  return key === 'VillageSanctum' || key === 'C11L' || key === 'MasterTrial' || key === 'BossRush';
}

/**
 * Decorate indoor dungeon lairs with royal cobalt-gold crescent carpet (Royal Sanctum / Shrine / Cottage only)
 * and twin symmetrical north-wall crescent banners.
 */
export function decorateDioramaDungeon(scene, def) {
  const indoor = def.grid.some((row) => row.includes(T.DFLOOR) || row.includes(T.DWALL));
  if (!indoor) return;

  let minFx = def.w, maxFx = 0, minFy = def.h, maxFy = 0;
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      if (def.grid[y][x] === T.DFLOOR) {
        if (x < minFx) minFx = x;
        if (x > maxFx) maxFx = x;
        if (y < minFy) minFy = y;
        if (y > maxFy) maxFy = y;
      }
    }
  }
  const roomW = Math.max(0, maxFx - minFx + 1);
  const roomH = Math.max(0, maxFy - minFy + 1);
  if (roomW < 6 || roomH < 6) return;

  // 1. Royal crescent carpet under the boss throne (Royal Sanctum / Shrine / Cottage interiors only)
  if (shouldPlaceRoyalRug(def) && has(scene, 'diorama_rug')) {
    const cx = def.boss ? def.boss.x : ((minFx + maxFx + 1) / 2) * 128;
    const cy = def.boss ? def.boss.y + 42 : ((minFy + maxFy + 1) / 2) * 128;
    const clearOfWalls = (wTiles, hTiles) => {
      const tx = cx / 128, ty = cy / 128;
      const x0 = Math.floor(tx - wTiles / 2), x1 = Math.floor(tx + wTiles / 2);
      const y0 = Math.floor(ty - hTiles / 2), y1 = Math.floor(ty + hTiles / 2);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (def.grid[y]?.[x] !== T.DFLOOR) return false;
        }
      }
      return true;
    };
    let rw = def.interiorStyle === 'cottage' ? 2.4 : 3.2;
    let rh = def.interiorStyle === 'cottage' ? 2.8 : 4.4;
    if (!clearOfWalls(rw, rh)) { rw = 2.2; rh = 2.6; }
    if (clearOfWalls(rw, rh)) {
      // Exact silhouette drop-shadow hugging the royal carpet & tassels
      const rugShadow = scene.add.image(cx + 5, cy + 9, 'diorama_rug')
        .setDisplaySize(rw * 128, rh * 128)
        .setTint(0x160e08)
        .setAlpha(0.26)
        .setDepth(-8.4);
      rugShadow.setTintMode?.(TINT_FILL);
      scene.add.image(cx, cy, 'diorama_rug')
        .setDisplaySize(rw * 128, rh * 128)
        .setAlpha(0.96)
        .setDepth(-8);
    }
  }
  if (def.interiorStyle === 'cottage') return;

  const isSanctumMarble = def.floorTexture === 'sf_tile_sanctum_marble';

  // 1b. Symmetrical carved stone floor drainage grates in open dungeon alcoves (skip Royal Sanctum marble)
  if (!isSanctumMarble && has(scene, 'sf_floor_grate')) {
    const centerCol = def.boss ? Math.round(def.boss.x / 128) : Math.round(minFx + roomW * 0.5);
    const midRow = Math.round(minFy + roomH * 0.55);
    const candidates = [
      [centerCol - 6, midRow],
      [centerCol + 6, midRow],
      [centerCol - 5, minFy + 2],
      [centerCol + 5, minFy + 2],
    ];
    for (const [gx, gy] of candidates) {
      if (def.grid[gy]?.[gx] !== T.DFLOOR) continue;
      if (def.grid[gy - 1]?.[gx] !== T.DFLOOR || def.grid[gy + 1]?.[gx] !== T.DFLOOR) continue;
      const wx = gx * 128 + 64, wy = gy * 128 + 64;
      const nearProp = (def.props || []).some((p) => Math.hypot(p.x - wx, p.y - wy) < 170);
      if (nearProp) continue;
      scene.add.image(wx, wy, 'sf_floor_grate')
        .setDisplaySize(108, 108)
        .setAlpha(0.86)
        .setDepth(-8.2);
    }
  }

  // 2. Twin royal crescent banners framing the north interior wall
  const bannerCols = [];
  if (has(scene, 'diorama_banner')) {
    const bannerY = Math.max(0, minFy - 1);
    const centerCol = def.boss ? Math.round(def.boss.x / 128) : Math.round(minFx + roomW * 0.5);
    for (const bx of [centerCol - 3, centerCol + 3]) {
      if (def.grid[bannerY]?.[bx] === T.DWALL && def.grid[bannerY + 1]?.[bx] === T.DFLOOR) {
        scene.add.image((bx + 0.5) * 128, (bannerY + 0.68) * 128, 'diorama_banner')
          .setDisplaySize(112, 124)
          .setDepth(-7);
        bannerCols.push([bx, bannerY]);
      }
    }
  }

  // 3. P0.3 weathered cracked-masonry storytelling accents on long unbroken south-facing dungeon walls
  if (!isSanctumMarble && has(scene, 'sf_wall_cracked')) {
    const crackCandidates = [];
    for (let y = 0; y < def.h - 1; y++) {
      for (let x = 2; x < def.w - 2; x++) {
        if (def.grid[y][x] !== T.DWALL || def.grid[y + 1][x] !== T.DFLOOR) continue;
        // Require uninterrupted wall span to left & right so cracks never touch doorway corners
        if (def.grid[y][x - 1] !== T.DWALL || def.grid[y][x + 1] !== T.DWALL) continue;
        const wx = (x + 0.5) * 128;
        const wy = (y + 0.68) * 128;
        const nearBanner = bannerCols.some(([bx, by]) => Math.abs(bx - x) <= 2 && by === y);
        const nearProp = (def.props || []).some((p) => Math.hypot(p.x - wx, p.y - wy) < 230);
        if (nearBanner || nearProp) continue;
        crackCandidates.push([x, y, wx, wy]);
      }
    }
    if (crackCandidates.length) {
      const picks = [
        crackCandidates[Math.floor(crackCandidates.length * 0.28)],
        crackCandidates[Math.floor(crackCandidates.length * 0.76)],
      ];
      const placed = new Set();
      for (const pick of picks) {
        if (!pick) continue;
        const tag = `${pick[0]},${pick[1]}`;
        if (placed.has(tag)) continue;
        placed.add(tag);
        scene.add.image(pick[2], pick[3] - 4, 'sf_wall_cracked')
          .setDisplaySize(116, 98)
          .setAlpha(0.76)
          .setDepth(-7.4);
      }
    }
  }
}
