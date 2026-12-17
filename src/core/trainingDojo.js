// ============================================================
// Village Training Post (First-60-Seconds In-World Action Onboarding)
// - Pure state & bilingual dialogue logic (zero Phaser/DOM imports)
// - Stored separately in `pyquest:dojo:v1` so Save `v2` schema is untouched
// ============================================================

export const DOJO_STORAGE_KEY = 'pyquest:dojo:v1';
export const DOJO_STEPS = ['combo3', 'dash', 'spellbook'];

export function createDojoState(raw = null) {
  return {
    combo3: !!raw?.combo3,
    dash: !!raw?.dash,
    spellbook: !!raw?.spellbook,
    rewarded: !!raw?.rewarded,
  };
}

export function loadDojoState() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DOJO_STORAGE_KEY) : null;
    if (!raw) return createDojoState();
    return createDojoState(JSON.parse(raw));
  } catch {
    return createDojoState();
  }
}

export function saveDojoState(state) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DOJO_STORAGE_KEY, JSON.stringify(createDojoState(state)));
    }
  } catch { /* noop */ }
}

function countDone(state) {
  return DOJO_STEPS.reduce((n, k) => n + (state?.[k] ? 1 : 0), 0);
}

/** Record completion of one onboarding drill; fires justFinishedAll at most once */
export function recordDojoAction(state, action) {
  const total = DOJO_STEPS.length;
  if (!state || !DOJO_STEPS.includes(action)) {
    const doneCount = countDone(state);
    return { changed: false, doneCount, total, allDone: doneCount === total, justFinishedAll: false };
  }
  if (state[action]) {
    const doneCount = countDone(state);
    return { changed: false, doneCount, total, allDone: doneCount === total, justFinishedAll: false };
  }
  state[action] = true;
  const doneCount = countDone(state);
  const allDone = doneCount === total;
  const justFinishedAll = allDone && !state.rewarded;
  if (justFinishedAll) state.rewarded = true;
  return { changed: true, doneCount, total, allDone, justFinishedAll };
}

export function dojoStepToast(action, doneCount, lang = 'zh') {
  const isEn = lang === 'en';
  const total = DOJO_STEPS.length;
  if (action === 'combo3') {
    return isEn
      ? `✓ Drill Clear: 3-Hit Finisher! (${doneCount}/${total})`
      : `✓ 演武达成：黄金三连斩！(${doneCount}/${total})`;
  }
  if (action === 'dash') {
    return isEn
      ? `✓ Drill Clear: Phantom Dash! (${doneCount}/${total})`
      : `✓ 演武达成：幻影闪避！(${doneCount}/${total})`;
  }
  return isEn
    ? `✓ Drill Clear: Spellbook Opened! (${doneCount}/${total})`
    : `✓ 演武达成：开启魔典！(${doneCount}/${total})`;
}

/** Build 3-page bilingual DialogueBox lines for the Village Tactics Signpost */
export function buildDojoSignLines(state, lang = 'zh') {
  const st = createDojoState(state);
  const done = countDone(st);
  const mark = (ok) => (ok ? '✅' : '⬜');
  if (lang === 'en') {
    return [
      `Village Warm-Up Drills (Progress ${done}/3):\n` +
      `${mark(st.combo3)} Strike the Straw Dummy 3× fast (J / Space) for a Golden Finisher\n` +
      `${mark(st.dash)} Press Shift / K to Phantom Dash with brief invulnerability\n` +
      `${mark(st.spellbook)} Press B to open the Python Spellbook & Study Report`,
      `Field Combat Secrets:\n` +
      `• Slash enemy energy orbs with J to ⚡ PARRY them right back!\n` +
      `• Strike Crystal Beacons in boss lairs for +1 DMG Starlight Empowerment, and cut grass/barrels for spare hearts.`,
      done === 3
        ? `All 3 warm-up drills mastered! Head north along the cobble road to speak with the Village Elder (E) and solve 5 Rune Towers.`
        : `Complete all 3 drills for a quick warm-up — or head straight north along the road anytime to speak with the Village Elder (E)!`,
    ];
  }
  return [
    `诺瓦村新手演武清单（已完成 ${done}/3）：\n` +
    `${mark(st.combo3)} 连按 J / 空格 3 次劈砍右侧草人，触发黄金三连斩\n` +
    `${mark(st.dash)} 按 Shift / K 施展幻影闪避（含无敌帧）\n` +
    `${mark(st.spellbook)} 按 B 键打开 Python 魔典查看咒语与学习报告`,
    `冒险战斗秘诀：\n` +
    `· 挥剑命中敌方弹幕可触发「⚡ 弹反」，将光弹直接击回！\n` +
    `· BOSS 巢穴中劈砍星光水晶柱可获 +1 攻击赋能，割草/破桶还有机会掉落红心。`,
    done === 3
      ? `三项新手武艺均已掌握！顺着石板路向北找村庄长老（按 E 对话），破解 5 座符文石塔开启地牢石门吧！`
      : `演武练习完全可选——完成可热身手感，也可随时沿石板路向北找村庄长老（按 E 对话）开启主线冒险！`,
  ];
}
