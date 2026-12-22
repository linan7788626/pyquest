// ============================================================
// 6-Stage Pantheon Post-Game Boss Rush Gauntlet (Pure Core Logic)
// Persists independent Normal & ★ Hardcore personal best records
// in `pyquest:bossrush` outside campaign save `pyquest:save:v2`.
// ============================================================

export const BOSS_RUSH_KEY = 'pyquest:bossrush';

export const BOSS_RUSH_STAGES = [
  {
    stage: 1,
    type: 'slime',
    nameZh: '语法骑士王',
    nameEn: 'Syntax Knight King',
    subZh: '第 1 / 6 关 · 重刃冲锋',
    subEn: 'Stage 1 / 6 · Heavy Blade Charge',
    epithetZh: '诺瓦熔金守卫 · 第一关',
    epithetEn: 'Crimson Warden of Syntax · Stage 1',
    moodTint: 0xff8b6b,
    particleTint: 0xffa06b,
  },
  {
    stage: 2,
    type: 'snake',
    nameZh: '递归巨蛇',
    nameEn: 'Recursion Serpent',
    subZh: '第 2 / 6 关 · 游走尾迹',
    subEn: 'Stage 2 / 6 · Slithering Tail',
    epithetZh: '翡翠洞窟古蟒 · 第二关',
    epithetEn: 'Emerald Cavern Coil · Stage 2',
    moodTint: 0x66e0a3,
    particleTint: 0x7effbe,
  },
  {
    stage: 3,
    type: 'moss_guardian',
    nameZh: '古苔瀑灵神卫',
    nameEn: 'Ancient Moss Guardian',
    subZh: '第 3 / 6 关 · 根脉震波与孢子潮',
    subEn: 'Stage 3 / 6 · Root Slam & Spore Tide',
    epithetZh: '翡翠瀑殿古卫 · 第三关',
    epithetEn: 'Verdant Waterfall Warden · Stage 3',
    moodTint: 0x52e0b8,
    particleTint: 0x80ffd4,
  },
  {
    stage: 4,
    type: 'caster',
    nameZh: '傅里叶幻影',
    nameEn: 'Fourier Phantom',
    subZh: '第 4 / 6 关 · 频域星弹',
    subEn: 'Stage 4 / 6 · Spectral Volley',
    epithetZh: '频域星律贤者 · 第四关',
    epithetEn: 'Harmonic Spectrum Mage · Stage 4',
    moodTint: 0xb58cff,
    particleTint: 0xd0adff,
  },
  {
    stage: 5,
    type: 'titan',
    nameZh: '暗物质泰坦',
    nameEn: 'Dark Matter Titan',
    subZh: '第 5 / 6 关 · 引力震荡',
    subEn: 'Stage 5 / 6 · Gravity Shockwave',
    epithetZh: '引力晕环巨像 · 第五关',
    epithetEn: 'Gravity Halo Colossus · Stage 5',
    moodTint: 0x7098ff,
    particleTint: 0x8fb8ff,
  },
  {
    stage: 6,
    type: 'mirror',
    nameZh: '幻觉镜像王',
    nameEn: 'Hallucination Sovereign',
    subZh: '最终关 6 / 6 · 虚实幻影',
    subEn: 'Final Stage 6 / 6 · Phantom Decoys',
    epithetZh: '星金终焉镜主 · 最终关',
    epithetEn: 'Gilded Mirage Sovereign · Final Stage',
    moodTint: 0xffd86b,
    particleTint: 0xffe994,
  },
];

const RANK_ORDER = { B: 1, A: 2, S: 3, 'S+': 4 };

