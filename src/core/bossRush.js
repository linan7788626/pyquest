// ============================================================
// 5-Stage Post-Game Boss Rush Gauntlet (Pure Core Logic)
// Persists personal best time & rank in `pyquest:bossrush`
// independently of campaign save `pyquest:save:v2`.
// ============================================================

export const BOSS_RUSH_KEY = 'pyquest:bossrush';

export const BOSS_RUSH_STAGES = [
  {
    stage: 1,
    type: 'slime',
    nameZh: '语法骑士王',
    nameEn: 'Syntax Knight King',
    subZh: '第 1 / 5 关 · 重刃冲锋',
    subEn: 'Stage 1 / 5 · Heavy Blade Charge',
  },
  {
    stage: 2,
    type: 'snake',
    nameZh: '递归巨蛇',
    nameEn: 'Recursion Serpent',
    subZh: '第 2 / 5 关 · 游走尾迹',
    subEn: 'Stage 2 / 5 · Slithering Tail',
  },
  {
    stage: 3,
    type: 'caster',
    nameZh: '傅里叶幻影',
    nameEn: 'Fourier Phantom',
    subZh: '第 3 / 5 关 · 频域星弹',
    subEn: 'Stage 3 / 5 · Spectral Volley',
  },
  {
    stage: 4,
    type: 'titan',
    nameZh: '暗物质泰坦',
    nameEn: 'Dark Matter Titan',
    subZh: '第 4 / 5 关 · 引力震荡',
    subEn: 'Stage 4 / 5 · Gravity Shockwave',
  },
  {
    stage: 5,
    type: 'mirror',
    nameZh: '幻觉镜像王',
    nameEn: 'Hallucination Sovereign',
    subZh: '最终关 5 / 5 · 虚实幻影',
    subEn: 'Final Stage 5 / 5 · Phantom Decoys',
  },
];

const RANK_ORDER = { B: 1, A: 2, S: 3, 'S+': 4 };

export function formatRushTime(ms) {
  const safe = Math.max(0, Math.floor(Number(ms) || 0));
  const tenths = Math.floor(safe / 100) % 10;
  const totalSec = Math.floor(safe / 1000);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
}

export function computeBossRushRank(elapsedMs, damageTaken = 0) {
  const ms = Math.max(0, Number(elapsedMs) || 0);
  const dmg = Math.max(0, Number(damageTaken) || 0);
  if (ms <= 80000 && dmg <= 2) return 'S+';
  if (ms <= 120000 && dmg <= 5) return 'S';
  if (ms <= 180000) return 'A';
  return 'B';
}

export function loadBossRushBest() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(BOSS_RUSH_KEY) : null;
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    if (!Number.isFinite(d.bestMs) || d.bestMs < 0) return null;
    const bestRank = RANK_ORDER[d.bestRank] ? d.bestRank : 'B';
    const clears = Number.isInteger(d.clears) && d.clears > 0 ? d.clears : 1;
    return { bestMs: Math.floor(d.bestMs), bestRank, clears };
  } catch {
    return null;
  }
}

export function saveBossRushRecord({ elapsedMs, rank }) {
  const ms = Math.max(0, Math.floor(Number(elapsedMs) || 0));
  const safeRank = RANK_ORDER[rank] ? rank : computeBossRushRank(ms, 0);
  const prev = loadBossRushBest();
  const isNewBest = !prev || ms < prev.bestMs;
  const bestRank = !prev
    ? safeRank
    : (RANK_ORDER[safeRank] > RANK_ORDER[prev.bestRank] ? safeRank : prev.bestRank);
  const record = {
    bestMs: isNewBest ? ms : prev.bestMs,
    bestRank,
    clears: (prev?.clears || 0) + 1,
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BOSS_RUSH_KEY, JSON.stringify(record));
    }
  } catch { /* ignore storage quota */ }
  return { record, isNewBest };
}
