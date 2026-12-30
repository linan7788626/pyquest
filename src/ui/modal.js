// ============================================================
// 全屏模态：标题画面 & 胜利画面（支持存档：继续冒险 / 新的冒险）
// 胜利画面文案来自章节配置（data/chapters.js 的 victory 字段）
// #13 起胜利画面为「章节封印页」：羊皮纸证书，与标题星空模板脱钩
// ============================================================
import { G } from '../core/state.js';
import { CHAPTERS } from '../data/chapters.js';
import { QUESTIONS } from '../data/quizBank.js';
import { hasSave, clearSave, saveChapter } from '../core/save.js';
import { formatProgressSummary } from '../core/mastery.js';
import { COURSE_WEEKS, parseClassroomWeek, weekToChapterId } from '../core/classroom.js';
import { loadBossRushBest, formatRushTime } from '../core/bossRush.js';
import { loadMasterTrialBest } from '../core/masterTrial.js';
import { computeSpeedrunMedal } from '../core/combat.js';
import { buildCertificateData, loadStudentProfile, renderCertificatePng } from '../core/certificate.js';
import { buildGraduationFinaleSummary } from '../core/graduationFinale.js';
import { getLang, L, t } from '../core/i18n.js';
import { ICON } from './icons.js';
import { showConfirm, isConfirmOpen } from './confirmModal.js';
import { openTaConsole, isTaConsoleOpen } from './TaConsole.js';
import { assetUrl } from '../assets/urls.js';
import { sfx } from '../audio/sfx.js';
import { PYQUEST_VERSION } from '../core/betaDiagnostics.js';

/** Pure Title Save-Slot summary formatter (Pass 34 / M54; Node-safe) */
export function summarizeSavedSlot(rawJson, lang = 'zh') {
  if (!rawJson || typeof rawJson !== 'string') return null;
  try {
    const d = JSON.parse(rawJson);
    if (!d || typeof d !== 'object') return null;
    let chapter = Math.max(1, Math.min(CHAPTERS.length, Number(d.current) || 1));
    if (d.progress && typeof d.progress === 'object') {
      let furthest = 1;
      for (const ch of CHAPTERS) {
        if (d.progress[ch.id]?.done) furthest = Math.min(CHAPTERS.length, ch.id + 1);
      }
      chapter = Math.max(chapter, furthest);
    }
    const solved = Array.isArray(d.answered) ? d.answered.length : 0;
    const coins = Math.max(0, Number(d.coins) || 0);
    const hardcore = !!d.hardcore;
    const graduated = Boolean(d.progress && CHAPTERS.every((ch) => Boolean(d.progress[ch.id]?.done)));
    const hcTag = hardcore ? (lang === 'en' ? ' · ★ HC' : ' · ★ 极限') : '';
    const prefix = graduated
      ? (lang === 'en' ? '👑 Graduate' : '👑 毕业存档')
      : (lang === 'en' ? 'Save Slot' : '冒险存档');
    const text = lang === 'en'
      ? `${prefix} · Ch. ${chapter} · 🧩 ${solved} · 🪙 ${coins}${hcTag}`
      : `${prefix} · 第 ${chapter} 章 · 🧩 ${solved} 题 · 🪙 ${coins}${hcTag}`;
    return { chapter, solved, coins, hardcore, graduated, text };
  } catch {
    return null;
  }
}

let _victoryKeyHandler = null;
function unbindVictoryKeys() {
  if (_victoryKeyHandler && typeof window !== 'undefined') {
    window.removeEventListener('keydown', _victoryKeyHandler);
    _victoryKeyHandler = null;
  }
}

// 标题里的 emoji 前缀（chapters.js 的 victory.title 仍写着 🎉👑⚡…）
// 在此剥掉，胜利封印页（#13）标题为纯文字 + 独立大金印
const STRIP_EMOJI = /^[\s\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]+\s*/u;

