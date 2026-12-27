// ============================================================
// MasterTrialScene: Post-Game Hand-Built 6-Room Gauntlet Dungeon (Step 11)
// - Combines ALL 4 Zelda Dungeon Items (Bow, Boomerang, Feather, Boots)
// - Hardest P4A@UCAS Quiz Pool (W8–W11) + Apex Eclipse Mirror Sovereign (32 HP)
// - Non-destructive campaign snapshot (same clean pattern as BossRushScene)
// - Supports Standard & ★ Hardcore (double damage both ways + wrong answer re-shields boss!)
// ============================================================
import { G, updateHud } from '../core/state.js';
import { setSaveSuspended } from '../core/save.js';
import { hardcoreModifiers } from '../core/combat.js';
import { CHAPTERS } from '../data/chapters.js';
import { T } from '../data/maps.js';
import { buildMasterTrialDungeon } from '../data/dungeons.js';
import {
  computeMasterTrialRank,
  loadMasterTrialBest,
  saveMasterTrialRecord,
} from '../core/masterTrial.js';
import { formatRushTime } from '../core/bossRush.js';
import { WorldScene } from './WorldScene.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { showBossIntro, hideBossIntro } from '../ui/BossIntro.js';
import { showHeroCallout, hideHeroCallout } from '../ui/HeroCallout.js';
import { setActorRimGlow, pulseCameraImpact } from '../display/phaser4Fx.js';
import { spawnGroundImpact, spawnShieldShatter } from '../display/softVfx.js';
import { assetUrl } from '../assets/urls.js';

export default class MasterTrialScene extends WorldScene {
  constructor() {
    super('MasterTrial');
    this.isLair = true;
    this.isMasterTrial = true;
    this.isBossRush = true; // Grants full 4-item kit inside the Trial cleanly!
  }

  init(data) {
    this.spawnKey = 'start';
    this.returnScene = data?.returnScene || null;
    this.returnSpawn = data?.returnSpawn || 'start';
    this.trialHardcore = data?.hardcore !== undefined ? !!data.hardcore : !!G.hardcore;
    this.suppressAreaBanner = true;
  }

  create() {
    this._campaignSnap = {
      current: G.current,
      hearts: G.hearts,
      maxHearts: G.maxHearts,
      hardcore: !!G.hardcore,
      coins: G.coins || 0,
      relics: new Set(G.relics || []),
      unlockedGear: new Set(G.unlockedGear || []),
      dungeonKeys: { ...(G.dungeonKeys || {}) },
      openedKeyDoors: new Set(G.openedKeyDoors || []),
      progress: JSON.parse(JSON.stringify(G.progress)),
    };
    setSaveSuspended(true);

    const mods = hardcoreModifiers(this.trialHardcore);
    G.hardcore = this.trialHardcore;
    G.maxHearts = this.trialHardcore ? mods.maxHeartsBase : Math.max(G.maxHearts || 6, 6);
    G.hearts = G.maxHearts;
    G.unlockedGear = new Set(['bow', 'boomerang', 'feather', 'boots']);
    G.dungeonKeys = { ...(G.dungeonKeys || {}), MasterTrial: 0 };
    G.openedKeyDoors = new Set([...(G.openedKeyDoors || [])].filter((id) => !id.includes('MasterTrial')));

    const finalChId = CHAPTERS.length;
    for (let i = 1; i < finalChId; i++) {
      if (G.progress[i]) G.progress[i].done = true;
    }
    if (G.progress[finalChId]) {
      G.progress[finalChId].bossShielded = true;
      G.progress[finalChId].bossDefeated = false;
      G.progress[finalChId].done = false;
    }

    this.trialDamage = 0;
    this.trialElapsedMs = 0;
    this.trialEnded = false;
    this._trialTimers = [];

    this.ch = {
      id: finalChId,
      week: 11,
      final: true,
      isMasterTrial: true,
      fieldKey: 'MasterTrial',
      lairKey: 'MasterTrial',
      title: '大师试炼殿',
      fieldName: '大师试炼殿',
      lairName: '大师试炼殿',
      bossName: '终焉日食镜主·大师形态',
      bossNameZh: '终焉日食镜主·大师形态',
      bossNameEn: 'Apex Eclipse Mirror Sovereign',
      shardsNeeded: 4,
      shardLabel: '大师星徽',
      theme: { layout: 'sanctum', lairAmbient: 0x0d0b22 },
    };
    this.mapDef = buildMasterTrialDungeon(T);

    super.create();

    if (this.boss?.active) {
      this.boss.maxHp = 32;
      this.boss.hp = 32;
      setActorRimGlow(this, this.boss, { active: true, color: 0xb48cff, outerStrength: 1.45, innerStrength: 0.28 });
    }

    this.rushHudEl = document.getElementById('bossrush-hud');
    this.rushModalEl = document.getElementById('bossrush-backdrop');
    this.shardWrapEl = document.getElementById('shard-count');
    this.objWrapEl = document.getElementById('objective');
    if (this.shardWrapEl) this.shardWrapEl.style.display = 'none';
    if (this.objWrapEl) this.objWrapEl.style.display = 'none';
    if (this.rushHudEl) this.rushHudEl.classList.add('show');
    this._renderTrialHud();

    bgm.setTrack('dungeon');
    bgm.setIntensity('normal');
    emitBossHp();
    showBossIntro({
      nameZh: '大师试炼殿',
      nameEn: 'Master Astronomer Trial',
      subZh: this.trialHardcore ? '★ 极限双倍伤害 · 全道具与高阶天文题库' : '全道具 6 室终极迷宫 · W8–W11 难题试炼',
      subEn: this.trialHardcore ? '★ HARDCORE 2× DMG · Full Kit & Apex Quiz' : 'Full-Kit 6-Room Gauntlet · W8–W11 Apex Trial',
    });
    showHeroCallout('determined', '取回东翼小钥匙，破开终焉日食镜主护盾！', 'Claim the East Wing key and shatter the Apex Sovereign!');

    this.events.once('shutdown', () => {
      this._unbindResultKeys?.();
      this._trialTimers.forEach((id) => clearTimeout(id));
      this._trialTimers = [];
      hideBossIntro();
      hideHeroCallout();
      bgm.setIntensity('normal');
      if (this.rushHudEl) this.rushHudEl.classList.remove('show');
      if (this.rushModalEl) this.rushModalEl.classList.remove('show');
      if (this.shardWrapEl) this.shardWrapEl.style.display = '';
      if (this.objWrapEl) this.objWrapEl.style.display = '';
      this._restoreCampaign();
    });
  }

