// ============================================================
// Spellbook Modal (B key / HUD Book Button)
// Two bilingual tabs for UCAS classroom learning:
//   1. Concept Codex (已掌握咒语): browse solved Python snippets by chapter
//   2. Mistake Practice (错题复习): retry missed questions in no-penalty practice mode
// Plus one-click "Copy Progress Summary" for classroom check-ins.
// ============================================================
import { G, updateHud } from '../core/state.js';
import { CHAPTERS } from '../data/chapters.js';
import { QUESTIONS } from '../data/quizBank.js';
import { highlight } from '../core/quiz.js';
import {
  buildCodexEntries,
  buildMistakeEntries,
  buildChapterReport,
  computeAchievements,
  pickDrillQuestion,
  formatProgressSummary,
} from '../core/mastery.js';
import {
  buildCertificateData,
  loadStudentProfile,
  saveStudentProfile,
  renderCertificatePng,
} from '../core/certificate.js';
import { listBounties } from '../core/bounties.js';
import { filterCheatSheets } from '../core/astronomyCodex.js';
import { loadBossRushBest, formatRushTime } from '../core/bossRush.js';
import { computeIslandCompletion } from '../core/islandCompletion.js';
import { buildExamReadinessPlan } from '../core/graduationFinale.js';
import { getBossChallenge } from '../data/bossCodingChallenges.js';
import { assetUrl } from '../assets/urls.js';
import { getLang, L, localizeQuestion, t } from '../core/i18n.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { saveGame } from '../core/save.js';
import { transitionRunning } from './wipe.js';
import { isConfirmOpen } from './confirmModal.js';
import { openTaConsole } from './TaConsole.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class Spellbook {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.tab = 'codex'; // 'codex' | 'mistakes' | 'report'
    this.filterChapter = 0; // 0 = all chapters
    this.searchQuery = '';
    this.recentDrills = [];

    this.backdrop = document.getElementById('spellbook-backdrop');
    this.titleEl = document.getElementById('sb-title');
    this.tabCodexBtn = document.getElementById('sb-tab-codex');
    this.tabMistakesBtn = document.getElementById('sb-tab-mistakes');
    this.tabCheatBtn = document.getElementById('sb-tab-cheatsheet');
    this.tabReportBtn = document.getElementById('sb-tab-report');
    this.searchInput = document.getElementById('sb-search');
    this.filtersEl = document.getElementById('sb-filters');
    this.bodyEl = document.getElementById('sb-body');
    this.drillBtn = document.getElementById('sb-drill');
    this.copyBtn = document.getElementById('sb-copy');
    this.closeBtn = document.getElementById('sb-close');
    this.copyFeedbackEl = document.getElementById('sb-copy-feedback');

    this._onKey = (e) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === 'TEXTAREA' || tag === 'INPUT';
      if (this.isOpen && !inInput && !isConfirmOpen()) {
        const tabs = ['codex', 'mistakes', 'cheatsheet', 'report'];
        const tabBtns = [this.tabCodexBtn, this.tabMistakesBtn, this.tabCheatBtn, this.tabReportBtn];
        const onTabBtn = tabBtns.includes(document.activeElement);
        if (e.key === ']' || (onTabBtn && e.key === 'ArrowRight')) {
          e.preventDefault();
          const next = (tabs.indexOf(this.tab) + 1) % tabs.length;
          this.tab = tabs[next];
          this.render();
          tabBtns[next]?.focus?.();
          sfx.talk('default');
          return;
        }
        if (e.key === '[' || (onTabBtn && e.key === 'ArrowLeft')) {
          e.preventDefault();
          const next = (tabs.indexOf(this.tab) - 1 + tabs.length) % tabs.length;
          this.tab = tabs[next];
          this.render();
          tabBtns[next]?.focus?.();
          sfx.talk('default');
          return;
        }
        if (e.key === '/' && this.searchInput && (this.tab === 'codex' || this.tab === 'cheatsheet')) {
          e.preventDefault();
          this.searchInput.focus();
          return;
        }
      }
      if (e.key !== 'b' && e.key !== 'B') return;
      if (inInput) return;
      if (isConfirmOpen()) return;
      if (this.isOpen) { e.preventDefault(); this.close(); }
      else {
        const s = this.scene;
        if (s.quiz?.isOpen || s.dialogue?.isOpen || s.worldmap?.isOpen || s.pauseMenu?.isOpen) return;
        e.preventDefault();
        this.open();
      }
    };
    this._onTabCodex = () => { this.tab = 'codex'; this.render(); };
    this._onTabMistakes = () => { this.tab = 'mistakes'; this.render(); };
    this._onTabCheat = () => { this.tab = 'cheatsheet'; this.render(); };
    this._onTabReport = () => { this.tab = 'report'; this.render(); };
    this._onSearch = (e) => { this.searchQuery = e.target.value || ''; this._renderBodyOnly(); };
    this._onSearchKey = (e) => { if (e.key !== 'Escape') e.stopPropagation(); };
    this._onDrill = () => this._startQuickDrill();
    this._onClose = () => this.close();
    this._onBackdrop = (e) => { if (e.target === this.backdrop) this.close(); };
    this._onCopy = () => this._copySummary();
    this._onLang = () => { if (this.isOpen) this.render(); };

    document.addEventListener('keydown', this._onKey);
    document.addEventListener('pyquest:lang', this._onLang);
    this.tabCodexBtn?.addEventListener('click', this._onTabCodex);
    this.tabMistakesBtn?.addEventListener('click', this._onTabMistakes);
    this.tabCheatBtn?.addEventListener('click', this._onTabCheat);
    this.tabReportBtn?.addEventListener('click', this._onTabReport);
    this.searchInput?.addEventListener('input', this._onSearch);
    this.searchInput?.addEventListener('keydown', this._onSearchKey);
    this.drillBtn?.addEventListener('click', this._onDrill);
    this.closeBtn?.addEventListener('click', this._onClose);
    this.copyBtn?.addEventListener('click', this._onCopy);
    this.backdrop?.addEventListener('click', this._onBackdrop);
  }

  open(tab = null) {
    if (!this.backdrop) return;
    const s = this.scene;
    if (s.quiz?.isOpen || s.dialogue?.isOpen || s.worldmap?.isOpen || s.pauseMenu?.isOpen) return;
    if (isConfirmOpen() || s.transitioning || transitionRunning() || s.settling || s.player?.dying) return;
    if (tab === 'codex' || tab === 'mistakes' || tab === 'cheatsheet' || tab === 'report') this.tab = tab;
    else if (!this.isOpen) {
      // Auto-open to Mistakes tab if there are pending mistakes and user hasn't picked a tab yet
      const hasMistakes = Object.values(G.mistakes || {}).some((n) => n > 0);
      this.tab = hasMistakes && G.qAnswered.size === 0 ? 'mistakes' : this.tab;
    }
    if (!this.isOpen) {
      this.isOpen = true;
      this._prevFocus = typeof document !== 'undefined' ? document.activeElement : null;
      bgm.setModalDucked('spellbook', true);
      s.hud?.setHint?.('');
      if (typeof document !== 'undefined') document.getElementById('hint')?.classList.add('hidden');
      s.notifyDojoAction?.('spellbook', s.player?.x, s.player?.y, { deferFx: true });
      s.scene.pause();
      this.backdrop.classList.add('show');
      sfx.talk();
    }
    this.render();
    const activeTabBtn = this.tab === 'mistakes'
      ? this.tabMistakesBtn
      : (this.tab === 'cheatsheet'
        ? this.tabCheatBtn
        : (this.tab === 'report' ? this.tabReportBtn : this.tabCodexBtn));
    activeTabBtn?.focus?.();
  }

  close() {
    if (!this.isOpen || !this.backdrop) return;
    this.isOpen = false;
    bgm.setModalDucked('spellbook', false);
    this.backdrop.classList.remove('show');
    if (this._prevFocus && this._prevFocus !== document.body && this._prevFocus.isConnected && typeof this._prevFocus.focus === 'function') {
      try { this._prevFocus.focus({ preventScroll: true }); } catch {}
    }
    this._prevFocus = null;
    this.scene.scene.resume();
    this.scene.flushPendingDojoFx?.();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  async _copySummary() {
    const text = formatProgressSummary(G, CHAPTERS, getLang());
    try {
      await navigator.clipboard.writeText(text);
      if (this.copyFeedbackEl) {
        this.copyFeedbackEl.textContent = t('✓ 已复制到剪贴板', '✓ Copied to clipboard');
        setTimeout(() => { if (this.copyFeedbackEl) this.copyFeedbackEl.textContent = ''; }, 2200);
      }
    } catch {
      if (this.copyFeedbackEl) {
        this.copyFeedbackEl.textContent = t('已生成摘要（请手动复制）', 'Summary ready');
      }
    }
  }

  _startPractice(entry) {
    const rawQ = { ...entry.question, id: entry.id };
    this.close();
    this.scene.quiz.open(rawQ, {
      practice: true,
      chapterId: entry.chapterId,
      onCorrect: () => {
        saveGame();
        updateHud();
        this.open('mistakes');
      },
      onCancel: () => {
        this.open('mistakes');
      },
    });
  }

  _startLiveCodePractice(chapterId) {
    const chId = Number(chapterId) || 1;
    const challenge = getBossChallenge(chId);
    if (!challenge) return;
    const chObj = L(CHAPTERS.find((c) => c.id === chId) || CHAPTERS[0]);
    const fallbackQ = {
      id: `livecode_ch${chId}`,
      chapter: chObj?.title || `Chapter ${chId}`,
      chapterBoss: true,
      prompt: t(challenge.promptZh, challenge.promptEn),
      code: challenge.starter,
      options: [t('切回「⚡ 实操代码」标签运行真实 Python', 'Switch to "⚡ Live Code" tab to run real Python')],
      answer: 0,
      explain: t(challenge.hintZh, challenge.hintEn),
    };
    this.close();
    this.scene.quiz.open(fallbackQ, {
      practice: true,
      liveCodePractice: true,
      chapterId: chId,
      onCorrect: () => this.open('cheatsheet'),
      onCancel: () => this.open('cheatsheet'),
    });
  }

  _startQuickDrill() {
    const picked = pickDrillQuestion(QUESTIONS, {
      chapterId: this.filterChapter,
      excludeIds: this.recentDrills,
    });
    if (!picked) return;
    this.recentDrills = [...this.recentDrills.slice(-24), picked.id];
    const rawQ = { ...picked.question, id: picked.id };
    const returnTab = this.tab;
    this.close();
    this.scene.quiz.open(rawQ, {
      practice: true,
      chapterId: picked.chapterId,
      onCorrect: () => {
        saveGame();
        updateHud();
        this.open(returnTab);
      },
      onCancel: () => this.open(returnTab),
    });
  }

  _renderBodyOnly() {
    if (!this.bodyEl) return;
    if (this.tab === 'cheatsheet') {
      const cards = filterCheatSheets(this.searchQuery, this.filterChapter);
      if (!cards.length) {
        this.bodyEl.innerHTML = `<div class="sb-empty">${t('没有找到匹配的天文锦囊，换个关键词试试吧。', 'No matching astronomy reference cards found.')}</div>`;
        return;
      }
      this.bodyEl.innerHTML = cards.map((c) => {
        const hasLab = Boolean(getBossChallenge(c.id));
        const labBtn = hasLab
          ? `<button type="button" class="btn sb-livecode-btn" data-livecode-ch="${c.id}">💻 ${t('实操演练', 'Live Code Lab')}</button>`
          : '';
        return `
        <div class="sb-card">
          <div class="sb-card-head">
            <span class="sb-badge">${esc(t(c.titleZh, c.titleEn))}</span>
            ${labBtn}
          </div>
          <div class="sb-prompt">🔭 ${esc(t(c.formulaZh, c.formulaEn))}</div>
          <div class="code-block sb-code">${highlight(c.code)}</div>
          <div class="sb-explain"><b>${t('实战要点：', 'Pro Tip: ')}</b>${esc(t(c.tipZh, c.tipEn))}</div>
        </div>`;
      }).join('');
      this.bodyEl.querySelectorAll('.sb-livecode-btn').forEach((btn) => {
        btn.addEventListener('click', () => this._startLiveCodePractice(Number(btn.dataset.livecodeCh)));
      });
      return;
    }
    if (this.tab !== 'codex') return;
    const entries = buildCodexEntries(G, QUESTIONS, {
      chapterId: this.filterChapter,
      query: this.searchQuery,
    });
    if (!entries.length) {
      this.bodyEl.innerHTML = `<div class="sb-empty">${this.searchQuery.trim()
        ? t('没有找到匹配的已掌握咒语，试试别的关键词吧。', 'No matching mastered concepts found. Try another keyword.')
        : t('还没有解锁此范围的咒语。去野外解读符文石吧！', 'No concepts mastered in this filter yet. Inspect glowing rune stones in the field!')
      }</div>`;
      return;
    }
    this.bodyEl.innerHTML = entries.map((e) => {
      const q = localizeQuestion({ ...e.question, id: e.id });
      const star = e.firstTry ? `<span class="sb-badge sb-badge--star">★ ${t('一发入魂', 'First-Try')}</span>` : '';
      return `
        <div class="sb-card">
          <div class="sb-card-head">
            <span class="sb-badge">Ch.${e.chapterId} · ${esc(q.chapter)}</span>
            ${star}
          </div>
          <div class="sb-prompt">${esc(q.prompt)}</div>
          <div class="code-block sb-code">${highlight(q.code)}</div>
          <div class="sb-explain"><b>${t('解析：', 'Note: ')}</b>${esc(q.explain || '')}</div>
        </div>`;
    }).join('');
  }

  render() {
    if (!this.bodyEl) return;
    const codexAll = buildCodexEntries(G, QUESTIONS, { chapterId: 0 });
    const mistakes = buildMistakeEntries(G, QUESTIONS);

    if (this.titleEl) this.titleEl.textContent = t('📖 Python 魔典 · 概念与错题', '📖 Python Spellbook · Codex & Review');
    if (this.tabCodexBtn) {
      this.tabCodexBtn.textContent = t(`已掌握咒语 (${codexAll.length})`, `Concept Codex (${codexAll.length})`);
      this.tabCodexBtn.classList.toggle('active', this.tab === 'codex');
    }
    if (this.tabMistakesBtn) {
      this.tabMistakesBtn.textContent = t(`错题复习 (${mistakes.length})`, `Mistake Practice (${mistakes.length})`);
      this.tabMistakesBtn.classList.toggle('active', this.tab === 'mistakes');
    }
    if (this.tabCheatBtn) {
      this.tabCheatBtn.textContent = t('🔭 天文锦囊', '🔭 Astro Guide');
      this.tabCheatBtn.classList.toggle('active', this.tab === 'cheatsheet');
    }
    if (this.tabReportBtn) {
      this.tabReportBtn.textContent = t('📊 学习报告', '📊 Study Report');
      this.tabReportBtn.classList.toggle('active', this.tab === 'report');
    }
    if (this.searchInput) {
      this.searchInput.style.display = (this.tab === 'codex' || this.tab === 'cheatsheet') ? '' : 'none';
      this.searchInput.placeholder = this.tab === 'cheatsheet'
        ? t('🔍 检索 11 周天文公式与代码速查（如 SkyCoord / FFT / NFW / MCMC）…', '🔍 Search 11-week astronomy formulas & snippets (SkyCoord, FFT, NFW, MCMC)…')
        : t('🔍 搜索已学咒语（如 fft / NFW / curve_fit / 列表）…', '🔍 Search learned concepts (e.g. fft, NFW, curve_fit)…');
      if (this.searchInput.value !== this.searchQuery) this.searchInput.value = this.searchQuery;
    }
    if (this.drillBtn) {
      this.drillBtn.textContent = this.filterChapter
        ? t(`⚡ Ch.${this.filterChapter} 随机刷题`, `⚡ Ch.${this.filterChapter} Quick Drill`)
        : t('⚡ 题库随机刷题', '⚡ Quick Exam Drill');
    }
    if (this.copyBtn) this.copyBtn.textContent = t('📋 复制进度摘要', '📋 Copy Progress');
    if (this.closeBtn) this.closeBtn.textContent = t('关闭 (B / Esc)', 'Close (B / Esc)');

    if (this.tab === 'codex' || this.tab === 'cheatsheet') {
      this._renderFilters();
      this._renderBodyOnly();
    } else if (this.tab === 'report') {
      if (this.filtersEl) this.filtersEl.innerHTML = '';
      const rep = buildChapterReport(G, CHAPTERS, QUESTIONS);
      const medals = computeAchievements(G);
      const bounties = listBounties(G);
      const pct = Math.round((rep.doneCount / Math.max(1, rep.totalChapters)) * 100);
      const medalsHtml = medals.map((m) => (
        `<div class="sb-medal${m.unlocked ? ' unlocked' : ''}" title="${esc(t(m.descZh, m.descEn))}">
          <span class="sb-medal-ic">${m.icon}</span>
          <span class="sb-medal-lbl">${esc(t(m.nameZh, m.nameEn))}</span>
        </div>`
      )).join('');
      const bountiesHtml = bounties.map((b) => (
        `<div class="sb-medal sb-bounty${b.unlocked ? ' unlocked' : ''}" title="${esc(t(b.descZh, b.descEn))}">
          <span class="sb-medal-ic">${b.icon}</span>
          <span class="sb-medal-lbl">${esc(t(b.nameZh, b.nameEn))}</span>
        </div>`
      )).join('');
      const rowsHtml = rep.rows.map((r) => {
        const ch = L(CHAPTERS.find((c) => c.id === r.id));
        const rankBadge = r.bestRank
          ? `<span class="mn-rank mn-rank--${r.bestRank}">${r.bestRank}</span>`
          : `<span class="sb-rep-dash">—</span>`;
        const status = r.done
          ? `<span class="sb-rep-done">✓ ${t('通关', 'Clear')}</span>`
          : `<span class="sb-rep-prog">${r.shards}/${r.shardsNeeded}</span>`;
        return `
          <div class="sb-rep-row${r.done ? ' done' : ''}">
            <span class="sb-rep-wk">W${r.week}</span>
            <span class="sb-rep-title">${esc(ch.title)}</span>
            <span class="sb-rep-q">${r.solvedInChapter}/${r.totalInChapter}</span>
            ${status}
            ${rankBadge}
          </div>`;
      }).join('');
      const prof = loadStudentProfile();
      const rushBest = loadBossRushBest();
      const comp = computeIslandCompletion(G, rushBest);
      const compClue = comp.nextDiscoveryHint(getLang());
      const plan = buildExamReadinessPlan(G, CHAPTERS, QUESTIONS, getLang());
      const focusHtml = plan.allMastered
        ? `<div class="sb-plan-done">✨ ${t('十一周题库与评级全部圆满！可随时随机刷题保持手感。', 'All 11 weeks mastered at S rank! Run Quick Drills anytime to stay sharp.')}</div>`
        : `<div class="sb-plan-chips">${plan.focusChapters.map((fc) => {
          const fch = L(CHAPTERS.find((c) => c.id === fc.id));
          return `<span class="sb-plan-chip"><b>W${fc.week}</b> ${esc(fch?.title || '')} · <em>${esc(fc.reason)}</em></span>`;
        }).join('')}</div>`;
      const planActionsHtml = plan.recommendedQid
        ? `<div class="sb-plan-actions">`
          + `<button class="btn primary" id="sb-focus-drill" type="button">🎯 ${t(`特训第 ${plan.primaryChapterId} 周薄弱题`, `Focus Drill (W${plan.primaryChapterId})`)}</button>`
          + (getBossChallenge(plan.primaryChapterId)
            ? `<button class="btn" id="sb-focus-livecode" type="button">💻 ${t(`第 ${plan.primaryChapterId} 周实操演练`, `W${plan.primaryChapterId} Live Code`)}</button>`
            : '')
          + `</div>`
        : '';
      const compPill = (iconFile, label, cur, tot) => {
        const doneCls = cur >= tot ? ' done' : '';
        return `<div class="sb-isl-pill${doneCls}"><img src="${assetUrl(`anim/${iconFile}`)}" alt="" aria-hidden="true" /><span>${label}</span><b>${cur}/${tot}</b></div>`;
      };
      const rushBadge = comp.bossRushCleared
        ? `<span class="sb-isl-rush ok">🏆 ${t('车轮战已通关', 'Boss Rush Cleared')}</span>`
        : `<span class="sb-isl-rush">⚔️ ${t('车轮战待挑战', 'Boss Rush Open')}</span>`;
      const rushNormal = rushBest?.bestMs != null
        ? { bestMs: rushBest.bestMs, rank: rushBest.bestRank || 'B' }
        : null;
      const rushHard = rushBest?.hardcoreBestMs != null
        ? { bestMs: rushBest.hardcoreBestMs, rank: rushBest.hardcoreBestRank || 'B' }
        : null;
      const renderRushPill = (rec, isHc) => {
        const lbl = isHc ? t('★ 极限', '★ Hardcore') : t('普通', 'Standard');
        if (!rec) {
          return `<span class="sb-rush-pill${isHc ? ' hc' : ''}">${lbl} · ${t('未挑战', 'No record')}</span>`;
        }
        const seal = (rec.rank === 'S' || rec.rank === 'S+')
          ? `<img class="sb-rush-seal" src="${assetUrl('anim/sf_item_gold_token.webp')}" alt="" aria-hidden="true" />`
          : '';
        return `<span class="sb-rush-pill${isHc ? ' hc' : ''}">${lbl} ${seal}<span class="mn-rank mn-rank--${esc(rec.rank)}">${esc(rec.rank)}</span> ${esc(formatRushTime(rec.bestMs))}</span>`;
      };
      const rushLaunchBtn = this.scene?.isBossRush
        ? ''
        : `<button class="btn primary" id="sb-rush-launch" type="button">⚔️ ${t('挑战 7 连车轮战', 'Launch 7-Stage Rush')}</button>`;
      this.bodyEl.innerHTML = `
        <div class="sb-rep-kpis">
          <div class="sb-kpi"><b>${rep.doneCount} / ${rep.totalChapters}</b><span>${t('通关章节', 'Chapters Cleared')}</span></div>
          <div class="sb-kpi"><b>${rep.solvedUnique} / ${rep.totalQuestions}</b><span>${t('题库掌握', 'Bank Mastered')}</span></div>
          <div class="sb-kpi"><b>${rep.accuracyPct}%</b><span>${t('首次答对率', 'First-Try Accuracy')}</span></div>
        </div>
        <div class="sb-rep-bar"><div class="sb-rep-fill" style="width:${pct}%"></div></div>
        <div class="sb-cert-box sb-island-box" id="sb-island-completion">
          <div class="sb-isl-head">
            <span>🌟 ${t('星海孤岛全收集进度', 'Koholint Island 100% Explorer')} · <b>${comp.completionPct}%</b> (${comp.earned}/${comp.total})</span>
            ${rushBadge}
          </div>
          <div class="sb-rep-bar sb-isl-bar"><div class="sb-rep-fill" style="width:${comp.completionPct}%"></div></div>
          <div class="sb-isl-grid">
            ${compPill('sf_item_gold_token.webp', t('章节', 'Chapters'), comp.chaptersCleared, comp.chaptersTotal)}
            ${compPill('sf_chest_closed.webp', t('秘宝', 'Chests'), comp.chestsFound, comp.chestsTotal)}
            ${compPill('sf_item_heart_piece.webp', t('心片', 'Hearts'), comp.heartPiecesFound, comp.heartPiecesTotal)}
            ${compPill('sf_item_amulet_sun.webp', t('遗物', 'Relics'), comp.relicsFound, comp.relicsTotal)}
            ${compPill('sf_item_gold_token.webp', t('悬赏', 'Bounties'), comp.bountiesUnlocked, comp.bountiesTotal)}
          </div>
          <div class="sb-isl-clue">🧭 ${esc(compClue)}</div>
        </div>
        <div class="sb-cert-box sb-plan-box" id="sb-exam-planner">
          <div class="sb-isl-head">
            <span>🎯 ${t('期末备考智能规划 · 综合就绪度', 'Smart Final-Exam Study Plan · Readiness')} <b>${plan.readinessPct}%</b></span>
          </div>
          ${focusHtml}
          ${planActionsHtml}
        </div>
        <div class="sb-cert-box">
          <div class="sb-cert-head">🎓 ${t('P4A@UCAS 结业证书与核验码（免后端）', 'P4A@UCAS Completion Certificate (Verifiable)')}</div>
          <div class="sb-cert-row">
            <input id="sb-student-name" type="text" maxlength="40" value="${esc(prof.name)}" placeholder="${t('姓名（选填）', 'Your Name')}" />
            <input id="sb-student-id" type="text" maxlength="32" value="${esc(prof.id)}" placeholder="${t('学号（选填）', 'Student ID')}" />
            <button class="btn primary" id="sb-cert-png" type="button">📜 ${t('下载证书 PNG', 'Download PNG')}</button>
            <button class="btn" id="sb-cert-code" type="button">🔐 ${t('复制核验码', 'Copy Code')}</button>
            <button class="btn" id="sb-ta-open" type="button">🔎 ${t('助教核验', 'TA Verify')}</button>
          </div>
        </div>
        <div class="sb-cert-box sb-rush-box" id="sb-bossrush-box">
          <div class="sb-cert-head">🏆 ${t('7 连首领车轮战 · 殿堂最佳纪录', '7-Stage Pantheon Boss Rush · Personal Best')}</div>
          <div class="sb-rush-row">
            <div class="sb-rush-pills">${renderRushPill(rushNormal, false)}${renderRushPill(rushHard, true)}</div>
            ${rushLaunchBtn}
          </div>
        </div>
        <div class="sb-medals">${medalsHtml}</div>
        <div class="sb-bounty-head">⚔️ ${t('冒险探索悬赏', 'Action & Exploration Bounties')} (${bounties.filter((b) => b.unlocked).length}/${bounties.length})</div>
        <div class="sb-medals">${bountiesHtml}</div>
        <div class="sb-rep-list">${rowsHtml}</div>`;
      const nameIn = this.bodyEl.querySelector('#sb-student-name');
      const idIn = this.bodyEl.querySelector('#sb-student-id');
      const stopKeys = (e) => { if (e.key !== 'Escape') e.stopPropagation(); };
      const syncProf = () => saveStudentProfile({ name: nameIn?.value || '', id: idIn?.value || '' });
      nameIn?.addEventListener('keydown', stopKeys);
      idIn?.addEventListener('keydown', stopKeys);
      nameIn?.addEventListener('input', syncProf);
      idIn?.addEventListener('input', syncProf);
      this.bodyEl.querySelector('#sb-cert-png')?.addEventListener('click', () => {
        syncProf();
        const cert = buildCertificateData(G, {
          studentName: nameIn?.value || '',
          studentId: idIn?.value || '',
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
        if (this.copyFeedbackEl) {
          this.copyFeedbackEl.textContent = t(`✓ 已下载证书 (${cert.checkCode})`, `✓ Downloaded (${cert.checkCode})`);
          setTimeout(() => { if (this.copyFeedbackEl) this.copyFeedbackEl.textContent = ''; }, 2600);
        }
      });
      this.bodyEl.querySelector('#sb-cert-code')?.addEventListener('click', async () => {
        syncProf();
        const cert = buildCertificateData(G, {
          studentName: nameIn?.value || '',
          studentId: idIn?.value || '',
          chapters: CHAPTERS,
          questions: QUESTIONS,
          lang: getLang(),
        });
        try { await navigator.clipboard.writeText(cert.checkInLine); } catch { /* noop */ }
        if (this.copyFeedbackEl) {
          this.copyFeedbackEl.textContent = t(`✓ 已复制核验码 ${cert.checkCode}`, `✓ Copied ${cert.checkCode}`);
          setTimeout(() => { if (this.copyFeedbackEl) this.copyFeedbackEl.textContent = ''; }, 2600);
        }
      });
      this.bodyEl.querySelector('#sb-ta-open')?.addEventListener('click', () => {
        syncProf();
        const cert = buildCertificateData(G, {
          studentName: nameIn?.value || '',
          studentId: idIn?.value || '',
          chapters: CHAPTERS,
          questions: QUESTIONS,
          lang: getLang(),
        });
        openTaConsole({ prefillText: cert.checkInLine });
      });
      this.bodyEl.querySelector('#sb-focus-drill')?.addEventListener('click', () => {
        const qObj = plan.recommendedQid ? QUESTIONS[plan.recommendedQid] : null;
        if (!qObj) return;
        this.close();
        this.scene?.quiz?.open({ ...qObj, id: plan.recommendedQid }, {
          practice: true,
          chapterId: plan.primaryChapterId,
        });
      });
      this.bodyEl.querySelector('#sb-focus-livecode')?.addEventListener('click', () => {
        const qObj = plan.recommendedQid ? QUESTIONS[plan.recommendedQid] : null;
        if (!qObj) return;
        this.close();
        this.scene?.quiz?.open({ ...qObj, id: plan.recommendedQid }, {
          practice: true,
          liveCodePractice: true,
          chapterId: plan.primaryChapterId,
        });
      });
      this.bodyEl.querySelector('#sb-rush-launch')?.addEventListener('click', () => {
        if (this.scene?.isBossRush) return;
        const retScene = this.scene?.scene?.key || 'Village';
        const retSpawn = this.scene?.spawnKey || 'start';
        saveGame();
        this.close();
        this.scene?.scene?.start?.('BossRush', {
          returnScene: retScene,
          returnSpawn: retSpawn,
          hardcore: !!G.hardcore,
        });
      });
    } else {
      if (!mistakes.length) {
        if (this.filtersEl) this.filtersEl.innerHTML = '';
        this.bodyEl.innerHTML = `<div class="sb-empty">${t(
          '太棒了！当前没有待复习的错题。',
          'Clean slate! You have no mistakes waiting for review.',
        )}</div>`;
        return;
      }
      this._renderFilters();
      const shownMistakes = this.filterChapter
        ? mistakes.filter((e) => e.chapterId === this.filterChapter)
        : mistakes;
      if (!shownMistakes.length) {
        this.bodyEl.innerHTML = `<div class="sb-empty">${t(
          '本章没有待复习的错题！切回「全部」可查看其他章节错题。',
          'No mistakes waiting in this chapter! Select "All" to review other chapters.',
        )}</div>`;
        return;
      }
      this.bodyEl.innerHTML = '';
      for (const e of shownMistakes) {
        const q = localizeQuestion({ ...e.question, id: e.id });
        const card = document.createElement('div');
        card.className = 'sb-card sb-card--mistake';
        card.innerHTML = `
          <div class="sb-card-head">
            <span class="sb-badge">Ch.${e.chapterId} · ${esc(q.chapter)}</span>
            <span class="sb-badge sb-badge--miss">${t(`答错 ${e.missCount} 次`, `Missed ${e.missCount}×`)}</span>
          </div>
          <div class="sb-prompt">${esc(q.prompt)}</div>
          <div class="sb-card-foot">
            <button class="btn primary sb-retry-btn" type="button">${t('⚡ 立即重练（不扣生命）', '⚡ Practice Retry (No HP Loss)')}</button>
          </div>`;
        card.querySelector('.sb-retry-btn').addEventListener('click', () => this._startPractice(e));
        this.bodyEl.appendChild(card);
      }
    }
  }

  _renderFilters() {
    if (!this.filtersEl) return;
    this.filtersEl.innerHTML = '';
    const mk = (id, label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sb-filter${this.filterChapter === id ? ' active' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', () => { this.filterChapter = id; this.render(); });
      this.filtersEl.appendChild(btn);
    };
    mk(0, t('全部', 'All'));
    for (const ch of CHAPTERS) mk(ch.id, `Ch.${ch.id}`);
  }

  destroy() {
    document.removeEventListener('keydown', this._onKey);
    document.removeEventListener('pyquest:lang', this._onLang);
    this.tabCodexBtn?.removeEventListener('click', this._onTabCodex);
    this.tabMistakesBtn?.removeEventListener('click', this._onTabMistakes);
    this.tabCheatBtn?.removeEventListener('click', this._onTabCheat);
    this.tabReportBtn?.removeEventListener('click', this._onTabReport);
    this.searchInput?.removeEventListener('input', this._onSearch);
    this.searchInput?.removeEventListener('keydown', this._onSearchKey);
    this.drillBtn?.removeEventListener('click', this._onDrill);
    this.closeBtn?.removeEventListener('click', this._onClose);
    this.copyBtn?.removeEventListener('click', this._onCopy);
    this.backdrop?.removeEventListener('click', this._onBackdrop);
    if (this.backdrop) this.backdrop.classList.remove('show');
    bgm.setModalDucked('spellbook', false);
    this.isOpen = false;
  }
}