export function initTitle({ onNew, onContinue, onJumpWeek, onBossRush, onMasterTrial } = {}) {
  const el = document.getElementById('title');
  const btnStart = document.getElementById('btn-start');
  const btnNew = document.getElementById('btn-new');
  const btnBossRush = document.getElementById('btn-boss-rush');
  const btnMasterTrial = document.getElementById('btn-master-trial');
  const btnHardcore = document.getElementById('btn-hardcore-toggle');
  const btnClassToggle = document.getElementById('btn-classroom-toggle');
  const btnTaOpen = document.getElementById('btn-ta-open');
  const btnBetaNotes = document.getElementById('btn-beta-notes');
  const classDrawer = document.getElementById('classroom-drawer');
  const saveSlotEl = document.getElementById('title-save-slot');
  const crestImg = document.getElementById('title-crest-img');
  if (crestImg) crestImg.src = assetUrl('anim/sf_castle_large.webp');
  const urlWeek = typeof window !== 'undefined' ? parseClassroomWeek(window.location?.search) : null;
  // Title-local Hardcore preference (never mutates G.hardcore before New/Rush launch)
  let hardcoreSelected = false;
  // 标题按钮文案随语言即时刷新（保存与否的逻辑不变）
  const saved = hasSave();
  const contCh = saved ? saveChapter() : 0;
  const refreshTitle = () => {
    if (btnClassToggle) {
      btnClassToggle.textContent = urlWeek
        ? t(`🎓 课堂直达 · 第 ${urlWeek} 周（切换周次）`, `🎓 Classroom Jump · Week ${urlWeek} (Pick Week)`)
        : t('🎓 课堂按周直达 (Week 1–11)', '🎓 Classroom Week Jump (W1–W11)');
    }
    if (btnTaOpen) {
      btnTaOpen.textContent = t('📋 助教核验台 (TA Grader)', '📋 TA Grader (?ta=1)');
    }
    if (btnBetaNotes) {
      btnBetaNotes.textContent = t(`✦ v${PYQUEST_VERSION} 版本说明`, `✦ v${PYQUEST_VERSION} Release Notes`);
    }
    if (btnHardcore) {
      btnHardcore.classList.toggle('active', hardcoreSelected);
      btnHardcore.setAttribute('aria-pressed', String(hardcoreSelected));
      btnHardcore.textContent = hardcoreSelected
        ? t('★ 极限观星：开 (4❤·双倍伤)', '★ Hardcore: ON (4❤ · 2× Dmg)')
        : t('★ 极限观星：关', '★ Hardcore: OFF');
    }
    if (btnMasterTrial) {
      const mtBest = loadMasterTrialBest();
      const ms = hardcoreSelected ? mtBest?.hardcoreBestMs : mtBest?.bestMs;
      const rk = hardcoreSelected ? mtBest?.hardcoreBestRank : mtBest?.bestRank;
      if (ms != null) {
        btnMasterTrial.textContent = hardcoreSelected
          ? t(`🏛️ ★极限大师殿 · ${formatRushTime(ms)} (${rk})`, `🏛️ ★HC Master Trial · ${formatRushTime(ms)} (${rk})`)
          : t(`🏛️ 大师试炼殿 · ${formatRushTime(ms)} (${rk})`, `🏛️ Master Trial · ${formatRushTime(ms)} (${rk})`);
      } else {
        btnMasterTrial.textContent = hardcoreSelected
          ? t('🏛️ ★极限大师试炼殿', '🏛️ ★HC Master Trial')
          : t('🏛️ 大师试炼殿 (终局迷宫)', '🏛️ Master Trial Dungeon');
      }
    }
    if (btnBossRush) {
      const best = loadBossRushBest();
      if (hardcoreSelected) {
        btnBossRush.textContent = best?.hardcoreBestMs != null
          ? t(`⚔️ ★极限车轮战 · 最佳 ${formatRushTime(best.hardcoreBestMs)} (${best.hardcoreBestRank})`, `⚔️ ★Hardcore Rush · Best ${formatRushTime(best.hardcoreBestMs)} (${best.hardcoreBestRank})`)
          : t('⚔️ ★极限 BOSS 车轮战 (4❤)', '⚔️ ★Hardcore Boss Rush (4❤)');
      } else {
        btnBossRush.textContent = best?.bestMs != null
          ? t(`⚔️ BOSS 车轮战 · 最佳 ${formatRushTime(best.bestMs)} (${best.bestRank})`, `⚔️ Boss Rush · Best ${formatRushTime(best.bestMs)} (${best.bestRank})`)
          : t('⚔️ 7 连 BOSS 车轮战 (速通模式)', '⚔️ 7-Stage Boss Rush (Speedrun)');
      }
    }
    if (saveSlotEl) {
      let raw = null;
      try { raw = typeof localStorage !== 'undefined' ? localStorage.getItem('pyquest:save:v2') : null; } catch { raw = null; }
      const info = saved ? summarizeSavedSlot(raw, getLang()) : null;
      if (info) {
        saveSlotEl.textContent = info.text;
        saveSlotEl.classList.remove('hidden');
        saveSlotEl.setAttribute('aria-hidden', 'false');
      } else {
        saveSlotEl.textContent = '';
        saveSlotEl.classList.add('hidden');
        saveSlotEl.setAttribute('aria-hidden', 'true');
      }
    }
    if (!saved) { btnStart.textContent = t('开始冒险', 'Start Adventure'); return; }
    btnStart.textContent = contCh >= 2
      ? t(`继续冒险 · 第${contCh}章`, `Continue · Chapter ${contCh}`)
      : t('继续冒险', 'Continue Adventure');
  };
  refreshTitle();
  document.addEventListener('pyquest:lang', refreshTitle);

  if (btnTaOpen) {
    btnTaOpen.addEventListener('click', () => openTaConsole());
  }

  if (btnBetaNotes) {
    btnBetaNotes.addEventListener('click', () => {
      showConfirm({
        title: t(`PyQuest v${PYQUEST_VERSION} · 织梦盒景正式版`, `PyQuest v${PYQUEST_VERSION} · Diorama Edition`),
        message: t(
          '7 章地牢冒险（第 3–7 章共用多室布局，7 位独立首领），完整覆盖 P4A@UCAS 十一周（276 题 + 星途副职业/BP 增幅 + 实操沙盒 + 7 曲管弦芯片配乐 + 极限观星/大师试炼殿 + 自定义键位与字号）。存档仅存于浏览器本地，按 Esc 可随时调整性能、键位、字号或复制诊断信息。',
          '7 chapters (shared multi-room layout in Chapters 3–7, 7 unique bosses) spanning all 11 P4A@UCAS weeks (276 quizzes + Octopath Starpath Sub-Jobs/BP Boost + live Python sandbox + 7-track music suite + Hardcore/Master Trial + key remapping & text scale). Saves stay local; press Esc anytime for settings or diagnostics.',
        ),
        confirmLabel: t('知道了', 'Got it'),
        cancelLabel: t('关闭', 'Close'),
      });
    });
  }

  if (btnHardcore) {
    btnHardcore.addEventListener('click', () => {
      hardcoreSelected = !hardcoreSelected;
      refreshTitle();
    });
  }

  if (btnClassToggle && classDrawer && onJumpWeek) {
    const allWeeks = Array.from({ length: COURSE_WEEKS }, (_, i) => i + 1);
    classDrawer.innerHTML = allWeeks.map((w) => {
      const ch = CHAPTERS.find((c) => c.id === weekToChapterId(w)) || CHAPTERS[0];
      return `<button type="button" class="cw-pill${urlWeek === w ? ' highlight' : ''}" data-week="${w}" title="Week ${w} · ${L(ch).title}">W${w}</button>`;
    }).join('');
    if (urlWeek) classDrawer.classList.add('show');
    btnClassToggle.addEventListener('click', () => classDrawer.classList.toggle('show'));
    classDrawer.querySelectorAll('.cw-pill').forEach((pill) => {
      pill.addEventListener('click', async () => {
        const w = Number(pill.dataset.week);
        if (hasSave()) {
          const ok = await showConfirm({
            title: t(`课堂直达 · 第 ${w} 周`, `Classroom Jump · Week ${w}`),
            message: t(
              `将以第 ${w} 周课堂模式开始（进入第 ${weekToChapterId(w)} 章并解锁此前章节），覆盖当前本地存档。确定吗？`,
              `Start in Week ${w} classroom mode (enter Chapter ${weekToChapterId(w)} and unlock prior chapters) and replace current local save?`,
            ),
            confirmLabel: t(`进入第 ${w} 周`, `Enter Week ${w}`),
            cancelLabel: t('取消', 'Cancel'),
            danger: true,
          });
          if (!ok) return;
        }
        el.classList.add('hidden');
        onJumpWeek(w);
      });
    });
  }

  if (btnBossRush && onBossRush) {
    btnBossRush.addEventListener('click', () => {
      el.classList.add('hidden');
      onBossRush({ hardcore: hardcoreSelected });
    });
  }

  if (btnMasterTrial && onMasterTrial) {
    btnMasterTrial.addEventListener('click', () => {
      el.classList.add('hidden');
      onMasterTrial({ hardcore: hardcoreSelected });
    });
  }

  if (saved) {
    // 有存档：主按钮变「继续冒险」，副按钮「新的冒险」
    btnStart.addEventListener('click', () => {
      el.classList.add('hidden');
      onContinue();
    });
    btnNew.style.display = '';
    btnNew.addEventListener('click', async () => {
      const ok = await showConfirm({
        title: t('新的冒险', 'New Adventure'),
        message: hardcoreSelected
          ? t('将以 ★ 极限观星模式（4❤·禁用祝福符文·提速敌人）开始新冒险并覆盖当前存档，确定吗？', 'Start a new ★ Hardcore Astronomer run (4❤ · no heal runes · faster foes) and overwrite current save?')
          : t('开始新的冒险会覆盖当前存档，确定吗？', 'Starting a new adventure will overwrite your current save. Continue?'),
        confirmLabel: t('覆盖并开始', 'Overwrite & Start'),
        cancelLabel: t('保留存档', 'Keep Save'),
        danger: true,
      });
      if (!ok) return;
      el.classList.add('hidden');
      onNew({ hardcore: hardcoreSelected });
    });
  } else {
    btnStart.addEventListener('click', () => {
      el.classList.add('hidden');
      onNew({ hardcore: hardcoreSelected });
    });
  }

  // Initial focus rule (game-ui-ux): focus primary action on Title open unless TA Console intercepted
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(() => {
      if (el && !el.classList.contains('hidden') && !isTaConsoleOpen()) {
        btnStart?.focus?.({ preventScroll: true });
      }
    });
  }
}

