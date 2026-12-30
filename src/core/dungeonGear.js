// ============================================================
// Zelda Dungeon Item Gating & Small-Key Progression (Step 10B)
// Pure core module (zero Phaser / DOM dependency — Node tested):
// - Turns Bow, Boomerang, Roc's Feather, and Pegasus Sprint into
//   genuine "ITEM GET!" dungeon unlocks with celebratory chest moments.
// - Backwards-compatible: existing saves, Boss Rush, and classroom
//   `?week=N` jumps automatically unlock all prior chapter gear.
// ============================================================

export const DUNGEON_ITEMS = Object.freeze({
  bow: Object.freeze({
    id: 'bow',
    unlockChapter: 2,
    keyHint: 'I / X',
    iconKey: 'sf_ui_icon_bow',
    nameZh: '星辰反曲弓',
    nameEn: 'Astral Recurve Bow',
    descZh: '按 I / X 射出越渊星箭，点燃远方火盆并重创飞行敌人！',
    descEn: 'Press I / X to fire chasm-crossing arrows that light braziers & crit fliers!',
  }),
  boomerang: Object.freeze({
    id: 'boomerang',
    unlockChapter: 3,
    keyHint: 'O / V',
    iconKey: 'sf_ui_icon_boomerang',
    nameZh: '疾风回旋镖',
    nameEn: 'Gale Boomerang',
    descZh: '按 O / V 掷出回旋镖，眩晕重甲正面敌人并隔墙激活星晶！',
    descEn: 'Press O / V to stun armored enemies, fetch loot, and flip distant crystals!',
  }),
  feather: Object.freeze({
    id: 'feather',
    unlockChapter: 4,
    keyHint: 'U / Z',
    iconKey: 'sf_item_rocs_feather',
    nameZh: '洛克鸟之羽',
    nameEn: "Roc's Feather",
    descZh: '按 U / Z 纵身跃过地刺与 Boss 震荡环，空中按 J 施展飞羽跳劈！',
    descEn: 'Press U / Z to vault floor spikes & boss shockwaves; press J mid-air for an Aerial Slash!',
  }),
  boots: Object.freeze({
    id: 'boots',
    unlockChapter: 5,
    keyHint: 'Shift (长按)',
    iconKey: 'sf_item_pegasus_boots',
    nameZh: '飞马疾行靴',
    nameEn: 'Pegasus Boots',
    descZh: '长按 Shift / K 蓄力冲撞，粉碎路障并高速突越脆裂地板！',
    descEn: 'Hold Shift / K to unleash a Pegasus Sprint-Charge that smashes obstacles & clears crumbling floors!',
  }),
});

export const VALID_GEAR_IDS = Object.freeze(Object.keys(DUNGEON_ITEMS));

export function isValidUnlockedGear(arr) {
  if (arr == null) return true;
  if (!Array.isArray(arr)) return false;
  return arr.every((id) => VALID_GEAR_IDS.includes(id));
}

export function ensureDungeonInventory(state) {
  if (!state) return;
  if (!state.unlockedGear || typeof state.unlockedGear.has !== 'function') {
    state.unlockedGear = new Set(Array.isArray(state.unlockedGear) ? state.unlockedGear.filter((id) => VALID_GEAR_IDS.includes(id)) : []);
  }
  if (!state.dungeonKeys || typeof state.dungeonKeys !== 'object') {
    state.dungeonKeys = {};
  }
  if (!state.openedKeyDoors || typeof state.openedKeyDoors.has !== 'function') {
    state.openedKeyDoors = new Set(Array.isArray(state.openedKeyDoors) ? state.openedKeyDoors : []);
  }
}

/** Auto-unlock prior chapter signature gear when loading advanced saves or classroom ?week=N jumps. */
export function syncDungeonGearFromProgress(state) {
  if (!state) return;
  ensureDungeonInventory(state);
  const curCh = Number(state.current) || 1;
  for (const item of Object.values(DUNGEON_ITEMS)) {
    const chDone = Boolean(state.progress?.[item.unlockChapter]?.done);
    if (chDone || curCh > item.unlockChapter) {
      state.unlockedGear.add(item.id);
    }
  }
}

/**
 * Returns true if the player has unlocked `itemId`.
 * - Always true inside Boss Rush gauntlet so all 7 bosses have full counterplay.
 * - Also true if the player already cleared the item's chapter or jumped past it.
 */
export function hasDungeonItem(state, itemId, { isBossRush = false } = {}) {
  const spec = DUNGEON_ITEMS[itemId];
  if (!spec) return true;
  if (isBossRush) return true;
  if (!state) return false;
  if (state.unlockedGear?.has?.(itemId)) return true;
  if (state.progress?.[spec.unlockChapter]?.done) return true;
  if ((Number(state.current) || 1) > spec.unlockChapter) return true;
  return false;
}

export function unlockDungeonItem(state, itemId) {
  const spec = DUNGEON_ITEMS[itemId];
  if (!state || !spec) return { ok: false, item: null, newlyUnlocked: false };
  ensureDungeonInventory(state);
  const newlyUnlocked = !state.unlockedGear.has(itemId);
  state.unlockedGear.add(itemId);
  return { ok: true, item: spec, newlyUnlocked };
}

export function grantDungeonSmallKey(state, dungeonKey, keyChestId) {
  if (!state || !dungeonKey) return { ok: false, keys: 0 };
  ensureDungeonInventory(state);
  if (keyChestId && state.chestsOpened?.has?.(keyChestId)) {
    return { ok: false, alreadyOpened: true, keys: state.dungeonKeys[dungeonKey] || 0 };
  }
  if (keyChestId) {
    if (!state.chestsOpened) state.chestsOpened = new Set();
    state.chestsOpened.add(keyChestId);
  }
  state.dungeonKeys[dungeonKey] = (state.dungeonKeys[dungeonKey] || 0) + 1;
  return { ok: true, keys: state.dungeonKeys[dungeonKey] };
}

export function tryUnlockKeyDoor(state, dungeonKey, doorId) {
  if (!state || !dungeonKey || !doorId) return { ok: false, reason: 'invalid' };
  ensureDungeonInventory(state);
  if (state.openedKeyDoors.has(doorId)) return { ok: true, alreadyOpen: true };
  const held = state.dungeonKeys[dungeonKey] || 0;
  if (held <= 0) return { ok: false, reason: 'no_key', keys: 0 };
  state.dungeonKeys[dungeonKey] = held - 1;
  state.openedKeyDoors.add(doorId);
  return { ok: true, alreadyOpen: false, keysRemaining: state.dungeonKeys[dungeonKey] };
}
