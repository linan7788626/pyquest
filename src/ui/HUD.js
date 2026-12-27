// ============================================================
// HUD：生命值（爱心）、代码碎片计数、当前目标提示
// ============================================================
import { G, chapterShards, cp } from '../core/state.js';
import { phaseOf, PHASE } from '../core/phase.js';
import { CHAPTERS, getChapter } from '../data/chapters.js';
import { L, t } from '../core/i18n.js';
import { ICON } from './icons.js';
import { sfx } from '../audio/sfx.js';
import { activeSkill, skillStaffIcon } from '../core/skills.js';
import { resolveHeroGearTier } from '../core/relics.js';
import { getHeartPieceStatus } from '../core/heartPieces.js';
import { MAX_BP, ensureGrowth, cycleBoostArmed } from '../core/growth.js';
import { loadKeymap, matchesControlAction, formatKeyCode } from '../core/controls.js';

// 保持 SVG 外壳、尺寸与 #hearts svg 测试契约；内嵌 NLI 平滑 PNG。
// PNG href 经 src/assets/urls.js 部署基座解析器发出（子目录挂载 404 修复）。
import { assetUrl } from '../assets/urls.js';

const SVG_HEART = (state) => `
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <image href="${assetUrl(`anim/sf_hud_heart_${state}.png`)}" width="64" height="64"/>
  </svg>`;

export const SVG_SHARD = `
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <image href="${assetUrl('anim/sf_hud_shard.png')}" width="64" height="64"/>
  </svg>`;

function heartState(i) {
  if (G.hearts >= i + 1) return 'full';
  if (G.hearts >= i + 0.5) return 'half';
  return 'empty';
}

export class HUD {
  constructor() {
    this.root = document.getElementById('hud-top');
    this.heartsEl = document.getElementById('hearts');
    this.shardEl = document.getElementById('shard-count');
    this.objectiveEl = document.getElementById('objective');
    this.hintEl = document.getElementById('hint');
    this.audioBtn = document.getElementById('btn-hud-audio');
    this.bookBtn = document.getElementById('btn-hud-book');
    this.bookDot = document.getElementById('book-mistake-dot');
    this.mapBtn = document.getElementById('btn-hud-map');
    this.pauseBtn = document.getElementById('btn-hud-pause');
    this.skillBadgeEl = document.getElementById('skill-badge');
    this.streakBadgeEl = document.getElementById('streak-badge');
    this.hardcoreBadgeEl = document.getElementById('hardcore-badge');
    this.bountyToastEl = document.getElementById('bounty-toast');
    this.coinCountEl = document.getElementById('hud-coin-count');
    this.bpPipsEl = document.getElementById('hud-bp-pips');
    this.relicPipsEl = document.getElementById('hud-relic-pips');
    this.eqSwordSlotEl = document.getElementById('hud-eq-sword-slot');
    this.eqSwordImgEl = document.getElementById('hud-eq-sword-img');
    this.eqShieldSlotEl = document.getElementById('hud-eq-shield-slot');
    this.eqShieldImgEl = document.getElementById('hud-eq-shield-img');
    this.eqFeatherSlotEl = document.getElementById('hud-eq-feather-slot');
    this.eqBootsSlotEl = document.getElementById('hud-eq-boots-slot');
    this._lastSwordIcon = null;
    this._lastShieldIcon = null;
    this._skillCdT = 0;
    this._bountyT = 0;
    this._lastShards = null; // 场景重启后首次 render 不误播碎片 gain 弹跳
    this._lastHearts = null; // 同上：首次 render 不误播扣心红闪
    this._lastCoins = null;  // 同上：首次 render 不误播金币 gain 弹跳
    this._hurtT = 0;
    this._flightGained = 0;  // 「碎片入袋」飞行中：暂扣的碎片数（视觉延后跳变）
    this._flightT = 0;
    this._onHud = () => this.render();
    this._onFlight = (e) => this._deferShards(e);
    this._onAudio = () => this.renderToolbar();
    this._onLang = () => { this.renderToolbar(); this.renderSkill(); };
    this._onSkillCd = (e) => this._flashSkillCd(e?.detail?.cooldownMs || 2400);
    this._onBounty = (e) => this._showBountyToast(e?.detail?.bounty);
    this._onGrowth = (e) => this._showGrowthToast(e?.detail);
    this._onControls = () => { this._renderBpPips(); this.renderSkill(); };
    this._onBoostKey = (e) => {
      if (e.repeat || !matchesControlAction(loadKeymap(), 'boost', e.code)) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (document.querySelector('#quiz-backdrop.show, #pause-backdrop.show, #spellbook-backdrop.show, #map-backdrop.show, #ta-backdrop.show, #bossrush-backdrop.show, #dialogue.show, #title:not(.hidden), #victory:not(.hidden)')) return;
      const armed = cycleBoostArmed(G);
      if (armed > 0) sfx.chargeReady?.();
      else sfx.talk?.();
      this._renderBpPips();
    };
    document.addEventListener('pyquest:hud', this._onHud);
    document.addEventListener('pyquest:shardflight', this._onFlight);
    document.addEventListener('pyquest:audio', this._onAudio);
    document.addEventListener('pyquest:lang', this._onLang);
    document.addEventListener('pyquest:skill-cd', this._onSkillCd);
    document.addEventListener('pyquest:bounty', this._onBounty);
    document.addEventListener('pyquest:growth', this._onGrowth);
    document.addEventListener('pyquest:controls', this._onControls);
    document.addEventListener('keydown', this._onBoostKey);
    this.render();
    this._renderBpPips();
    this.renderToolbar();
    this.renderSkill();
  }

