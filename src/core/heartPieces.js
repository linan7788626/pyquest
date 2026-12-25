// ============================================================
// Classic Link's Awakening 4 Pieces of Heart Progression (Pass 52 / M72)
// Pure domain logic — zero Phaser/DOM imports (Node unit-testable).
// - 4 collectible Pieces of Heart hidden across odd-numbered chapters
//   that do not hold a Secret Chest (Ch. 3, 5, 7, 9).
// - Collecting 4/4 pieces fuses into a full Heart Container (+1 permanent
//   maxHearts & full heal), persisted additively in Save v2 `heartPieces`.
// ============================================================

export const HEART_PIECES = Object.freeze([
  Object.freeze({
    id: 'hp_c3',
    chapterId: 3,
    nameZh: '林荫星神殿 · 心之碎片',
    nameEn: 'Whispering Shrine · Piece of Heart',
  }),
  Object.freeze({
    id: 'hp_c5',
    chapterId: 4,
    nameZh: '熔火玄武台 · 心之碎片',
    nameEn: 'Forge Basalt Terrace · Piece of Heart',
  }),
  Object.freeze({
    id: 'hp_c7',
    chapterId: 5,
    nameZh: '古苔信号台 · 心之碎片',
    nameEn: 'Mossfall Signal Ridge · Piece of Heart',
  }),
  Object.freeze({
    id: 'hp_c9',
    chapterId: 6,
    nameZh: '星穹深空湾 · 心之碎片',
    nameEn: 'Starlight Halo Rim · Piece of Heart',
  }),
]);

export const HEART_PIECES_PER_VESSEL = 4;

export const VALID_HEART_PIECE_IDS = Object.freeze(HEART_PIECES.map((p) => p.id));

const BY_ID = Object.freeze(Object.fromEntries(HEART_PIECES.map((p) => [p.id, p])));
const BY_CHAPTER = Object.freeze(Object.fromEntries(HEART_PIECES.map((p) => [p.chapterId, p])));

/** Look up the Piece of Heart hidden in a given chapter (or null if none) */
export function heartPieceForChapter(chapterId) {
  return BY_CHAPTER[Number(chapterId)] || null;
}

/** Read current Heart Piece collection counts safely from any game-state or save object */
export function getHeartPieceStatus(state) {
  const raw = state?.heartPieces;
  const hasId = (id) => Boolean(raw?.has?.(id) || (Array.isArray(raw) && raw.includes(id)));
  const count = VALID_HEART_PIECE_IDS.filter(hasId).length;
  const completedContainers = Math.floor(count / HEART_PIECES_PER_VESSEL);
  const quarter = count % HEART_PIECES_PER_VESSEL;
  return {
    count,
    total: HEART_PIECES.length,
    quarter,
    perVessel: HEART_PIECES_PER_VESSEL,
    completedContainers,
    hasId,
  };
}

/**
 * Collect a Piece of Heart into `state`.
 * - Pieces 1..3: heal +1 heart (unless hardcore heal runes are sealed)
 * - Every 4th piece: permanently increments `maxHearts` (+1) and refills hearts!
 */
export function collectHeartPiece(state, pieceId) {
  const piece = BY_ID[pieceId];
  if (!state || !piece) {
    return { ok: false, reason: 'invalid', piece: null, count: 0, quarter: 0, completedContainer: false };
  }
  if (!state.heartPieces || typeof state.heartPieces.add !== 'function') {
    state.heartPieces = new Set(Array.isArray(state.heartPieces) ? state.heartPieces : []);
  }
  if (state.heartPieces.has(piece.id)) {
    const st = getHeartPieceStatus(state);
    return { ok: false, reason: 'already_collected', piece, count: st.count, quarter: st.quarter, completedContainer: false };
  }
  state.heartPieces.add(piece.id);
  const st = getHeartPieceStatus(state);
  const completedContainer = st.count > 0 && st.count % HEART_PIECES_PER_VESSEL === 0;
  if (completedContainer) {
    state.maxHearts = (state.maxHearts || 6) + 1;
    state.hearts = state.maxHearts;
  } else if (!state.hardcore && Number.isFinite(state.hearts) && Number.isFinite(state.maxHearts)) {
    state.hearts = Math.min(state.maxHearts, state.hearts + 1);
  }
  return {
    ok: true,
    piece,
    count: st.count,
    total: st.total,
    quarter: st.quarter,
    completedContainer,
  };
}
