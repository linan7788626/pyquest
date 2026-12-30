// ============================================================
// Campaign Grand Graduation Finale, Smart Final-Exam Study Planner
// & Post-Clear Nova Village Homecoming Salutes (Passes 66–67 / M86–87)
// Pure domain module (zero Phaser / DOM dependency; Node unit-testable).
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { buildChapterReport, questionChapterId } from './mastery.js';
import { computeIslandCompletion } from './islandCompletion.js';

/** True iff every chapter in the 11-week campaign is cleared. */
export function isCampaignGraduated(state = {}, chapters = CHAPTERS) {
  if (!Array.isArray(chapters) || chapters.length === 0) return false;
  return chapters.every((ch) => Boolean(state?.progress?.[ch.id]?.done));
}

/**
 * Build the Campaign Grand Graduation Finale dossier for #victory.graduation-finale.
 */
export function buildGraduationFinaleSummary(
  state = {},
  rushBest = null,
  lang = 'zh',
  chapters = CHAPTERS,
) {
  const isEn = lang === 'en';
  const comp = computeIslandCompletion(state, rushBest);
  const totalChapters = chapters.length;
  const sRankCount = chapters.filter((ch) => state?.chapterStats?.[ch.id]?.bestRank === 'S').length;
  const allSRank = sRankCount === totalChapters;
  const hundredPercent = comp.earned >= comp.total;
  const rushTag = comp.bossRushCleared
    ? (isEn ? '🏆 7-Stage Pantheon Cleared' : '🏆 7 连殿堂已通关')
    : (isEn ? '⚔️ 7-Stage Pantheon Ready' : '⚔️ 7 连殿堂待挑战');

  const bannerText = isEn
    ? `🌟 Koholint Explorer ${comp.completionPct}% (${comp.earned}/${comp.total}) · S-Rank ${sRankCount}/${totalChapters} · ${rushTag}`
    : `🌟 星海孤岛探索 ${comp.completionPct}%（${comp.earned}/${comp.total}）· S 级 ${sRankCount}/${totalChapters} 章 · ${rushTag}`;

  return {
    graduated: isCampaignGraduated(state, chapters),
    completionPct: comp.completionPct,
    earned: comp.earned,
    total: comp.total,
    sRankCount,
    totalChapters,
    allSRank,
    hundredPercent,
    bossRushCleared: comp.bossRushCleared,
    hardcore: Boolean(state?.hardcore),
    bannerText,
  };
}

/**
 * Smart Final-Exam Study Planner (Pass 67 / M87).
 * Ranks all 11 P4A@UCAS chapters by pending mistakes, unsolved question ratio,
 * and uncleared/sub-S chapter rank, then selects a concrete target drill question.
 */
