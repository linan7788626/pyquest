// ============================================================
// 7-Stage Pantheon Post-Game Boss Rush Gauntlet (Pure Core Logic)
// Showcases all 7 unique painted boss archetypes back-to-back!
// Persists independent Normal & ★ Hardcore personal best records
// in `pyquest:bossrush` outside campaign save `pyquest:save:v2`.
// ============================================================

export const BOSS_RUSH_KEY = 'pyquest:bossrush';

export const BOSS_RUSH_STAGES = [
  {
    stage: 1,
    type: 'slime',
    nameZh: '数据史莱姆王',
    nameEn: 'Royal Data Slime King',
    subZh: '第 1 / 7 关 · 皇冠震荡',
    subEn: 'Stage 1 / 7 · Royal Bounce Slam',
    epithetZh: '碧冠数据之王 · 第一关',
    epithetEn: 'Crowned Sovereign of Data · Stage 1',
    moodTint: 0x5ce0d8,
    particleTint: 0x7ef7eb,
  },
  {
    stage: 2,
    type: 'snake',
    nameZh: '递归巨蛇',
    nameEn: 'Recursion Serpent',
    subZh: '第 2 / 7 关 · 装甲蛇尾',
    subEn: 'Stage 2 / 7 · Armored Tail Core',
    epithetZh: '翡翠洞窟古蟒 · 第二关',
    epithetEn: 'Emerald Cavern Coil · Stage 2',
    moodTint: 0x66e0a3,
    particleTint: 0x7effbe,
  },
  {
    stage: 3,
    type: 'crimson_knight',
    nameZh: '语法骑士王',
    nameEn: 'Crimson Syntax Knight',
    subZh: '第 3 / 7 关 · 重刃冲锋',
    subEn: 'Stage 3 / 7 · Heavy Blade Charge',
    epithetZh: '诺瓦熔金守卫 · 第三关',
    epithetEn: 'Crimson Warden of Syntax · Stage 3',
    moodTint: 0xff8b6b,
    particleTint: 0xffa06b,
  },
  {
    stage: 4,
    type: 'moss_guardian',
    nameZh: '古苔瀑灵神卫',
    nameEn: 'Ancient Moss Guardian',
    subZh: '第 4 / 7 关 · 根脉震波与孢子潮',
    subEn: 'Stage 4 / 7 · Root Slam & Spore Tide',
    epithetZh: '翡翠瀑殿古卫 · 第四关',
    epithetEn: 'Verdant Waterfall Warden · Stage 4',
    moodTint: 0x52e0b8,
    particleTint: 0x80ffd4,
  },
  {
    stage: 5,
    type: 'caster',
    nameZh: '傅里叶幻影',
    nameEn: 'Fourier Astral Archmage',
    subZh: '第 5 / 7 关 · 频域星弹',
    subEn: 'Stage 5 / 7 · Spectral Volley',
    epithetZh: '频域星律贤者 · 第五关',
    epithetEn: 'Harmonic Spectrum Mage · Stage 5',
    moodTint: 0xb58cff,
    particleTint: 0xd0adff,
  },
  {
    stage: 6,
    type: 'mirror',
    nameZh: '幻觉镜像王',
    nameEn: 'Hallucination Mirage Golem',
    subZh: '第 6 / 7 关 · 虚实幻影',
    subEn: 'Stage 6 / 7 · Phantom Decoys',
    epithetZh: '星金终焉镜主 · 第六关',
    epithetEn: 'Gilded Mirage Sovereign · Stage 6',
    moodTint: 0xffd86b,
    particleTint: 0xffe994,
  },
  {
    stage: 7,
    type: 'dragon',
    nameZh: '星穹引力幻龙',
    nameEn: 'Celestial Astral Dragon',
    subZh: '最终关 7 / 7 · 暗物质引力与星焰',
    subEn: 'Final Stage 7 / 7 · Gravity Halo & Starfire',
    epithetZh: '星穹暗物质圣龙 · 最终关',
    epithetEn: 'Celestial Dark-Halo Dragon · Final Stage',
    moodTint: 0x8fa8ff,
    particleTint: 0xb8c8ff,
  },
];

const RANK_ORDER = { B: 1, A: 2, S: 3, 'S+': 4 };

