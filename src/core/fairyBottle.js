// ============================================================
// Link's Awakening Starlight Fairy Bottle & Starforged Temper (Pass 69 / M89)
// Pure domain module (zero Phaser / DOM dependency; Node unit-testable).
// Gives late-game Star Coins (G.coins) lasting tactical value while keeping
// VALID_RELIC_IDS.length === 2 and default new-game death flow untouched.
// ============================================================

export const FAIRY_BOTTLE_COST = 18;
export const MAX_FAIRY_BOTTLES = 1;
export const FAIRY_REVIVE_HEARTS = 3;
export const STARFORGED_TEMPER_COST = 10;
export const STARFORGED_TEMPER_MS = 25000;

/**
 * Evaluate whether the player can purchase a Starlight Fairy Bottle.
 * Sealed in ★ Hardcore mode so hardcore runs remain strict.
 */
export function canPurchaseFairyBottle(state) {
  if (!state || typeof state !== 'object') return { canBuy: false, reason: 'invalid' };
  if (state.hardcore) return { canBuy: false, reason: 'hardcore_sealed' };
  if ((state.fairyBottles || 0) >= MAX_FAIRY_BOTTLES) return { canBuy: false, reason: 'full' };
  if ((state.coins || 0) < FAIRY_BOTTLE_COST) return { canBuy: false, reason: 'insufficient' };
  return { canBuy: true, reason: 'ok' };
}

/**
 * Spend Star Coins to bottle a Starlight Fairy (max 1 carried).
 */
export function purchaseFairyBottle(state) {
  const check = canPurchaseFairyBottle(state);
  if (!check.canBuy) return { ok: false, reason: check.reason, iconKey: null };
  state.coins = Math.max(0, (state.coins || 0) - FAIRY_BOTTLE_COST);
  state.fairyBottles = Math.min(MAX_FAIRY_BOTTLES, (state.fairyBottles || 0) + 1);
  return { ok: true, reason: 'purchased', iconKey: 'sf_item_potion_blue' };
}

/**
 * Attempt automatic Fairy Revival when hearts drop to <= 0.
 * Never activates in ★ Hardcore mode or when fairyBottles === 0.
 */
export function tryConsumeFairyRevival(state) {
  if (!state || state.hardcore) return { revived: false, restoredHearts: 0 };
  if ((state.fairyBottles || 0) < 1) return { revived: false, restoredHearts: 0 };
  if ((state.hearts ?? 1) > 0) return { revived: false, restoredHearts: 0 };
  state.fairyBottles = Math.max(0, (state.fairyBottles || 0) - 1);
  const cap = Math.max(1, Number(state.maxHearts) || 6);
  state.hearts = Math.min(cap, FAIRY_REVIVE_HEARTS);
  return { revived: true, restoredHearts: state.hearts };
}

/**
 * Spend Star Coins at Blacksmith Doran for a 25s Starforged Blade Temper.
 */
export function purchaseStarforgedTemper(state) {
  if (!state || typeof state !== 'object') return { ok: false, reason: 'invalid', durationMs: 0 };
  if ((state.coins || 0) < STARFORGED_TEMPER_COST) {
    return { ok: false, reason: 'insufficient', durationMs: 0 };
  }
  state.coins = Math.max(0, (state.coins || 0) - STARFORGED_TEMPER_COST);
  return { ok: true, reason: 'tempered', durationMs: STARFORGED_TEMPER_MS };
}