  bindActions({ onToggleAudio, onOpenBook, onOpenMap, onOpenPause } = {}) {
    this._handlers = [];
    const bind = (el, fn) => {
      if (!el || !fn) return;
      const onClick = () => { el.blur(); fn(); };
      const onKey = (e) => { if (e.key !== 'Tab') e.stopPropagation(); };
      el.addEventListener('click', onClick);
      el.addEventListener('keydown', onKey);
      this._handlers.push([el, onClick, onKey]);
    };
    bind(this.audioBtn, onToggleAudio);
    bind(this.bookBtn, onOpenBook);
    bind(this.mapBtn, onOpenMap);
    bind(this.pauseBtn, onOpenPause);
  }

  renderToolbar() {
    if (this.audioBtn) {
      const muted = sfx.isMuted();
      this.audioBtn.textContent = muted ? '🔇' : '🔊';
      this.audioBtn.title = muted ? t('开启声音 (M)', 'Unmute (M)') : t('静音 (M)', 'Mute (M)');
      this.audioBtn.setAttribute('aria-pressed', String(muted));
    }
    if (this.bookBtn) {
      const missCount = Object.values(G.mistakes || {}).filter((n) => n > 0).length;
      this.bookBtn.title = missCount > 0
        ? t(`Python 魔典 (B) · ${missCount} 道错题待复习`, `Spellbook (B) · ${missCount} mistakes to review`)
        : t('Python 魔典 / 错题本 (B)', 'Python Spellbook & Codex (B)');
      this.bookBtn.setAttribute('aria-label', this.bookBtn.title);
      if (this.bookDot) {
        this.bookDot.textContent = missCount > 9 ? '9+' : String(missCount);
        this.bookDot.classList.toggle('show', missCount > 0);
      }
    }
    if (this.mapBtn) {
      this.mapBtn.title = t('世界地图 (Tab)', 'World Map (Tab)');
      this.mapBtn.setAttribute('aria-label', this.mapBtn.title);
    }
    if (this.pauseBtn) {
      this.pauseBtn.title = t('暂停 / 控制 (Esc)', 'Pause & Controls (Esc)');
      this.pauseBtn.setAttribute('aria-label', this.pauseBtn.title);
    }
  }