export function buildExamReadinessPlan(
  state = {},
  chapters = CHAPTERS,
  questions = {},
  lang = 'zh',
) {
  const isEn = lang === 'en';
  const rep = buildChapterReport(state, chapters, questions);
  const allQids = Object.keys(questions || {});
  const mistakesMap = state?.mistakes || {};
  const solvedSet = state?.qAnswered instanceof Set
    ? state.qAnswered
    : new Set(Array.isArray(state?.qAnswered) ? state.qAnswered : []);

  const mistakesByCh = new Map();
  for (const [qid, count] of Object.entries(mistakesMap)) {
    if (Number(count) > 0) {
      const cid = questionChapterId(qid, questions);
      if (!mistakesByCh.has(cid)) mistakesByCh.set(cid, []);
      mistakesByCh.get(cid).push(qid);
    }
  }

  const scored = rep.rows.map((r) => {
    const chMistakes = mistakesByCh.get(r.id) || [];
    const mistakeCount = chMistakes.length;
    const unsolved = Math.max(0, r.totalInChapter - r.solvedInChapter);
    const unsolvedRatio = r.totalInChapter > 0 ? unsolved / r.totalInChapter : 0;
    const rankPenalty = !r.done ? 25 : (r.bestRank === 'B' ? 12 : (r.bestRank === 'A' ? 5 : 0));
    const priority = mistakeCount * 30 + unsolvedRatio * 45 + rankPenalty;

    let reason;
    if (mistakeCount > 0) {
      reason = isEn
        ? `${mistakeCount} mistake${mistakeCount > 1 ? 's' : ''} to clear`
        : `${mistakeCount} 道错题待清零`;
    } else if (unsolved > 0) {
      reason = isEn
        ? `${r.solvedInChapter}/${r.totalInChapter} mastered`
        : `已掌握 ${r.solvedInChapter}/${r.totalInChapter} 题`;
    } else if (!r.done) {
      reason = isEn ? 'Boss lair uncleared' : '首领试炼未通关';
    } else if (r.bestRank !== 'S') {
      reason = isEn ? 'Push for S rank' : '冲击 S 评级';
    } else {
      reason = isEn ? 'Mastered' : '已圆满';
    }

    return {
      id: r.id,
      week: r.week,
      solved: r.solvedInChapter,
      total: r.totalInChapter,
      mistakes: mistakeCount,
      bestRank: r.bestRank || null,
      done: Boolean(r.done),
      priority,
      reason,
      mistakeQids: chMistakes,
    };
  });

  const focusChapters = scored
    .filter((c) => c.priority > 0.01)
    .sort((a, b) => (b.priority - a.priority) || (a.id - b.id))
    .slice(0, 3)
    .map(({ mistakeQids: _unused, ...pub }) => pub);

  const chapterRatio = rep.totalChapters > 0 ? rep.doneCount / rep.totalChapters : 0;
  const bankRatio = rep.totalQuestions > 0 ? rep.solvedUnique / rep.totalQuestions : 0;
  const accRatio = Math.max(0, Math.min(1, (Number(rep.accuracyPct) || 0) / 100));
  const readinessPct = Math.max(
    0,
    Math.min(100, Math.round(chapterRatio * 45 + bankRatio * 40 + accRatio * 15)),
  );

  const primaryChapterId = focusChapters[0]?.id || chapters[chapters.length - 1]?.id || 1;
  const primaryMistakes = mistakesByCh.get(primaryChapterId) || [];
  const primaryAllQids = allQids.filter((qid) => questionChapterId(qid, questions) === primaryChapterId);
  const firstUnsolved = primaryAllQids.find((qid) => !solvedSet.has(qid));
  const recommendedQid = primaryMistakes[0] || firstUnsolved || primaryAllQids[0] || allQids[0] || null;

  return {
    readinessPct,
    allMastered: focusChapters.length === 0,
    focusChapters,
    primaryChapterId,
    recommendedQid,
  };
}

