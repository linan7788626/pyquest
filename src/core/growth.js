// ============================================================
// Octopath Traveler–Inspired Astronomer Growth System (Step 10A)
// Pure core module (zero Phaser/DOM import dependency — Node tested):
// - XP & Lv. 1–20 clean milestones (Lv. 5/10/15 +1 Max Heart; zero 9999 bloat)
// - JP (Job Points) earned ~85% from Python quizzes, Live Code, reviews & bosses
// - 5 Astronomy Python Sub-Jobs switchable anytime once unlocked
// - Free-order JP skill unlocking per job (20 -> 45 -> 80 -> 130 JP)
// - 15 permanent Cross-Job Support Skills (unlocked at 2/3/4 skills per job)
//   with 4 mix-and-match Support Slots
// - Real-time Boost Points (0–3 BP) earned via combos, parries & first-try quizzes
// ============================================================

export const MAX_LEVEL = 20;
export const MAX_BP = 3;
export const MAX_SUPPORT_SLOTS = 4;
export const JP_SKILL_COSTS = Object.freeze([20, 45, 80, 130]);
export const HEART_MILESTONE_LEVELS = Object.freeze([5, 10, 15]);

export const GROWTH_REWARDS = Object.freeze({
  quiz_first_try: Object.freeze({ xp: 45, jp: 30, bp: 1 }),
  quiz_solve: Object.freeze({ xp: 25, jp: 15, bp: 0 }),
  live_code: Object.freeze({ xp: 80, jp: 55, bp: 2 }),
  mistake_review: Object.freeze({ xp: 35, jp: 25, bp: 0 }),
  boss_clear: Object.freeze({ xp: 150, jp: 90, bp: 2 }),
  enemy_kill: Object.freeze({ xp: 10, jp: 5, bp: 0 }),
});

