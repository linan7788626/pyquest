// ============================================================
// Secret Treasure Chests, Heart Containers & Hero Cloak Tints
// Pure module (zero Phaser dependency) for gameplay & unit tests.
// ============================================================

export const HERO_CLOAKS = {
  classic: {
    id: 'classic',
    nameZh: '勇者红披风',
    nameEn: 'Hero Classic',
    tint: null,
    swatch: '#c94a4a',
  },
  azure: {
    id: 'azure',
    nameZh: '星海青披风',
    nameEn: 'Celestial Azure',
    tint: 0xa4e2ff,
    swatch: '#4db8ff',
  },
  cosmic: {
    id: 'cosmic',
    nameZh: '暗物质紫披风',
    nameEn: 'Cosmic Violet',
    tint: 0xdcc2ff,
    swatch: '#b678ff',
  },
  gilded: {
    id: 'gilded',
    nameZh: '星金勇者披风',
    nameEn: 'Gilded Star',
    tint: 0xffe9a3,
    swatch: '#f5be3d',
  },
};

export const VALID_CLOAK_IDS = Object.keys(HERO_CLOAKS);

/** 5 secret Zelda-style chests hidden across the 11-chapter campaign */
export const SECRET_CHESTS = {
  chest_ch2: {
    id: 'chest_ch2',
    chapterId: 2,
    reward: 'heart',
    nameZh: '心之容器',
    nameEn: 'Heart Container',
  },
  chest_ch4: {
    id: 'chest_ch4',
    chapterId: 4,
    reward: 'cloak',
    cloakId: 'azure',
    nameZh: '星海青披风',
    nameEn: 'Celestial Azure Cloak',
  },
  chest_ch6: {
    id: 'chest_ch6',
    chapterId: 6,
    reward: 'heart',
    nameZh: '心之容器',
    nameEn: 'Heart Container',
  },
  chest_ch8: {
    id: 'chest_ch8',
    chapterId: 8,
    reward: 'cloak',
    cloakId: 'cosmic',
    nameZh: '暗物质紫披风',
    nameEn: 'Cosmic Violet Cloak',
  },
  chest_ch10: {
    id: 'chest_ch10',
    chapterId: 10,
    reward: 'cloak',
    cloakId: 'gilded',
    nameZh: '星金勇者披风',
    nameEn: 'Gilded Star Cloak',
  },
};

export function chestForChapter(chapterId) {
  return Object.values(SECRET_CHESTS).find((c) => c.chapterId === chapterId) || null;
}

export function getActiveCloak(G) {
  const id = G?.activeCloak;
  return HERO_CLOAKS[id] || HERO_CLOAKS.classic;
}

export function equipCloak(G, cloakId) {
  if (!HERO_CLOAKS[cloakId]) return false;
  if (!G?.unlockedCloaks?.has(cloakId)) return false;
  G.activeCloak = cloakId;
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:cloak', { detail: { cloakId } }));
  }
  return true;
}

/**
 * Open a secret chest idempotently and award its Heart Container or Hero Cloak.
 * Returns the chest descriptor on first open, or null if already opened/unknown.
 */
export function openSecretChest(G, chestId) {
  const chest = SECRET_CHESTS[chestId];
  if (!chest || !G) return null;
  if (!G.chestsOpened) G.chestsOpened = new Set();
  if (G.chestsOpened.has(chestId)) return null;
  G.chestsOpened.add(chestId);

  if (chest.reward === 'heart') {
    G.maxHearts = Math.min(12, (G.maxHearts || 6) + 1);
    G.hearts = G.maxHearts;
  } else if (chest.reward === 'cloak' && HERO_CLOAKS[chest.cloakId]) {
    if (!G.unlockedCloaks) G.unlockedCloaks = new Set(['classic']);
    G.unlockedCloaks.add(chest.cloakId);
    G.activeCloak = chest.cloakId;
    if (typeof document !== 'undefined') {
      document.dispatchEvent(new CustomEvent('pyquest:cloak', { detail: { cloakId: chest.cloakId } }));
    }
  }
  return chest;
}
