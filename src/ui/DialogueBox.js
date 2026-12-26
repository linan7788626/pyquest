// ============================================================
// 对话框：底部面板，打字机效果，E / 点击推进
// 台词支持【E】/【J】/【空格】键帽标记，渲染成与提示条同款的 <kbd>
// Milestone 22: 角色音色画像 + 标点自然停顿节奏（按键随时 0ms 跳满）
// ============================================================
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { resolveChoiceKey } from '../core/dialogueChoices.js';
import { portraitAssetUrl } from '../assets/animSheets.js';
import { assetUrl } from '../assets/urls.js';
import { ICON } from './icons.js';

// 文本先转义再拼 kbd 标记，防注入
const esc = (s) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Infer expressive voice timbre profile from speaker display name (ZH/EN) */
export function inferSpeakerVoice(name = '') {
  const s = String(name || '');
  if (/长老|学者|司祭|贤者|导师|Elder|Scholar|Curate|Sage|Mentor/i.test(s)) return 'elder';
  if (/铁匠|铁锤|多兰|Blacksmith|Doran|Smith/i.test(s)) return 'blacksmith';
  if (/卫兵|守卫|罗万|铁卫|队长|Guard|Rowan|Warden|Captain/i.test(s)) return 'guard';
  if (/掌柜|草药|波利|莱拉|店主|茶|Shopkeeper|Herbalist|Boli|Lyra|Innkeeper|Merchant/i.test(s)) return 'shopkeeper';
  if (/勇者|英雄|Hero/i.test(s)) return 'hero';
  if (/巨蟒|魔像|领主|牛头怪|暗物质|巨像|神卫|幻龙|骑士王|Boss|Dragon|Serpent|Titan|Golem|Phantom|Slime King/i.test(s)) return 'boss';
  if (/石碑|木牌|石门|封印|祭坛|女神像|雕像|炉|铁砧|书架|Tablet|Sign|Post|Gate|Seal|Anvil|Ledger|Altar|Statue/i.test(s)) return 'tablet';
  if (/村|阿星|顾辰|小葵|旅人|学徒|Villager|Traveler|Apprentice/i.test(s)) return 'villager';
  return 'default';
}

/** Infer painted bust portrait texture key from speaker display name (ZH/EN) */
export function inferSpeakerPortrait(name = '', explicitPortrait = undefined) {
  if (explicitPortrait === null) return null;
  if (typeof explicitPortrait === 'string' && explicitPortrait) return explicitPortrait;
  const s = String(name || '').trim();
  if (!s) return null;
  // Match living character roles before object nouns (so "石门卫兵罗万 / Gate Guard Rowan" resolves to guard, not gate)
  if (/长老|学者|司祭|贤者|导师|Elder|Scholar|Curate|Sage|Mentor/i.test(s)) return 'sf_portrait_elder';
  if (/掌柜|草药|波利|莱拉|店主|Shopkeeper|Herbalist|Boli|Lyra|Innkeeper/i.test(s)) return 'sf_portrait_shopkeeper';
  if (/铁匠|铁锤|多兰|Blacksmith|Doran/i.test(s)) return 'sf_portrait_blacksmith';
  if (/卫兵|守卫|罗万|铁卫|队长|Guard|Rowan|Warden|Captain/i.test(s)) return 'sf_portrait_guard';
  if (/勇者|英雄|Hero/i.test(s)) return 'sf_portrait_hero';
  if (/村民|阿星|顾辰|小葵|旅人|学徒|研习生|观星客|Villager|Traveler|Chen|Apprentice|Patron|Mei|Lin/i.test(s)) return 'sf_portrait_villager';
  if (/石碑|石门|封印|木牌|铁砧|书架|壁炉|炉火|木床|祭坛|女神像|雕像|货架|柜台|餐桌|药锅|桶架|长桌|星图集|手札|秘录|指南|Tablet|Gate|Seal|Sign|Post|Anvil|Bookshelf|Hearth|Bed|Altar|Statue|Counter|Table|Cauldron|Cask|Tome|Codex|Almanac|Atlas|Rack|Stove|Bar/i.test(s)) {
    return null;
  }
  return null;
}