  renderSkill() {
    if (this.hardcoreBadgeEl) {
      if (G.hardcore) {
        this.hardcoreBadgeEl.textContent = t('★ 极限观星', '★ HARDCORE');
        this.hardcoreBadgeEl.classList.add('show');
      } else {
        this.hardcoreBadgeEl.classList.remove('show');
      }
    }
    if (this.streakBadgeEl) {
      const s = G.streak || 0;
      if (s >= 2) {
        this.streakBadgeEl.textContent = t(`🔥 ${s} 连击`, `🔥 ${s}× Streak`);
        this.streakBadgeEl.classList.add('show');
      } else {
        this.streakBadgeEl.classList.remove('show');
      }
    }
    if (!this.skillBadgeEl) return;
    const sk = activeSkill(G);
    if (!sk) { this.skillBadgeEl.classList.remove('show'); return; }
    const staffSrc = assetUrl(`anim/${skillStaffIcon(sk)}`);
    const barCol = sk.barColor || '#63d8ff';
    const skillKeyLbl = formatKeyCode(loadKeymap().skill);
    this.skillBadgeEl.innerHTML =
      `<img class="skill-staff-icon" src="${staffSrc}" alt="" aria-hidden="true" />`
      + `<kbd>${skillKeyLbl}</kbd><span class="skill-name-txt">${t(sk.nameZh, sk.nameEn)}</span>`
      + `<span class="skill-mana-track"><span class="skill-mana-fill" style="--skill-col:${barCol}"></span></span>`;
    this.skillBadgeEl.classList.add('show');
  }

  _flashSkillCd(ms) {
    if (!this.skillBadgeEl) return;
    const fill = this.skillBadgeEl.querySelector('.skill-mana-fill');
    clearTimeout(this._skillCdT);
    if (!ms || ms <= 0) {
      this.skillBadgeEl.classList.remove('cooling');
      if (fill) {
        fill.style.transition = 'none';
        fill.style.transform = 'scaleX(1)';
      }
      return;
    }
    this.skillBadgeEl.classList.add('cooling');
    if (fill) {
      fill.style.transition = 'none';
      fill.style.transform = 'scaleX(0)';
      void fill.offsetWidth;
      fill.style.transition = `transform ${Math.round(ms)}ms linear`;
      fill.style.transform = 'scaleX(1)';
    }
    this._skillCdT = setTimeout(() => this.skillBadgeEl?.classList.remove('cooling'), ms);
  }

  _showBountyToast() {
    // Step 12: Keep the world screen serene (bounties remain silently tracked in state/Spellbook).
  }

  _showGrowthToast(detail) {
    if (!detail) return;
    const toast = document.getElementById('hud-toast');
    if (!toast) return;
    let msg = '';
    if (detail.newlyUnlockedJobs?.length) {
      const j = detail.newlyUnlockedJobs[0];
      msg = t(`✦ 解锁副职业：${j.icon} ${j.nameZh}（按 B 打开星途）`, `✦ Sub-Job Unlocked: ${j.icon} ${j.nameEn} (Press B)`);
    } else if (detail.leveledUp) {
      const heartTxt = detail.gainedHearts ? ` · +${detail.gainedHearts} ❤` : '';
      msg = t(`★ 星途升级 Lv.${detail.level}${heartTxt}！`, `★ LEVEL UP Lv.${detail.level}${heartTxt}!`);
    }
    if (!msg) return;
    toast.textContent = msg;
    toast.style.color = '#ffe066';
    toast.classList.add('show');
    clearTimeout(this._growthToastT);
    this._growthToastT = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  _renderBpPips() {
    if (!this.bpPipsEl) return;
    const g = ensureGrowth(G);
    const bp = Math.max(0, Math.min(MAX_BP, g.bp || 0));
    const armed = Math.max(0, Math.min(bp, g.boostArmed || 0));
    const dots = Array.from({ length: MAX_BP }, (_, i) => {
      const cls = i < armed ? 'bp-dot armed' : (i < bp ? 'bp-dot lit' : 'bp-dot');
      return `<span class="${cls}"></span>`;
    }).join('');
    const boostKeyLbl = formatKeyCode(loadKeymap().boost);
    this.bpPipsEl.innerHTML = `${dots}<span class="bp-key">${boostKeyLbl}</span>`;
    this.bpPipsEl.classList.toggle('armed', armed > 0);
    this.bpPipsEl.title = armed > 0
      ? t(`BP 增幅已蓄力 ×${armed}（挥剑或 Q 释放）`, `Boost Armed ×${armed} (Strike or Q to unleash)`)
      : t(`增幅点数 ${bp}/${MAX_BP} BP（按 R 蓄力爆发）`, `Boost Points ${bp}/${MAX_BP} BP (Press R to arm)`);
  }

  show() { this.root.style.display = 'flex'; }

  destroy() {
    clearTimeout(this._flightT); clearTimeout(this._hurtT); clearTimeout(this._skillCdT); clearTimeout(this._bountyT); clearTimeout(this._growthToastT);
    document.removeEventListener('pyquest:hud', this._onHud);
    document.removeEventListener('pyquest:shardflight', this._onFlight);
    document.removeEventListener('pyquest:audio', this._onAudio);
    document.removeEventListener('pyquest:lang', this._onLang);
    document.removeEventListener('pyquest:skill-cd', this._onSkillCd);
    document.removeEventListener('pyquest:bounty', this._onBounty);
    document.removeEventListener('pyquest:growth', this._onGrowth);
    document.removeEventListener('pyquest:controls', this._onControls);
    document.removeEventListener('keydown', this._onBoostKey);
    if (this.bountyToastEl) this.bountyToastEl.classList.remove('show');
    for (const [el, onClick, onKey] of (this._handlers || [])) {
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKey);
    }
    this._handlers = [];
  }