export const SUB_JOBS = Object.freeze([
  Object.freeze({
    id: 'swordsman',
    icon: '⚔️',
    nameZh: '星穹剑士',
    nameEn: 'Astral Swordsman',
    courseZh: 'Python 基础与剑艺',
    courseEn: 'Python Basics & Blade',
    unlockChapter: 0,
    colorHex: '#5cb8ff',
    cloakTint: null,
    auraTint: 0x7fd8ff,
    skills: Object.freeze([
      Object.freeze({ id: 'swift_edge', nameZh: '迅星连斩', nameEn: 'Swift Edge', descZh: '挥剑冷却 -12%', descEn: 'Sword cooldown -12%' }),
      Object.freeze({ id: 'wide_cleave', nameZh: '广域裂斩', nameEn: 'Wide Cleave', descZh: '剑气范围 +14%', descEn: 'Sword reach +14%' }),
      Object.freeze({ id: 'steel_parry', nameZh: '星盾反制', nameEn: 'Steel Parry', descZh: '完美格挡判定 +100ms', descEn: 'Perfect guard window +100ms' }),
      Object.freeze({ id: 'nova_finisher', nameZh: '星铸终结', nameEn: 'Nova Finisher', descZh: '三连终结斩伤害 +1', descEn: '3-hit combo finisher +1 DMG' }),
    ]),
    supports: Object.freeze([
      Object.freeze({ id: 'vigorous_blade', atSkills: 2, nameZh: '剑势昂扬', nameEn: 'Vigorous Blade', descZh: '三连终结斩与蓄力旋斩伤害 +1', descEn: '+1 DMG on 3-hit finishers & Spin Slash' }),
      Object.freeze({ id: 'iron_guard', atSkills: 3, nameZh: '铁壁星盾', nameEn: 'Iron Guard', descZh: '完美格挡窗口 +120ms', descEn: '+120ms perfect-guard timing window' }),
      Object.freeze({ id: 'surpassing_power', atSkills: 4, nameZh: '突破界限', nameEn: 'Surpassing Power', descZh: '增幅爆发攻击与 Q 技能额外 +1 伤害', descEn: '+1 bonus DMG on Boosted strikes & skills' }),
    ]),
  }),
  Object.freeze({
    id: 'scholar',
    icon: '🔭',
    nameZh: '观测贤者',
    nameEn: 'Observatory Scholar',
    courseZh: 'Astropy · FITS 观测',
    courseEn: 'Astropy & FITS Data',
    unlockChapter: 1,
    colorHex: '#b88cff',
    cloakTint: 0xe8dcff,
    auraTint: 0xc89bff,
    skills: Object.freeze([
      Object.freeze({ id: 'fits_focus', nameZh: '头标聚焦', nameEn: 'FITS Focus', descZh: 'Q 咒语技能冷却 -15%', descEn: 'Q Python skill cooldown -15%' }),
      Object.freeze({ id: 'spectral_surge', nameZh: '光谱增幅', nameEn: 'Spectral Surge', descZh: 'Q 咒语技能伤害 +1', descEn: 'Q Python skill damage +1' }),
      Object.freeze({ id: 'star_chart', nameZh: '星图洞察', nameEn: 'Star Chart', descZh: '答题获得 JP 额外 +15%', descEn: '+15% JP from solved rune quizzes' }),
      Object.freeze({ id: 'celestial_echo', nameZh: '天球回响', nameEn: 'Celestial Echo', descZh: '施放增幅 Q 技能回复 0.5 ❤', descEn: 'Boosted Q cast restores +0.5 ❤' }),
    ]),
    supports: Object.freeze([
      Object.freeze({ id: 'first_sight', atSkills: 2, nameZh: '慧眼识伪', nameEn: 'Analyze Weakness', descZh: '四选一符文题自动暗化 1 个干扰项', descEn: 'Dims 1 wrong distractor on 4-option rune quizzes' }),
      Object.freeze({ id: 'arcane_echo', atSkills: 3, nameZh: '咒文回响', nameEn: 'Arcane Echo', descZh: 'Q 咒语技能冷却 -25%', descEn: '-25% Q Python skill cooldown' }),
      Object.freeze({ id: 'scholar_jp_up', atSkills: 4, nameZh: '博学增益', nameEn: 'Extra JP', descZh: '所有答题与实操代码 JP +35%', descEn: '+35% JP from all quizzes & Live Code' }),
    ]),
  }),
  Object.freeze({
    id: 'hunter',
    icon: '🏹',
    nameZh: '矩阵游侠',
    nameEn: 'NumPy Hunter',
    courseZh: 'NumPy 向量与广播',
    courseEn: 'NumPy Vectors & Arrays',
    unlockChapter: 2,
    colorHex: '#5ce09e',
    cloakTint: 0xdafce8,
    auraTint: 0x75f0a8,
    skills: Object.freeze([
      Object.freeze({ id: 'vector_draw', nameZh: '向量速射', nameEn: 'Vector Draw', descZh: '星辰弓射击冷却 -20%', descEn: 'Bow fire cooldown -20%' }),
      Object.freeze({ id: 'broadcast_shot', nameZh: '广播穿刺', nameEn: 'Broadcast Shot', descZh: '星辰箭伤害 +1', descEn: 'Astral Arrows deal +1 DMG' }),
      Object.freeze({ id: 'gale_boomerang', nameZh: '疾风回旋', nameEn: 'Gale Boomerang', descZh: '回旋镖眩晕时间 +35%', descEn: 'Boomerang stun duration +35%' }),
      Object.freeze({ id: 'apex_stride', nameZh: '高原疾步', nameEn: 'Apex Stride', descZh: '移动速度 +10%', descEn: 'Movement speed +10%' }),
    ]),
    supports: Object.freeze([
      Object.freeze({ id: 'gale_stride', atSkills: 2, nameZh: '疾风步履', nameEn: 'Fleetfoot', descZh: '常驻移动速度 +12%', descEn: '+12% movement speed' }),
      Object.freeze({ id: 'piercing_vector', atSkills: 3, nameZh: '穿刺向量', nameEn: 'Vector Pierce', descZh: '星辰箭伤害 +1 且穿透目标', descEn: '+1 arrow DMG & piercing vector' }),
      Object.freeze({ id: 'eagle_eye', atSkills: 4, nameZh: '鹰眼蓄势', nameEn: 'Eagle Eye', descZh: '远程命中与三连终结更容易回复 BP', descEn: 'Bow/Boomerang & finisher hits charge BP faster' }),
    ]),
  }),
  Object.freeze({
    id: 'apothecary',
    icon: '🧪',
    nameZh: '光谱药师',
    nameEn: 'SciPy Apothecary',
    courseZh: 'SciPy 数值与拟合',
    courseEn: 'SciPy & Numerical Fitting',
    unlockChapter: 3,
    colorHex: '#ffcf5c',
    cloakTint: 0xfff3d4,
    auraTint: 0xffd257,
    skills: Object.freeze([
      Object.freeze({ id: 'field_tonic', nameZh: '野外调和', nameEn: 'Field Tonic', descZh: '拾取红心与药水额外回复 +0.5 ❤', descEn: 'Hearts & potions heal +0.5 ❤ extra' }),
      Object.freeze({ id: 'stagger_brew', nameZh: '破防药剂', nameEn: 'Stagger Brew', descZh: '敌人眩晕与 Boss 破盾窗口 +25%', descEn: '+25% enemy stun & Boss stagger duration' }),
      Object.freeze({ id: 'alchemical_guard', nameZh: '星膏护体', nameEn: 'Alchemical Guard', descZh: '受击后无敌保护 +250ms', descEn: '+250ms post-hit invulnerability' }),
      Object.freeze({ id: 'elixir_mastery', nameZh: '秘药大师', nameEn: 'Elixir Mastery', descZh: '所有治疗技能额外回复 +1 ❤', descEn: 'Healing spells & blessings +1 ❤' }),
    ]),
    supports: Object.freeze([
      Object.freeze({ id: 'vigorous_victor', atSkills: 2, nameZh: '胜者生机', nameEn: 'Vigorous Victor', descZh: '每击败 3 名敌人恢复 +0.5 ❤', descEn: 'Defeating 3 foes restores +0.5 ❤' }),
      Object.freeze({ id: 'extended_break', atSkills: 3, nameZh: '延滞破盾', nameEn: 'Extended Break', descZh: 'Boss 破盾硬直与眩晕窗口 +35%', descEn: '+35% Boss stagger & stun window' }),
      Object.freeze({ id: 'heightened_healing', atSkills: 4, nameZh: '丰沛治愈', nameEn: 'Heightened Healing', descZh: '回复道具与祝福符文额外 +1 ❤', descEn: '+1 extra ❤ from potions & heal runes' }),
    ]),
  }),
  Object.freeze({
    id: 'stardancer',
    icon: '✨',
    nameZh: '星舞行者',
    nameEn: 'Cosmic Dancer',
    courseZh: '天文统计与暗物质',
    courseEn: 'Astro-Stats & Dark Matter',
    unlockChapter: 4,
    colorHex: '#ff85c0',
    cloakTint: 0xffe0ef,
    auraTint: 0xff85c0,
    skills: Object.freeze([
      Object.freeze({ id: 'shadow_step', nameZh: '星影闪步', nameEn: 'Shadow Step', descZh: '闪避冲刺冷却 -20%', descEn: 'Dash cooldown -20%' }),
      Object.freeze({ id: 'tempo_waltz', nameZh: '星律圆舞', nameEn: 'Tempo Waltz', descZh: '冲刺无敌帧 +90ms', descEn: 'Dash i-frames +90ms' }),
      Object.freeze({ id: 'boost_chant', nameZh: '增幅咏唱', nameEn: 'Boost Chant', descZh: '每次进入新区域至少保有 1 点 BP', descEn: 'Start every room with at least 1 BP' }),
      Object.freeze({ id: 'supernova_finale', nameZh: '超新星终幕', nameEn: 'Supernova Finale', descZh: '满额 3 BP 增幅额外 +1 范围与伤害', descEn: 'Max 3-BP Boost gains +1 bonus DMG & radius' }),
    ]),
    supports: Object.freeze([
      Object.freeze({ id: 'evasive_step', atSkills: 2, nameZh: '灵巧踏步', nameEn: 'Evasive Maneuvers', descZh: '闪避冷却 -25% 且无敌帧 +80ms', descEn: '-25% dash cooldown & +80ms dash i-frames' }),
      Object.freeze({ id: 'bp_eater', atSkills: 3, nameZh: '增幅食者', nameEn: 'BP Eater', descZh: '消耗 BP 增幅攻击时额外 +1 伤害', descEn: '+1 extra DMG whenever spending BP' }),
      Object.freeze({ id: 'starlight_fortune', atSkills: 4, nameZh: '星光恩泽', nameEn: 'Hard Worker', descZh: '实操代码与错题复习 XP/JP +40%', descEn: '+40% XP & JP from Live Code & Mistake Reviews' }),
    ]),
  }),
]);