const ELDER_HAPPY_RE = /太棒了|真棒|祝贺|恭喜|干得好|了不起|欣慰|荣耀|圆满|精通|通关|祝福你|欢迎回|气色真好|Well done|Bravo|Splendid|Congratulations|Marvelous|Proud of you|Mastered|Blessing|Welcome back|triumph|radiant/i;
const HERO_SURPRISED_RE = /？！|\?!|小心|埋伏|宝箱怪|怎么会|竟然|什么！|Watch out|Ambush|Mimic|What\?!|Whoa|Impossible/i;
const HERO_DETERMINED_RE = /破除|迎战|出发|绝不|试炼|斩断|放马过来|一鼓作气|准备好了|Let['’]s go|I['’]ll break|Stand back|Bring it on|ready for battle|strike now/i;
const SHOPKEEPER_HAPPY_RE = /星光苹果饮|星光花茶|热气腾腾|热腾腾|微笑着|欢迎光临|好茶|新鲜|划算|成交|慢走|常来|客官|热茶|招牌|补给充足|恢复精神|Welcome|Fresh|finest|Great deal|Enjoy|Come back|warm tea|on the house|Starlight Cider|Wonderful!|restored|hearty meal/i;
const BLACKSMITH_PROUD_RE = /好剑|精钢|千锤百炼|杰作|得意|锋利|坚固|趁手|炉火纯青|打造出|升级完成|Masterpiece|Fine steel|Tempered|razor-sharp|finest blade|proud|forged|sturdy shield|upgraded/i;
const VILLAGER_EXCITED_RE = /太神奇|好厉害|真的吗|快看|哇|传说|大英雄|太酷了|星光|宝藏|居然|Amazing|Incredible|Really\?!|Look!|Whoa|legendary|hero!|awesome|treasure|starlight/i;
const GUARD_ALERT_RE = /站住|小心|警戒|危险|魔物|封印|严阵以待|不可大意|巡逻|异动|止步|Halt|Stay alert|Danger|monsters|On guard|careful|seal|vigilant|patrol|breach/i;

/**
 * Pure per-line emotional portrait resolver (Passes 33 & 41 / M53 & M60).
 * Dynamically upgrades all 6 playable speakers across 13 painted portraits.
 */
