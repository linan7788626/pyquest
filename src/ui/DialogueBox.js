// ============================================================
// 对话框：底部面板，打字机效果，E / 点击推进
// 台词支持【E】/【J】/【空格】键帽标记，渲染成与提示条同款的 <kbd>
// Milestone 22: 角色音色画像 + 标点自然停顿节奏（按键随时 0ms 跳满）
// ============================================================
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { resolveChoiceKey } from '../core/dialogueChoices.js';
import { ICON } from './icons.js';

// 文本先转义再拼 kbd 标记，防注入
const esc = (s) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Infer expressive voice timbre profile from speaker display name (ZH/EN) */
export function inferSpeakerVoice(name = '') {
  const s = String(name || '');
  if (/长老|学者|Elder|Scholar|Sage/i.test(s)) return 'elder';
  if (/巨蟒|魔像|领主|牛头怪|暗物质|Boss|Dragon|Serpent|Titan|Golem|Phantom|Slime King/i.test(s)) return 'boss';
  if (/石碑|木牌|石门|封印|祭坛|炉|铁砧|书架|Tablet|Sign|Post|Gate|Seal|Anvil|Ledger|Altar/i.test(s)) return 'tablet';
  if (/村|铁匠|草药|守卫|店主|茶|Villager|Smith|Herbalist|Guard|Shopkeeper|Merchant/i.test(s)) return 'villager';
  return 'default';
}

/** Natural typewriter cadence pause (ms) after punctuation marks */
export function charCadenceDelayMs(stepTokens) {
  const first = Array.isArray(stepTokens) ? stepTokens[0] : stepTokens;
  if (!first || first.key) return 26;
  const ch = String(first.s || '');
  if (/[。！？.!?…—]/.test(ch)) return 128;
  if (/[，、,;；：:]/.test(ch)) return 72;
  return 22;
}

/** 把一行台词拆成词元：普通文本段 或 【键帽】（如【E】、【空格】） */
function tokenize(line) {
  const tokens = [];
  let buf = '';
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '【') {
      const end = line.indexOf('】', i + 1);
      if (end > i) {
        if (buf) { tokens.push({ key: false, s: buf }); buf = ''; }
        tokens.push({ key: true, s: line.slice(i + 1, end) });
        i = end;
        continue;
      }
    }
    buf += line[i];
  }
  if (buf) tokens.push({ key: false, s: buf });
  return tokens;
}

/** 词元 → HTML：文本转义，键帽 → <kbd>（与提示条同款式） */
function renderTokens(tokens) {
  return tokens.map((tok) => (tok.key ? `<kbd>${esc(tok.s)}</kbd>` : esc(tok.s))).join('');
}

export class DialogueBox {
  constructor(scene) {
    this.scene = scene;
    this.el = document.getElementById('dialogue');
    this.nameEl = document.getElementById('dlg-name');
    this.textEl = document.getElementById('dlg-text');
    this.choicesEl = document.getElementById('dlg-choices');
    this.nextEl = document.getElementById('dlg-next');
    this.isOpen = false;
    this.lines = [];
    this.lineIndex = 0;
    this.typing = false;
    this.voice = 'default';
    this.choices = null;
    this.showingChoices = false;
    this.selectedChoice = 0;
    this._choicesShownAt = 0;
    this.timer = null;

    // 「继续」提示：像素下箭头 + 键帽（▼ emoji → 像素图标；写死内容，重复调用幂等）
    this._renderNextHint();
    // 语言切换：更新继续提示；对话进行中则整行立即重绘（保留行进度）
    this._onLang = () => {
      this._renderNextHint();
      if (this.isOpen && !this.typing) this._showLineFull();
    };
    document.addEventListener('pyquest:lang', this._onLang);

    this._clickHandler = (e) => {
      if (e.target?.closest?.('.dlg-choice')) return;
      if (this.showingChoices) return;
      this.advance();
    };
    this.el.addEventListener('click', this._clickHandler);
    this._keyHandler = (e) => {
      if (!this.isOpen) return;
      if (this.showingChoices && this.choices?.length) {
        const res = resolveChoiceKey(e.key, this.selectedChoice, this.choices.length);
        if (res.action !== 'none') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (res.action === 'move') {
            this.selectedChoice = res.index;
            this._syncChoiceHighlight();
            sfx.talk('default');
          } else if (res.action === 'confirm') {
            // Brief 160ms settle guard prevents a rapid typewriter-skip E tap from auto-picking Choice 0
            const isAdvanceKey = e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter';
            if (isAdvanceKey && Date.now() - (this._choicesShownAt || 0) < 160) return;
            this._pickChoice(res.index);
          } else if (res.action === 'cancel') {
            this.close();
          }
          return;
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.close();
        return;
      }
      if (e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.advance();
      }
    };
    document.addEventListener('keydown', this._keyHandler);
  }

  _renderNextHint() {
    if (this.showingChoices) {
      this.nextEl.innerHTML = t(
        '<kbd>↑</kbd><kbd>↓</kbd> / <kbd>1–3</kbd> 选择 · <kbd>Enter</kbd>/<kbd>E</kbd> 确认 · <kbd>Esc</kbd> 关闭',
        '<kbd>↑</kbd><kbd>↓</kbd> / <kbd>1–3</kbd> choose · <kbd>Enter</kbd>/<kbd>E</kbd> confirm · <kbd>Esc</kbd> close',
      );
      return;
    }
    this.nextEl.innerHTML = `${ICON.chevron}${t('按 <kbd>E</kbd> / 点击 继续', 'Press <kbd>E</kbd> / click to continue')}`;
  }

