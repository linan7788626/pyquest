// ============================================================
// Pass 23 (M43): Contextual First-Encounter Action Ribbons
// - Non-blocking one-time bilingual tips when approaching new mechanics
// - Persisted strictly in `pyquest:ribbons:v1` (NEVER touches Save v2)
// ============================================================

export const ACTION_RIBBON_STORAGE_KEY = 'pyquest:ribbons:v1';

export const ACTION_RIBBONS = Object.freeze({
  feather_jump: Object.freeze({
    id: 'feather_jump',
    zh: '🪶 提示：按 U / Z 飞羽跳跃，可凌空越过地刺与首领震波！',
    en: '🪶 Tip: Press U / Z to Feather-Jump over floor spikes & boss shockwaves!',
  }),
  astral_bow: Object.freeze({
    id: 'astral_bow',
    zh: '🏹 提示：按 I / X 射出星辰箭，可跨渊点燃火盆或远程破咏！',
    en: '🏹 Tip: Press I / X to fire Astral Arrows across chasms & interrupt casters!',
  }),
  shield_parry: Object.freeze({
    id: 'shield_parry',
    zh: '🛡️ 提示：按住 L / C 举盾（或挥剑 J）可格挡并弹反敌方法球！',
    en: '🛡️ Tip: Hold L / C to raise your Shield (or slash J) to parry projectiles!',
  }),
  barrel_lift: Object.freeze({
    id: 'barrel_lift',
    zh: '🏺 提示：靠近木桶或陶罐按 F 举起再投掷，可重创敌人！',
    en: '🏺 Tip: Press F near a barrel or clay pot to lift & hurl it at foes!',
  }),
  boomerang: Object.freeze({
    id: 'boomerang',
    zh: '🪃 提示：按 O / V 投掷疾风回旋镖：隔渊眩晕敌人、触发时之机关并卷回宝物！',
    en: '🪃 Tip: Press O / V for Gale Boomerang: stun foes, hit switches & fetch loot!',
  }),
});

export function loadSeenRibbons(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const out = new Set();
  if (!storage || typeof storage.getItem !== 'function') return out;
  try {
    const raw = storage.getItem(ACTION_RIBBON_STORAGE_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const id of parsed) {
        if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(ACTION_RIBBONS, id)) {
          out.add(id);
        }
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return out;
}

export function markRibbonSeen(
  id,
  seenSet = new Set(),
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
) {
  if (!id || !Object.prototype.hasOwnProperty.call(ACTION_RIBBONS, id)) return false;
  if (seenSet.has(id)) return false;
  seenSet.add(id);
  if (storage && typeof storage.setItem === 'function') {
    try {
      storage.setItem(ACTION_RIBBON_STORAGE_KEY, JSON.stringify([...seenSet]));
    } catch {
      // ignore quota/private-mode storage errors
    }
  }
  return true;
}

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/**
 * Pure contextual evaluator: returns the highest-priority unseen action ribbon
 * matching the player's current nearby encounter, or null if none applies.
 */
export function evaluateContextualRibbon({
  playerX = 0,
  playerY = 0,
  shielding = false,
  spikeTraps = [],
  shockwaveActive = false,
  braziers = [],
  enemies = [],
  projectiles = [],
  breakables = [],
  timedSwitches = [],
  seenSet = new Set(),
} = {}) {
  // 1. Floor spikes or active Boss shockwave -> Roc's Feather Jump (U / Z)
  if (!seenSet.has('feather_jump')) {
    if (shockwaveActive) return ACTION_RIBBONS.feather_jump;
    for (let i = 0; i < spikeTraps.length; i++) {
      const sp = spikeTraps[i];
      if (sp && distSq(playerX, playerY, sp.x, sp.y) <= 300 * 300) {
        return ACTION_RIBBONS.feather_jump;
      }
    }
  }

  // 2. Unlit brazier or arcane mage caster -> Astral Bow (I / X)
  if (!seenSet.has('astral_bow')) {
    for (let i = 0; i < braziers.length; i++) {
      const br = braziers[i];
      if (br && !br.lit && distSq(playerX, playerY, br.x, br.y) <= 440 * 440) {
        return ACTION_RIBBONS.astral_bow;
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      if (en && !en.dead && en.active !== false && en.variant === 'mage' && distSq(playerX, playerY, en.x, en.y) <= 440 * 440) {
        return ACTION_RIBBONS.astral_bow;
      }
    }
  }

  // 3. Incoming enemy projectile while unshielded -> Shield Guard / Parry (L / C)
  if (!seenSet.has('shield_parry') && !shielding) {
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const px = pr?.sprite?.x ?? pr?.x;
      const py = pr?.sprite?.y ?? pr?.y;
      if (pr && !pr.reflected && Number.isFinite(px) && Number.isFinite(py) && distSq(playerX, playerY, px, py) <= 340 * 340) {
        return ACTION_RIBBONS.shield_parry;
      }
    }
  }

  // 4. Nearby unbroken barrel or clay pot -> Lift & Throw (F)
  if (!seenSet.has('barrel_lift')) {
    for (let i = 0; i < breakables.length; i++) {
      const b = breakables[i];
      if (b && !b.broken && (b.kind === 'barrel' || b.kind === 'clay_pot') && distSq(playerX, playerY, b.x, b.y) <= 230 * 230) {
        return ACTION_RIBBONS.barrel_lift;
      }
    }
  }

  // 5. Nearby Timed Hourglass Switch -> Gale Boomerang (O / V)
  if (!seenSet.has('boomerang')) {
    for (let i = 0; i < timedSwitches.length; i++) {
      const ts = timedSwitches[i];
      if (ts && !ts.completed && distSq(playerX, playerY, ts.x, ts.y) <= 240 * 240) {
        return ACTION_RIBBONS.boomerang;
      }
    }
  }

  return null;
}
