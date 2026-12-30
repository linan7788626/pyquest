// ============================================================
// Collectible Astral Star Coins & Permanent Koholint Relics (Pass 13 / M33)
// Pure ESM module (zero Phaser / DOM dependencies; unit-tested in Node).
// ============================================================

export const ASTRAL_RELICS = Object.freeze({
  solar_amulet: Object.freeze({
    id: 'solar_amulet',
    cost: 12,
    iconKey: 'sf_item_amulet_sun',
    vendor: 'blacksmith_doran',
    nameZh: '日冕护符',
    nameEn: 'Solar Crest Amulet',
    descZh: '星辰弓箭速 +20%，星光赋能持续时间 +3 秒',
    descEn: 'Astral Bow arrow speed +20%, Starlight Empowerment +3s',
    arrowSpeedMult: 1.2,
    empowerBonusMs: 3000,
  }),
  lunar_astrolabe: Object.freeze({
    id: 'lunar_astrolabe',
    cost: 12,
    iconKey: 'sf_item_amulet_moon',
    vendor: 'shopkeeper_boli',
    nameZh: '月影星盘',
    nameEn: 'Lunar Astrolabe',
    descZh: 'Python 战技冷却 -20%，周围 155px 掉落物自动磁吸',
    descEn: 'Python Skill cooldown -20%, gentle 180px pickup magnet',
    skillCooldownMult: 0.8,
    magnetRadius: 155,
  }),
});

export const VALID_RELIC_IDS = Object.freeze(Object.keys(ASTRAL_RELICS));

export function hasRelic(state, relicId) {
  return Boolean(state?.relics?.has?.(relicId));
}

export function canPurchaseRelic(state, relicId) {
  const spec = ASTRAL_RELICS[relicId];
  if (!spec || !state) return false;
  if (hasRelic(state, relicId)) return false;
  return (state.coins || 0) >= spec.cost;
}

/**
 * Spend Star Coins to permanently unlock an Astral Relic (idempotent).
 * Returns { ok, reason, relic }.
 */
export function purchaseRelic(state, relicId) {
  const spec = ASTRAL_RELICS[relicId];
  if (!spec || !state) return { ok: false, reason: 'invalid', relic: null };
  if (!state.relics) state.relics = new Set();
  if (state.relics.has(relicId)) return { ok: false, reason: 'owned', relic: spec };
  const coins = state.coins || 0;
  if (coins < spec.cost) return { ok: false, reason: 'insufficient', relic: spec };
  state.coins = coins - spec.cost;
  state.relics.add(relicId);
  return { ok: true, reason: 'purchased', relic: spec };
}

/** Compute combined passive gameplay modifiers from unlocked Astral Relics */
export function getRelicModifiers(state) {
  const pickupRadius = hasRelic(state, 'lunar_astrolabe') ? 180 : 132;
  const hasSun = hasRelic(state, 'solar_amulet');
  const hasMoon = hasRelic(state, 'lunar_astrolabe');
  return {
    arrowSpeedMult: hasSun ? ASTRAL_RELICS.solar_amulet.arrowSpeedMult : 1,
    empowerBonusMs: hasSun ? ASTRAL_RELICS.solar_amulet.empowerBonusMs : 0,
    skillCooldownMult: hasMoon ? ASTRAL_RELICS.lunar_astrolabe.skillCooldownMult : 1,
    magnetRadius: hasMoon ? ASTRAL_RELICS.lunar_astrolabe.magnetRadius : 0,
  };
}

/** Resolve classic Zelda currency visual tier from Star Coin drop amount (1=Coin, 2-4=Emerald, 5-7=Ruby, 8-9=Stack, 10+=Jackpot) */
export function resolveCoinDropTier(amount = 1) {
  const n = Number(amount) || 1;
  if (n >= 10) {
    return { tier: 'jackpot', textureKey: 'sf_loot_coins_stack_2', size: 84, tint: 0xffe885, color: '#ffe885' };
  }
  if (n >= 8) {
    return { tier: 'stack', textureKey: 'sf_loot_coins_stack_1', size: 78, tint: 0xffdc73, color: '#ffdc73' };
  }
  if (n >= 5) {
    return { tier: 'ruby', textureKey: 'sf_loot_gem_red', size: 74, tint: 0xff6b8b, color: '#ff8da6' };
  }
  if (n >= 2) {
    return { tier: 'emerald', textureKey: 'sf_loot_gem_green', size: 70, tint: 0x6bf2a8, color: '#7ef7b4' };
  }
  return { tier: 'coin', textureKey: 'sf_loot_coin', size: 66, tint: 0xffe066, color: '#ffe066' };
}

/** Resolve evolving Koholint HUD Sword & Shield visual tiers (1..3) from chapter mastery, chests & relics */
export function resolveHeroGearTier(state) {
  let highestChapter = Math.max(1, Number(state?.current) || 1);
  if (state?.progress && typeof state.progress === 'object') {
    for (const [k, v] of Object.entries(state.progress)) {
      const chId = Number(k);
      if (Number.isFinite(chId) && chId > 0) {
        const reach = v?.done ? chId + 1 : chId;
        if (reach > highestChapter) highestChapter = reach;
      }
    }
  }
  const hasSun = hasRelic(state, 'solar_amulet');
  const hasMoon = hasRelic(state, 'lunar_astrolabe');
  const relicCount = (hasSun ? 1 : 0) + (hasMoon ? 1 : 0);
  const openedSet = state?.chestsOpened ?? state?.chests;
  const chestCount = openedSet?.size ?? (Array.isArray(openedSet) ? openedSet.length : 0);

  const swordTier = (hasSun || highestChapter >= 8) ? 3 : (relicCount >= 1 || highestChapter >= 4) ? 2 : 1;
  const shieldTier = (hasMoon || highestChapter >= 9) ? 3 : (chestCount >= 1 || highestChapter >= 5) ? 2 : 1;

  return {
    swordTier,
    shieldTier,
    swordIcon: swordTier === 3 ? 'sf_ui_icon_sword_3.png' : swordTier === 2 ? 'sf_ui_icon_sword_2.png' : 'sf_ui_icon_sword.png',
    shieldIcon: shieldTier === 3 ? 'sf_ui_icon_shield_3.png' : shieldTier === 2 ? 'sf_ui_icon_shield_2.png' : 'sf_ui_icon_shield.png',
  };
}