  _restoreCampaign() {
    if (!this._campaignSnap) return;
    const snap = this._campaignSnap;
    this._campaignSnap = null;
    G.current = snap.current;
    G.hardcore = snap.hardcore;
    G.maxHearts = snap.maxHearts;
    G.hearts = Math.min(snap.hearts, snap.maxHearts);
    G.coins = snap.coins ?? 0;
    G.relics = snap.relics ? new Set(snap.relics) : new Set();
    G.unlockedGear = snap.unlockedGear ? new Set(snap.unlockedGear) : new Set();
    G.dungeonKeys = snap.dungeonKeys || {};
    G.openedKeyDoors = snap.openedKeyDoors ? new Set(snap.openedKeyDoors) : new Set();
    G.progress = snap.progress;
    setSaveSuspended(false);
    updateHud();
  }

  _renderTrialHud() {
    if (!this.rushHudEl) return;
    const hcPrefix = this.trialHardcore ? '★ ' : '';
    const keyTag = (G.dungeonKeys?.MasterTrial || 0) > 0 ? ' · 🗝️×1' : '';
    this.rushHudEl.textContent = t(
      `${hcPrefix}🏛️ 大师试炼殿${keyTag} · ⏱ ${formatRushTime(this.trialElapsedMs)}`,
      `${hcPrefix}🏛️ Master Trial${keyTag} · ⏱ ${formatRushTime(this.trialElapsedMs)}`,
    );
  }

  update(time, delta) {
    super.update(time, delta);
    if (!this.trialEnded && !this.settling && !this.pauseMenu?.isOpen && !this.quiz?.isOpen) {
      this.trialElapsedMs += Math.min(delta || 16, 100);
      this._renderTrialHud();
    }
  }

  breakBossShield() {
    const P = G.progress[this.ch.id];
    if (P) P.bossShielded = false;
    updateHud();
    if (!this.boss?.active) return;
    sfx.shieldBreak();
    bgm.setTrack('final_boss');
    this.boss.clearTint();
    setActorRimGlow(this, this.boss, { active: false });
    emitBossHp();
    spawnShieldShatter(this, this.boss.x, this.boss.y);
    this.cameras.main.flash(180, 175, 225, 255);
    this.cameras.main.shake(300, 0.006);
    pulseCameraImpact(this, { zoomBump: 0.018, bloomBump: 0.22, durationMs: 185 });
    this.floatText(this.boss.x, this.boss.y - 36, t('⚡ 大师护盾破碎！', '⚡ Apex Shield Shattered!'), '#ffe066');
  }

  onHardcoreQuizWrong() {
    const P = G.progress[this.ch.id];
    if (!P || !this.boss?.active || this.boss.dead) return;
    P.bossShielded = true;
    this.boss.hp = Math.min(this.boss.maxHp, this.boss.hp + 2);
    setActorRimGlow(this, this.boss, { active: true, color: 0xff6b84, outerStrength: 2.6 });
    emitBossHp();
    this.floatText(this.boss.x, this.boss.y - 160, t('⚠️ 答错反噬！Boss 护盾重组！', '⚠️ Wrong Answer — Boss Re-Shielded!'), '#ff7b8a');
  }

  onPlayerDamaged(amount) {
    this.trialDamage += amount;
  }

  onPlayerDeath() {
    if (this.trialEnded) return;
    this.trialEnded = true;
    this.settling = true;
    this._clearProjectiles();
    bgm.setIntensity('normal');
    this.scene.pause();
    this._showTrialResult({ cleared: false });
  }