export const SUB_JOB_MAP = Object.freeze(
  Object.fromEntries(SUB_JOBS.map((j) => [j.id, j])),
);

export const VALID_JOB_IDS = Object.freeze(SUB_JOBS.map((j) => j.id));

export const SUPPORT_SKILL_MAP = Object.freeze(
  Object.fromEntries(
    SUB_JOBS.flatMap((job) =>
      job.supports.map((sp) => [sp.id, Object.freeze({ ...sp, jobId: job.id, jobIcon: job.icon, jobColor: job.colorHex })]),
    ),
  ),
);

export const VALID_SUPPORT_IDS = Object.freeze(Object.keys(SUPPORT_SKILL_MAP));

/** Total cumulative XP required to reach `level` (1..MAX_LEVEL). */
export function xpThresholdForLevel(level) {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  if (lv <= 1) return 0;
  // Lv 2 = 80, Lv 3 = 185, ..., Lv 10 = 1350, Lv 20 = 4940 (cleanly reachable without grinding)
  let total = 0;
  for (let i = 1; i < lv; i++) {
    total += 60 + i * 20;
  }
  return total;
}

export function levelFromXp(xp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  let lv = 1;
  while (lv < MAX_LEVEL && safeXp >= xpThresholdForLevel(lv + 1)) {
    lv += 1;
  }
  return lv;
}

