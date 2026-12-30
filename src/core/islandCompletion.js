// ============================================================
// Koholint Island 100% Explorer Completion Tracker (Pass 56 / M76)
// Pure domain module (zero Phaser / DOM imports; Node unit-testable).
// Tracks all 5 exploration & campaign pillars (32 milestones total):
//   - 11 Campaign Chapters Cleared
//   -  5 Secret Treasure Chests
//   -  4 Pieces of Heart
//   -  2 Astral Relics (Nova Village Forge & General Store)
//   - 10 Combat & Exploration Bounties
// Plus Pantheon Boss Rush status & next-discovery clue!
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { SECRET_CHESTS } from './treasures.js';
import { HEART_PIECES, getHeartPieceStatus } from './heartPieces.js';
import { ASTRAL_RELICS, VALID_RELIC_IDS } from './relics.js';
import { BOUNTIES } from './bounties.js';

export const TOTAL_CAMPAIGN_CHAPTERS = CHAPTERS.length;

function hasInCollection(col, id) {
  if (!col) return false;
  if (typeof col.has === 'function') return col.has(id);
  if (Array.isArray(col)) return col.includes(id);
  return false;
}

/**
 * Compute unified 100% Koholint Island explorer completion summary from game state.
 * Safe with partial/empty state objects.
 */
export function computeIslandCompletion(state = {}, bossRushBest = null) {
  let chaptersCleared = 0;
  let firstUnclearedChapter = null;
  for (let id = 1; id <= TOTAL_CAMPAIGN_CHAPTERS; id++) {
    if (state?.progress?.[id]?.done) chaptersCleared++;
    else if (firstUnclearedChapter == null) firstUnclearedChapter = id;
  }

  const chestList = Object.values(SECRET_CHESTS).sort((a, b) => a.chapterId - b.chapterId);
  const openedCol = state?.chestsOpened ?? state?.chests;
  const chestsFound = chestList.filter((c) => hasInCollection(openedCol, c.id)).length;
  const chestsTotal = chestList.length;

  const hpStatus = getHeartPieceStatus(state);
  const heartPiecesFound = hpStatus.count;
  const heartPiecesTotal = hpStatus.total;

  const relicsFound = VALID_RELIC_IDS.filter((id) => hasInCollection(state?.relics, id)).length;
  const relicsTotal = VALID_RELIC_IDS.length;

  const bountiesUnlocked = BOUNTIES.filter((b) => hasInCollection(state?.bounties, b.id)).length;
  const bountiesTotal = BOUNTIES.length;

  const earned = chaptersCleared + chestsFound + heartPiecesFound + relicsFound + bountiesUnlocked;
  const total = TOTAL_CAMPAIGN_CHAPTERS + chestsTotal + heartPiecesTotal + relicsTotal + bountiesTotal;
  const completionPct = total > 0 ? Math.round((earned / total) * 100) : 0;
  const bossRushCleared = Boolean(
    bossRushBest && (bossRushBest.bestMs != null || bossRushBest.hardcoreBestMs != null)
  );

  // Earliest uncollected Secret Chest or Piece of Heart ordered by chapterId
  const missingCollectibles = [
    ...chestList
      .filter((c) => !hasInCollection(openedCol, c.id))
      .map((c) => ({ kind: 'chest', chapterId: c.chapterId, nameZh: c.nameZh, nameEn: c.nameEn })),
    ...HEART_PIECES
      .filter((p) => !hpStatus.hasId(p.id))
      .map((p) => ({ kind: 'heart_piece', chapterId: p.chapterId, nameZh: p.nameZh, nameEn: p.nameEn })),
  ].sort((a, b) => a.chapterId - b.chapterId);

  const missingRelicId = VALID_RELIC_IDS.find((id) => !hasInCollection(state?.relics, id)) || null;
  const missingBounty = BOUNTIES.find((b) => !hasInCollection(state?.bounties, b.id)) || null;

  function nextDiscoveryHint(lang = 'zh') {
    const isEn = lang === 'en';
    if (missingCollectibles.length > 0) {
      const next = missingCollectibles[0];
      if (next.kind === 'chest') {
        return isEn
          ? `Next discovery: Ch.${next.chapterId} Secret Chest (${next.nameEn})`
          : `下一探索线索：第 ${next.chapterId} 章隐藏宝箱（${next.nameZh}）`;
      }
      return isEn
        ? `Next discovery: Ch.${next.chapterId} Piece of Heart (${next.nameEn})`
        : `下一探索线索：第 ${next.chapterId} 章心之碎片（${next.nameZh}）`;
    }
    if (missingRelicId) {
      const rel = ASTRAL_RELICS[missingRelicId];
      return isEn
        ? `Next discovery: Visit Nova Village for ${rel.nameEn}`
        : `下一探索线索：前往诺瓦村兑换「${rel.nameZh}」`;
    }
    if (firstUnclearedChapter != null) {
      return isEn
        ? `Next milestone: Clear Chapter ${firstUnclearedChapter} Boss Lair`
        : `下一主线里程碑：挑战第 ${firstUnclearedChapter} 章首领巢穴`;
    }
    if (missingBounty) {
      return isEn
        ? `Next bounty: ${missingBounty.nameEn} — ${missingBounty.descEn}`
        : `下一探索悬赏：${missingBounty.nameZh} — ${missingBounty.descZh}`;
    }
    return isEn
      ? '✨ 100% Koholint Island Grand Explorer — every secret on the island discovered!'
      : '✨ 100% 星海孤岛大探索家达成 — 孤岛全秘宝与悬赏悉数收集！';
  }

  return {
    chaptersCleared,
    chaptersTotal: TOTAL_CAMPAIGN_CHAPTERS,
    chestsFound,
    chestsTotal,
    heartPiecesFound,
    heartPiecesTotal,
    relicsFound,
    relicsTotal,
    bountiesUnlocked,
    bountiesTotal,
    earned,
    total,
    completionPct,
    bossRushCleared,
    nextDiscoveryHint,
  };
}
