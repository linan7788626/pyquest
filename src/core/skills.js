// ============================================================
// Chapter-Unlocked Python Combat Skills (Q key)
// Pure module (no import-time Phaser/DOM dependency for Node tests).
// - Clear Ch. 2 (Functions)         -> `def` Slice Wave (ranged crescent, 1 dmg)
// - Clear Ch. 3 (NumPy)             -> `ndarray` Vector Spin (360° AoE, 2 dmg)
// - Clear Ch. 6 (Numerical Methods) -> `scipy` Starfall Nova (380px AoE, 3 dmg + brief guard)
// - Clear Ch. 9 (Astro Statistics)  -> `Bayes` Insight Nova (420px AoE, 3 dmg + 1 heart heal)
// ============================================================

export const SKILLS = Object.freeze({
  slice_wave: {
    id: 'slice_wave',
    unlockChapter: 2,
    nameZh: 'def 剑气波',
    nameEn: 'def Slice Wave',
    staffIcon: 'sf_item_staff_blue.webp',
    barColor: '#63d8ff',
    cooldownMs: 2400,
    damage: 1,
  },
  vector_spin: {
    id: 'vector_spin',
    unlockChapter: 3,
    nameZh: 'ndarray 向量旋斩',
    nameEn: 'ndarray Vector Spin',
    staffIcon: 'sf_item_staff_red.webp',
    barColor: '#7af5d8',
    cooldownMs: 2800,
    damage: 2,
  },
  starfall_nova: {
    id: 'starfall_nova',
    unlockChapter: 5,
    nameZh: 'scipy 星陨冲击',
    nameEn: 'scipy Starfall Nova',
    staffIcon: 'sf_item_staff_red.webp',
    barColor: '#d09bff',
    cooldownMs: 3600,
    damage: 3,
    guardMs: 650,
  },
  bayes_insight: {
    id: 'bayes_insight',
    unlockChapter: 6,
    nameZh: 'Bayes 洞察圣光',
    nameEn: 'Bayes Insight',
    staffIcon: 'sf_item_staff_gold.webp',
    barColor: '#ffe066',
    cooldownMs: 5200,
    damage: 3,
    heals: 1,
  },
});

/** Return painted Astral Staff WebP filename for a Python Chapter Skill (Pass 37 / M57) */
export function skillStaffIcon(skill) {
  return skill?.staffIcon || 'sf_item_staff_blue.webp';
}

const ORDER = [SKILLS.slice_wave, SKILLS.vector_spin, SKILLS.starfall_nova, SKILLS.bayes_insight];

export function unlockedSkills(state) {
  const prog = state?.progress || {};
  return ORDER.filter((sk) => !!prog[sk.unlockChapter]?.done);
}

export function activeSkill(state) {
  const list = unlockedSkills(state);
  return list.length ? list[list.length - 1] : null;
}