export function xpProgressInfo(xp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  const level = levelFromXp(safeXp);
  const floorXp = xpThresholdForLevel(level);
  const nextXp = level >= MAX_LEVEL ? floorXp : xpThresholdForLevel(level + 1);
  const span = Math.max(1, nextXp - floorXp);
  const currentInLevel = level >= MAX_LEVEL ? span : (safeXp - floorXp);
  return {
    level,
    xp: safeXp,
    floorXp,
    nextXp,
    currentInLevel,
    neededInLevel: span,
    pct: level >= MAX_LEVEL ? 100 : Math.min(100, Math.round((currentInLevel / span) * 100)),
    isMax: level >= MAX_LEVEL,
  };
}

export function createDefaultGrowth() {
  return {
    xp: 0,
    level: 1,
    jp: 0,
    jpTotal: 0,
    activeJob: 'swordsman',
    unlockedJobs: ['swordsman'],
    jobSkills: {
      swordsman: [],
      scholar: [],
      hunter: [],
      apothecary: [],
      stardancer: [],
    },
    equippedSupports: [],
    bp: 1,
    boostArmed: 0,
    heartMilestones: [],
    killsSinceHeal: 0,
  };
}

export function ensureGrowth(state) {
  if (!state) return createDefaultGrowth();
  if (!state.growth || typeof state.growth !== 'object') {
    state.growth = createDefaultGrowth();
  }
  return state.growth;
}

export function validateGrowthPayload(raw) {
  if (raw == null) return true;
  if (typeof raw !== 'object' || Array.isArray(raw)) return false;
  for (const k of ['xp', 'jp', 'jpTotal']) {
    if (raw[k] != null && (!Number.isInteger(raw[k]) || raw[k] < 0)) return false;
  }
  if (raw.bp != null && (!Number.isInteger(raw.bp) || raw.bp < 0 || raw.bp > MAX_BP)) return false;
  if (raw.activeJob != null && !VALID_JOB_IDS.includes(raw.activeJob)) return false;
  if (raw.unlockedJobs != null) {
    if (!Array.isArray(raw.unlockedJobs) || raw.unlockedJobs.some((id) => !VALID_JOB_IDS.includes(id))) return false;
  }
  if (raw.jobSkills != null) {
    if (typeof raw.jobSkills !== 'object' || Array.isArray(raw.jobSkills)) return false;
    for (const [jid, list] of Object.entries(raw.jobSkills)) {
      const job = SUB_JOB_MAP[jid];
      if (!job || !Array.isArray(list)) return false;
      const validIds = new Set(job.skills.map((s) => s.id));
      if (list.some((sid) => !validIds.has(sid))) return false;
    }
  }
  if (raw.equippedSupports != null) {
    if (!Array.isArray(raw.equippedSupports) || raw.equippedSupports.length > MAX_SUPPORT_SLOTS) return false;
    if (raw.equippedSupports.some((sid) => !VALID_SUPPORT_IDS.includes(sid))) return false;
  }
  if (raw.heartMilestones != null) {
    if (!Array.isArray(raw.heartMilestones) || raw.heartMilestones.some((lv) => !HEART_MILESTONE_LEVELS.includes(lv))) return false;
  }
  return true;
}

export function listUnlockedSupportIds(growth) {
  const g = growth || createDefaultGrowth();
  const out = [];
  for (const job of SUB_JOBS) {
    const count = (g.jobSkills?.[job.id] || []).length;
    for (const sp of job.supports) {
      if (count >= sp.atSkills) out.push(sp.id);
    }
  }
  return out;
}

