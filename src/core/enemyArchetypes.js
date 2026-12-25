// ============================================================
// Enemy Archetypes & Zelda Kit Counterplay (Step 10B)
// Pure ESM module (zero Phaser / DOM dependency — Node tested):
// - Armored Front (`skeleton`): blocks frontal basic swings; countered
//   by Boomerang stun, flanking behind, 3-hit finisher, or Boosted strikes.
// - Swift Flier (`bat`): takes 2× crit + ground-stun from Astral Bow arrows.
// - Charging Hopper (`boar`): takes 2× crit + stagger from Roc's Feather Aerial Slash.
// - Projectile Caster (`goblin`, `mage`): takes 2× counter damage from reflected bolts.
// ============================================================

export const ENEMY_ARCHETYPES = Object.freeze({
  skeleton: Object.freeze({
    role: 'armored_front',
    counterHintZh: '🛡️ 正面铁甲格挡！用回旋镖(O)眩晕、绕背或三连终结斩破防',
    counterHintEn: '🛡️ Front armor blocked! Stun with Boomerang (O), flank behind, or use 3-hit Finisher',
  }),
  bat: Object.freeze({
    role: 'flier',
    critTagZh: '🏹 制空暴击！',
    critTagEn: '🏹 Air Crit!',
  }),
  boar: Object.freeze({
    role: 'hopper_charger',
    critTagZh: '🪶 飞羽破冲！',
    critTagEn: '🪶 Aerial Counter!',
  }),
  goblin: Object.freeze({
    role: 'projectile_slinger',
    critTagZh: '⚡ 弹幕反杀！',
    critTagEn: '⚡ Reflected Crit!',
  }),
  mage: Object.freeze({
    role: 'projectile_caster',
    critTagZh: '⚡ 咒弹反制！',
    critTagEn: '⚡ Spell Counter!',
  }),
});

/** Returns true if an attacker at (fromX, fromY) strikes inside the enemy's frontal 120° shield cone. */
export function isFrontalAttack({ enemyX = 0, enemyY = 0, enemyFacing = 'down', fromX = 0, fromY = 0 } = {}) {
  const dx = fromX - enemyX;
  const dy = fromY - enemyY;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return false;
  const dirs = {
    right: [1, 0],
    left: [-1, 0],
    down: [0, 1],
    up: [0, -1],
  };
  const [fx, fy] = dirs[enemyFacing] || dirs.down;
  const dot = (dx / len) * fx + (dy / len) * fy;
  return dot >= 0.45; // ~63° half-angle frontal guard cone
}

/**
 * Evaluate kit counterplay for an incoming hit against a non-boss enemy.
 * Returns { blocked, finalDmg, bonusStunMs, crit, tagZh, tagEn, reason }.
 */
export function evaluateEnemyArchetypeHit({
  variant = 'slime',
  dmg = 1,
  enemyX = 0,
  enemyY = 0,
  enemyFacing = 'down',
  fromX = 0,
  fromY = 0,
  isStunned = false,
  isArrow = false,
  isBoomerang = false,
  isAerial = false,
  isReflected = false,
  isSkill = false,
  comboStep = 1,
  boosted = false,
} = {}) {
  const baseDmg = Math.max(1, Math.round(Number(dmg) || 1));

  // 1. Armored Front (`skeleton`): frontal basic sword swings clang off unless stunned/flanked/finisher/boosted/skill/boomerang
  if (variant === 'skeleton') {
    const bypassesArmor = isStunned || isBoomerang || isSkill || isReflected || boosted || comboStep >= 3 || isAerial;
    if (!bypassesArmor && isFrontalAttack({ enemyX, enemyY, enemyFacing, fromX, fromY })) {
      return {
        blocked: true,
        finalDmg: 0,
        bonusStunMs: 0,
        crit: false,
        tagZh: ENEMY_ARCHETYPES.skeleton.counterHintZh,
        tagEn: ENEMY_ARCHETYPES.skeleton.counterHintEn,
        reason: 'armored_front',
      };
    }
    if (!isFrontalAttack({ enemyX, enemyY, enemyFacing, fromX, fromY }) && !isStunned && !isArrow) {
      return {
        blocked: false,
        finalDmg: baseDmg + 1,
        bonusStunMs: 320,
        crit: true,
        tagZh: '⚔️ 绕背破甲！',
        tagEn: '⚔️ Backstab Crit!',
        reason: 'flank_crit',
      };
    }
  }

  // 2. Swift Flier (`bat`): Astral Bow arrows deal 2× crit & ground them
  if (variant === 'bat' && isArrow) {
    return {
      blocked: false,
      finalDmg: baseDmg * 2,
      bonusStunMs: 900,
      crit: true,
      tagZh: ENEMY_ARCHETYPES.bat.critTagZh,
      tagEn: ENEMY_ARCHETYPES.bat.critTagEn,
      reason: 'air_crit',
    };
  }

  // 3. Charging Hopper (`boar`): Roc's Feather Aerial Slash deals 2× counter crit
  if (variant === 'boar' && isAerial) {
    return {
      blocked: false,
      finalDmg: baseDmg * 2,
      bonusStunMs: 850,
      crit: true,
      tagZh: ENEMY_ARCHETYPES.boar.critTagZh,
      tagEn: ENEMY_ARCHETYPES.boar.critTagEn,
      reason: 'aerial_crit',
    };
  }

  // 4. Projectile Casters (`goblin`, `mage`): Reflected bolts deal 2× counter damage
  if ((variant === 'goblin' || variant === 'mage') && isReflected) {
    return {
      blocked: false,
      finalDmg: baseDmg * 2,
      bonusStunMs: 650,
      crit: true,
      tagZh: ENEMY_ARCHETYPES[variant].critTagZh,
      tagEn: ENEMY_ARCHETYPES[variant].critTagEn,
      reason: 'reflected_crit',
    };
  }

  return {
    blocked: false,
    finalDmg: baseDmg,
    bonusStunMs: 0,
    crit: false,
    tagZh: '',
    tagEn: '',
    reason: 'normal',
  };
}