// Pass 31 (M51): 6-Biome Pantheon Boss Rush Arena Themes (progressive corner brazier ignition + Crimson Supply Caches)
export const BOSS_RUSH_STAGE_THEMES = Object.freeze([
  Object.freeze({
    stage: 1,
    floorTint: 0xff8b6b,
    ambient: 0x201736,
    brazierLitCount: 1,
    spawnsSupplyCache: false,
    bannerZh: '熔金石窟',
    bannerEn: 'Crimson Grotto',
  }),
  Object.freeze({
    stage: 2,
    floorTint: 0x66e0a3,
    ambient: 0x162924,
    brazierLitCount: 2,
    spawnsSupplyCache: false,
    bannerZh: '翡翠蛇窟',
    bannerEn: 'Serpent Crypt',
  }),
  Object.freeze({
    stage: 3,
    floorTint: 0x52e0b8,
    ambient: 0x122620,
    brazierLitCount: 2,
    spawnsSupplyCache: true,
    bannerZh: '苔瀑神庭',
    bannerEn: 'Moss Waterfall Sanctum',
  }),
  Object.freeze({
    stage: 4,
    floorTint: 0xb58cff,
    ambient: 0x1e193b,
    brazierLitCount: 3,
    spawnsSupplyCache: false,
    bannerZh: '频域星殿',
    bannerEn: 'Harmonic Observatory',
  }),
  Object.freeze({
    stage: 5,
    floorTint: 0x7098ff,
    ambient: 0x161d3a,
    brazierLitCount: 4,
    spawnsSupplyCache: true,
    bannerZh: '引力熔炉',
    bannerEn: 'Gravity Forge',
  }),
  Object.freeze({
    stage: 6,
    floorTint: 0xffd86b,
    ambient: 0x261d14,
    brazierLitCount: 4,
    spawnsSupplyCache: false,
    bannerZh: '星金终殿',
    bannerEn: 'Royal Eclipse Sanctum',
  }),
]);

export function getBossRushStageTheme(stageNumber = 1) {
  const idx = Math.max(0, Math.min(BOSS_RUSH_STAGE_THEMES.length - 1, Math.floor(Number(stageNumber) || 1) - 1));
  return BOSS_RUSH_STAGE_THEMES[idx];
}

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
  if (ms <= 95000 && dmg <= 2) return 'S+';
  if (ms <= 140000 && dmg <= 5) return 'S';
  if (ms <= 210000) return 'A';
  return 'B';
}

export function loadBossRushBest() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(BOSS_RUSH_KEY) : null;
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;

    const hasNormal = Number.isFinite(d.bestMs) && d.bestMs >= 0;
    const hasHardcore = Number.isFinite(d.hardcoreBestMs) && d.hardcoreBestMs >= 0;
    if (!hasNormal && !hasHardcore) return null;

    return {
      bestMs: hasNormal ? Math.floor(d.bestMs) : null,
      bestRank: hasNormal ? (RANK_ORDER[d.bestRank] ? d.bestRank : 'B') : null,
      clears: hasNormal ? (Number.isInteger(d.clears) && d.clears > 0 ? d.clears : 1) : 0,
      hardcoreBestMs: hasHardcore ? Math.floor(d.hardcoreBestMs) : null,
      hardcoreBestRank: hasHardcore ? (RANK_ORDER[d.hardcoreBestRank] ? d.hardcoreBestRank : 'B') : null,
      hardcoreClears: hasHardcore ? (Number.isInteger(d.hardcoreClears) && d.hardcoreClears > 0 ? d.hardcoreClears : 1) : 0,
    };
  } catch {
    return null;
  }
}

export function saveBossRushRecord({ elapsedMs, rank, hardcore = false }) {
  const ms = Math.max(0, Math.floor(Number(elapsedMs) || 0));
  const safeRank = RANK_ORDER[rank] ? rank : computeBossRushRank(ms, 0);
  const prev = loadBossRushBest();
  const base = prev || {
    bestMs: null, bestRank: null, clears: 0,
    hardcoreBestMs: null, hardcoreBestRank: null, hardcoreClears: 0,
  };

  let isNewBest = false;
  const record = { ...base };
  if (hardcore) {
    isNewBest = base.hardcoreBestMs == null || ms < base.hardcoreBestMs;
    record.hardcoreBestMs = isNewBest ? ms : base.hardcoreBestMs;
    record.hardcoreBestRank = !base.hardcoreBestRank
      ? safeRank
      : (RANK_ORDER[safeRank] > RANK_ORDER[base.hardcoreBestRank] ? safeRank : base.hardcoreBestRank);
    record.hardcoreClears = (base.hardcoreClears || 0) + 1;
  } else {
    isNewBest = base.bestMs == null || ms < base.bestMs;
    record.bestMs = isNewBest ? ms : base.bestMs;
    record.bestRank = !base.bestRank
      ? safeRank
      : (RANK_ORDER[safeRank] > RANK_ORDER[base.bestRank] ? safeRank : base.bestRank);
    record.clears = (base.clears || 0) + 1;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BOSS_RUSH_KEY, JSON.stringify(record));
    }
  } catch { /* ignore storage quota */ }
  return { record, isNewBest };
}