export function showVictory(ch, { hasNext, rankInfo, onNext, onRestart, onBossRush } = {}) {
  sfx.victoryClear?.();
  const el = document.getElementById('victory');
  const isFinale = hasNext === false || Boolean(ch?.final);
  el.classList.toggle('graduation-finale', isFinale);
  el.classList.toggle('nova-restored', ch.id === 1);
  const cfg = (L(ch) && L(ch).victory) || {
    title: t('冒险成功！', 'Adventure Complete!'), text: t('你完成了试炼！', 'You have completed the trial!'), next: t('继续冒险', 'Continue Adventure'),
  };
  // 标题用 textContent（纯文字，兼容断言/读屏）；emoji 前缀已在渲染层剥离
  document.getElementById('victory-title').textContent = cfg.title.replace(STRIP_EMOJI, '');
  document.getElementById('victory-text').innerHTML = cfg.text;
  // 章节金印：封印页的盖章仪式主体（index.html 留空壳，统一由 ICON.stamp 注入）
  document.querySelector('#victory .victory-stamp').innerHTML = ICON.stamp;

  // 统计印（#13 + M4 评级）：用时 / 解开谜题 / 章节进度 / 本章评级（终章追加孤岛全收集印）
  // textContent 拼接后仍含「N / 章节总数」，e2e 的章节进度断言不受影响
  const elapsedMs = Math.max(0, Date.now() - (G.startTime || Date.now()));
  const elapsed = Math.round(elapsedMs / 1000);
  const mm = Math.floor(elapsed / 60);
  const ss = String(elapsed % 60).padStart(2, '0');
  const medal = isFinale ? computeSpeedrunMedal(elapsedMs, !!G.hardcore) : null;
  const medalSeal = medal
    ? `<div class="stat-seal"><span style="font-size:20px">${medal.icon}</span><b class="stat-num">${t(medal.labelZh, medal.labelEn)}</b><span class="stat-lbl">${t('速通勋章', 'Speedrun Medal')}</span></div>`
    : '';
  const solved = G.answered.size;
  const doneCount = CHAPTERS.filter((c) => G.progress[c.id].done).length;
  const rank = rankInfo?.rank || G.chapterStats?.[ch?.id]?.bestRank;
  const rankIcon = rank === 'S'
    ? `<img class="rank-gold-token" src="${assetUrl('anim/sf_item_gold_token.webp')}" alt="" aria-hidden="true" />`
    : ICON.star;
  const rankSeal = rank
    ? `<div class="stat-seal stat-seal--rank-${rank}">${rankIcon}<b class="stat-num">${rank}</b><span class="stat-lbl">${t('本章评级', 'Chapter Rank')}</span></div>`
    : '';
  const grad = isFinale ? buildGraduationFinaleSummary(G, loadBossRushBest(), getLang(), CHAPTERS) : null;
  const gradSeal = grad
    ? `<div class="stat-seal stat-seal--grad"><img class="rank-gold-token" src="${assetUrl('anim/sf_item_gold_token.webp')}" alt="" aria-hidden="true" /><b class="stat-num">${grad.completionPct}%</b><span class="stat-lbl">${t('孤岛收集', 'Explorer')}</span></div>`
    : '';
  document.getElementById('victory-stats').innerHTML =
    `<div class="stat-seal">${ICON.hourglass}<b class="stat-num">${mm}:${ss}</b><span class="stat-lbl">${t('冒险用时', 'Time Spent')}</span></div>` +
    `<div class="stat-seal">${ICON.key}<b class="stat-num">${solved}</b><span class="stat-lbl">${t('解开谜题', 'Puzzles Solved')}</span></div>` +
    `<div class="stat-seal">${ICON.flag}<b class="stat-num">${doneCount} / ${CHAPTERS.length}</b><span class="stat-lbl">${t('章节进度', 'Chapter Progress')}</span></div>` +
    rankSeal +
    medalSeal +
    gradSeal;

  const gradBar = document.getElementById('victory-graduation-bar');
  if (gradBar) {
    if (grad) {
      gradBar.classList.remove('hidden');
      gradBar.innerHTML =
        `<div id="victory-grad-summary">${grad.bannerText}</div>` +
        `<div class="victory-grad-actions">` +
          `<button class="btn primary" id="btn-victory-cert" type="button">📜 ${t('下载结业证书 PNG', 'Download Certificate PNG')}</button>` +
          (onBossRush ? `<button class="btn" id="btn-victory-rush" type="button">⚔️ ${t('挑战 7 连首领殿堂', '7-Stage Boss Rush')}</button>` : '') +
        `</div>`;
      const certBtn = gradBar.querySelector('#btn-victory-cert');
      if (certBtn) {
        certBtn.onclick = () => {
          const prof = loadStudentProfile();
          const cert = buildCertificateData(G, {
            studentName: prof.name,
            studentId: prof.id,
            chapters: CHAPTERS,
            questions: QUESTIONS,
            lang: getLang(),
          });
          const dataUrl = renderCertificatePng(cert, getLang());
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = `pyquest-certificate-${cert.checkCode}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          certBtn.textContent = t(`✓ 证书已下载 (${cert.checkCode})`, `✓ Saved (${cert.checkCode})`);
        };
      }
      const rushBtn = gradBar.querySelector('#btn-victory-rush');
      if (rushBtn && onBossRush) {
        rushBtn.onclick = () => {
          unbindVictoryKeys();
          el.classList.add('hidden');
          onBossRush();
        };
      }
    } else {
      gradBar.classList.add('hidden');
      gradBar.innerHTML = '';
    }
  }

  const btnNext = document.getElementById('btn-next');
  const btnCopy = document.getElementById('btn-copy-summary');
  const btnRestart = document.getElementById('btn-restart');
  btnNext.textContent = cfg.next;
  if (btnCopy) {
    btnCopy.textContent = t('📋 复制进度摘要', '📋 Copy Progress');
    btnCopy.onclick = async () => {
      const summary = formatProgressSummary(G, CHAPTERS, getLang());
      try {
        await navigator.clipboard.writeText(summary);
        btnCopy.textContent = t('✓ 已复制学习摘要', '✓ Summary Copied');
        setTimeout(() => { btnCopy.textContent = t('📋 复制进度摘要', '📋 Copy Progress'); }, 2000);
      } catch {
        btnCopy.textContent = t('摘要已就绪', 'Summary Ready');
      }
    };
  }

  // 用 onclick 赋值（覆盖式），避免多章通关后监听器叠加
  unbindVictoryKeys();
  btnNext.onclick = () => {
    unbindVictoryKeys();
    el.classList.add('hidden');
    if (onNext) onNext();
  };
  btnRestart.onclick = async () => {
    // 对齐标题界面「新的冒险」的安全标准：清档前确认（羊皮纸模态）
    const ok = await showConfirm({
      title: t('放弃本次冒险', 'Abandon Adventure'),
      message: t(`确定要放弃这次冒险吗？全部 ${CHAPTERS.length} 章进度将被清除。`, `Abandon this adventure? All ${CHAPTERS.length}-chapter progress will be erased.`),
      confirmLabel: t('确定重置', 'Erase & Restart'),
      cancelLabel: t('取消', 'Cancel'),
      danger: true,
    });
    if (!ok) return;
    unbindVictoryKeys();
    clearSave();
    location.reload();
  };
  const openedAt = Date.now();
  _victoryKeyHandler = (e) => {
    if (el.classList.contains('hidden') || isConfirmOpen()) return;
    if (Date.now() - openedAt < 350) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopImmediatePropagation();
      btnNext.click();
    }
  };
  window.addEventListener('keydown', _victoryKeyHandler);
  el.classList.remove('hidden');
}

export function hideVictory() {
  unbindVictoryKeys();
  document.getElementById('victory').classList.add('hidden');
  document.getElementById('btn-next').onclick = null;
  const btnCopy = document.getElementById('btn-copy-summary');
  if (btnCopy) btnCopy.onclick = null;
  document.getElementById('btn-restart').onclick = null;
}
