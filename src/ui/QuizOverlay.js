// ============================================================
// 答题面板：选择题 / 代码填空，暂停游戏世界，纯 DOM 交互
// ============================================================
import { highlight, shuffleQuestionOptions, applyOptionOrder, rerollQuestion } from '../core/quiz.js';
import { G, damageHearts, healHearts, chapterShards, updateHud } from '../core/state.js';
import { hardcoreModifiers } from '../core/combat.js';
import { recordQuizMiss, recordQuizSolve } from '../core/mastery.js';
import { grantGrowthReward, computeGrowthModifiers } from '../core/growth.js';
import { unlockBounty } from '../core/bounties.js';
import { saveGame } from '../core/save.js';
import { getBossChallenge, getBossChallengeForChapter } from '../data/bossCodingChallenges.js';
import { runPythonInWorker } from '../core/pyodideRunner.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { SVG_SHARD } from './HUD.js';
import { localizeQuestion, hintEn, isEn, getLang, t } from '../core/i18n.js';
import { buildDiagnosticReport, PYQUEST_VERSION } from '../core/betaDiagnostics.js';
import { loadDioramaFxEnabled } from '../core/dungeonPuzzles.js';
import { loadTimeOfDayPref } from '../display/phaser4Fx.js';
import { isTouchControlsActive } from './TouchControls.js';

