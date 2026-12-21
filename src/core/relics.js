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
    descEn: 'Python Skill cooldown -20%, gentle 155px pickup magnet',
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
  const hasSun = hasRelic(state, 'solar_amulet');
  const hasMoon = hasRelic(state, 'lunar_astrolabe');
  return {
    arrowSpeedMult: hasSun ? ASTRAL_RELICS.solar_amulet.arrowSpeedMult : 1,
    empowerBonusMs: hasSun ? ASTRAL_RELICS.solar_amulet.empowerBonusMs : 0,
    skillCooldownMult: hasMoon ? ASTRAL_RELICS.lunar_astrolabe.skillCooldownMult : 1,
    magnetRadius: hasMoon ? ASTRAL_RELICS.lunar_astrolabe.magnetRadius : 0,
  };
}