export function normalizeGrowth(raw, progress = null, currentChapter = 1) {
  const base = createDefaultGrowth();
  if (raw && typeof raw === 'object') {
    base.xp = Number.isInteger(raw.xp) && raw.xp >= 0 ? raw.xp : 0;
    base.level = levelFromXp(base.xp);
    base.jp = Number.isInteger(raw.jp) && raw.jp >= 0 ? raw.jp : 0;
    base.jpTotal = Number.isInteger(raw.jpTotal) && raw.jpTotal >= base.jp ? raw.jpTotal : base.jp;
    const unlockedSet = new Set(['swordsman', ...(Array.isArray(raw.unlockedJobs) ? raw.unlockedJobs.filter((id) => VALID_JOB_IDS.includes(id)) : [])]);
    base.unlockedJobs = VALID_JOB_IDS.filter((id) => unlockedSet.has(id));
    base.activeJob = unlockedSet.has(raw.activeJob) ? raw.activeJob : 'swordsman';
    for (const job of SUB_JOBS) {
      const validIds = new Set(job.skills.map((s) => s.id));
      const arr = Array.isArray(raw.jobSkills?.[job.id]) ? raw.jobSkills[job.id] : [];
      base.jobSkills[job.id] = [...new Set(arr.filter((sid) => validIds.has(sid)))];
    }
    const unlockedSupports = new Set(listUnlockedSupportIds(base));
    const eq = Array.isArray(raw.equippedSupports) ? raw.equippedSupports : [];
    base.equippedSupports = [...new Set(eq.filter((sid) => unlockedSupports.has(sid)))].slice(0, MAX_SUPPORT_SLOTS);
    base.bp = Number.isInteger(raw.bp) ? Math.max(0, Math.min(MAX_BP, raw.bp)) : 1;
    base.boostArmed = 0;
    base.heartMilestones = Array.isArray(raw.heartMilestones)
      ? [...new Set(raw.heartMilestones.filter((lv) => HEART_MILESTONE_LEVELS.includes(lv)))]
      : HEART_MILESTONE_LEVELS.filter((lv) => base.level >= lv);
  }
  // Sync job unlocks from cleared chapters / classroom week jumps
  if (progress || currentChapter > 1) {
    const unlocked = new Set(base.unlockedJobs);
    for (const job of SUB_JOBS) {
      if (job.unlockChapter === 0) { unlocked.add(job.id); continue; }
      if (progress?.[job.unlockChapter]?.done || currentChapter > job.unlockChapter) {
        unlocked.add(job.id);
      }
    }
    base.unlockedJobs = VALID_JOB_IDS.filter((id) => unlocked.has(id));
  }
  return base;
}

export function serializeGrowth(growth) {
  const g = growth || createDefaultGrowth();
  return {
    xp: g.xp || 0,
    jp: g.jp || 0,
    jpTotal: g.jpTotal || 0,
    activeJob: g.activeJob || 'swordsman',
    unlockedJobs: [...(g.unlockedJobs || ['swordsman'])],
    jobSkills: Object.fromEntries(
      VALID_JOB_IDS.map((jid) => [jid, [...(g.jobSkills?.[jid] || [])]]),
    ),
    equippedSupports: [...(g.equippedSupports || [])],
    bp: Math.max(0, Math.min(MAX_BP, g.bp ?? 1)),
    heartMilestones: [...(g.heartMilestones || [])],
  };
}

export function syncUnlockedJobs(state) {
  const g = ensureGrowth(state);
  const newlyUnlocked = [];
  const unlocked = new Set(g.unlockedJobs || ['swordsman']);
  for (const job of SUB_JOBS) {
    if (unlocked.has(job.id)) continue;
    const chDone = job.unlockChapter === 0 || !!state?.progress?.[job.unlockChapter]?.done || (state?.current || 1) > job.unlockChapter;
    if (chDone) {
      unlocked.add(job.id);
      newlyUnlocked.push(job);
    }
  }
  g.unlockedJobs = VALID_JOB_IDS.filter((id) => unlocked.has(id));
  return newlyUnlocked;
}

export function nextJobSkillCost(growth, jobId) {
  const g = growth || createDefaultGrowth();
  const learned = (g.jobSkills?.[jobId] || []).length;
  if (learned >= JP_SKILL_COSTS.length) return null;
  return JP_SKILL_COSTS[learned];
}

