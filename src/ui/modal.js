// ============================================================
// 全屏模态：标题画面 & 胜利画面（支持存档：继续冒险 / 新的冒险）
// 胜利画面文案来自章节配置（data/chapters.js 的 victory 字段）
// #13 起胜利画面为「章节封印页」：羊皮纸证书，与标题星空模板脱钩
// ============================================================
import { G } from '../core/state.js';
import { CHAPTERS } from '../data/chapters.js';
import { hasSave, clearSave, saveChapter } from '../core/save.js';
import { formatProgressSummary } from '../core/mastery.js';
import { parseClassroomWeek } from '../core/classroom.js';
import { loadBossRushBest, formatRushTime } from '../core/bossRush.js';
import { getLang, L, t } from '../core/i18n.js';
import { ICON } from './icons.js';
import { showConfirm, isConfirmOpen } from './confirmModal.js';
import { openTaConsole, isTaConsoleOpen } from './TaConsole.js';
import { assetUrl } from '../assets/urls.js';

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

export function initTitle({ onNew, onContinue, onJumpWeek, onBossRush } = {}) {
  const el = document.getElementById('title');
  const btnStart = document.getElementById('btn-start');
  const btnNew = document.getElementById('btn-new');
  const btnBossRush = document.getElementById('btn-boss-rush');
  const btnHardcore = document.getElementById('btn-hardcore-toggle');
  const btnClassToggle = document.getElementById('btn-classroom-toggle');
  const btnTaOpen = document.getElementById('btn-ta-open');
  const classDrawer = document.getElementById('classroom-drawer');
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
    if (btnHardcore) {
      btnHardcore.classList.toggle('active', hardcoreSelected);
      btnHardcore.setAttribute('aria-pressed', String(hardcoreSelected));
      btnHardcore.textContent = hardcoreSelected
        ? t('★ 极限观星：开 (4❤·+22%速)', '★ Hardcore: ON (4❤ · +22% Spd)')
        : t('★ 极限观星：关', '★ Hardcore: OFF');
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
          : t('⚔️ 5 连 BOSS 车轮战 (速通模式)', '⚔️ 5-Stage Boss Rush (Speedrun)');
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

  if (btnHardcore) {
    btnHardcore.addEventListener('click', () => {
      hardcoreSelected = !hardcoreSelected;
      refreshTitle();
    });
  }

  if (btnClassToggle && classDrawer && onJumpWeek) {
    classDrawer.innerHTML = CHAPTERS.map((c) => (
      `<button type="button" class="cw-pill${urlWeek === c.id ? ' highlight' : ''}" data-week="${c.id}" title="${L(c).title}">W${c.week}</button>`
    )).join('');
    if (urlWeek) classDrawer.classList.add('show');
    btnClassToggle.addEventListener('click', () => classDrawer.classList.toggle('show'));
    classDrawer.querySelectorAll('.cw-pill').forEach((pill) => {
      pill.addEventListener('click', async () => {
        const w = Number(pill.dataset.week);
        if (hasSave()) {
          const ok = await showConfirm({
            title: t(`课堂直达 · 第 ${w} 周`, `Classroom Jump · Week ${w}`),
            message: t(
              `将以第 ${w} 周课堂模式开始（自动解锁前 ${w - 1} 章），覆盖当前本地存档。确定吗？`,
              `Start in Week ${w} classroom mode (auto-unlocking Weeks 1–${w - 1}) and replace current local save?`,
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

export function showVictory(ch, { hasNext, rankInfo, onNext, onRestart } = {}) {
  const el = document.getElementById('victory');
  const cfg = (L(ch) && L(ch).victory) || {
    title: t('冒险成功！', 'Adventure Complete!'), text: t('你完成了试炼！', 'You have completed the trial!'), next: t('继续冒险', 'Continue Adventure'),
  };
  // 标题用 textContent（纯文字，兼容断言/读屏）；emoji 前缀已在渲染层剥离
  document.getElementById('victory-title').textContent = cfg.title.replace(STRIP_EMOJI, '');
  document.getElementById('victory-text').innerHTML = cfg.text;
  // 章节金印：封印页的盖章仪式主体（index.html 留空壳，统一由 ICON.stamp 注入）
  document.querySelector('#victory .victory-stamp').innerHTML = ICON.stamp;

  // 统计印（#13 + M4 评级）：用时 / 解开谜题 / 章节进度 / 本章评级
  // textContent 拼接后仍含「N / 11」，e2e 的章节进度断言不受影响
  const elapsed = Math.max(0, Math.round((Date.now() - G.startTime) / 1000));
  const mm = Math.floor(elapsed / 60);
  const ss = String(elapsed % 60).padStart(2, '0');
  const solved = G.answered.size;
  const doneCount = CHAPTERS.filter((c) => G.progress[c.id].done).length;
  const rank = rankInfo?.rank || G.chapterStats?.[ch?.id]?.bestRank;
  const rankSeal = rank
    ? `<div class="stat-seal stat-seal--rank-${rank}">${ICON.star}<b class="stat-num">${rank}</b><span class="stat-lbl">${t('本章评级', 'Chapter Rank')}</span></div>`
    : '';
  document.getElementById('victory-stats').innerHTML =
    `<div class="stat-seal">${ICON.hourglass}<b class="stat-num">${mm}:${ss}</b><span class="stat-lbl">${t('冒险用时', 'Time Spent')}</span></div>` +
    `<div class="stat-seal">${ICON.key}<b class="stat-num">${solved}</b><span class="stat-lbl">${t('解开谜题', 'Puzzles Solved')}</span></div>` +
    `<div class="stat-seal">${ICON.flag}<b class="stat-num">${doneCount} / ${CHAPTERS.length}</b><span class="stat-lbl">${t('章节进度', 'Chapter Progress')}</span></div>` +
    rankSeal;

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