// 「碎片入袋」兑付时刻时间轴（ms；t=0 = 点击「领取奖励」）。
// 逻辑（关面板 / 恢复场景 / 发放奖励）在 t=0 原样执行，仅视觉延后兑付，
// 保证外部对答对后状态的等待不受影响。CSS 侧 .shard-pulse 的
// animation-delay (940ms) 与 T.REVEAL 联动，改动需同步 index.html。
const T = {
  GLOW: 120,          // 题面代码块泛起徽记金光
  LAUNCH: 100,        // 面板开始碎裂、首枚碎片起飞
  STAGGER: 70,        // 碎片起飞间隔
  FLY: 560,           // 单枚飞行时长
  BACKDROP_FADE: 880, // 背景暗层开始淡出（临近落袋）
  REVEAL: 950,        // 最后一枚落袋：HUD 数字跳变 + gainPop + 屏幕金光脉冲
  CLEAN: 1200,        // 全部收尾
  SHARDS: 5,          // 视觉碎片枚数（1 次答对兑付 1 枚 → 5 枚全落袋后数字 +1）
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class QuizOverlay {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.q = null;
    this.selected = -1;
    this.phase = 'answering'; // answering | correct
    this.mode = 'quiz';       // quiz | code (optional boss Pyodide mode)
    this.practice = false;
    this.slotId = null;
    this._optionOrder = null;
    this.hadMiss = false;
    this.chapterId = 1;
    this.bossChallenge = null;
    this.recastTimer = 0;
    this.recastLocked = false;
    this.codeRunning = false;
    this._flightToken = 0;    // 碎片飞行代次（快速连续答题时作废旧飞行的定时器/DOM）
    this._flightEls = [];     // 飞行中的碎片 / 金光脉冲元素
    this._flightT1 = 0;
    this._flightT2 = 0;
    this.shardCountEl = document.getElementById('shard-count');
    this.backdrop = document.getElementById('quiz-backdrop');
    this.panel = document.getElementById('quiz');
    this.chapterEl = document.getElementById('quiz-chapter');
    this.modeBarEl = document.getElementById('quiz-mode-bar');
    this.modeQuizBtn = document.getElementById('quiz-mode-quiz');
    this.modeCodeBtn = document.getElementById('quiz-mode-code');
    this.promptEl = document.getElementById('quiz-prompt');
    this.codeEl = document.getElementById('quiz-code');
    this.optionsEl = document.getElementById('quiz-options');
    this.codeLabEl = document.getElementById('quiz-code-lab');
    this.codeMetaEl = document.getElementById('quiz-code-meta');
    this.codeChecklistEl = document.getElementById('quiz-code-checklist');
    this.codeEditorEl = document.getElementById('quiz-code-editor');
    this.codeRunBtn = document.getElementById('quiz-run-code');
    this.codeHintBtn = document.getElementById('quiz-hint-code');
    this.codeResetBtn = document.getElementById('quiz-reset-code');
    this.codeHintEl = document.getElementById('quiz-code-hint');
    this.codeOutEl = document.getElementById('quiz-code-output');
    this.feedbackEl = document.getElementById('quiz-feedback');
    this.flagBtn = document.getElementById('quiz-flag-btn');
    this.confirmBtn = document.getElementById('quiz-confirm');
    this.cancelBtn = document.getElementById('quiz-cancel');
    this._flagResetTimer = 0;

    this._confirmHandler = () => this.confirm();
    this._cancelHandler = () => this.close(true);
    this._flagHandler = async () => {
      const qid = this.qRaw?.id || this.q?.id || 'unknown';
      const curProg = G.progress?.[this.chapterId || G.current];
      const report = buildDiagnosticReport({
        version: PYQUEST_VERSION,
        lang: getLang(),
        sceneKey: this.scene?.scene?.key || 'World',
        chapterId: this.chapterId || G.current || 1,
        hearts: G.hearts,
        maxHearts: G.maxHearts,
        shards: curProg ? `${curProg.shards}/${curProg.shardsNeeded}` : '0/0',
        activeQuizId: qid,
        quizMode: this.mode,
        fxEnabled: loadDioramaFxEnabled(),
        todMode: loadTimeOfDayPref(),
        viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '0x0',
        dpr: typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1,
        touchActive: isTouchControlsActive(),
        recentErrors: typeof window !== 'undefined' ? (window.__PYQUEST_DIAG_ERRORS__ || []) : [],
      });
      try { await navigator.clipboard.writeText(report.markdown); } catch { /* noop */ }
      if (this.flagBtn) {
        this.flagBtn.textContent = t(`✓ 已复制 #${qid} 诊断`, `✓ Copied #${qid} Report`);
        clearTimeout(this._flagResetTimer);
        this._flagResetTimer = setTimeout(() => {
          if (this.flagBtn) this.flagBtn.textContent = t('🐞 题目反馈', '🐞 Flag Question');
        }, 2200);
      }
      sfx.talk();
    };
    this._modeQuizHandler = () => this._setMode('quiz');
    this._modeCodeHandler = () => this._setMode('code');
    this._runCodeHandler = () => this._runCodeChallenge();
    this._hintCodeHandler = () => {
      if (!this.codeHintEl || !this.bossChallenge) return;
      const showing = this.codeHintEl.classList.toggle('show');
      if (showing) {
        this.codeHintEl.textContent = `💡 ${isEn() ? this.bossChallenge.hintEn : this.bossChallenge.hintZh}`;
      }
    };
    this._resetCodeHandler = () => {
      if (this.codeEditorEl && this.bossChallenge) this.codeEditorEl.value = this.bossChallenge.starter;
      if (this.codeOutEl) { this.codeOutEl.textContent = ''; this.codeOutEl.className = ''; }
    if (this.codeHintEl) { this.codeHintEl.textContent = ''; this.codeHintEl.classList.remove('show'); }
    this._lastCaseResults = {};
    };
    this._editorKeyHandler = (e) => {
      e.stopPropagation();
      if (e.key === 'Tab') {
        e.preventDefault();
        const el = this.codeEditorEl;
        const start = el.selectionStart, end = el.selectionEnd;
        el.value = el.value.slice(0, start) + '    ' + el.value.slice(end);
        el.selectionStart = el.selectionEnd = start + 4;
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        this._runCodeChallenge();
      }
    };
    this.confirmBtn.addEventListener('click', this._confirmHandler);
    this.cancelBtn.addEventListener('click', this._cancelHandler);
    this.flagBtn?.addEventListener('click', this._flagHandler);
    this.modeQuizBtn?.addEventListener('click', this._modeQuizHandler);
    this.modeCodeBtn?.addEventListener('click', this._modeCodeHandler);
    this.codeRunBtn?.addEventListener('click', this._runCodeHandler);
    this.codeHintBtn?.addEventListener('click', this._hintCodeHandler);
    this.codeResetBtn?.addEventListener('click', this._resetCodeHandler);
    this.codeEditorEl?.addEventListener('keydown', this._editorKeyHandler);

    this._keyHandler = (e) => {
      if (!this.isOpen) return;
      if (this.mode === 'code') {
        if (e.key === 'Escape' && document.activeElement !== this.codeEditorEl && this.phase === 'answering' && !this.recastLocked) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.close(true);
        }
        return;
      }
      if (e.key === 'Escape' && this.phase === 'answering' && !this.recastLocked) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.close(true);
        return;
      }
      if (this.phase === 'answering' && !this.recastLocked) {
        const count = this.q?.options?.length || 0;
        if (count > 0 && (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')) {
          e.preventDefault();
          const next = this.selected < 0 ? 0 : (this.selected + 1) % count;
          this.select(next);
          this.optionsEl?.children?.[next]?.focus?.();
          return;
        }
        if (count > 0 && (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W')) {
          e.preventDefault();
          const next = this.selected < 0 ? count - 1 : (this.selected - 1 + count) % count;
          this.select(next);
          this.optionsEl?.children?.[next]?.focus?.();
          return;
        }
      }
      if (/^[1-4]$/.test(e.key)) this.select(parseInt(e.key, 10) - 1);
      else if (e.key === 'Enter') {
        e.preventDefault();
        this.confirm();
      }
    };
    document.addEventListener('keydown', this._keyHandler);
    this._onLang = () => this._applyLang();
    document.addEventListener('pyquest:lang', this._onLang);
  }

  open(q, { onCorrect, onCancel, practice = false, bossRune = false, liveCodePractice = false, chapterId = G.current, progressTag = '', slotId = null } = {}) {
    this.isOpen = true;
    bgm.setModalDucked('quiz', true);
    this.slotId = slotId || null;
    this._bossRune = !!bossRune;
    this.qRaw = q;                 // 原始 zh 题目（判定字段权威源）
    const shuffled = shuffleQuestionOptions(q);
    this._optionOrder = shuffled.order;
    this.q = applyOptionOrder(localizeQuestion(q), this._optionOrder); // 显示层本地化 + 随机打乱选项
    this.selected = -1;
    this.phase = 'answering';
    this.mode = 'quiz';
    this.practice = !!practice || !!liveCodePractice;
    this.liveCodePractice = !!liveCodePractice;
    this.progressTag = String(progressTag || '');
    this.hadMiss = false;
    this.lastStreakBonus = 0;
    this.chapterId = chapterId || G.current;
    this.bossChallenge = this.liveCodePractice
      ? getBossChallenge(this.chapterId)
      : (bossRune && !this.practice)
        ? getBossChallengeForChapter(this.chapterId)
        : null;
    clearTimeout(this.recastTimer);
    this.recastLocked = false;
    this.codeRunning = false;
    this.onCorrect = onCorrect || null;
    this.onCancel = onCancel || null;

    // 复位上一次「碎片入袋」飞行的残留（快速连续答题时飞行可能未结束）
    clearTimeout(this._flightT1);
    clearTimeout(this._flightT2);
    this._flightToken++;
    this._flightEls.forEach((el) => el.remove());
    this._flightEls = [];
    this.panel.getAnimations().forEach((a) => a.cancel());
    this.codeEl.classList.remove('blessed');
    this.backdrop.classList.remove('fading');
    this.backdrop.style.pointerEvents = ''; // 复位飞行期间的透传设置

    this.scene?.hud?.setHint?.('');
    if (typeof document !== 'undefined') document.getElementById('hint')?.classList.add('hidden');
    this.scene.scene.pause();

    this.chapterEl.textContent = this.progressTag
      ? `${this.progressTag} · ${this.q.chapter}`
      : (this.liveCodePractice
        ? `${t('实操演练 · ', 'Live Code Lab · ')}${this.q.chapter}`
        : (this.practice
          ? `${t('错题重练 · ', 'Practice · ')}${this.q.chapter}`
          : this.q.chapter));
    this.chapterEl.classList.toggle('boss', !!this.q.chapterBoss || !!bossRune || !!this.liveCodePractice);
    if (this.modeBarEl) {
      this.modeBarEl.classList.toggle('show', !!this.bossChallenge);
    }
    if (this.codeEditorEl && this.bossChallenge) {
      this.codeEditorEl.value = this.bossChallenge.starter;
    }
    if (this.codeOutEl) { this.codeOutEl.textContent = ''; this.codeOutEl.className = ''; }
    if (this.codeHintEl) { this.codeHintEl.textContent = ''; this.codeHintEl.classList.remove('show'); }
    this._lastCaseResults = {};
    this.promptEl.textContent = this.q.prompt;
    this.codeEl.innerHTML = highlight(this.q.code);
    this.feedbackEl.textContent = '';
    this.feedbackEl.className = '';
    this.confirmBtn.disabled = true;
    this.confirmBtn.textContent = t('确认咒语', 'Confirm Spell');
    this.cancelBtn.style.display = 'inline-block';
    clearTimeout(this._flagResetTimer);
    if (this.flagBtn) this.flagBtn.textContent = t('🐞 题目反馈', '🐞 Flag Question');

    this._renderOptions();
    this._setMode(this.liveCodePractice && this.bossChallenge ? 'code' : 'quiz');

    this.backdrop.classList.add('show');
  }

  _setMode(next) {
    if (next === 'code' && !this.bossChallenge) return;
    this.mode = next;
    const isCode = next === 'code';
    this.modeQuizBtn?.classList.toggle('active', !isCode);
    this.modeCodeBtn?.classList.toggle('active', isCode);
    if (this.modeQuizBtn) this.modeQuizBtn.textContent = t('📝 选择题', '📝 Quiz');
    if (this.modeCodeBtn) this.modeCodeBtn.textContent = t('⚡ 实操代码', '⚡ Live Code');
    this.codeEl.style.display = isCode ? 'none' : '';
    this.optionsEl.style.display = isCode ? 'none' : '';
    if (this.codeLabEl) this.codeLabEl.style.display = isCode ? 'block' : 'none';
    if (this.codeRunBtn) {
      const isVibe = this.bossChallenge?.mode === 'vibecoding';
      this.codeRunBtn.textContent = isVibe
        ? t('▶ 运行回归测试', '▶ Run Regression Suite')
        : t('▶ 运行并验证', '▶ Run & Verify');
    }
    if (this.codeHintBtn) this.codeHintBtn.textContent = t('💡 思路提示', '💡 Hint');
    if (this.codeResetBtn) this.codeResetBtn.textContent = t('↺ 重置模板', '↺ Reset');
    if (this.codeHintEl?.classList.contains('show') && this.bossChallenge) {
      this.codeHintEl.textContent = `💡 ${isEn() ? this.bossChallenge.hintEn : this.bossChallenge.hintZh}`;
    }
    if (isCode && this.bossChallenge) {
      this.promptEl.textContent = isEn() ? this.bossChallenge.promptEn : this.bossChallenge.promptZh;
      this._renderCodeMetaAndChecklist();
      this.confirmBtn.disabled = this.phase !== 'correct';
    } else if (this.q) {
      this.promptEl.textContent = this.q.prompt;
      this.confirmBtn.disabled = this.phase === 'correct' ? false : this.selected < 0;
    }
  }

  _renderCodeMetaAndChecklist() {
    const ch = this.bossChallenge;
    if (!ch) return;
    if (this.codeMetaEl) {
      const parts = [];
      if (ch.packages?.includes('numpy')) {
        parts.push(`<span class="code-pkg-badge">📦 NumPy</span>`);
      }
      if (ch.mode === 'vibecoding') {
        const spec = isEn() ? ch.aiPromptEn : ch.aiPromptZh;
        parts.push(`<div class="vibe-spec">${esc(spec)}</div>`);
      }
      this.codeMetaEl.innerHTML = parts.join('');
      this.codeMetaEl.style.display = parts.length ? 'block' : 'none';
    }
    if (this.codeChecklistEl) {
      if (Array.isArray(ch.testCases) && ch.testCases.length) {
        this.codeChecklistEl.style.display = 'flex';
        this.codeChecklistEl.innerHTML = ch.testCases.map((tc, i) => {
          const st = this._lastCaseResults?.[i];
          const cls = st ? (st.passed ? 'pass' : 'fail') : '';
          const icon = st ? (st.passed ? '✅' : '❌') : '⬜';
          const lbl = isEn() ? tc.labelEn : tc.labelZh;
          return `<div class="vc-item ${cls}"><span>${icon}</span><span>${esc(lbl)}</span></div>`;
        }).join('');
      } else {
        this.codeChecklistEl.style.display = 'none';
        this.codeChecklistEl.innerHTML = '';
      }
    }
  }

  async _runCodeChallenge() {
    if (!this.bossChallenge || this.codeRunning || this.phase === 'correct') return;
    this.codeRunning = true;
    if (this.codeRunBtn) this.codeRunBtn.disabled = true;
    const usesNumpy = !!this.bossChallenge.packages?.includes('numpy');
    if (this.codeOutEl) {
      this.codeOutEl.className = 'running';
      this.codeOutEl.textContent = usesNumpy
        ? t('⏳ 正在加载 Pyodide + NumPy 并执行验证（首次需数秒）…', '⏳ Loading Pyodide + NumPy and running tests (first run takes a few seconds)…')
        : t('⏳ 正在运行 Python 验证（首次加载 Pyodide 约需数秒）…', '⏳ Running Python verification (first Pyodide load takes a few seconds)…');
    }
    const res = await runPythonInWorker(this.codeEditorEl?.value || '', this.bossChallenge.tests, {
      packages: this.bossChallenge.packages || [],
      testCases: this.bossChallenge.testCases || null,
    });
    this.codeRunning = false;
    if (this.codeRunBtn) this.codeRunBtn.disabled = false;
    if (!this.isOpen) return;
    if (res.cases) {
      this._lastCaseResults = res.cases;
      this._renderCodeMetaAndChecklist();
    }

    if (res.ok) {
      this.phase = 'correct';
      recordQuizSolve(G, this.qRaw.id, this.chapterId, { hadMiss: this.hadMiss, practice: false });
      const gr = grantGrowthReward(G, 'live_code');
      this.lastGrowthGain = gr;
      updateHud();
      if (this.codeOutEl) {
        this.codeOutEl.className = 'ok';
        this.codeOutEl.textContent = this.liveCodePractice
          ? t('✅ 全部隐藏断言测试通过！实操演练圆满完成！', '✅ All hidden assertions passed! Live Code drill complete!')
          : t('✅ 全部隐藏断言测试通过！BOSS 护盾即将瓦解！', '✅ All hidden assertions passed! Ready to shatter the Boss shield!');
      }
      const grTag = gr?.gainedXp ? ` <span class="fb-growth">+${gr.gainedXp} XP · +${gr.gainedJp} JP${gr.gainedBp ? ` · +${gr.gainedBp} BP` : ''}${gr.leveledUp ? ` · ★ Lv.${gr.level}!` : ''}</span>` : '';
      this.feedbackEl.className = 'ok';
      this.feedbackEl.innerHTML = `<div class="fb-line">${t('✨ 实操代码咒语生效了！', '✨ Live Python spell succeeded!')}${grTag}</div>`;
      this.confirmBtn.disabled = false;
      this.confirmBtn.textContent = this.liveCodePractice ? t('完成演练', 'Done Practicing') : t('领取奖励', 'Claim Reward');
      this.cancelBtn.style.display = 'none';
      sfx.correct();
    } else if (res.offline) {
      if (this.codeOutEl) {
        this.codeOutEl.className = 'warn';
        this.codeOutEl.textContent = t(
          '⚠ 当前离线或网络受限，无法加载云端 Pyodide。可直接切回「📝 选择题」破盾（零扣血）。',
          '⚠ Offline or CDN blocked — unable to load Pyodide. Switch back to "📝 Quiz" mode with zero penalty.',
        );
      }
    } else {
      if (this.codeOutEl) {
        this.codeOutEl.className = 'bad';
        this.codeOutEl.textContent = (res.stdout ? res.stdout + '\n' : '') + (res.error || 'AssertionError');
      }
      sfx.wrong();
    }
  }

  select(i) {
    if (this.phase !== 'answering' || this.recastLocked || i < 0 || i >= this.q.options.length) return;
    this.selected = i;
    [...this.optionsEl.children].forEach((el, j) => {
      el.classList.toggle('selected', j === i);
      el.classList.remove('right', 'wrong');
    });
    this.confirmBtn.disabled = false;
    // 填空题：把选中的词填进空槽
    const blank = document.getElementById('quiz-blank');
    if (blank && this.q.fill) blank.textContent = this.q.options[i];
    sfx.talk();
  }

  /** 选项列表渲染（open 与语言切换共用） */
  _renderOptions() {
    this.optionsEl.innerHTML = '';
    // Scholar Support Skill "Analyze Weakness" (first_sight): deterministically dim 1 wrong distractor on 4-option rune quizzes
    let dimmedIdx = -1;
    if (!this.practice && this.q.options.length >= 4 && computeGrowthModifiers(G).analyzeWeakness) {
      const wrongIdxs = this.q.options.map((_, idx) => idx).filter((idx) => idx !== this.q.answer);
      const hash = String(this.qRaw?.id || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
      dimmedIdx = wrongIdxs[hash % wrongIdxs.length];
    }
    this.q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = i === dimmedIdx ? 'opt opt--analyzed' : 'opt';
      const hintTag = i === dimmedIdx ? ` <span class="opt-analyzed-tag" title="${t('观测贤者·慧眼识伪', 'Scholar: Analyze Weakness')}">🔭</span>` : '';
      btn.innerHTML = `<b style="color:#8a6335">${i + 1}. </b><code>${esc(opt)}</code>${hintTag}`;
      btn.addEventListener('click', () => this.select(i));
      this.optionsEl.appendChild(btn);
    });
  }

  /** 语言切换：重渲染题面文案（保留已选/已判定状态；代码块不翻译不重绘） */
  _applyLang() {
    if (!this.isOpen || !this.qRaw) return;
    this.q = applyOptionOrder(localizeQuestion(this.qRaw), this._optionOrder);
    this.chapterEl.textContent = this.progressTag
      ? `${this.progressTag} · ${this.q.chapter}`
      : (this.practice
        ? `${t('错题重练 · ', 'Practice · ')}${this.q.chapter}`
        : this.q.chapter);
    this._setMode(this.mode);
    if (this.flagBtn) this.flagBtn.textContent = t('🐞 题目反馈', '🐞 Flag Question');
    this._renderOptions();
    if (this.phase === 'answering') {
      if (this.selected >= 0) this.optionsEl.children[this.selected]?.classList.add('selected');
      this.confirmBtn.textContent = t('确认咒语', 'Confirm Spell');
    } else {
      if (this.selected >= 0) this.optionsEl.children[this.selected]?.classList.add('right');
      this.confirmBtn.textContent = t('领取奖励', 'Claim Reward');
      this._renderFeedback();
    }
  }

  /** 反馈条文案（语言切换时按当前阶段重建） */
  _renderFeedback() {
    if (this.phase === 'correct') {
      const gr = this.lastGrowthGain;
      const growthNote = gr && (gr.gainedXp || gr.gainedJp)
        ? `<div class="fb-growth">✦ +${gr.gainedXp} XP · +${gr.gainedJp} JP${gr.gainedBp ? ` · +${gr.gainedBp} BP` : ''}${gr.leveledUp ? ` · ★ ${t(`升级 Lv.${gr.level}！`, `LEVEL UP Lv.${gr.level}!`)}` : ''}</div>`
        : '';
      const bonusNote = this.lastStreakBonus
        ? `<div class="fb-streak">🔥 ${t(`${this.lastStreakBonus} 连击奖励！回复 +1 ❤`, `${this.lastStreakBonus}× Streak Bonus! +1 ❤`)}</div>`
        : '';
      this.feedbackEl.innerHTML =
        `<div class="fb-line">${t('✨ 咒语生效了！', '✨ The spell works!')}</div>` +
        growthNote +
        bonusNote +
        (this.q.explain
          ? `<div class="fb-hint"><span class="fb-hint-label">${t('解析', 'Why')}</span>${esc(this.q.explain)}</div>`
          : '');
    } else if (this.feedbackEl.className === 'bad') {
      const failLine = this.practice
        ? t('咒语还没对上……（练习模式不扣生命）', 'Not quite right… (Practice mode: no HP lost)')
        : t('咒语失败了…… 生命 -1', 'The spell failed… -1 HP');
      this.feedbackEl.innerHTML =
        `<div class="fb-line">${failLine}</div>` +
        `<div class="fb-hint"><span class="fb-hint-label">${t('提示', 'Hint')}</span>${esc(this._hint())}</div>`;
    }
  }

  confirm() {
    if (!this.isOpen) return;
    if (this.phase === 'correct') { this._collect(); return; }
    if (this.selected < 0) return;

    const correct = this.selected === this.q.answer;
    const btn = this.optionsEl.children[this.selected];

    if (correct) {
      this.phase = 'correct';
      btn.classList.add('right');
      const res = recordQuizSolve(G, this.qRaw.id, this.chapterId, { hadMiss: this.hadMiss, practice: this.practice });
      this.lastGrowthGain = grantGrowthReward(
        G,
        this.practice ? 'mistake_review' : (this.hadMiss ? 'quiz_solve' : 'quiz_first_try'),
      );
      this.lastStreakBonus = 0;
      if (res?.bonusHeal && G.hearts < G.maxHearts) {
        healHearts(1);
        this.lastStreakBonus = res.streak;
      }
      if ((res?.streak || G.streak || 0) >= 3) unlockBounty(G, 'streak_three');
      updateHud();
      this.feedbackEl.className = 'ok';
      // 反馈分层（#8）：首行结果，次行「解析」内嵌条（教学内容，绿系）
      this._renderFeedback();
      this.confirmBtn.textContent = this.practice ? t('完成复习', 'Done Reviewing') : t('领取奖励', 'Claim Reward');
      this.cancelBtn.style.display = 'none';
      sfx.correct();
    } else {
      this.hadMiss = true;
      btn.classList.add('wrong');
      btn.classList.remove('selected');
      this.selected = -1;
      this.confirmBtn.disabled = true;
      this.feedbackEl.className = 'bad';
      // 反馈分层（#8）：首行 失败+惩罚（红），次行「提示」内嵌条（教学内容，棕系）
      this._renderFeedback();
      this.panel.classList.remove('shake');
      void this.panel.offsetWidth; // 重启动画
      this.panel.classList.add('shake');
      if (!this.practice) {
        recordQuizMiss(G, this.qRaw.id, this.chapterId);
        damageHearts(1);
        if (hardcoreModifiers(G.hardcore).wrongAnswerReshieldsBoss) {
          this.scene?.onHardcoreQuizWrong?.();
        }
        saveGame();
      }
      // 1 秒读提示冷静期，防盲点乱蒙；普通符文题答错后从同池换新题防排除法蒙题
      let nextRerolled = null;
      if (!this.practice && this.slotId) {
        nextRerolled = rerollQuestion(this.slotId, this.qRaw?.id);
        if (nextRerolled) saveGame();
      }
      this.recastLocked = true;
      this.optionsEl.classList.add('recast-cooling');
      clearTimeout(this.recastTimer);
      this.recastTimer = setTimeout(() => {
        this.recastLocked = false;
        this.optionsEl.classList.remove('recast-cooling');
        if (this.isOpen && this.phase === 'answering' && nextRerolled && nextRerolled.id !== this.qRaw?.id) {
          this._swapQuestion(nextRerolled);
        }
      }, 1100);
      sfx.wrong();
    }
  }

  /** 答错冷静期结束后无缝切换至同难度题池的下一道新题（选项重新洗牌） */
  _swapQuestion(nextQ) {
    this.qRaw = nextQ;
    const shuffled = shuffleQuestionOptions(nextQ);
    this._optionOrder = shuffled.order;
    this.q = applyOptionOrder(localizeQuestion(nextQ), this._optionOrder);
    this.selected = -1;
    this.confirmBtn.disabled = true;
    this.promptEl.textContent = this.q.prompt;
    this.codeEl.innerHTML = highlight(this.q.code);
    this._renderOptions();
    this.feedbackEl.className = 'bad';
    this.feedbackEl.innerHTML = `<div class="fb-hint"><span class="fb-hint-label">${t('已换新题', 'Fresh Q')}</span>${t('答错后已从同难度题池切换新题，再仔细看看代码吧！', 'Swapped to a fresh question from the same tier — take a careful look!')}</div>`;
  }

  _hint() {
    if (isEn()) {
      // 英文提示表键为 zh 章节标签（权威源），从原始题目读取
      const rawLabel = this.qRaw ? this.qRaw.chapter : this.q.chapter;
      return hintEn(rawLabel) || t('仔细读题，逐行理解代码', 'Read the question carefully and trace the code line by line');
    }
    const tips = {
      '第一章 · 变量': '变量就像口袋：名字 = 值，文字要加引号',
      '第一章 · 数据类型': '整数 int、小数 float、文字 str、真假 bool',
      '第一章 · 字符串': '字符串要成对引号，f 字符串会把 {变量} 换成值',
      '第一章 · 输出': 'print 用逗号连打多项时中间自动加空格',
      '第一章 · 列表': '索引从 0 开始，append 加到末尾，切片含头不含尾',
      '第一章 · 元组': '元组像封蜡的卷轴，创建后不能修改',
      '第二章 · 条件': 'if 条件为 True 才执行，elif 从上到下依次检查',
      '第二章 · 循环': 'range(n) 产生 0 到 n-1，for 对每个数执行一次',
      '第二章 · 函数': 'def 定义函数，return 把结果交回给调用处',
      '第二章 · 字典': '字典按键取值 d["键"]，in 只查键不查值',
      '第三章 · NumPy': 'ndarray 运算逐元素进行，索引从 0 开始',
      '第三章 · 绘图': 'plot 折线 / scatter 散点 / hist 直方图 / savefig 保存',
      '第三章 · 科学计算': 'quad 算积分；蒙特卡洛用随机数估计面积',
      '第四章 · 天文包': 'FITS 头文件存元数据，Astropy 管单位与坐标',
      '第五章 · 加速': '能向量化就不用 for，@jit 即时编译',
      '第六章 · 数值方法': 'quad 积分、solve_ivp 解方程、curve_fit 拟合',
      '第七章 · 线性代数与信号': 'eig 特征值、fft 变到频域、卷积滑动相乘',
      '第八章 · 暗物质': 'NFW 轮廓：ρ(r) ∝ 1/[r(1+r/rs)²]',
      '第九章 · 天文统计': '泊松 σ=√N、独立方差相加、后验 ∝ 先验 × 似然',
      '第十章 · 灵思验证': '小步迭代、测试先行、查边缘情况、跑回归验证',
      '第十一章 · 毕业试炼': '选题 → 文献 → 数据 → 分析 → 验证 → 报告',
    };
    return tips[this.q.chapter] || '仔细读题，逐行理解代码';
  }

  // ---------- 「碎片入袋」兑付时刻 ----------
  // 点击「领取奖励」：逻辑即刻结算（面板状态关闭、场景恢复、奖励发放），
  // 若本次答对产出碎片，则视觉上延后约 1.2s 兑付（面板碎裂 → 碎片飞向计数器）。
  _collect() {
    this.isOpen = false;
    bgm.setModalDucked('quiz', false);
    this.scene.scene.resume();
    const cb = this.onCorrect;
    this.onCorrect = null;
    const before = chapterShards().shards;
    if (cb) cb({ hadMiss: this.hadMiss, qid: this.qRaw?.id });
    if (this.isOpen) return; // cb synchronously chained the next quiz (e.g. 10-Quiz Mock Exam)
    const gained = chapterShards().shards - before;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (gained <= 0 || reduced) { this._closeVisuals(); return; } // 祝福符文 / 降级：直接原流程
    this._playShardFlight(gained);
  }

  _closeVisuals() {
    this.backdrop.classList.remove('show', 'fading');
    this.backdrop.style.pointerEvents = '';
    this.codeEl.classList.remove('blessed');
  }

  _playShardFlight(gained) {
    const ui = document.getElementById('ui');
    const uiRect = ui.getBoundingClientRect();
    const token = ++this._flightToken;
    clearTimeout(this._flightT1);
    clearTimeout(this._flightT2);

    // t=0 题面代码块泛起徽记金光
    this.codeEl.classList.add('blessed');
    // 面板即将碎裂：立即放行指针（视觉上的暗层保留到临近落袋再淡出）
    this.backdrop.style.pointerEvents = 'none';

    // 通知 HUD 延后碎片数字跳变（T.REVEAL 时刻 +1 并单次 gainPop）
    document.dispatchEvent(
      new CustomEvent('pyquest:shardflight', { detail: { gained, duration: T.REVEAL } })
    );

    // t≈100 面板碎裂淡出（配合碎片起飞，不生硬消失）
    this.panel.animate(
      [
        { transform: 'scale(1)', opacity: 1, offset: 0 },
        { transform: 'scale(1.03)', opacity: 1, offset: 0.3 },
        { transform: 'scale(.78)', opacity: 0, offset: 1 },
      ],
      { duration: 260, delay: T.LAUNCH, easing: 'cubic-bezier(.45,.05,.65,.35)', fill: 'both' }
    );

    // 碎片起飞点：面板矩形内散布（复用 HUD 碎片 SVG 造型，放大约 2 倍）
    const panelBox = this.panel.getBoundingClientRect();
    const targetSvg = this.shardCountEl?.querySelector('svg');
    const targetBox = (targetSvg || this.shardCountEl).getBoundingClientRect();
    const spawn = [
      { fx: 0.5, fy: 0.4 }, { fx: 0.24, fy: 0.6 }, { fx: 0.76, fy: 0.58 },
      { fx: 0.4, fy: 0.82 }, { fx: 0.62, fy: 0.8 },
    ];
    const HW = 17, HH = 20.5; // 碎片元素 34×41 的半宽半高（见 index.html .shard-fly）
    for (let i = 0; i < T.SHARDS; i++) {
      const el = document.createElement('div');
      el.className = 'shard-fly';
      el.innerHTML = SVG_SHARD;
      ui.appendChild(el);
      this._flightEls.push(el);

      const s = {
        x: panelBox.left - uiRect.left + panelBox.width * spawn[i].fx,
        y: panelBox.top - uiRect.top + panelBox.height * spawn[i].fy,
      };
      const t = {
        x: targetBox.left - uiRect.left + targetBox.width / 2,
        y: targetBox.top - uiRect.top + targetBox.height / 2,
      };
      // 弧线控制点：上抛 + 横向错开，起飞间隔 70ms、旋转方向交替
      const c = {
        x: (s.x + t.x) / 2 + (i - 2) * 36,
        y: s.y - 170 - (i % 2) * 24,
      };
      const m = { x: (s.x + 2 * c.x + t.x) / 4, y: (s.y + 2 * c.y + t.y) / 4 }; // 贝塞尔中点
      const rot = i % 2 ? -25 : 22;
      el.animate(
        [
          { transform: `translate(${s.x - HW}px, ${s.y - HH}px) rotate(0deg) scale(2.3)`, opacity: 0, offset: 0 },
          { transform: `translate(${s.x - HW}px, ${s.y - HH}px) rotate(${rot * 0.4}deg) scale(2.3)`, opacity: 1, offset: 0.1 },
          { transform: `translate(${m.x - HW}px, ${m.y - HH}px) rotate(${rot}deg) scale(1.45)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${t.x - HW}px, ${t.y - HH}px) rotate(${rot * 1.4}deg) scale(.55)`, opacity: 1, offset: 1 },
        ],
        {
          duration: T.FLY,
          delay: T.LAUNCH + i * T.STAGGER,
          easing: 'cubic-bezier(.33,.12,.35,1)',
          fill: 'both',
        }
      );
    }

    // 临近落袋：屏幕极轻金光脉冲（峰值 opacity .18，≤200ms，见 .shard-pulse）
    const pulse = document.createElement('div');
    pulse.className = 'shard-pulse';
    ui.appendChild(pulse);
    this._flightEls.push(pulse);

    // 背景暗层在接近落袋时淡出；全部收尾后清理 DOM 与类
    this._flightT1 = setTimeout(() => {
      if (token !== this._flightToken) return;
      this.backdrop.classList.add('fading');
    }, T.BACKDROP_FADE);
    this._flightT2 = setTimeout(() => {
      if (token !== this._flightToken) return;
      this._flightEls.forEach((el) => el.remove());
      this._flightEls = [];
      this.panel.getAnimations().forEach((a) => a.cancel());
      this._closeVisuals();
    }, T.CLEAN);
  }

  close(cancelled) {
    this.isOpen = false;
    bgm.setModalDucked('quiz', false);
    this.backdrop.classList.remove('show');
    this.scene.scene.resume();
    if (cancelled && this.onCancel) { const cb = this.onCancel; this.onCancel = null; cb(); }
  }

  destroy() {
    document.removeEventListener('keydown', this._keyHandler);
    document.removeEventListener('pyquest:lang', this._onLang);
    this.confirmBtn.removeEventListener('click', this._confirmHandler);
    this.cancelBtn.removeEventListener('click', this._cancelHandler);
    this.flagBtn?.removeEventListener('click', this._flagHandler);
    clearTimeout(this._flagResetTimer);
    this.modeQuizBtn?.removeEventListener('click', this._modeQuizHandler);
    this.modeCodeBtn?.removeEventListener('click', this._modeCodeHandler);
    this.codeRunBtn?.removeEventListener('click', this._runCodeHandler);
    this.codeHintBtn?.removeEventListener('click', this._hintCodeHandler);
    this.codeResetBtn?.removeEventListener('click', this._resetCodeHandler);
    this.codeEditorEl?.removeEventListener('keydown', this._editorKeyHandler);
    clearTimeout(this.recastTimer);
    clearTimeout(this._flightT1); clearTimeout(this._flightT2);
    this._flightToken++;
    this._flightEls.forEach(el => el.remove());
    this.panel.getAnimations().forEach(a => a.cancel());
    this._closeVisuals();
    bgm.setModalDucked('quiz', false);
    this.isOpen = false;
  }
}
