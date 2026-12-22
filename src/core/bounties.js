// ============================================================
// Gameplay & Exploration Mastery Bounties
// Pure module (zero Phaser dependency) for triggers, Study Report,
// and live non-blocking HUD toast notifications.
// ============================================================

export const BOUNTIES = [
  {
    id: 'bush_harvester',
    icon: '🌿',
    nameZh: '草丛清道夫',
    nameEn: 'Bush Harvester',
    descZh: '挥剑斩破 5 处草丛或木桶',
    descEn: 'Slash 5 bushes or barrels',
  },
  {
    id: 'orb_parry',
    icon: '⚡',
    nameZh: '剑刃弹反师',
    nameEn: 'Spellblade Parry',
    descZh: '挥剑反弹敌方魔法弹幕',
    descEn: 'Parry an enemy projectile with your sword',
  },
  {
    id: 'crystal_spark',
    icon: '💎',
    nameZh: '星光共鸣者',
    nameEn: 'Starlight Resonator',
    descZh: '击亮巢穴水晶信标或触发双晶共鸣',
    descEn: 'Activate a lair Crystal Beacon or Resonance',
  },
  {
    id: 'streak_three',
    icon: '🔥',
    nameZh: '连击星火',
    nameEn: 'Triple Streak',
    descZh: '达成 3 次连续首次答对',
    descEn: 'Reach a 3× first-try answer streak',
  },
  {
    id: 'flawless_boss',
    icon: '🛡️',
    nameZh: '无伤讨伐',
    nameEn: 'Flawless Boss Clear',
    descZh: '本章零受伤击败 BOSS',
    descEn: 'Defeat a chapter Boss with 0 damage taken',
  },
  {
    id: 'treasure_hunter',
    icon: '🗝️',
    nameZh: '秘境寻宝家',
    nameEn: 'Treasure Hunter',
    descZh: '开启任意一座隐藏宝箱',
    descEn: 'Discover and open a secret treasure chest',
  },
  {
    id: 'sky_vaulter',
    icon: '🪶',
    nameZh: '飞羽踏空者',
    nameEn: "Roc's Vaulter",
    descZh: '用羽毛跳跃（U/Z）越过地刺或 BOSS 震波',
    descEn: 'Vault a floor spike trap or Boss shockwave with Roc’s Feather (U/Z)',
  },
  {
    id: 'sharpshooter',
    icon: '🏹',
    nameZh: '星弓神射手',
    nameEn: 'Astral Sharpshooter',
    descZh: '用星辰弓（I/X）远程点燃火盆或破咏暴击 BOSS',
    descEn: 'Ignite a brazier from range or land a Bow Interrupt Crit on a Boss',
  },
  {
    id: 'hurricane_spin',
    icon: '🌪️',
    nameZh: '旋风剑圣',
    nameEn: 'Hurricane Blademaster',
    descZh: '按住 J / 空格蓄力释放 360° 旋风回旋斩',
    descEn: 'Hold J / Space to charge and unleash a 360° Hurricane Spin Slash',
  },
  {
    id: 'gale_boomerang',
    icon: '🪃',
    nameZh: '疾风回旋客',
    nameEn: 'Gale Boomerang Ace',
    descZh: '用疾风回旋镖（O/V）眩晕敌人或隔空触发机关/卷回宝物',
    descEn: 'Stun a foe, trigger a switch, or fetch loot with the Gale Boomerang (O/V)',
  },
];

const BOUNTY_BY_ID = Object.fromEntries(BOUNTIES.map((b) => [b.id, b]));

/**
 * Unlock a gameplay bounty idempotently.
 * Dispatches `pyquest:bounty` only on first unlock so HUD shows one toast.
 */
export function unlockBounty(G, id) {
  const bounty = BOUNTY_BY_ID[id];
  if (!bounty || !G) return null;
  if (!G.bounties) G.bounties = new Set();
  if (G.bounties.has(id)) return null;
  G.bounties.add(id);
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:bounty', { detail: { bounty } }));
  }
  return bounty;
}

export function listBounties(G) {
  return BOUNTIES.map((b) => ({
    ...b,
    unlocked: !!G?.bounties?.has(b.id),
  }));
}