// Pass 58 (M78): 7-Biome Pantheon Boss Rush Arena Themes (progressive corner brazier ignition + Crimson Supply Caches)
export const BOSS_RUSH_STAGE_THEMES = Object.freeze([
  Object.freeze({
    stage: 1,
    floorTint: 0x5ce0d8,
    ambient: 0x162436,
    brazierLitCount: 1,
    spawnsSupplyCache: false,
    bannerZh: '碧冠水窟',
    bannerEn: 'Slime Crown Vault',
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
    floorTint: 0xff8b6b,
    ambient: 0x261822,
    brazierLitCount: 2,
    spawnsSupplyCache: true,
    bannerZh: '熔金石窟',
    bannerEn: 'Crimson Grotto',
  }),
  Object.freeze({
    stage: 4,
    floorTint: 0x52e0b8,
    ambient: 0x122620,
    brazierLitCount: 3,
    spawnsSupplyCache: false,
    bannerZh: '苔瀑神庭',
    bannerEn: 'Moss Waterfall Sanctum',
  }),
  Object.freeze({
    stage: 5,
    floorTint: 0xb58cff,
    ambient: 0x1e193b,
    brazierLitCount: 3,
    spawnsSupplyCache: true,
    bannerZh: '频域星殿',
    bannerEn: 'Harmonic Observatory',
  }),
  Object.freeze({
    stage: 6,
    floorTint: 0xffd86b,
    ambient: 0x261d14,
    brazierLitCount: 4,
    spawnsSupplyCache: false,
    bannerZh: '星金镜殿',
    bannerEn: 'Gilded Mirage Hall',
  }),
  Object.freeze({
    stage: 7,
    floorTint: 0x8fa8ff,
    ambient: 0x121633,
    brazierLitCount: 4,
    spawnsSupplyCache: false,
    bannerZh: '星穹龙庭',
    bannerEn: 'Celestial Dragon Sanctum',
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
  if (ms <= 105000 && dmg <= 2) return 'S+';
  if (ms <= 150000 && dmg <= 5) return 'S';
  if (ms <= 215000) return 'A';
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

function fnv1aRush(str, seed = 0x811c9dc5) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic tamper-evident checksum (`P4A-RUSH-XXXX`) for Boss Rush class leaderboard exports (Step 11) */
export function computeBossRushCheckCode({
  studentName = '',
  studentId = '',
  timeLabel = '00:00.0',
  hits = 0,
  rank = 'B',
  hardcore = false,
  issuedDate = '',
} = {}) {
  const parts = [
    'P4A@UCAS-RUSH-v1',
    String(studentName || '').trim(),
    String(studentId || '').trim(),
    String(timeLabel || '00:00.0').trim(),
    String(Math.max(0, Math.floor(Number(hits) || 0))),
    String(rank || 'B').trim(),
    hardcore ? 'HARDCORE' : 'STANDARD',
    String(issuedDate || '').trim(),
  ];
  const canonical = parts.join('|');
  const h = fnv1aRush(canonical + '#BOSSRUSH', 0x9e3779b1).toString(36).toUpperCase().padStart(7, '0').slice(-4);
  return `P4A-RUSH-${h}`;
}

/** Build a copyable bilingual Boss Rush leaderboard submission line verified by `?ta=1` */
export function buildBossRushCheckInLine({
  studentName = '',
  studentId = '',
  elapsedMs = 0,
  hits = 0,
  rank = null,
  hardcore = false,
  issuedDate = new Date().toISOString().slice(0, 10),
  lang = 'zh',
} = {}) {
  const name = String(studentName || '').trim() || (lang === 'en' ? 'UCAS Challenger' : '国科大挑战者');
  const sid = String(studentId || '').trim() || 'P4A-STUDENT';
  const timeLabel = formatRushTime(elapsedMs);
  const safeHits = Math.max(0, Math.floor(Number(hits) || 0));
  const safeRank = RANK_ORDER[rank] ? rank : computeBossRushRank(elapsedMs, safeHits);
  const code = computeBossRushCheckCode({
    studentName: name,
    studentId: sid,
    timeLabel,
    hits: safeHits,
    rank: safeRank,
    hardcore: !!hardcore,
    issuedDate,
  });
  const modeEn = hardcore ? '★ HARDCORE 7/7' : 'STANDARD 7/7';
  const modeZh = hardcore ? '★ 极限 7/7' : '标准 7/7';
  const line = lang === 'en'
    ? `[PyQuest BossRush] ${name} (${sid}) | ${modeEn} | Time ${timeLabel} | Hits ${safeHits} | Rank ${safeRank} | Date: ${issuedDate} | Code: ${code}`
    : `[PyQuest · 车轮战] ${name}（${sid}）｜ ${modeZh} ｜ 用时 ${timeLabel} ｜ 受伤 ${safeHits} ｜ 评级 ${safeRank} ｜ 日期 ${issuedDate} ｜ 核验码 ${code}`;
  return {
    studentName: name,
    studentId: sid,
    timeLabel,
    hits: safeHits,
    rank: safeRank,
    hardcore: !!hardcore,
    issuedDate,
    checkCode: code,
    line,
  };
}

/** Parse and cryptographically verify a Boss Rush leaderboard line in `?ta=1` TA Grader */
export function parseBossRushCheckInLine(rawLine) {
  const raw = String(rawLine || '').trim();
  const idx = raw.search(/\[PyQuest(?:\s*·)?\s*(?:BossRush|车轮战)\]/);
  if (idx < 0) return { valid: false, status: 'malformed', source: 'bossrush', raw, reason: 'missing_header' };
  const segments = raw.slice(idx).trim().split(/\s*[|｜]\s*/);
  if (segments.length !== 7) {
    return { valid: false, status: 'malformed', source: 'bossrush', raw, reason: 'segment_count' };
  }
  const headM = segments[0].match(/^\[PyQuest(?:\s*·)?\s*(?:BossRush|车轮战)\]\s*(.+)\s*[（(]([^）)]+)[）)]$/);
  if (!headM) return { valid: false, status: 'malformed', source: 'bossrush', raw, reason: 'header_format' };
  const studentName = headM[1].trim();
  const studentId = headM[2].trim();

  const modeStr = segments[1].trim();
  const isHc = /^★\s*(?:HARDCORE|极限)\s*7\/7$/.test(modeStr);
  const isStd = /^(?:STANDARD|标准)\s*7\/7$/.test(modeStr);
  if (!isHc && !isStd) {
    return { valid: false, status: 'malformed', source: 'bossrush', studentName, studentId, raw, reason: 'mode_format' };
  }
  const hardcore = isHc;

  const timeM = segments[2].trim().match(/^(?:Time|用时)\s*(\d{2}:\d{2}\.\d)$/);
  if (!timeM) return { valid: false, status: 'malformed', source: 'bossrush', studentName, studentId, raw, reason: 'time_format' };
  const timeLabel = timeM[1];

  const hitsM = segments[3].trim().match(/^(?:Hits|受伤)\s*(\d+)$/);
  if (!hitsM) return { valid: false, status: 'malformed', source: 'bossrush', studentName, studentId, raw, reason: 'hits_format' };
  const hits = Number(hitsM[1]);

  const rankM = segments[4].trim().match(/^(?:Rank|评级)\s*(S\+|S|A|B)$/);
  if (!rankM) return { valid: false, status: 'malformed', source: 'bossrush', studentName, studentId, raw, reason: 'rank_format' };
  const rank = rankM[1];

  const dateM = segments[5].trim().match(/^(?:Date:|日期)\s*(\d{4}-\d{2}-\d{2})$/);
  if (!dateM) return { valid: false, status: 'malformed', source: 'bossrush', studentName, studentId, raw, reason: 'date_format' };
  const issuedDate = dateM[1];

  const codeM = segments[6].trim().match(/^(?:Code:|核验码)\s*(P4A-RUSH-[A-Z0-9]{4})$/);
  if (!codeM) return { valid: false, status: 'malformed', source: 'bossrush', studentName, studentId, raw, reason: 'code_format' };
  const checkCode = codeM[1];

  const expectedCode = computeBossRushCheckCode({
    studentName,
    studentId,
    timeLabel,
    hits,
    rank,
    hardcore,
    issuedDate,
  });
  const valid = checkCode === expectedCode;
  return {
    valid,
    status: valid ? 'valid' : 'tampered',
    source: 'bossrush',
    studentName,
    studentId,
    doneCount: 7,
    totalChapters: 7,
    solvedUnique: 0,
    totalQuestions: 0,
    accuracyPct: 100,
    ranks: [rank],
    hardcore,
    timeLabel,
    hits,
    rank,
    issuedDate,
    checkCode,
    expectedCode,
    raw,
    reason: valid ? '' : 'checksum_mismatch',
  };
}