  _clearChoices() {
    this.showingChoices = false;
    this.selectedChoice = 0;
    if (this.choicesEl) {
      this.choicesEl.innerHTML = '';
      this.choicesEl.classList.remove('show');
    }
    this._renderNextHint();
  }

  _syncChoiceHighlight() {
    if (!this.choicesEl) return;
    const btns = [...this.choicesEl.querySelectorAll('.dlg-choice')];
    btns.forEach((b, idx) => {
      const sel = idx === this.selectedChoice;
      b.classList.toggle('selected', sel);
      b.setAttribute('aria-selected', String(sel));
    });
  }

  _renderChoices() {
    if (!this.choicesEl || !this.choices?.length) return;
    this.showingChoices = true;
    this.selectedChoice = 0;
    this._choicesShownAt = Date.now();
    this.choicesEl.innerHTML = this.choices.map((c, i) => (
      `<button type="button" class="dlg-choice${i === 0 ? ' selected' : ''}" role="menuitem" data-choice-idx="${i}" aria-selected="${i === 0 ? 'true' : 'false'}">` +
      `<span class="dlg-choice-num">${i + 1}</span><span>${esc(c.label || '')}</span></button>`
    )).join('');
    this.choicesEl.classList.add('show');
    this.choicesEl.querySelectorAll('.dlg-choice').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this._pickChoice(Number(btn.dataset.choiceIdx));
      });
      btn.addEventListener('mouseenter', () => {
        this.selectedChoice = Number(btn.dataset.choiceIdx);
        this._syncChoiceHighlight();
      });
    });
    this._renderNextHint();
  }

  _pickChoice(idx) {
    const list = this.choices;
    if (!list || idx < 0 || idx >= list.length) {
      this.close();
      return;
    }
    const chosen = list[idx];
    this.choices = null;
    this._clearChoices();
    sfx.talk(this.voice);
    if (typeof chosen.onSelect === 'function') {
      chosen.onSelect(chosen);
    }
    if (Array.isArray(chosen.lines) && chosen.lines.length > 0) {
      this.lines = chosen.lines;
      this.lineIndex = 0;
      this._showLine();
    } else {
      this.close();
    }
  }

  /** 立即完整显示当前行（跳过打字机；语言切换复用） */
  _showLineFull() {
    if (this._steps) this.textEl.innerHTML = renderTokens(this._steps.flat());
  }

  /** say({ name, lines: [], voice, choices }, onDone) */
  say({ name = '', lines = [], voice = null, choices = null }, onDone) {
    this.isOpen = true;
    bgm.setModalDucked('dialogue', true);
    this.lines = lines;
    this.lineIndex = 0;
    this.voice = voice || inferSpeakerVoice(name);
    this.choices = Array.isArray(choices) && choices.length ? choices : null;
    this._clearChoices();
    this.onDone = onDone || null;
    this.nameEl.textContent = name;
    this.nameEl.style.display = name ? 'block' : 'none';
    this.el.classList.add('show');
    this.scene.scene.pause();
    this._showLine();
  }

  _showLine() {
    const line = this.lines[this.lineIndex];
    if (line == null) { this.close(); return; } // 空 lines 守卫：直接收起对话
    this.typing = true;
    // 打字机以「步」为单位：普通字符 1 步 1 字，【键帽】整组 1 步（按键一次落下）
    const steps = [];
    for (const tok of tokenize(line)) {
      if (tok.key) steps.push([tok]);
      else for (const ch of tok.s) steps.push([{ key: false, s: ch }]);
    }
    this._steps = steps;
    this.textEl.innerHTML = '';
    clearTimeout(this.timer);
    if (!steps.length) {
      this.typing = false;
      return;
    }
    let i = 0;
    const stepNext = () => {
      if (!this.isOpen || !this.typing) return;
      i++;
      const stepTokens = steps[i - 1];
      this.textEl.innerHTML = renderTokens(steps.slice(0, i).flat());
      const ch = stepTokens?.[0]?.s || '';
      if (i % 3 === 0 && ch.trim()) sfx.talk(this.voice);
      if (i >= steps.length) {
        this.typing = false;
        this.timer = null;
        if (this.choices?.length && this.lineIndex === this.lines.length - 1) {
          this._renderChoices();
        }
        return;
      }
      this.timer = setTimeout(stepNext, charCadenceDelayMs(stepTokens));
    };
    this.timer = setTimeout(stepNext, 22);
  }

  advance() {
    if (!this.isOpen) return;
    if (this.typing) {
      // 立即显示整行（含键帽）
      clearTimeout(this.timer);
      this.timer = null;
      this.textEl.innerHTML = renderTokens(this._steps.flat());
      this.typing = false;
      if (this.choices?.length && this.lineIndex === this.lines.length - 1) {
        this._renderChoices();
      }
      return;
    }
    if (this.showingChoices && this.choices?.length) {
      this._pickChoice(this.selectedChoice);
      return;
    }
    this.lineIndex++;
    if (this.lineIndex >= this.lines.length) {
      this.close();
    } else {
      this._showLine();
    }
  }

  close() {
    this.isOpen = false;
    this.choices = null;
    this._clearChoices();
    bgm.setModalDucked('dialogue', false);
    clearTimeout(this.timer);
    this.timer = null;
    this.el.classList.remove('show');
    this.scene.scene.resume();
    if (this.onDone) { const cb = this.onDone; this.onDone = null; cb(); }
  }

  destroy() {
    document.removeEventListener('keydown', this._keyHandler);
    document.removeEventListener('pyquest:lang', this._onLang);
    this.el.removeEventListener('click', this._clickHandler);
    clearTimeout(this.timer);
    this.timer = null;
    this.choices = null;
    this._clearChoices();
    this.el.classList.remove('show');
    bgm.setModalDucked('dialogue', false);
    this.isOpen = false;
  }
}