const GRADUATION_TOWN_SALUTES = Object.freeze({
  village_greeter: Object.freeze({
    zh: [
      '欢迎凯旋，星海毕业勇者！诺瓦村钟楼今早一直在为你敲响呢！',
      '哇，你竟然打通了全部七章天文 Python 试炼！村里大家都在夸你太神奇、太厉害啦！',
    ],
    en: [
      'Welcome home, Astral Graduate! The Nova Village bells have been ringing for your triumph all morning!',
      'Whoa, you cleared all seven Python for Astronomy trials — everyone in town thinks you are amazing!',
    ],
  }),
  village_guard: Object.freeze({
    zh: [
      '向全章凯旋的观星勇者敬礼！从北方数据地牢到三途毕业圣殿，你的名字已传遍星海孤岛。',
      '请继续保持警戒与精进！若还想磨砺极限反应，斗技场的 7 连首领殿堂随时向你敞开！',
    ],
    en: [
      'Salute to our seven-chapter champion! Word of your graduation victory from Data Dungeon to the Capstone Sanctum has spread across the island.',
      'Stay sharp and alert! Whenever you crave another trial, the 7-Stage Pantheon Boss Rush awaits your blade!',
    ],
  }),
  shopkeeper_boli: Object.freeze({
    zh: [
      '恭喜毕业！星象杂货与书屋特意为你留着最醇香的星光花茶！',
      '欢迎光临！现在按 B 打开魔典，还能用「期末备考智能规划」查漏补缺并下载你的专属结业证书哦。',
    ],
    en: [
      'Congratulations on graduating! I kept our finest starlight chamomile tea warm for your homecoming!',
      'Welcome back! Open your Spellbook with [B] anytime to run the Smart Study Plan or download your completion certificate.',
    ],
  }),
  blacksmith_doran: Object.freeze({
    zh: [
      '哈哈，日食幻影镜主都倒在你的星铁剑下了！不愧是国科大天文学院走出来的勇者！',
      '千锤百炼的利剑与盾牌果然不负所托——你就是我铁砧锻冶工坊最得意的传奇杰作！',
    ],
    en: [
      'Hah! Even the Eclipse Arch-Mirror Sovereign yielded to your Starforged blade — a true P4A@UCAS champion!',
      'Forged in fire and proven in battle — seeing you graduate is my proudest masterpiece!',
    ],
  }),
  innkeeper_lyra: Object.freeze({
    zh: [
      '星光旅店今晚全场的灯火都为你点亮！七章长途跋涉辛苦啦！',
      '欢迎光临，快坐下喝杯热腾腾的星光苹果饮庆祝毕业——要不要再听一曲关于星海孤岛的传说？',
    ],
    en: [
      'Every candle chandelier in the Starlight Tavern is glowing tonight in honor of your graduation!',
      'Welcome home, champion — sit by the hearth and enjoy a celebratory mug of Starlight Cider on the house!',
    ],
  }),
  sanctum_curate: Object.freeze({
    zh: [
      '愿星辉永照你的科研之路，毕业的观星勇者。星辰圣殿已将你的十一周功绩铭刻在穹顶星图之中。',
      '无论前路是数据拟合、物理模拟还是机器学习，愿 Python 永远成为你手中最明亮的望远镜。',
    ],
    en: [
      'May starlight guide every paper and pipeline ahead, Astral Graduate. The Royal Sanctum has inscribed your 11-week journey among the constellations.',
      'Whether your path leads to fitting, simulation, or machine learning, may Python remain your brightest telescope.',
    ],
  }),
});

/**
 * Resolve Town NPC dialogue lines: returns celebratory Homecoming Champion Salutes
 * once all chapters are cleared, while preserving base TOWN_DIALOGUES before graduation.
 */
export function resolveTownNpcDialogueLines(dlg, dialogId, state = {}, lang = 'zh') {
  const isEn = lang === 'en';
  if (!dlg) return [];
  if (isCampaignGraduated(state) && GRADUATION_TOWN_SALUTES[dialogId]) {
    const salute = GRADUATION_TOWN_SALUTES[dialogId];
    return isEn ? salute.en : salute.zh;
  }
  const lines = isEn ? (dlg.linesEn || []) : (dlg.linesZh || []);
  const done = state.progress || {};
  if (dialogId === 'village_greeter' && done[1]?.done) {
    const note = done[5]?.done
      ? ['我把井里的回声画成了波形。它缺的那个音，和北天缺的星在同一个位置。', 'I traced the echo in the well. The missing note is right where the sky is missing a star.']
      : ['你离开后，我每天都在井边画星图。昨晚，我终于能添上第一笔了。', 'I’ve sketched the sky by the well every night since you left. Last night I finally drew the first star.'];
    return [note[isEn ? 1 : 0], ...lines];
  }
  if (dialogId === 'village_guard' && done[3]?.done) {
    return [isEn ? 'I used to count lights on patrol. Now I watch the gaps. The one above the forge is widening.' : '巡夜时我以前只数星星。现在我看星星之间的空隙。熔炉上方的那一道，越来越宽了。', ...lines];
  }
  if (dialogId === 'sanctum_curate' && done[6]?.done) {
    return [isEn ? 'I mistook the reflection for a second sky. Before you face the mirror, test what it shows against what you measured.' : '我曾把倒影当成另一片天空。面对镜主时，记得用亲手测得的数据检验镜中所见。', ...lines];
  }
  return lines;
}
