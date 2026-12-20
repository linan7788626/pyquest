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
    cooldownMs: 2400,
    damage: 1,
  },
  vector_spin: {
    id: 'vector_spin',
    unlockChapter: 3,
    nameZh: 'ndarray 向量旋斩',
    nameEn: 'ndarray Vector Spin',
    cooldownMs: 2800,
    damage: 2,
  },
  starfall_nova: {
    id: 'starfall_nova',
    unlockChapter: 6,
    nameZh: 'scipy 星陨冲击',
    nameEn: 'scipy Starfall Nova',
    cooldownMs: 3600,
    damage: 3,
    guardMs: 650,
  },
  bayes_insight: {
    id: 'bayes_insight',
    unlockChapter: 9,
    nameZh: 'Bayes 洞察圣光',
    nameEn: 'Bayes Insight',
    cooldownMs: 5200,
    damage: 3,
    heals: 1,
  },
});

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

/**
 * Execute an unlocked Python skill inside a live Phaser WorldScene.
 */
export function castSkill(scene, player, skillId, fx) {
  if (!scene || !player) return false;
  if (skillId === 'bayes_insight') {
    spawnNovaRing(scene, player, fx, {
      radius: 420, tint: 0xa8f5ff, size: 540, damage: SKILLS.bayes_insight.damage,
    });
    if (fx.healPlayer) fx.healPlayer(SKILLS.bayes_insight.heals);
    scene.cameras?.main?.flash(140, 170, 240, 255);
    return true;
  }

  if (skillId === 'starfall_nova') {
    spawnNovaRing(scene, player, fx, {
      radius: 380, tint: 0xd0a8ff, size: 500, damage: SKILLS.starfall_nova.damage,
    });
    fx.darkMatterBurst?.(scene, player.x, player.y - 24, 16);
    player.invulUntil = Math.max(player.invulUntil || 0, (scene.time?.now || 0) + SKILLS.starfall_nova.guardMs);
    if (scene.shakeCamera) scene.shakeCamera('medium', 140, 0.004);
    else scene.cameras?.main?.shake(140, 0.004);
    return true;
  }

  if (skillId === 'vector_spin') {
    spawnNovaRing(scene, player, fx, {
      radius: 320, tint: 0xffe066, size: 460, damage: SKILLS.vector_spin.damage,
    });
    return true;
  }

  if (skillId === 'slice_wave') {
    const dirs = { right: [1, 0, 0], left: [-1, 0, Math.PI], down: [0, 1, Math.PI / 2], up: [0, -1, -Math.PI / 2] };
    const [dx, dy, angle] = dirs[player.facing] || dirs.right;
    const tex = scene.textures?.exists('vfx_gold_sweep') ? 'vfx_gold_sweep' : 'shard';
    const wave = scene.add.image(player.x + dx * 90, player.y + dy * 90 - 30, tex)
      .setDisplaySize(220, 220)
      .setRotation(angle)
      .setDepth(fx.fxDepth(scene, 1840))
      .setAlpha(0.95);
    const hitSet = new Set();
    const speed = 1750;
    const totalMs = 460;
    const startAt = scene.time.now;

    const timer = scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (!wave.active || !scene.sys?.isActive()) { timer.remove(false); return; }
        wave.x += dx * speed * 0.016;
        wave.y += dy * speed * 0.016;
        scene.applyAttackBox(wave.x - 95, wave.y - 95, 190, 190, SKILLS.slice_wave.damage, hitSet);
        if (scene.time.now - startAt >= totalMs) {
          timer.remove(false);
          wave.destroy();
        }
      },
    });
    scene.events.once('shutdown', () => { timer.remove(false); if (wave.active) wave.destroy(); });
    return true;
  }

  return false;
}