export function switchActiveJob(state, jobId) {
  const g = ensureGrowth(state);
  syncUnlockedJobs(state);
  if (!VALID_JOB_IDS.includes(jobId) || !g.unlockedJobs.includes(jobId)) return false;
  if (g.activeJob === jobId) return true;
  g.activeJob = jobId;
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:cloak'));
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }
  return true;
}

export function unlockJobSkill(state, jobId, skillId) {
  const g = ensureGrowth(state);
  syncUnlockedJobs(state);
  const job = SUB_JOB_MAP[jobId];
  if (!job || !g.unlockedJobs.includes(jobId)) return { ok: false, reason: 'locked_job' };
  const skill = job.skills.find((s) => s.id === skillId);
  if (!skill) return { ok: false, reason: 'unknown_skill' };
  const learned = g.jobSkills[jobId] || [];
  if (learned.includes(skillId)) return { ok: false, reason: 'already_learned' };
  const cost = nextJobSkillCost(g, jobId);
  if (cost == null || (g.jp || 0) < cost) return { ok: false, reason: 'insufficient_jp', cost };

  g.jp -= cost;
  learned.push(skillId);
  g.jobSkills[jobId] = learned;

  const newlyUnlockedSupports = job.supports.filter((sp) => sp.atSkills === learned.length);
  // Auto-equip first unlocked support if player still has free slots (great zero-friction UX!)
  for (const sp of newlyUnlockedSupports) {
    if (g.equippedSupports.length < MAX_SUPPORT_SLOTS && !g.equippedSupports.includes(sp.id)) {
      g.equippedSupports.push(sp.id);
    }
  }
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }
  return { ok: true, cost, skill, newlyUnlockedSupports };
}

export function equipSupportSkill(state, supportId) {
  const g = ensureGrowth(state);
  if (!VALID_SUPPORT_IDS.includes(supportId)) return { ok: false, reason: 'unknown_support' };
  const unlocked = new Set(listUnlockedSupportIds(g));
  if (!unlocked.has(supportId)) return { ok: false, reason: 'locked_support' };
  if (g.equippedSupports.includes(supportId)) return { ok: true, equipped: true };
  if (g.equippedSupports.length >= MAX_SUPPORT_SLOTS) return { ok: false, reason: 'slots_full' };
  g.equippedSupports.push(supportId);
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }
  return { ok: true, equipped: true };
}

export function unequipSupportSkill(state, supportId) {
  const g = ensureGrowth(state);
  const idx = g.equippedSupports.indexOf(supportId);
  if (idx < 0) return false;
  g.equippedSupports.splice(idx, 1);
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }
  return true;
}

export function addBoostPoints(state, amount = 1) {
  const g = ensureGrowth(state);
  const before = g.bp || 0;
  g.bp = Math.max(0, Math.min(MAX_BP, before + Math.max(0, Math.floor(amount))));
  if (g.bp !== before && typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }
  return g.bp - before;
}

export function cycleBoostArmed(state) {
  const g = ensureGrowth(state);
  const bp = Math.max(0, Math.min(MAX_BP, g.bp || 0));
  if (bp <= 0) {
    g.boostArmed = 0;
    return 0;
  }
  g.boostArmed = g.boostArmed >= bp ? 0 : g.boostArmed + 1;
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }
  return g.boostArmed;
}

export function consumeArmedBoost(state) {
  const g = ensureGrowth(state);
  const spend = Math.max(0, Math.min(g.bp || 0, g.boostArmed || 0));
  if (spend <= 0) return { spent: 0, bonusDmg: 0, radiusMult: 1, maxBoost: false };
  g.bp -= spend;
  g.boostArmed = 0;
  const mods = computeGrowthModifiers(state);
  const maxBoost = spend >= MAX_BP;
  const bonusDmg = spend + mods.bpEaterDmg + mods.surpassingPowerDmg + (maxBoost && mods.supernovaFinale ? 1 : 0);
  const radiusMult = 1 + spend * 0.14 + (maxBoost && mods.supernovaFinale ? 0.14 : 0);
  if (typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }
  return { spent: spend, bonusDmg, radiusMult, maxBoost };
}

