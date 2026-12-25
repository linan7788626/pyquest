// ============================================================
// BossRushScene: 5-Stage Post-Game Boss Rush Gauntlet
// - Fight all 5 Boss archetypes back-to-back with unshielded combat
// - Distinct arena mood lighting & ambient particles per stage
// - Supports Standard (6❤, +2❤ heal) and ★ Hardcore (4❤, +22% speed, +1❤ heal)
// - Snapshots & restores full campaign state (incl. G.hardcore) so save v2 is NEVER touched
// ============================================================
import Phaser from 'phaser';
import { eachGroupMember } from '../core/groupIter.js';
import { G, updateHud, healHearts } from '../core/state.js';
import { setSaveSuspended } from '../core/save.js';
import { hardcoreModifiers } from '../core/combat.js';
import {
  BOSS_RUSH_STAGES,
  getBossRushStageTheme,
  formatRushTime,
  computeBossRushRank,
  loadBossRushBest,
  saveBossRushRecord,
  buildBossRushCheckInLine,
} from '../core/bossRush.js';
import { loadStudentProfile } from '../core/certificate.js';
import { getLang } from '../core/i18n.js';
export { getBossRushStageTheme };
import { CHAPTERS } from '../data/chapters.js';
import { T } from '../data/maps.js';
import { WorldScene } from './WorldScene.js';
import { BossSlime } from '../entities/BossSlime.js';
import { BossSnake } from '../entities/BossSnake.js';
import { BossCaster } from '../entities/BossCaster.js';
import { BossTitan } from '../entities/BossTitan.js';
import { BossMirror } from '../entities/BossMirror.js';
import { BossMossGuardian } from '../entities/BossMossGuardian.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { showBossIntro, hideBossIntro } from '../ui/BossIntro.js';
import { showHeroCallout, hideHeroCallout } from '../ui/HeroCallout.js';
import { assetUrl } from '../assets/urls.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { spawnGroundImpact, spawnHitSparks, spawnPickupFlipbook } from '../display/softVfx.js';
import { spawnWorldEmeraldPotionDrop, spawnWorldCoinDrop } from './worldInteractions.js';
import { staggerSpriteAnim } from './worldProps.js';

const BOSS_CTOR = {
  slime: BossSlime,
  crimson_knight: BossSlime,
  snake: BossSnake,
  moss_guardian: BossMossGuardian,
  caster: BossCaster,
  titan: BossTitan,
  dragon: BossTitan,
  mirror: BossMirror,
};

const pc = (n) => n * 128 + 64;

function buildBossRushArena(stage) {
  const w = 24;
  const h = 18;
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => T.DFLOOR));
  for (let x = 0; x < w; x++) { grid[0][x] = T.DWALL; grid[h - 1][x] = T.DWALL; }
  for (let y = 0; y < h; y++) { grid[y][0] = T.DWALL; grid[y][w - 1] = T.DWALL; }

  const torches = [
    [3, 2], [w - 4, 2], [3, h - 3], [w - 4, h - 3], [Math.floor(w / 2), 2],
  ].map(([tx, ty]) => ({ type: 'torch', x: pc(tx), y: pc(ty) + 32 }));

  return {
    key: 'BossRush',
    name: '星辰斗技场',
    w,
    h,
    grid,
    colliding: [T.DWALL, T.VOID],
    ambient: 0x201736,
    spawns: { start: { x: pc(12), y: pc(13.5) } },
    props: [
      ...torches,
      { type: 'lantern', x: pc(5), y: pc(4) },
      { type: 'lantern', x: pc(w - 6), y: pc(4) },
      { type: 'lantern', x: pc(5), y: pc(h - 4) },
      { type: 'lantern', x: pc(w - 6), y: pc(h - 4) },
      // Pass 22 (M42): Stage-evolving banners, supply crates & progressive corner braziers
      { type: 'pennant', x: pc(4), y: pc(2.35), flipX: false },
      { type: 'pennant', x: pc(w - 5), y: pc(2.35), flipX: true },
      { type: 'pennant', x: pc(2), y: pc(8.5), flipX: false },
      { type: 'pennant', x: pc(w - 3), y: pc(8.5), flipX: true },
      { type: 'supply_crates', x: pc(2.4), y: pc(3.1) },
      { type: 'supply_crates', x: pc(w - 3.4), y: pc(3.1) },
      { type: 'armor_stand', variant: 'white', x: pc(7.5), y: pc(2.5) },
      { type: 'armor_stand', variant: 'dark', x: pc(w - 8.5), y: pc(2.5) },
      { type: 'coin_pile', variant: 'jackpot', x: pc(9.2), y: pc(2.4) },
      { type: 'coin_pile', variant: 'stack', x: pc(w - 10.2), y: pc(2.4) },
      { type: 'brazier', id: 'rush_br_nw', x: pc(4), y: pc(4.5) },
      { type: 'brazier', id: 'rush_br_ne', x: pc(w - 5), y: pc(4.5) },
      { type: 'brazier', id: 'rush_br_sw', x: pc(4), y: pc(h - 4.5) },
      { type: 'brazier', id: 'rush_br_se', x: pc(w - 5), y: pc(h - 4.5) },
      { type: 'pillar', x: pc(6), y: pc(9) },
      { type: 'pillar', x: pc(w - 7), y: pc(9) },
      { type: 'crystal_switch', x: pc(5), y: pc(13) },
      { type: 'crystal_switch', x: pc(w - 6), y: pc(13) },
      { type: 'arena_portal', x: pc(12), y: pc(h - 1.65), decorative: true },
    ],
    slimes: [],
    boss: { type: stage.type, x: pc(12), y: pc(5.2) },
    portals: [],
  };
}

