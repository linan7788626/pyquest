// ============================================================
// Chapter-Unlocked Python Combat Skills (Q key)
// Pure module (no import-time Phaser/DOM dependency for Node tests).
// - Clear Ch. 2 (Functions) -> `def` Slice Wave (ranged golden crescent)
// - Clear Ch. 3 (NumPy)     -> `ndarray` Vector Spin (360° AoE slash)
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
});

const ORDER = [SKILLS.slice_wave, SKILLS.vector_spin];

export function unlockedSkills(state) {
  const prog = state?.progress || {};
  return ORDER.filter((sk) => !!prog[sk.unlockChapter]?.done);
}

export function activeSkill(state) {
  const list = unlockedSkills(state);
  return list.length ? list[list.length - 1] : null;
}

/**
 * Execute an unlocked Python skill inside a live Phaser WorldScene.
 */
export function castSkill(scene, player, skillId, fx) {
  if (!scene || !player) return false;
  if (skillId === 'vector_spin') {
    const tex = scene.textures?.exists('sf_vfx_spin_ring') ? 'sf_vfx_spin_ring'
      : scene.textures?.exists('vfx_gold_ring') ? 'vfx_gold_ring' : null;
    if (tex) {
      const ring = scene.add.image(player.x, player.y - 24, tex)
        .setDisplaySize(460, 460)
        .setDepth(fx.fxDepth(scene, 1850))
        .setAlpha(0.95);
      scene.tweens.add({
        targets: ring,
        angle: 360,
        scaleX: ring.scaleX * 1.45,
        scaleY: ring.scaleY * 1.45,
        alpha: 0,
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }
    fx.groundImpact(scene, player.x, player.y, { tint: 0xffe066, size: 380 });
    const radius = 320;
    scene.applyAttackBox(player.x - radius, player.y - radius, radius * 2, radius * 2, SKILLS.vector_spin.damage);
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