function spawnNovaRing(scene, player, fx, { radius, tint, size, damage }) {
  const tex = scene.textures?.exists('sf_vfx_spin_ring') ? 'sf_vfx_spin_ring'
    : scene.textures?.exists('vfx_gold_ring') ? 'vfx_gold_ring' : null;
  if (tex) {
    const ring = scene.add.image(player.x, player.y - 24, tex)
      .setDisplaySize(size, size)
      .setTint(tint)
      .setDepth(fx.fxDepth(scene, 1850))
      .setAlpha(0.95);
    scene.tweens.add({
      targets: ring,
      angle: 360,
      scaleX: ring.scaleX * 1.5,
      scaleY: ring.scaleY * 1.5,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }
  fx.groundImpact(scene, player.x, player.y, { tint, size: Math.round(size * 0.9) });
  scene.applyAttackBox(player.x - radius, player.y - radius, radius * 2, radius * 2, damage);
}

function spawnCardinalSkillBursts(scene, player, fx, { texKey, dist = 110, size = 148, tint = 0xffffff, duration = 380, rotateOut = false }) {
  if (!scene.textures?.exists(texKey)) return;
  const dirs = [[1, 0, 0], [-1, 0, Math.PI], [0, 1, Math.PI / 2], [0, -1, -Math.PI / 2]];
  for (const [dx, dy, ang] of dirs) {
    const sp = scene.add.image(player.x + dx * 36, player.y - 24 + dy * 36, texKey)
      .setDisplaySize(size, size)
      .setTint(tint)
      .setAlpha(0.92)
      .setDepth(fx.fxDepth(scene, 1855));
    if (rotateOut) sp.setRotation(ang);
    scene.tweens?.add({
      targets: sp,
      x: player.x + dx * dist,
      y: player.y - 24 + dy * dist,
      scaleX: sp.scaleX * 1.24,
      scaleY: sp.scaleY * 1.24,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => sp.destroy(),
    });
  }
}

/**
 * Execute an unlocked Python skill inside a live Phaser WorldScene.
 */
export function castSkill(scene, player, skillId, fx = {}) {
  if (!scene || !player) return false;
  const bonusDmg = Math.max(0, Number(fx.bonusDmg) || 0);
  const rMult = Math.max(1, Number(fx.radiusMult) || 1);
  const auraTint = fx.auraTint ?? null;
  if (skillId === 'bayes_insight') {
    spawnNovaRing(scene, player, fx, {
      radius: Math.round(420 * rMult),
      tint: auraTint || 0xa8f5ff,
      size: Math.round(540 * rMult),
      damage: SKILLS.bayes_insight.damage + bonusDmg,
    });
    spawnCardinalSkillBursts(scene, player, fx, {
      texKey: 'vfx_gold_sweep', dist: Math.round(190 * rMult), size: 176, tint: auraTint || 0xffe999, duration: 420, rotateOut: true,
    });
    if (fx.healPlayer) fx.healPlayer(SKILLS.bayes_insight.heals + (fx.healBonus || 0));
    scene.cameras?.main?.flash(140, 170, 240, 255);
    return true;
  }

  if (skillId === 'starfall_nova') {
    spawnNovaRing(scene, player, fx, {
      radius: Math.round(380 * rMult),
      tint: auraTint || 0xd0a8ff,
      size: Math.round(500 * rMult),
      damage: SKILLS.starfall_nova.damage + bonusDmg,
    });
    if (scene.textures?.exists('sf_vfx_rock_impact')) {
      const crater = scene.add.image(player.x, player.y + 8, 'sf_vfx_rock_impact')
        .setDisplaySize(290, 220)
        .setTint(0xe3b8ff)
        .setAlpha(0.92)
        .setDepth(fx.fxDepth(scene, 1842));
      scene.tweens?.add({
        targets: crater,
        scaleX: crater.scaleX * 1.32,
        scaleY: crater.scaleY * 1.32,
        alpha: 0,
        duration: 460,
        ease: 'Cubic.easeOut',
        onComplete: () => crater.destroy(),
      });
    }
    if (scene.textures?.exists('vfx_fire_burst')) {
      const burst = scene.add.image(player.x, player.y - 32, 'vfx_fire_burst')
        .setDisplaySize(240, 220)
        .setTint(0xd79cff)
        .setAlpha(0.88)
        .setDepth(fx.fxDepth(scene, 1852));
      scene.tweens?.add({
        targets: burst,
        scaleX: burst.scaleX * 1.28,
        scaleY: burst.scaleY * 1.28,
        alpha: 0,
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => burst.destroy(),
      });
    }
    fx.darkMatterBurst?.(scene, player.x, player.y - 24, 16);
    player.invulUntil = Math.max(player.invulUntil || 0, (scene.time?.now || 0) + SKILLS.starfall_nova.guardMs);
    if (scene.shakeCamera) scene.shakeCamera('medium', 140, 0.004);
    else scene.cameras?.main?.shake(140, 0.004);
    return true;
  }

  if (skillId === 'vector_spin') {
    spawnNovaRing(scene, player, fx, {
      radius: Math.round(320 * rMult),
      tint: auraTint || 0xffe066,
      size: Math.round(460 * rMult),
      damage: SKILLS.vector_spin.damage + bonusDmg,
    });
    spawnCardinalSkillBursts(scene, player, fx, {
      texKey: 'sf_vfx_ice_burst', dist: Math.round(155 * rMult), size: 138, tint: auraTint || 0xaefcf0, duration: 380,
    });
    return true;
  }

  if (skillId === 'slice_wave') {
    const dirs = { right: [1, 0, 0], left: [-1, 0, Math.PI], down: [0, 1, Math.PI / 2], up: [0, -1, -Math.PI / 2] };
    const [dx, dy, angle] = dirs[player.facing] || dirs.right;
    const tex = scene.textures?.exists('vfx_gold_sweep') ? 'vfx_gold_sweep' : 'shard';
    const waveSize = Math.round(220 * rMult);
    const wave = scene.add.image(player.x + dx * 90, player.y + dy * 90 - 30, tex)
      .setDisplaySize(waveSize, waveSize)
      .setRotation(angle)
      .setDepth(fx.fxDepth(scene, 1840))
      .setAlpha(0.95);
    if (auraTint) wave.setTint(auraTint);
    const trail = scene.textures?.exists('vfx_blue_sweep')
      ? scene.add.image(player.x + dx * 56, player.y + dy * 56 - 30, 'vfx_blue_sweep')
        .setDisplaySize(Math.round(196 * rMult), Math.round(196 * rMult))
        .setRotation(angle)
        .setDepth(fx.fxDepth(scene, 1838))
        .setAlpha(0.76)
      : null;
    const hitSet = new Set();
    const speed = 1750;
    const totalMs = 460;
    const startAt = scene.time.now;
    const boxHalf = Math.round(95 * rMult);

    const timer = scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (!wave.active || !scene.sys?.isActive()) {
          timer.remove(false);
          if (trail?.active) trail.destroy();
          return;
        }
        wave.x += dx * speed * 0.016;
        wave.y += dy * speed * 0.016;
        if (trail?.active) {
          trail.x = wave.x - dx * 34;
          trail.y = wave.y - dy * 34;
        }
        scene.applyAttackBox(wave.x - boxHalf, wave.y - boxHalf, boxHalf * 2, boxHalf * 2, SKILLS.slice_wave.damage + bonusDmg, hitSet);
        if (scene.time.now - startAt >= totalMs) {
          timer.remove(false);
          wave.destroy();
          if (trail?.active) trail.destroy();
        }
      },
    });
    scene.events.once('shutdown', () => {
      timer.remove(false);
      if (wave.active) wave.destroy();
      if (trail?.active) trail.destroy();
    });
    return true;
  }

  return false;
}