export function grantGrowthReward(state, kind, { bonusXp = 0, bonusJp = 0, bonusBp = 0 } = {}) {
  const g = ensureGrowth(state);
  const base = GROWTH_REWARDS[kind] || { xp: 0, jp: 0, bp: 0 };
  const mods = computeGrowthModifiers(state);

  const isQuiz = kind === 'quiz_first_try' || kind === 'quiz_solve';
  const isCodeOrReview = kind === 'live_code' || kind === 'mistake_review';

  let xpMult = 1;
  let jpMult = 1;
  if (isQuiz) jpMult *= mods.jpQuizMult;
  if (isCodeOrReview) {
    xpMult *= mods.xpCodeMult;
    jpMult *= mods.jpCodeMult;
  }

  const gainedXp = Math.round(((base.xp || 0) + bonusXp) * xpMult);
  const gainedJp = Math.round(((base.jp || 0) + bonusJp) * jpMult);
  const prevLevel = g.level || levelFromXp(g.xp);

  g.xp = (g.xp || 0) + gainedXp;
  g.jp = (g.jp || 0) + gainedJp;
  g.jpTotal = (g.jpTotal || 0) + gainedJp;
  g.level = levelFromXp(g.xp);

  const leveledUp = g.level > prevLevel;
  let gainedHearts = 0;
  for (const mlv of HEART_MILESTONE_LEVELS) {
    if (g.level >= mlv && !g.heartMilestones.includes(mlv)) {
      g.heartMilestones.push(mlv);
      gainedHearts += 1;
      if (state && Number.isFinite(state.maxHearts)) {
        state.maxHearts += 1;
        state.hearts = Math.min(state.maxHearts, (state.hearts || 0) + 1);
      }
    }
  }

  const gainedBp = addBoostPoints(state, (base.bp || 0) + bonusBp);
  const newlyUnlockedJobs = syncUnlockedJobs(state);

  if (typeof document !== 'undefined' && (gainedXp > 0 || gainedJp > 0 || leveledUp || newlyUnlockedJobs.length)) {
    document.dispatchEvent(new CustomEvent('pyquest:growth', {
      detail: { kind, gainedXp, gainedJp, gainedBp, leveledUp, level: g.level, gainedHearts, newlyUnlockedJobs },
    }));
    document.dispatchEvent(new CustomEvent('pyquest:hud'));
  }

  return {
    gainedXp,
    gainedJp,
    gainedBp,
    leveledUp,
    prevLevel,
    level: g.level,
    gainedHearts,
    newlyUnlockedJobs,
  };
}