  onBossDefeated() {
    if (this.trialEnded) return;
    this.trialEnded = true;
    this.settling = true;
    this._clearProjectiles();
    this.player.setVelocity(0, 0);
    spawnGroundImpact(this, this.player.x, this.player.y, { tint: 0xffd257, size: 560 });
    bgm.playVictoryFanfare('victory');
    this.scene.pause();
    const rank = computeMasterTrialRank(this.trialElapsedMs, this.trialDamage);
    const { record, isNewBest } = saveMasterTrialRecord({
      elapsedMs: this.trialElapsedMs,
      rank,
      hardcore: this.trialHardcore,
    });
    const timer = setTimeout(() => this._showTrialResult({ cleared: true, rank, record, isNewBest }), 900);
    this._trialTimers.push(timer);
  }

  _showTrialResult({ cleared, rank = null, record = null, isNewBest = false }) {
    const backdrop = this.rushModalEl;
    if (!backdrop) return;
    if (cleared) sfx.victoryClear?.();
    const titleEl = document.getElementById('br-title');
    const subEl = document.getElementById('br-sub');
    const statsEl = document.getElementById('br-stats');
    const copyBtn = document.getElementById('br-copy-code');
    const retryBtn = document.getElementById('br-retry');
    const exitBtn = document.getElementById('br-exit');
    if (copyBtn) copyBtn.style.display = 'none';
    const best = record || loadMasterTrialBest();
    const bestMs = this.trialHardcore ? best?.hardcoreBestMs : best?.bestMs;
    const bestRank = this.trialHardcore ? best?.hardcoreBestRank : best?.bestRank;

    if (titleEl) {
      const hcTag = this.trialHardcore ? t('★ 极限 ', '★ Hardcore ') : '';
      titleEl.textContent = cleared
        ? t(`🏛️ ${hcTag}大师试炼殿通关！`, `🏛️ ${hcTag}Master Trial Cleared!`)
        : t(`⚔️ ${hcTag}试炼未竟`, `⚔️ ${hcTag}Master Trial Failed`);
    }
    if (subEl) {
      subEl.textContent = cleared
        ? (isNewBest
          ? t('🎉 刷新大师试炼殿最快纪录！你已完全驾驭全套装备与高阶天文 Python。', '🎉 New Master Trial Personal Best! Full kit & Apex Astronomy Python mastered.')
          : t('终焉日食镜主已被彻底净化，欢迎冲击更高评级！', 'Apex Eclipse Mirror Sovereign vanquished — push for S+!'))
        : t('先在东翼用飞羽与飞马靴夺取小钥匙，再破解中央大师符文护盾！', 'Use Feather + Pegasus Boots in the East Wing for the key, then break the Master Rune!');
    }
    if (statsEl) {
      const rankBadge = (rank === 'S+' || rank === 'S')
        ? `<img class="rank-gold-token" src="${assetUrl('anim/sf_item_gold_token.webp')}" alt="" aria-hidden="true" />${rank}`
        : (rank || '—');
      const bestLine = bestMs != null
        ? `<div class="br-stat"><b>${formatRushTime(bestMs)} (${bestRank})</b><span>${t('最佳纪录', 'Best')}</span></div>`
        : '';
      statsEl.innerHTML =
        `<div class="br-stat"><b>${formatRushTime(this.trialElapsedMs)}</b><span>${t('试炼用时', 'Time')}</span></div>` +
        `<div class="br-stat"><b>${this.trialDamage}</b><span>${t('受伤', 'Hits')}</span></div>` +
        `<div class="br-stat"><b>${rankBadge}</b><span>${t('评级', 'Rank')}</span></div>` +
        bestLine;
    }

    const unbind = () => this._unbindResultKeys?.();
    if (retryBtn) {
      retryBtn.textContent = t('↻ 再次挑战大师试炼 (Enter)', '↻ Retry Master Trial (Enter)');
      retryBtn.onclick = () => {
        unbind();
        backdrop.classList.remove('show');
        this.scene.restart({ returnScene: this.returnScene, returnSpawn: this.returnSpawn, hardcore: this.trialHardcore });
      };
    }
    if (exitBtn) {
      exitBtn.textContent = this.returnScene ? t('返回冒险 (Esc)', 'Return (Esc)') : t('返回标题 (Esc)', 'Title (Esc)');
      exitBtn.onclick = () => {
        unbind();
        backdrop.classList.remove('show');
        if (this.returnScene) this.scene.start(this.returnScene, { spawn: this.returnSpawn });
        else location.reload();
      };
    }
    unbind();
    const openedAt = Date.now();
    this._keyHandler = (e) => {
      if (!backdrop.classList.contains('show') || Date.now() - openedAt < 250) return;
      if (e.key === 'Enter' || e.key === 'r' || e.key === 'R') {
        e.preventDefault(); e.stopImmediatePropagation(); retryBtn?.click();
      } else if (e.key === 'Escape') {
        e.preventDefault(); e.stopImmediatePropagation(); exitBtn?.click();
      }
    };
    window.addEventListener('keydown', this._keyHandler);
    backdrop.classList.add('show');
  }

  _unbindResultKeys() {
    if (this._keyHandler) {
      window.removeEventListener('keydown', this._keyHandler);
      this._keyHandler = null;
    }
  }
}