export default class BossRushScene extends WorldScene {
  constructor() {
    super('BossRush');
    this.isBossRush = true;
    this.isLair = true;
  }

  init(data) {
    this.spawnKey = 'start';
    this.returnScene = data?.returnScene || null;
    this.returnSpawn = data?.returnSpawn || 'start';
    // Explicitly preserve Hardcore choice across Retry restarts
    this.rushHardcore = data?.hardcore !== undefined ? !!data.hardcore : !!G.hardcore;
    this.suppressAreaBanner = true;
  }

  create() {
    // Snapshot campaign state (including G.hardcore) & suspend saves so Boss Rush is 100% non-destructive
    this._campaignSnap = {
      current: G.current,
      hearts: G.hearts,
      maxHearts: G.maxHearts,
      hardcore: !!G.hardcore,
      coins: G.coins || 0,
      relics: new Set(G.relics || []),
      progress: JSON.parse(JSON.stringify(G.progress)),
    };
    setSaveSuspended(true);

    const mods = hardcoreModifiers(this.rushHardcore);
    G.hardcore = this.rushHardcore;
    G.maxHearts = this.rushHardcore ? mods.maxHeartsBase : Math.max(G.maxHearts || 6, 6);
    G.hearts = G.maxHearts;
    const finalChId = CHAPTERS.length;
    if (G.progress[4]) G.progress[4].done = true;
    if (G.progress[finalChId]) {
      G.progress[finalChId].bossShielded = false;
      G.progress[finalChId].bossDefeated = false;
      G.progress[finalChId].done = false;
    }

    this.stageIdx = 0;
    this.rushDamage = 0;
    this.rushElapsedMs = 0;
    this.rushEnded = false;
    this._stageTimers = [];

    const s0 = BOSS_RUSH_STAGES[0];
    this.ch = {
      id: finalChId,
      week: 11,
      isBossRush: true,
      fieldKey: 'BossRush',
      lairKey: 'BossRush',
      title: 'BOSS 车轮战',
      fieldName: '星辰斗技场',
      lairName: '星辰斗技场',
      bossName: s0.nameZh,
      bossNameZh: s0.nameZh,
      bossNameEn: s0.nameEn,
      shardsNeeded: 3,
      shardLabel: '星徽',
      theme: { layout: 'sanctum', lairAmbient: 0x201736 },
    };
    this.mapDef = buildBossRushArena(s0);

    super.create();

    // Subtle per-stage atmospheric lighting wash (NORMAL blend for consistent WebGL & Canvas rendering)
    const worldW = this.def.w * 128;
    const worldH = this.def.h * 128;
    this.moodOverlay = this.add.rectangle(worldW / 2, worldH / 2, worldW, worldH, s0.moodTint, 0.11)
      .setDepth(-5);
    this._rushCacheSprites = [];
    this._syncArenaStageProps(s0.stage);

    this.rushHudEl = document.getElementById('bossrush-hud');
    this.rushModalEl = document.getElementById('bossrush-backdrop');
    this.shardWrapEl = document.getElementById('shard-count');
    this.objWrapEl = document.getElementById('objective');
    if (this.shardWrapEl) this.shardWrapEl.style.display = 'none';
    if (this.objWrapEl) this.objWrapEl.style.display = 'none';
    if (this.rushHudEl) this.rushHudEl.classList.add('show');
    this._renderRushHud();

    bgm.setTrack('boss');
    bgm.setIntensity('normal');
    emitBossHp();
    showBossIntro({
      nameZh: s0.nameZh,
      nameEn: s0.nameEn,
      subZh: this.rushHardcore ? `★ 极限 · ${s0.epithetZh}` : s0.epithetZh,
      subEn: this.rushHardcore ? `★ HARDCORE · ${s0.epithetEn}` : s0.epithetEn,
    });
    showHeroCallout('determined', '7 连试炼开始，全力迎战！', '7-Stage Gauntlet — strike true!');

    this.events.once('shutdown', () => {
      this._unbindRushResultKeys?.();
      this._stageTimers.forEach((id) => clearTimeout(id));
      this._stageTimers = [];
      (this._rushCacheSprites || []).forEach((o) => o?.active && o.destroy());
      this._rushCacheSprites = [];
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

  /** Override ambient particles to reflect each Boss Rush stage's distinct mood tint */
  spawnAmbient() {
    const view = this.cameras?.main?.worldView;
    const stage = BOSS_RUSH_STAGES[this.stageIdx] || BOSS_RUSH_STAGES[0];
    const tex = this.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks'
      : (this.textures?.exists('particle') ? 'particle' : null);
    if (!view || !tex) return;
    const p = this.add.image(
      view.x + Phaser.Math.Between(80, Math.max(120, view.width - 80)),
      view.y + Phaser.Math.Between(80, Math.max(120, view.height - 80)),
      tex,
    ).setTint(stage.particleTint).setAlpha(0.76).setDepth(fixedFxDepth(this, 1200));
    if (tex === 'particle') p.setScale(7.4);
    else p.setDisplaySize(28, 28).setAngle(Phaser.Math.Between(-35, 35));
    this.tweens.add({
      targets: p,
      y: p.y - Phaser.Math.Between(110, 210),
      x: p.x + Phaser.Math.Between(-45, 45),
      angle: p.angle + 55,
      alpha: 0,
      duration: 1600,
      onComplete: () => p.destroy(),
    });
  }

  _applyStageMood(stage) {
    const theme = getBossRushStageTheme(stage?.stage || 1);
    if (this.cameras?.main && theme?.ambient) {
      this.cameras.main.setBackgroundColor?.(theme.ambient);
    }
    if (!this.moodOverlay?.active) return;
    this.moodOverlay.setFillStyle(theme?.floorTint ?? stage.moodTint, 0.04);
    this.tweens.add({
      targets: this.moodOverlay,
      fillAlpha: 0.14,
      duration: 600,
      ease: 'Sine.easeOut',
    });
  }

  _syncArenaStageProps(stageNumber) {
    const theme = getBossRushStageTheme(stageNumber);
    const braziers = this.braziers || [];
    const targetLit = Math.min(braziers.length, theme.brazierLitCount);
    for (let i = 0; i < targetLit; i++) {
      const br = braziers[i];
      if (!br || br.lit) continue;
      br.lit = true;
      br.litAt = this.time?.now || 0;
      if (this.textures?.exists('sf_brazier_lit_4f') && this.anims?.exists('sf_brazier_lit')) {
        const fl = this.add.sprite(br.x, br.y + 18, 'sf_brazier_lit_4f')
          .setOrigin(0.5, 0.90)
          .setDisplaySize(118, 148)
          .setDepth(br.y + 3);
        fl.play('sf_brazier_lit');
        staggerSpriteAnim(fl, br.x, br.y);
        br.litSprite = fl;
        if (br.sprite?.active) br.sprite.setVisible(false);
      }
      this.pointLightRig?.addLight({
        id: `rush_brazier:${br.id}`,
        x: br.x,
        y: br.y - 36,
        preset: 'torch',
        color: theme.floorTint,
        radius: 265,
        intensity: 0.28,
      });
      spawnHitSparks(this, br.x, br.y - 42, { tint: theme.floorTint, size: 180, duration: 360 });
    }
  }

  _spawnIntermissionSupplyCache(nextStage) {
    const theme = getBossRushStageTheme(nextStage?.stage || 1);
    if (!theme.spawnsSupplyCache) return;
    const cx = pc(12);
    const cy = pc(10.2);
    const tex = this.textures?.exists('sf_chest_red') ? 'sf_chest_red' : 'sf_chest_closed';
    if (this.textures?.exists(tex)) {
      const cache = this.add.image(cx, cy, tex)
        .setOrigin(0.5, 0.88)
        .setDisplaySize(136, 122)
        .setDepth(cy + 4);
      this._rushCacheSprites.push(cache);
      spawnPickupFlipbook(this, cx, cy - 32, { tint: 0xffe066, size: 220 });
      this.tweens?.add({
        targets: cache,
        scaleX: cache.scaleX * 1.12,
        scaleY: cache.scaleY * 0.92,
        duration: 190,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          if (!this.sys?.isActive() || !cache.active) return;
          spawnHitSparks(this, cx, cy - 34, { tint: 0xffd257, size: 240, duration: 420 });
          this.tweens?.add({
            targets: cache,
            alpha: 0,
            y: cy - 28,
            duration: 420,
            onComplete: () => cache.active && cache.destroy(),
          });
        },
      });
    }
    spawnWorldEmeraldPotionDrop(this, cx - 52, cy + 16);
    spawnWorldCoinDrop(this, cx + 52, cy + 16, nextStage?.stage >= 4 ? 8 : 2);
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
    G.progress = snap.progress;
    setSaveSuspended(false);
    updateHud();
  }

  _renderRushHud() {
    if (!this.rushHudEl) return;
    const stage = BOSS_RUSH_STAGES[this.stageIdx] || BOSS_RUSH_STAGES[0];
    const hcPrefix = this.rushHardcore ? '★ ' : '';
    this.rushHudEl.textContent = t(
      `${hcPrefix}⚔️ 第 ${stage.stage} / ${BOSS_RUSH_STAGES.length} 关 · ⏱ ${formatRushTime(this.rushElapsedMs)}`,
      `${hcPrefix}⚔️ Stage ${stage.stage} / ${BOSS_RUSH_STAGES.length} · ⏱ ${formatRushTime(this.rushElapsedMs)}`,
    );
  }

  update(time, delta) {
    super.update(time, delta);
    if (!this.rushEnded && !this.settling && !this.pauseMenu?.isOpen) {
      this.rushElapsedMs += Math.min(delta || 16, 100);
      this._renderRushHud();
    }
  }

  onPlayerDamaged(amount) {
    this.rushDamage += amount;
  }

  onPlayerDeath() {
    if (this.rushEnded) return;
    this.rushEnded = true;
    this.settling = true;
    this._clearProjectiles();
    bgm.setIntensity('normal');
    this.scene.pause();
    this._showRushResult({ cleared: false });
  }

  onBossDefeated() {
    if (this.rushEnded) return;
    this._clearProjectiles();
    bgm.setIntensity('normal');
    // Clear leftover minions between gauntlet rounds
    eachGroupMember(this.slimeGroup, (s) => {
      if (s && s.active && !s.isBoss && !s.dead) {
        s.dead = true;
        if (s.shadow) s.shadow.destroy();
        if (s.hpBar) s.hpBar.destroy();
        s.destroy();
      }
    });

    if (this.stageIdx + 1 < BOSS_RUSH_STAGES.length) {
      this.stageIdx += 1;
      const next = BOSS_RUSH_STAGES[this.stageIdx];
      const healAmt = hardcoreModifiers(this.rushHardcore).rushStageHeal;
      healHearts(healAmt);
      sfx.heal();
      spawnGroundImpact(this, this.player.x, this.player.y, { tint: next.moodTint, size: 340 });
      this.floatText(
        this.player.x,
        this.player.y - 180,
        t(`✨ 突破！回复 +${healAmt} ❤ · 下一战：${next.nameZh}`, `✨ Cleared! +${healAmt} ❤ · Next: ${next.nameEn}`),
        '#ffe066',
      );
      this._spawnIntermissionSupplyCache(next);
      this._renderRushHud();
      const timer = setTimeout(() => {
        if (!this.sys?.isActive() || this.rushEnded) return;
        this._spawnStageBoss(next);
      }, 1350);
      this._stageTimers.push(timer);
      return;
    }

    // All 5 stages cleared!
    this.rushEnded = true;
    this.settling = true;
    this.player.setVelocity(0, 0);
    spawnGroundImpact(this, this.player.x, this.player.y, { tint: 0xffd257, size: 540 });
    bgm.playVictoryFanfare('victory');
    this.scene.pause();
    const rank = computeBossRushRank(this.rushElapsedMs, this.rushDamage);
    const { record, isNewBest } = saveBossRushRecord({
      elapsedMs: this.rushElapsedMs,
      rank,
      hardcore: this.rushHardcore,
    });
    const timer = setTimeout(() => this._showRushResult({ cleared: true, rank, record, isNewBest }), 900);
    this._stageTimers.push(timer);
  }

  _spawnStageBoss(stage) {
    this.ch.bossName = stage.nameZh;
    this.ch.bossNameZh = stage.nameZh;
    this.ch.bossNameEn = stage.nameEn;
    this._applyStageMood(stage);
    this._syncArenaStageProps(stage.stage);
    bgm.setTrack(this.stageIdx === BOSS_RUSH_STAGES.length - 1 ? 'final_boss' : 'boss');
    bgm.setIntensity('normal');
    const BossCtor = BOSS_CTOR[stage.type] || BossSlime;
    if (this.def?.boss) this.def.boss.type = stage.type;
    const bx = pc(12);
    const by = pc(5.2);
    this.boss = new BossCtor(this, bx, by, { variant: stage.type });
    this.slimeGroup.add(this.boss);
    this.physics.add.collider(this.player, this.boss);
    spawnHitSparks(this, bx, by - 40, { tint: stage.particleTint, size: 320, duration: 500 });
    sfx.shieldBreak();
    emitBossHp();
    showBossIntro({
      nameZh: stage.nameZh,
      nameEn: stage.nameEn,
      subZh: this.rushHardcore ? `★ 极限 · ${stage.epithetZh}` : stage.epithetZh,
      subEn: this.rushHardcore ? `★ HARDCORE · ${stage.epithetEn}` : stage.epithetEn,
    });
  }

  _showRushResult({ cleared, rank = null, record = null, isNewBest = false }) {
    const backdrop = this.rushModalEl;
    if (!backdrop) return;
    if (cleared) sfx.victoryClear?.();
    const titleEl = document.getElementById('br-title');
    const subEl = document.getElementById('br-sub');
    const statsEl = document.getElementById('br-stats');
    const copyBtn = document.getElementById('br-copy-code');
    const retryBtn = document.getElementById('br-retry');
    const exitBtn = document.getElementById('br-exit');
    if (copyBtn) {
      if (cleared) {
        const prof = loadStudentProfile();
        const entry = buildBossRushCheckInLine({
          studentName: prof.name,
          studentId: prof.id,
          elapsedMs: this.rushElapsedMs,
          hits: this.rushDamage,
          rank,
          hardcore: this.rushHardcore,
          lang: getLang(),
        });
        copyBtn.style.display = '';
        copyBtn.textContent = t(`📋 复制榜单核验码 (${entry.checkCode})`, `📋 Copy Leaderboard Code (${entry.checkCode})`);
        copyBtn.onclick = async () => {
          try { await navigator.clipboard.writeText(entry.line); } catch { /* noop */ }
          copyBtn.textContent = t(`✓ 已复制核验行 (${entry.checkCode})`, `✓ Copied (${entry.checkCode})`);
          sfx.pickup?.();
        };
      } else {
        copyBtn.style.display = 'none';
      }
    }
    const best = record || loadBossRushBest();
    const bestMs = this.rushHardcore ? best?.hardcoreBestMs : best?.bestMs;
    const bestRank = this.rushHardcore ? best?.hardcoreBestRank : best?.bestRank;

    if (titleEl) {
      const hcTagZh = this.rushHardcore ? '★ 极限 ' : '';
      const hcTagEn = this.rushHardcore ? '★ Hardcore ' : '';
      const totalStages = BOSS_RUSH_STAGES.length;
      titleEl.textContent = cleared
        ? t(`🏆 ${hcTagZh}${totalStages} 连 BOSS 车轮战制霸！`, `🏆 ${hcTagEn}${totalStages}-Stage Boss Rush Cleared!`)
        : t(`⚔️ ${hcTagZh}止步第 ${this.stageIdx + 1} / ${totalStages} 关`, `⚔️ ${hcTagEn}Defeated on Stage ${this.stageIdx + 1} / ${totalStages}`);
    }
    if (subEl) {
      subEl.textContent = cleared
        ? (isNewBest
          ? t('🎉 刷新个人最快纪录！你的星辰操作已臻化境。', '🎉 New Personal Best! Stellar mastery across all 6 bosses.')
          : t('六位星辰首领尽数败北，挑战更快的 S+ 速通吧！', 'All six bosses vanquished — push for an even faster S+ run!'))
        : t('善用三连终结斩、Shift 冲刺无敌帧、Q 技能爆发与双晶共鸣再战！', 'Use 3-hit finishers, Shift dash i-frames, Q skills, and Dual Crystal Resonance!');
    }
    if (statsEl) {
      const rankBadge = (rank === 'S+' || rank === 'S')
        ? `<img class="rank-gold-token" src="${assetUrl('anim/sf_item_gold_token.webp')}" alt="" aria-hidden="true" />${rank}`
        : rank;
      const rankChip = rank
        ? `<div class="br-stat"><b>${rankBadge}</b><span>${t('速通评级', 'Rank')}</span></div>`
        : `<div class="br-stat"><b>${this.stageIdx + 1}/${BOSS_RUSH_STAGES.length}</b><span>${t('到达关卡', 'Stage')}</span></div>`;
      const bestLine = bestMs != null
        ? `<div class="br-stat"><b>${formatRushTime(bestMs)} (${bestRank})</b><span>${this.rushHardcore ? t('极限最佳', 'Hardcore Best') : t('最佳纪录', 'Personal Best')}</span></div>`
        : '';
      statsEl.innerHTML =
        `<div class="br-stat"><b>${formatRushTime(this.rushElapsedMs)}</b><span>${t('本次用时', 'Run Time')}</span></div>` +
        `<div class="br-stat"><b>${this.rushDamage}</b><span>${t('受伤次数', 'Hits Taken')}</span></div>` +
        rankChip +
        bestLine;
    }
    const unbindKeys = () => this._unbindRushResultKeys?.();
    if (retryBtn) {
      retryBtn.textContent = t('↻ 再次挑战 (Enter / R)', '↻ Retry Gauntlet (Enter / R)');
      retryBtn.onclick = () => {
        unbindKeys();
        backdrop.classList.remove('show');
        this.scene.restart({
          returnScene: this.returnScene,
          returnSpawn: this.returnSpawn,
          hardcore: this.rushHardcore,
        });
      };
    }
    if (exitBtn) {
      exitBtn.textContent = this.returnScene
        ? t('返回冒险 (Esc)', 'Return to Adventure (Esc)')
        : t('返回标题 (Esc)', 'Return to Title (Esc)');
      exitBtn.onclick = () => {
        unbindKeys();
        backdrop.classList.remove('show');
        if (this.returnScene) {
          const target = this.returnScene;
          const sp = this.returnSpawn;
          this.scene.start(target, { spawn: sp });
        } else {
          location.reload();
        }
      };
    }
    unbindKeys();
    const openedAt = Date.now();
    this._rushKeyHandler = (e) => {
      if (!backdrop.classList.contains('show')) return;
      if (Date.now() - openedAt < 250) return;
      if (e.key === 'Enter' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        e.stopImmediatePropagation();
        retryBtn?.click();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        exitBtn?.click();
      }
    };
    window.addEventListener('keydown', this._rushKeyHandler);
    backdrop.classList.add('show');
  }

  _unbindRushResultKeys() {
    if (this._rushKeyHandler) {
      window.removeEventListener('keydown', this._rushKeyHandler);
      this._rushKeyHandler = null;
    }
  }
}