/** Aggregate active Sub-Job JP skills + equipped Cross-Job Support passives + Level scaling. */
export function computeGrowthModifiers(state) {
  const g = state?.growth || createDefaultGrowth();
  const activeJobId = SUB_JOB_MAP[g.activeJob] ? g.activeJob : 'swordsman';
  const job = SUB_JOB_MAP[activeJobId];
  const activeSkills = new Set(g.jobSkills?.[activeJobId] || []);
  const supports = new Set(g.equippedSupports || []);
  const level = levelFromXp(g.xp || 0);

  let attackCdMult = 1;
  let swordReachMult = 1;
  let finisherBonusDmg = 0;
  let guardWindowBonusMs = 0;
  let skillCdMult = 1;
  let skillBonusDmg = 0;
  let moveSpeedMult = 1;
  let bowCdMult = 1;
  let arrowBonusDmg = 0;
  let arrowPierce = false;
  let dashCdMult = 1;
  let dashIFrameBonusMs = 0;
  let staggerMult = 1;
  let healBonus = 0;
  let hurtIFrameBonusMs = 0;
  let jpQuizMult = 1;
  let xpCodeMult = 1;
  let jpCodeMult = 1;
  let bpEaterDmg = 0;
  let surpassingPowerDmg = 0;
  let minRoomBp = 0;
  let celestialEchoHeal = false;
  let supernovaFinale = false;

  // Active Sub-Job JP skills
  if (activeSkills.has('swift_edge')) attackCdMult *= 0.88;
  if (activeSkills.has('wide_cleave')) swordReachMult *= 1.14;
  if (activeSkills.has('steel_parry')) guardWindowBonusMs += 100;
  if (activeSkills.has('nova_finisher')) finisherBonusDmg += 1;

  if (activeSkills.has('fits_focus')) skillCdMult *= 0.85;
  if (activeSkills.has('spectral_surge')) skillBonusDmg += 1;
  if (activeSkills.has('star_chart')) jpQuizMult *= 1.15;
  if (activeSkills.has('celestial_echo')) celestialEchoHeal = true;

  if (activeSkills.has('vector_draw')) bowCdMult *= 0.80;
  if (activeSkills.has('broadcast_shot')) arrowBonusDmg += 1;
  if (activeSkills.has('gale_boomerang')) staggerMult *= 1.35;
  if (activeSkills.has('apex_stride')) moveSpeedMult *= 1.10;

  if (activeSkills.has('field_tonic')) healBonus += 0.5;
  if (activeSkills.has('stagger_brew')) staggerMult *= 1.25;
  if (activeSkills.has('alchemical_guard')) hurtIFrameBonusMs += 250;
  if (activeSkills.has('elixir_mastery')) healBonus += 1;

  if (activeSkills.has('shadow_step')) dashCdMult *= 0.80;
  if (activeSkills.has('tempo_waltz')) dashIFrameBonusMs += 90;
  if (activeSkills.has('boost_chant')) minRoomBp = 1;
  if (activeSkills.has('supernova_finale')) supernovaFinale = true;

  // Cross-Job Support Skills (active regardless of current Sub-Job!)
  if (supports.has('vigorous_blade')) finisherBonusDmg += 1;
  if (supports.has('iron_guard')) guardWindowBonusMs += 120;
  if (supports.has('surpassing_power')) surpassingPowerDmg += 1;
  if (supports.has('arcane_echo')) skillCdMult *= 0.75;
  if (supports.has('scholar_jp_up')) {
    jpQuizMult *= 1.35;
    jpCodeMult *= 1.35;
  }
  if (supports.has('gale_stride')) moveSpeedMult *= 1.12;
  if (supports.has('piercing_vector')) {
    arrowBonusDmg += 1;
    arrowPierce = true;
  }
  if (supports.has('extended_break')) staggerMult *= 1.35;
  if (supports.has('heightened_healing')) healBonus += 1;
  if (supports.has('evasive_step')) {
    dashCdMult *= 0.75;
    dashIFrameBonusMs += 80;
  }
  if (supports.has('bp_eater')) bpEaterDmg += 1;
  if (supports.has('starlight_fortune')) {
    xpCodeMult *= 1.40;
    jpCodeMult *= 1.40;
  }

  // Clean subtle level-tier mastery bonus (Lv. 8 & Lv. 16 add +1 Q-skill power rank)
  if (level >= 8) skillBonusDmg += 1;
  if (level >= 16) finisherBonusDmg += 1;

  return {
    level,
    activeJob: activeJobId,
    jobIcon: job.icon,
    jobNameZh: job.nameZh,
    jobNameEn: job.nameEn,
    jobColorHex: job.colorHex,
    jobCloakTint: job.cloakTint,
    jobAuraTint: job.auraTint,
    attackCdMult,
    swordReachMult,
    finisherBonusDmg,
    guardWindowBonusMs,
    skillCdMult,
    skillBonusDmg,
    moveSpeedMult,
    bowCdMult,
    arrowBonusDmg,
    arrowPierce,
    dashCdMult,
    dashIFrameBonusMs,
    staggerMult,
    healBonus,
    hurtIFrameBonusMs,
    jpQuizMult,
    xpCodeMult,
    jpCodeMult,
    bpEaterDmg,
    surpassingPowerDmg,
    minRoomBp,
    celestialEchoHeal,
    supernovaFinale,
    analyzeWeakness: supports.has('first_sight'),
    vigorousVictor: supports.has('vigorous_victor'),
    eagleEye: supports.has('eagle_eye'),
  };
}

/** Concise summary for TA Grader (?ta=1) & Study Report. */
export function summarizeGrowth(growth) {
  const g = normalizeGrowth(growth);
  const job = SUB_JOB_MAP[g.activeJob] || SUB_JOBS[0];
  const skillsMastered = VALID_JOB_IDS.reduce((acc, jid) => acc + (g.jobSkills[jid]?.length || 0), 0);
  const totalSkills = VALID_JOB_IDS.length * 4;
  return {
    level: g.level,
    xp: g.xp,
    jp: g.jp,
    jpTotal: g.jpTotal,
    activeJob: g.activeJob,
    jobIcon: job.icon,
    jobNameZh: job.nameZh,
    jobNameEn: job.nameEn,
    unlockedJobsCount: g.unlockedJobs.length,
    skillsMastered,
    totalSkills,
    equippedSupportsCount: g.equippedSupports.length,
    equippedSupports: [...g.equippedSupports],
  };
}