  // 碎片正在飞向计数器：duration 内显示旧数字，落袋后跳 +1 并单次 gainPop
  _deferShards(e) {
    const { gained = 0, duration = 950 } = e.detail || {};
    if (!gained) return;
    this._flightGained = gained;
    clearTimeout(this._flightT);
    this._flightT = setTimeout(() => {
      this._flightGained = 0;
      this.render();
    }, duration);
    this.render(); // 立即回显旧数字（本次结算发生在同一帧内，不可见闪烁）
  }

  render() {
    let html = '';
    for (let i = 0; i < G.maxHearts; i++) {
      const state = heartState(i);
      html += SVG_HEART(state);
    }
    const hurt = this._lastHearts != null && G.hearts < this._lastHearts;
    this._lastHearts = G.hearts;
    this.heartsEl.innerHTML = html;
    if (hurt) {
      this.heartsEl.classList.remove('hurt-flash');
      void this.heartsEl.offsetWidth; // 重启动画
      this.heartsEl.classList.add('hurt-flash');
      clearTimeout(this._hurtT);
      this._hurtT = setTimeout(() => this.heartsEl.classList.remove('hurt-flash'), 200);
    }

    const cur = chapterShards();
    // 飞行中暂扣增量：数字等碎片落袋（T.REVEAL）才跳 + gainPop
    const shown = this._flightGained ? Math.max(0, cur.shards - this._flightGained) : cur.shards;
    const gained = this._lastShards != null && shown > this._lastShards;
    this._lastShards = shown;
    this.shardEl.innerHTML = `${SVG_SHARD} <span>${shown} / ${cur.needed}</span>`;
    if (gained) {
      this.shardEl.classList.remove('gain');
      void this.shardEl.offsetWidth;
      this.shardEl.classList.add('gain');
    }

    // 目标提示：按章内阶段（core/phase.js）推导
    // （#11：目标行已与碎片计数胶囊分层，独立悬挂在胶囊下方）
    const ch = L(getChapter(G.current));
    const next = CHAPTERS.find((c) => c.id === ch.id + 1);
    const allDone = CHAPTERS.every((c) => cp(c.id).done);
    const phase = phaseOf(ch.id);
    let objective;
    if (allDone) objective = `${ICON.star}${t('全部通关！自由探索吧', 'All chapters clear! Explore freely')}`;
    else if (phase === PHASE.DONE) objective = next ? t(`本章通关！前往${next.fieldName}`, `Chapter clear! Head for ${L(next).fieldName}`) : t('本章通关！', 'Chapter clear!');
    else if (phase === PHASE.OPEN) objective = t(`进入${ch.lairName}，击败${ch.bossName}！`, `Enter the ${ch.lairName} and defeat the ${ch.bossName}!`);
    else if (ch.id === 1 && !cp(1).shards && !cp(1).lensFound) {
      objective = cp(1).bridgeBuilt ? t('走过星桥，取回星镜', 'Cross the bridge to the lens')
        : t('向西走，到池边修复星桥', 'Repair the bridge at the western pond');
    }
    else objective = t(`收集${ch.shardLabel}，解开巢穴封印`, `Collect ${ch.shardLabel} to break the lair seal`);
    this.objectiveEl.innerHTML = objective;
    const coins = G.coins || 0;
    const coinGained = this._lastCoins != null && coins > this._lastCoins;
    this._lastCoins = coins;
    if (this.coinCountEl) {
      this.coinCountEl.textContent = String(coins);
      if (coinGained) {
        const coinPill = this.coinCountEl.closest?.('#hud-coins') || this.coinCountEl;
        coinPill.classList.remove('gain');
        void coinPill.offsetWidth;
        coinPill.classList.add('gain');
      }
    }
    const gear = resolveHeroGearTier(G);
    if (this.eqSwordImgEl && this._lastSwordIcon !== gear.swordIcon) {
      this._lastSwordIcon = gear.swordIcon;
      this.eqSwordImgEl.src = assetUrl(`anim/${gear.swordIcon}`);
    }
    if (this.eqSwordSlotEl) {
      this.eqSwordSlotEl.title = gear.swordTier === 3
        ? t('曜金星铸剑 (J)', 'Starforged Greatsword (J)')
        : gear.swordTier === 2
          ? t('银辉星剑 (J)', 'Knightsilver Blade (J)')
          : t('利剑 (J)', 'Sword (J)');
    }
    if (this.eqShieldImgEl && this._lastShieldIcon !== gear.shieldIcon) {
      this._lastShieldIcon = gear.shieldIcon;
      this.eqShieldImgEl.src = assetUrl(`anim/${gear.shieldIcon}`);
    }
    if (this.eqShieldSlotEl) {
      this.eqShieldSlotEl.title = gear.shieldTier === 3
        ? t('湛金星辉镜盾 (L)', 'Astral Mirror Shield (L)')
        : gear.shieldTier === 2
          ? t('星纹坚盾 (L)', 'Crest Shield (L)')
          : t('圆盾 (L)', 'Shield (L)');
    }
    if (this.eqFeatherSlotEl) {
      this.eqFeatherSlotEl.title = t('洛克鸟之羽 · 跳跃越渊 (U/Z)', "Roc's Feather · Jump (U/Z)");
    }
    if (this.eqBootsSlotEl) {
      this.eqBootsSlotEl.title = t('飞马疾行靴 · 闪避冲刺 (Shift/K)', 'Pegasus Boots · Dash (Shift/K)');
    }
    if (this.relicPipsEl) {
      const pips = [];
      if (G.relics?.has?.('solar_amulet')) {
        pips.push(`<span class="hud-relic-pip" title="${t('日冕护符', 'Solar Crest Amulet')}"><img src="${assetUrl('anim/sf_item_amulet_sun.webp')}" alt="" /></span>`);
      }
      if (G.relics?.has?.('lunar_astrolabe')) {
        pips.push(`<span class="hud-relic-pip" title="${t('月影星盘', 'Lunar Astrolabe')}"><img src="${assetUrl('anim/sf_item_amulet_moon.webp')}" alt="" /></span>`);
      }
      if ((G.fairyBottles || 0) > 0) {
        pips.push(`<span class="hud-relic-pip" id="hud-fairy-pip" title="${t('星光复苏瓶（致命伤自动恢复 3 ❤）', 'Starlight Fairy Bottle (Auto-revive +3 ❤)')}"><img src="${assetUrl('anim/sf_item_potion_blue.webp')}" alt="" /></span>`);
      }
      const hpSt = getHeartPieceStatus(G);
      if (hpSt.count > 0) {
        const hpLabel = hpSt.count >= hpSt.total ? `${hpSt.count}/${hpSt.total} ✓` : `${hpSt.count}/${hpSt.total}`;
        pips.push(`<span class="hud-hp-pip" title="${t(`心之碎片 ${hpLabel}`, `Pieces of Heart ${hpLabel}`)}"><img src="${assetUrl('anim/sf_item_heart_piece.webp')}" alt="" /><span>${hpLabel}</span></span>`);
      }
      this.relicPipsEl.innerHTML = pips.join('');
    }
    this._renderBpPips();
    this.renderToolbar();
    this.renderSkill();
  }

  setHint(html) {
    this.hint(html || null);
  }

  hint(html) {
    if (html === this._last) return;
    this._last = html;
    if (!html) { this.hintEl.classList.add('hidden'); return; }
    this.hintEl.innerHTML = html;
    this.hintEl.classList.remove('hidden');
  }
}
