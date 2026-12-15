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
  formatProgressSummary,
} from '../core/mastery.js';
import { getLang, L, localizeQuestion, t } from '../core/i18n.js';
import { sfx } from '../audio/sfx.js';
import { saveGame } from '../core/save.js';
import { transitionRunning } from './wipe.js';
import { isConfirmOpen } from './confirmModal.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class Spellbook {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;
    this.tab = 'codex'; // 'codex' | 'mistakes'
    this.filterChapter = 0; // 0 = all chapters

    this.backdrop = document.getElementById('spellbook-backdrop');
    this.titleEl = document.getElementById('sb-title');
    this.tabCodexBtn = document.getElementById('sb-tab-codex');
    this.tabMistakesBtn = document.getElementById('sb-tab-mistakes');
    this.tabReportBtn = document.getElementById('sb-tab-report');
    this.filtersEl = document.getElementById('sb-filters');
    this.bodyEl = document.getElementById('sb-body');
    this.copyBtn = document.getElementById('sb-copy');
    this.closeBtn = document.getElementById('sb-close');
    this.copyFeedbackEl = document.getElementById('sb-copy-feedback');

    this._onKey = (e) => {
      if (e.key !== 'b' && e.key !== 'B') return;
      const tag = document.activeElement?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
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
    this._onTabReport = () => { this.tab = 'report'; this.render(); };
    this._onClose = () => this.close();
    this._onBackdrop = (e) => { if (e.target === this.backdrop) this.close(); };
    this._onCopy = () => this._copySummary();
    this._onLang = () => { if (this.isOpen) this.render(); };

    document.addEventListener('keydown', this._onKey);
    document.addEventListener('pyquest:lang', this._onLang);
    this.tabCodexBtn?.addEventListener('click', this._onTabCodex);
    this.tabMistakesBtn?.addEventListener('click', this._onTabMistakes);
    this.tabReportBtn?.addEventListener('click', this._onTabReport);
    this.closeBtn?.addEventListener('click', this._onClose);
    this.copyBtn?.addEventListener('click', this._onCopy);
    this.backdrop?.addEventListener('click', this._onBackdrop);
  }

  open(tab = null) {
    if (!this.backdrop) return;
    const s = this.scene;
    if (s.quiz?.isOpen || s.dialogue?.isOpen || s.worldmap?.isOpen || s.pauseMenu?.isOpen) return;
    if (isConfirmOpen() || s.transitioning || transitionRunning() || s.settling || s.player?.dying) return;
    if (tab === 'codex' || tab === 'mistakes' || tab === 'report') this.tab = tab;
    else if (!this.isOpen) {
      // Auto-open to Mistakes tab if there are pending mistakes and user hasn't picked a tab yet
      const hasMistakes = Object.values(G.mistakes || {}).some((n) => n > 0);
      this.tab = hasMistakes && G.qAnswered.size === 0 ? 'mistakes' : this.tab;
    }
    if (!this.isOpen) {
      this.isOpen = true;
      s.scene.pause();
      this.backdrop.classList.add('show');
      sfx.talk();
    }
    this.render();
  }

  close() {
    if (!this.isOpen || !this.backdrop) return;
    this.isOpen = false;
    this.backdrop.classList.remove('show');
    this.scene.scene.resume();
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
    if (this.tabReportBtn) {
      this.tabReportBtn.textContent = t('📊 学习报告', '📊 Study Report');
      this.tabReportBtn.classList.toggle('active', this.tab === 'report');
    }
    if (this.copyBtn) this.copyBtn.textContent = t('📋 复制进度摘要', '📋 Copy Progress');
    if (this.closeBtn) this.closeBtn.textContent = t('关闭 (B / Esc)', 'Close (B / Esc)');

    if (this.tab === 'codex') {
      this._renderFilters();
      const entries = buildCodexEntries(G, QUESTIONS, { chapterId: this.filterChapter });
      if (!entries.length) {
        this.bodyEl.innerHTML = `<div class="sb-empty">${t(
          '还没有解锁此范围的咒语。去野外解读符文石吧！',
          'No concepts mastered in this filter yet. Inspect glowing rune stones in the field!',
        )}</div>`;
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
    } else if (this.tab === 'report') {
      if (this.filtersEl) this.filtersEl.innerHTML = '';
      const rep = buildChapterReport(G, CHAPTERS, QUESTIONS);
      const medals = computeAchievements(G);
      const pct = Math.round((rep.doneCount / Math.max(1, rep.totalChapters)) * 100);
      const medalsHtml = medals.map((m) => (
        `<div class="sb-medal${m.unlocked ? ' unlocked' : ''}" title="${esc(t(m.descZh, m.descEn))}">
          <span class="sb-medal-ic">${m.icon}</span>
          <span class="sb-medal-lbl">${esc(t(m.nameZh, m.nameEn))}</span>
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
      this.bodyEl.innerHTML = `
        <div class="sb-rep-kpis">
          <div class="sb-kpi"><b>${rep.doneCount} / ${rep.totalChapters}</b><span>${t('通关章节', 'Chapters Cleared')}</span></div>
          <div class="sb-kpi"><b>${rep.solvedUnique} / ${rep.totalQuestions}</b><span>${t('题库掌握', 'Bank Mastered')}</span></div>
          <div class="sb-kpi"><b>${rep.accuracyPct}%</b><span>${t('首次答对率', 'First-Try Accuracy')}</span></div>
        </div>
        <div class="sb-rep-bar"><div class="sb-rep-fill" style="width:${pct}%"></div></div>
        <div class="sb-medals">${medalsHtml}</div>
        <div class="sb-rep-list">${rowsHtml}</div>`;
    } else {
      if (this.filtersEl) this.filtersEl.innerHTML = '';
      if (!mistakes.length) {
        this.bodyEl.innerHTML = `<div class="sb-empty">${t(
          '太棒了！当前没有待复习的错题。',
          'Clean slate! You have no mistakes waiting for review.',
        )}</div>`;
        return;
      }
      this.bodyEl.innerHTML = '';
      for (const e of mistakes) {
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
    this.tabReportBtn?.removeEventListener('click', this._onTabReport);
    this.closeBtn?.removeEventListener('click', this._onClose);
    this.copyBtn?.removeEventListener('click', this._onCopy);
    this.backdrop?.removeEventListener('click', this._onBackdrop);
    if (this.backdrop) this.backdrop.classList.remove('show');
    this.isOpen = false;
  }
}
