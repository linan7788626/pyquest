// ============================================================
// Zelda Multi-Phase Boss Grammar & Hit-Feel Helpers (Step 10B)
// Pure logic + safe Phaser 4 visual helpers:
// - 7 Unique Boss HP scaling (16 -> 30 HP), item weakpoints,
//   Phase-2 Crystal Re-Shield trigger & timed quiz stagger window
// - Crisp Phaser 4 white hit-flash (Canvas-guarded TintModes.FILL)
// - Radial fill-up ground telegraph rings for exact slam readability
// ============================================================

export const BOSS_STAGGER_HITSTOP_MS = 150;
export const BOSS_STAGGER_BASE_MS = 4500;
export const PHASE2_QUIZ_BONUS_SEC = 25;

/** Distinct Zelda-grade Boss tuning across all 7 unique boss archetypes. */
export const BOSS_TUNING = Object.freeze({
  slime: Object.freeze({
    maxHp: 16,
    weakItem: 'sword',
    weakHintZh: '护盾破除后用三连终结斩与跳劈重创史莱姆王！',
    weakHintEn: 'Use 3-hit Finishers and jump-slashes once the shield shatters!',
  }),
  snake: Object.freeze({
    maxHp: 18,
    weakItem: 'bow',
    weakHintZh: '🏹 星辰弓射中尾部发光核心可双倍破防并触发硬直！',
    weakHintEn: '🏹 Hit the glowing tail core with Astral Bow arrows to stagger!',
  }),
  crimson_knight: Object.freeze({
    maxHp: 20,
    weakItem: 'boomerang',
    weakHintZh: '🪃 疾风回旋镖可瞬间破除骑士防御姿态并延长硬直！',
    weakHintEn: '🪃 Gale Boomerang breaks Crimson Knight guard for a stagger crit!',
  }),
  titan: Object.freeze({
    maxHp: 24,
    weakItem: 'feather',
    weakHintZh: '🪶 用洛克鸟之羽跃过熔岩震荡环并施展飞羽跳劈！',
    weakHintEn: "🪶 Vault the molten shockwaves with Roc's Feather and counter with Aerial Slash!",
  }),
  moss_guardian: Object.freeze({
    maxHp: 24,
    weakItem: 'feather',
    weakHintZh: '🪶 跃过根脉震波并用举盾/挥剑反弹孢子星弹！',
    weakHintEn: '🪶 Vault root shockwaves & parry spectral spore volleys back!',
  }),
  caster: Object.freeze({
    maxHp: 22,
    weakItem: 'bow',
    weakHintZh: '🏹 在大法师蓄力咏唱时用星辰箭打断，触发暴击硬直！',
    weakHintEn: '🏹 Interrupt Archmage channeling with an Astral Arrow for a stagger crit!',
  }),
  dragon: Object.freeze({
    maxHp: 26,
    weakItem: 'bow',
    weakHintZh: '🏹 顶住暗物质引力，用星辰箭打断星焰吐息触发硬直！',
    weakHintEn: '🏹 Resist the Dark-Halo pull and interrupt Starfire with Astral Arrows!',
  }),
  mirror: Object.freeze({
    maxHp: 30,
    weakItem: 'boomerang',
    weakHintZh: '🪃 辨认脚下金印真身，用回旋镖横扫幻象并迎战终焉二阶段！',
    weakHintEn: '🪃 Spot the golden verification sigil, sweep decoys with Boomerang, and break Eclipse Phase 2!',
  }),
});

export function bossMaxHpFor(bossType, { isBossRush = false } = {}) {
  const base = BOSS_TUNING[bossType]?.maxHp ?? 16;
  // Keep 7-stage Boss Rush crisp and fast (~12–16 HP per boss) while campaign bosses feel grand!
  return isBossRush ? Math.max(10, Math.round(base * 0.62)) : base;
}

/**
 * Evaluate whether a campaign Boss should raise its Phase-2 Crystal Re-Shield.
 * Skips Boss Rush (unshielded speedrun gauntlet) and E2E-pinned bosses (`knockUntil > 1e9`).
 */
export function shouldTriggerPhase2Reshield({
  hp = 10,
  maxHp = 16,
  alreadyTriggered = false,
  isBossRush = false,
  pinned = false,
  enrageRatio = 0.5,
} = {}) {
  if (alreadyTriggered || isBossRush || pinned || hp <= 0 || maxHp <= 0) return false;
  return hp <= Math.ceil(maxHp * enrageRatio);
}

