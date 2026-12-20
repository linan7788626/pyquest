// ============================================================
// 对话框：底部面板，打字机效果，E / 点击推进
// 台词支持【E】/【J】/【空格】键帽标记，渲染成与提示条同款的 <kbd>
// Milestone 22: 角色音色画像 + 标点自然停顿节奏（按键随时 0ms 跳满）
// ============================================================
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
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
    this.nextEl = document.getElementById('dlg-next');
    this.isOpen = false;
    this.lines = [];
    this.lineIndex = 0;
    this.typing = false;
    this.voice = 'default';
    this.timer = null;

    // 「继续」提示：像素下箭头 + 键帽（▼ emoji → 像素图标；写死内容，重复调用幂等）
    this._renderNextHint();
    // 语言切换：更新继续提示；对话进行中则整行立即重绘（保留行进度）
    this._onLang = () => {
      this._renderNextHint();
      if (this.isOpen && !this.typing) this._showLineFull();
    };
    document.addEventListener('pyquest:lang', this._onLang);

    this._clickHandler = () => this.advance();
    this.el.addEventListener('click', this._clickHandler);
    this._keyHandler = (e) => {
      if (!this.isOpen) return;
      if (e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.advance();
      }
    };
    document.addEventListener('keydown', this._keyHandler);
  }

  _renderNextHint() {
    this.nextEl.innerHTML = `${ICON.chevron}${t('按 <kbd>E</kbd> / 点击 继续', 'Press <kbd>E</kbd> / click to continue')}`;
  }

  /** 立即完整显示当前行（跳过打字机；语言切换复用） */
  _showLineFull() {
    if (this._steps) this.textEl.innerHTML = renderTokens(this._steps.flat());
  }

  /** say({ name, lines: [], voice }, onDone) */
  say({ name = '', lines = [], voice = null }, onDone) {
    this.isOpen = true;
    bgm.setModalDucked('dialogue', true);
    this.lines = lines;
    this.lineIndex = 0;
    this.voice = voice || inferSpeakerVoice(name);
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
    this.el.classList.remove('show');
    bgm.setModalDucked('dialogue', false);
    this.isOpen = false;
  }
}