export function resolveDialogueLinePortrait({
  name = '',
  line = '',
  explicitPortrait = undefined,
  mood = undefined,
} = {}) {
  if (explicitPortrait === null) return null;
  if (mood === 'elder_happy') return 'sf_portrait_elder_happy';
  if (mood === 'hero_surprised') return 'sf_portrait_hero_surprised';
  if (mood === 'hero_determined') return 'sf_portrait_hero_determined';
  if (mood === 'shopkeeper_happy') return 'sf_portrait_shopkeeper_happy';
  if (mood === 'blacksmith_proud') return 'sf_portrait_blacksmith_proud';
  if (mood === 'villager_excited') return 'sf_portrait_villager_excited';
  if (mood === 'guard_alert') return 'sf_portrait_guard_alert';
  const base = inferSpeakerPortrait(name, explicitPortrait);
  const text = String(line || '');
  if (base === 'sf_portrait_elder' && (mood === 'happy' || ELDER_HAPPY_RE.test(text))) {
    return 'sf_portrait_elder_happy';
  }
  if (base === 'sf_portrait_hero') {
    if (mood === 'surprised' || HERO_SURPRISED_RE.test(text)) return 'sf_portrait_hero_surprised';
    if (mood === 'determined' || HERO_DETERMINED_RE.test(text)) return 'sf_portrait_hero_determined';
  }
  if (base === 'sf_portrait_shopkeeper' && (mood === 'happy' || SHOPKEEPER_HAPPY_RE.test(text))) {
    return 'sf_portrait_shopkeeper_happy';
  }
  if (base === 'sf_portrait_blacksmith' && (mood === 'proud' || mood === 'happy' || BLACKSMITH_PROUD_RE.test(text))) {
    return 'sf_portrait_blacksmith_proud';
  }
  if (base === 'sf_portrait_villager' && (mood === 'excited' || mood === 'happy' || VILLAGER_EXCITED_RE.test(text))) {
    return 'sf_portrait_villager_excited';
  }
  if (base === 'sf_portrait_guard' && (mood === 'alert' || mood === 'determined' || GUARD_ALERT_RE.test(text))) {
    return 'sf_portrait_guard_alert';
  }
  return base;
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
    this.portraitWrapEl = document.getElementById('dlg-portrait-wrap');
    this.portraitImgEl = document.getElementById('dlg-portrait');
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
    this.nextEl.innerHTML = `${ICON.chevron}<img class="ui-keycap-inline" src="${assetUrl('anim/sf_ui_keycap_e.webp')}" alt="" aria-hidden="true" />${t('按 <kbd>E</kbd> / 点击 继续', 'Press <kbd>E</kbd> / click to continue')}`;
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
      if (chosen.speaker !== undefined) {
        this.speakerName = chosen.speaker;
        this.nameEl.textContent = chosen.speaker;
        this.nameEl.style.display = chosen.speaker ? 'block' : 'none';
      }
      if (chosen.portrait !== undefined) this.explicitPortrait = chosen.portrait;
      if (chosen.mood !== undefined) this.mood = chosen.mood;
      this.linePortraits = Array.isArray(chosen.linePortraits) ? chosen.linePortraits : null;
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

  _applyPortrait(portraitKey) {
    const url = portraitKey ? portraitAssetUrl(portraitKey) : null;
    if (url && this.portraitImgEl) {
      if (this.portraitImgEl.getAttribute('src') !== url) {
        this.portraitImgEl.setAttribute('src', url);
      }
      this.el.classList.add('has-portrait');
    } else {
      this.el.classList.remove('has-portrait');
      if (this.portraitImgEl) this.portraitImgEl.removeAttribute('src');
    }
  }

  _pulsePortrait() {
    if (!this.portraitWrapEl || !this.el.classList.contains('has-portrait')) return;
    this.portraitWrapEl.classList.remove('speaking');
    void this.portraitWrapEl.offsetWidth;
    this.portraitWrapEl.classList.add('speaking');
  }

  /** say({ name, lines: [], voice, choices, portrait, mood, linePortraits }, onDone) */
  say({
    name = '',
    lines = [],
    voice = null,
    choices = null,
    portrait = undefined,
    mood = undefined,
    linePortraits = null,
  }, onDone) {
    this.isOpen = true;
    bgm.setModalDucked('dialogue', true);
    this.speakerName = name;
    this.explicitPortrait = portrait;
    this.mood = mood;
    this.linePortraits = Array.isArray(linePortraits) ? linePortraits : null;
    this.lines = lines;
    this.lineIndex = 0;
    this.voice = voice || inferSpeakerVoice(name);
    this._applyPortrait(resolveDialogueLinePortrait({
      name,
      line: lines[0] || '',
      explicitPortrait: portrait,
      mood: this.linePortraits?.[0] || mood,
    }));
    this.choices = Array.isArray(choices) && choices.length ? choices : null;
    this._clearChoices();
    this.onDone = onDone || null;
    this.nameEl.textContent = name;
    this.nameEl.style.display = name ? 'block' : 'none';
    this.el.classList.add('show');
    this.scene?.hud?.setHint?.('');
    if (typeof document !== 'undefined') document.getElementById('hint')?.classList.add('hidden');
    this.scene.scene.pause();
    this._showLine();
  }

  _showLine() {
    const line = this.lines[this.lineIndex];
    if (line == null) { this.close(); return; } // 空 lines 守卫：直接收起对话
    this._applyPortrait(resolveDialogueLinePortrait({
      name: this.speakerName,
      line,
      explicitPortrait: this.explicitPortrait,
      mood: this.linePortraits?.[this.lineIndex] || this.mood,
    }));
    this._pulsePortrait();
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
      if (i % 3 === 0 && ch.trim()) sfx.talk(this.voice, Math.floor(i / 3));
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
    this.el.classList.remove('show', 'has-portrait');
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
    this.el.classList.remove('show', 'has-portrait');
    bgm.setModalDucked('dialogue', false);
    this.isOpen = false;
  }
}