/**
 * Evaluate Zelda dungeon-item weakpoint interactions against an unshielded Boss.
 */
export function evaluateBossWeakpointHit({
  bossType = 'slime',
  isArrow = false,
  isBoomerang = false,
  isAerial = false,
  isTelegraphing = false,
  isStaggered = false,
  staggerMult = 1,
} = {}) {
  // Hits during a post-quiz stagger window deal +1 bonus critical damage!
  if (isStaggered) {
    return {
      weakHit: true,
      bonusDmg: 1,
      staggerMs: 0,
      bonusBp: 0,
      tagZh: '⚡ 破防暴击！',
      tagEn: '⚡ STAGGER CRIT!',
    };
  }
  const sMult = Math.max(1, Number(staggerMult) || 1);
  if (bossType === 'crimson_knight' && isBoomerang) {
    return {
      weakHit: true,
      bonusDmg: 1,
      staggerMs: Math.round(1600 * sMult),
      bonusBp: 1,
      tagZh: '🪃 回旋破盾！+1 BP',
      tagEn: '🪃 GUARD BROKEN! +1 BP',
    };
  }
  if ((bossType === 'titan' || bossType === 'moss_guardian') && isAerial) {
    return {
      weakHit: true,
      bonusDmg: 1,
      staggerMs: Math.round(1200 * sMult),
      bonusBp: 1,
      tagZh: '🪶 飞羽重劈！+1 BP',
      tagEn: '🪶 AERIAL BREAKER! +1 BP',
    };
  }
  if ((bossType === 'dragon' || bossType === 'caster') && isArrow && isTelegraphing) {
    return {
      weakHit: true,
      bonusDmg: 2,
      staggerMs: Math.round(1800 * sMult),
      bonusBp: 1,
      tagZh: '🏹 咏唱打断！+1 BP',
      tagEn: '🏹 CHANNEL INTERRUPT! +1 BP',
    };
  }
  return {
    weakHit: false,
    bonusDmg: 0,
    staggerMs: 0,
    bonusBp: 0,
    tagZh: '',
    tagEn: '',
  };
}

/**
 * Phaser 4 safe white hit-flash (replaces deprecated v3 setTintFill).
 * Uses TintModes.FILL in WebGL and graceful tint fallback in Canvas.
 */
export function flashSpriteWhite(scene, sprite, PhaserRef, durationMs = 85, onRestore = null) {
  if (!scene || !sprite || !sprite.active) return;
  const isWebGL = scene.renderer?.type === 2;
  sprite.setTint?.(0xffffff);
  if (isWebGL && typeof sprite.setTintMode === 'function' && PhaserRef?.TintModes?.FILL !== undefined) {
    sprite.setTintMode(PhaserRef.TintModes.FILL);
  }
  scene.time?.delayedCall?.(durationMs, () => {
    if (!sprite || !sprite.active) return;
    if (isWebGL && typeof sprite.setTintMode === 'function' && PhaserRef?.TintModes?.MULTIPLY !== undefined) {
      sprite.setTintMode(PhaserRef.TintModes.MULTIPLY);
    }
    if (typeof onRestore === 'function') onRestore();
    else sprite.clearTint?.();
  });
}

/**
 * Draw a Link's Awakening / Nintendo-grade filled ground telegraph with
 * a visible expanding inner fill-up timer ring so players read exact impact timing.
 */
export function drawFilledGroundTelegraph(gfx, {
  x,
  y,
  maxRadius = 280,
  progress = 0.5,
  color = 0xff704d,
  fillAlpha = 0.22,
} = {}) {
  if (!gfx) return;
  const p = Math.max(0.04, Math.min(1, Number(progress) || 0));
  const innerR = Math.max(14, maxRadius * p);
  gfx.clear();
  // Outer danger footprint
  gfx.fillStyle(color, fillAlpha * 0.45);
  gfx.fillCircle(x, y, maxRadius);
  gfx.lineStyle(5, color, 0.72);
  gfx.strokeCircle(x, y, maxRadius);
  // Expanding inner timer fill (reaches outer rim at impact!)
  gfx.fillStyle(color, fillAlpha * (0.65 + 0.55 * p));
  gfx.fillCircle(x, y, innerR);
  gfx.lineStyle(4, 0xfff3c4, 0.85);
  gfx.strokeCircle(x, y, innerR);
}
