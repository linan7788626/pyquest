// ============================================================
// Pure Combat Combo, Cloak Trail & Hardcore Modifier Logic
// Zero Phaser dependency — shared by gameplay & headless Node tests.
// ============================================================

export const COMBO_WINDOW_MS = 680;

export const COMBO_SPECS = Object.freeze({
  1: Object.freeze({ step: 1, dmgBonus: 0, reachMult: 1.0, knockMult: 1.0, pitchMult: 1.0, arcScale: 1.0 }),
  2: Object.freeze({ step: 2, dmgBonus: 0, reachMult: 1.05, knockMult: 1.05, pitchMult: 1.12, arcScale: 1.08 }),
  3: Object.freeze({ step: 3, dmgBonus: 1, reachMult: 1.32, knockMult: 1.45, pitchMult: 1.26, arcScale: 1.32 }),
});

/** Numeric Phaser tint ints for Hero Cloak dash afterimages */
export const CLOAK_TRAIL_TINTS = Object.freeze({
  classic: 0x7ad8ff,
  azure: 0x4db8ff,
  cosmic: 0xb678ff,
  gilded: 0xffd966,
});

/**
 * Compute next sword combo step (1 -> 2 -> 3 -> 1).
 * Frozen-clock guard: requires now > lastAttackAt so frozen-time
 * hit-geometry probes always evaluate deterministic Step 1 reach.
 */
export function nextComboStep(lastStep, lastAttackAt, now, windowMs = COMBO_WINDOW_MS) {
  if (!lastStep || !Number.isFinite(lastAttackAt) || !Number.isFinite(now)) return 1;
  const dt = now - lastAttackAt;
  if (dt <= 0 || dt > windowMs) return 1;
  return lastStep >= 3 ? 1 : lastStep + 1;
}

/** Rule table for Standard vs ★ Hardcore Astronomer Mode (Step 11: true high-stakes ruleset) */
export function hardcoreModifiers(hardcore) {
  if (hardcore) {
    return {
      maxHeartsBase: 4,
      enemySpeedMult: 1.22,
      bossEnrageRatio: 0.6,
      healRunesSealed: true,
      rushStageHeal: 1,
      playerDamageMult: 2,
      enemyDamageMult: 2,
      wrongAnswerReshieldsBoss: true,
      enrageExtraWave: true,
      enrageTelegraphMult: 0.82,
    };
  }
  return {
    maxHeartsBase: 6,
    enemySpeedMult: 1.0,
    bossEnrageRatio: 0.5,
    healRunesSealed: false,
    rushStageHeal: 2,
    playerDamageMult: 1,
    enemyDamageMult: 1,
    wrongAnswerReshieldsBoss: false,
    enrageExtraWave: false,
    enrageTelegraphMult: 1.0,
  };
}

/** Pure speedrun medal tier for timed campaign / trial clears (Step 11) */
export function computeSpeedrunMedal(elapsedMs, hardcore = false) {
  const sec = Math.max(0, Math.floor((Number(elapsedMs) || 0) / 1000));
  const prefixZh = hardcore ? '★极限·' : '';
  const prefixEn = hardcore ? '★HC ' : '';
  if (sec <= 18 * 60) {
    return { id: 'gold', icon: '🥇', labelZh: `${prefixZh}星金速通`, labelEn: `${prefixEn}Gold Medal` };
  }
  if (sec <= 30 * 60) {
    return { id: 'silver', icon: '🥈', labelZh: `${prefixZh}星银速通`, labelEn: `${prefixEn}Silver Medal` };
  }
  if (sec <= 45 * 60) {
    return { id: 'bronze', icon: '🥉', labelZh: `${prefixZh}星铜速通`, labelEn: `${prefixEn}Bronze Medal` };
  }
  return { id: 'clear', icon: '✦', labelZh: `${prefixZh}试炼通关`, labelEn: `${prefixEn}Clear` };
}

/**
 * Count how many even-HP tail-drop thresholds BossSnake crossed during a hit
 * (handles both 1-dmg standard swings and 2-dmg Step-3 finishers cleanly).
 */
export function snakeTailDrops(prevHp, nextHp) {
  const before = Math.max(0, Math.floor(Number(prevHp) || 0));
  const after = Math.max(0, Math.floor(Number(nextHp) || 0));
  if (after <= 0 || after >= before) return 0;
  return Math.max(0, Math.floor((before - 1) / 2) - Math.floor((after - 1) / 2));
}

/**
 * Scale-safe toy recoil tween config that starts at resting `baseScale` at t=0
 * (preserving synchronous collider/getBounds probes) and yoyos smoothly in play.
 */
export function recoilTweenConfig(baseScale = 2) {
  const bs = Number.isFinite(baseScale) && baseScale > 0 ? baseScale : 2;
  return {
    scaleX: { from: bs, to: bs * 1.18 },
    scaleY: { from: bs, to: bs * 0.82 },
    duration: 72,
    yoyo: true,
    ease: 'Sine.easeOut',
  };
}

/**
 * Pure Moldorm Tail Core Weakpoint hit evaluator for BossSnake (Pass 50 / M70).
 * Accepts either an attack AABB (`rect: { x, y, width, height }`) or a projectile
 * point (`point: { x, y, r }`) and returns `{ hit, critDmg }`.
 */
export function evaluateSerpentTailHit({ tailX, tailY, tailRadius = 74, rect = null, point = null, baseDmg = 1 }) {
  const critDmg = Math.max(1, Math.floor(Number(baseDmg) || 1)) + 1;
  if (!Number.isFinite(tailX) || !Number.isFinite(tailY) || tailRadius <= 0) {
    return { hit: false, critDmg };
  }
  if (rect && Number.isFinite(rect.x) && Number.isFinite(rect.y) && Number.isFinite(rect.width) && Number.isFinite(rect.height)) {
    const overlap =
      rect.x < tailX + tailRadius &&
      rect.x + rect.width > tailX - tailRadius &&
      rect.y < tailY + tailRadius &&
      rect.y + rect.height > tailY - tailRadius;
    return { hit: overlap, critDmg };
  }
  if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) {
    const r = Math.max(0, Number(point.r) || 0);
    const hit = Math.hypot(point.x - tailX, point.y - tailY) <= tailRadius + r;
    return { hit, critDmg };
  }
  return { hit: false, critDmg };
}
