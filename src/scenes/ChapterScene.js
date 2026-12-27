// ============================================================
// 通用章节场景：数据驱动的野外（Field）与巢穴（Lair）
// - FieldScene：碎片符文 + 引导 NPC + 巢穴封印门（集齐碎片解锁）
// - LairScene：BOSS 符文破盾 + BOSS 战 + 通关结算（进入下一章）
// 由 main.js 按 chapters.js 注册表批量生成（7 章 × 2 场景）
// ============================================================
import { G, updateHud, cp, addCoins } from '../core/state.js';
import { hardcoreModifiers } from '../core/combat.js';
import { grantGrowthReward, syncUnlockedJobs, computeGrowthModifiers, addBoostPoints } from '../core/growth.js';
import { BOSS_STAGGER_BASE_MS, BOSS_STAGGER_HITSTOP_MS } from '../core/bossGrammar.js';
import { finalizeChapterRank } from '../core/mastery.js';
import { unlockBounty } from '../core/bounties.js';
import { npcLinesFor } from '../core/phase.js';
import { CHAPTERS, getChapter } from '../data/chapters.js';
import { WorldScene } from './WorldScene.js';
import { attachNovaBridge } from './novaBridge.js';
import { attachInstrument } from './instrument.js';
import { showVictory, hideVictory } from '../ui/modal.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { L, t, getLang, localizeDoorLabel, localizeLockLines } from '../core/i18n.js';
import { buildScholarChoices } from '../core/dialogueChoices.js';
import { attachPortalVortex, spawnGroundImpact, spawnShieldShatter } from '../display/softVfx.js';
import { setActorRimGlow, pulseCameraImpact, focusCameraMoment } from '../display/phaser4Fx.js';
import { emitBossHp } from '../ui/BossBar.js';
import { BOSS_EPITHETS, showBossIntro, showCinemaBarsOnly, hideBossIntro } from '../ui/BossIntro.js';
import { showHeroCallout, hideHeroCallout } from '../ui/HeroCallout.js';

export class FieldScene extends WorldScene {
  constructor(key, ch) { super(key); this.ch = ch; }

  init(data) {
    this.titlePreview = !!data?.titlePreview;
    this.spawnKey = data && data.spawn ? data.spawn : (this.ch.id === 1 ? 'start' : 'fromPrev');
    this.spawnPointOverride = (data && Number.isFinite(data.spawnX) && Number.isFinite(data.spawnY))
      ? { x: data.spawnX, y: data.spawnY }
      : null;
    this.spawnFacing = data?.facing || null;
  }

  create() {
    this.mapDef = this.ch.buildField(this.ch);
    super.create();
    this.novaBridge = null;
    if (this.titlePreview) return;
    if (this.ch.id === 1) {
      this.novaBridge = attachNovaBridge(this);
      const stars = CHAPTERS.filter(ch => cp(ch.id).done);
      for (const star of stars) {
        const dx = star.id - 4;
        const light = this.add.text(1600 + dx * 83, 210 + dx * dx * 12, '✦', {
          fontSize: '52px', color: '#fff3ac', stroke: '#965326', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(3600);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          this.tweens.add({ targets: light, alpha: 0.55, duration: 1200 + star.id * 115, yoyo: true, repeat: -1 });
        }
      }
      if (this.spawnKey === 'start' && !cp(1).shards && !cp(1).bridgeBuilt) {
        showHeroCallout('determined', '昨夜星光消失了。向左走，到池边按 E 找回星镜。', 'A star vanished last night. Walk left to the pond and press E to recover the lens.');
      }
    }
    syncUnlockedJobs(G);
    if (computeGrowthModifiers(G).minRoomBp > (G.growth?.bp || 0)) addBoostPoints(G, 1);
    bgm.setTrack(this.ch.id === 1 ? 'village' : 'field');
  }

  /** 引导 NPC（长老/石碑）：跨章问候优先，台词按章内阶段查表（core/phase.js）；第 2–7 章附可选 Python 天文锦囊 */
  talkToElder() {
    const choices = this.ch.id >= 2 ? buildScholarChoices(this.ch.id, getLang()) : null;
    const mood = cp(this.ch.id).done ? 'happy' : undefined;
    if (this.ch.id === 1 && mood) {
      const restored = CHAPTERS.filter(ch => cp(ch.id).done);
      const latest = L(restored.at(-1));
      this.dialogue.say({ name: L(this.ch).npcName, mood, lines: [
        t(`北门上亮起了 ${restored.length} 颗星。你从${latest.lairName}带回的光，连池水都映得出来。`, `${restored.length} stars shine above the gate. Even the pond reflects the light you brought back from ${latest.lairName}.`),
        ...npcLinesFor(L(this.ch), G),
      ] });
      return;
    }
    this.dialogue.say({ name: L(this.ch).npcName, lines: npcLinesFor(L(this.ch), G), choices, mood });
  }

  tryInteract() {
    if (!this.novaBridge?.interact()) super.tryInteract();
  }

  update(time, delta) {
    super.update(time, delta);
    if (!this.transitioning && !this.player?.dying) this.novaBridge?.update();
  }

  /** 封印之门被按 E 检查：集齐碎片则当场解锁 */
  onDoorLocked(it) {
    const P = cp(this.ch.id);
    if (it.prop.unlockOnShards && P.shards >= P.shardsNeeded) {
      P.gateOpen = true;
      updateHud();
      sfx.openGate();
      it.locked = false;
      it.sprite.clearTint();
      const gateLayout = it.sprite?.getData?.('frontalGateLayout') || null;
      if (it.sealSprite?.active) {
        const seal = it.sealSprite;
        it.sealSprite = null;
        this.tweens?.add({
          targets: seal,
          alpha: 0,
          ...(gateLayout
            ? { y: seal.y - 32 }
            : { scaleX: seal.scaleX * 1.15, scaleY: seal.scaleY * 1.15 }),
          duration: 360,
          ease: 'Cubic.easeOut',
          onComplete: () => seal.destroy(),
        });
      }
      if (it.body) it.body.body.enable = false;
      if (gateLayout) {
        attachPortalVortex(this, gateLayout.x, gateLayout.y - Math.round(gateLayout.size * 0.24) + 82, gateLayout.baseDepth + 0.4);
      } else {
        attachPortalVortex(this, it.x, it.y, it.y - 1);
      }
      this.pointLightRig?.addLight({ id: `doorlink:${it.x}:${it.y}`, x: it.x, y: it.y - 12, preset: 'portal' });
      spawnGroundImpact(this, it.x, it.y + 24, { tint: 0x52f0e8, size: 320 });
      this.shakeCamera('medium', 240, 0.004);
      focusCameraMoment(this, it.x, it.y, { weight: 0.30, durationMs: 760, zoomBump: 0.015, bloomBump: 0.14 });
      this.floatText(it.x, it.y + 180, t('封印瓦解了！', 'The seal breaks!'), '#3ddad7');
    } else {
      this.dialogue.say({
        name: localizeDoorLabel(it.prop, this.ch) || t('封印之门', 'Sealed Gate'),
        lines: localizeLockLines(it.prop, this.ch) || it.prop.lockLines,
      });
    }
  }
}

export class LairScene extends WorldScene {
  constructor(key, ch) { super(key); this.ch = ch; this.isLair = true; }

  init(data) {
    this.spawnKey = data && data.spawn ? data.spawn : 'fromField';
  }

  create() {
    const def = this.ch.buildLair(this.ch);
    const lensPath = this.ch.id === 1 && cp(1).lensFound;
    if (lensPath) {
      // Copy the neighbouring floor, keeping the ordinary central route open.
      for (const row of [9, 14]) {
        for (const x of [5, 6]) def.grid[row][x] = def.grid[row][13];
      }
    }
    // BOSS 已被封印则不再生成
    const liveBoss = !cp(this.ch.id).done;
    if (!liveBoss) def.boss = null;
    this.suppressAreaBanner = liveBoss;
    this.mapDef = def;
    super.create();
    if (lensPath) {
      for (const row of [9, 14]) {
        attachPortalVortex(this, 6 * 128, (row + 0.5) * 128, row * 128);
      }
      showHeroCallout('determined', '星镜照亮了西侧密道。沿星光向北，寻找破盾符文。', 'The lens reveals a west passage. Follow the stars north to the shield rune.');
    }
    syncUnlockedJobs(G);
    if (computeGrowthModifiers(G).minRoomBp > (G.growth?.bp || 0)) addBoostPoints(G, 1);
    const P = cp(this.ch.id);
    if (this.boss?.active && P.bossShielded) {
      setActorRimGlow(this, this.boss, { active: true, color: 0x7fb4ff, outerStrength: 2.0, innerStrength: 0.45 });
    }
    const bossTrack = this.ch.final ? 'final_boss' : 'boss';
    const calmTrack = this.ch.id === 1 ? 'village' : 'field';
    bgm.setTrack(P.done ? calmTrack : P.bossShielded ? 'dungeon' : bossTrack);
    this._bossIntroShown = false;
    this._liveBoss = liveBoss;
    this.instrument = attachInstrument(this);
    if (liveBoss && !def.multiRoom) {
      this._triggerCinemaBossIntro();
    }
    this.events.once('shutdown', () => {
      if (this.time) this.time.timeScale = 1;
      if (this.tweens) this.tweens.timeScale = 1;
      hideBossIntro();
      hideHeroCallout();
      bgm.setIntensity('normal');
    });
  }

  tryInteract() {
    if (!this.instrument?.interact()) super.tryInteract();
  }

  /** AAA Track 1: Widescreen cinema letterbox Boss Intro with throne focus sweep & roar */
  _triggerCinemaBossIntro() {
    if (this._bossIntroShown) return;
    this._bossIntroShown = true;
    if (this.boss?.active) {
      sfx.bossRoar?.();
      spawnGroundImpact(this, this.boss.x, this.boss.y, { tint: 0xffd257, size: 380 });
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        focusCameraMoment(this, this.boss.x, this.boss.y, { weight: 0.56, durationMs: 1450, zoomBump: 0.042, bloomBump: 0.16 });
      }
    }
    const loc = L(this.ch);
    const ep = BOSS_EPITHETS[this.ch.id] || { zh: this.ch.title, en: loc.title };
    showBossIntro({
      nameZh: this.ch.bossName,
      nameEn: loc.bossName || this.ch.bossName,
      subZh: ep.zh,
      subEn: ep.en,
      durationMs: 1900,
    });
  }

  update(time, delta) {
    super.update(time, delta);
    if (this._liveBoss && !this._bossIntroShown && this.def?.multiRoom && this._advCam?.roomId === 'boss') {
      this._triggerCinemaBossIntro();
    }
  }

  triggerBossPhase2Shield(boss) {
    const P = cp(this.ch.id);
    P.bossShielded = true;
    updateHud();
    if (boss?.active) {
      boss.setTint(0xffa04d);
      setActorRimGlow(this, boss, { active: true, color: 0xffa04d, outerStrength: 2.6, innerStrength: 0.5 });
    }
    // Re-awaken the Boss Rune for the Phase-2 Python / Live Code break!
    const bossRune = (this.interactables || []).find((it) => it.kind === 'rune' && it.bossRune);
    if (bossRune) {
      bossRune.alive = true;
      if (bossRune.qid) G.answered.delete(bossRune.qid);
      if (bossRune.sprite?.active) bossRune.sprite.clearTint();
      if (bossRune.glow?.active) bossRune.glow.setVisible(true).setTint(0xffa04d);
    }
    emitBossHp();
    this.floatText(boss?.x ?? this.player.x, (boss?.y ?? this.player.y) - 185, t('🔥 二阶段水晶重盾！解读符文或实操破防！', '🔥 Phase 2 Crystal Shield! Solve Rune or Live Code to stagger!'), '#ffa04d');
    showHeroCallout('determined', '二阶段护盾升起！再解符文触发破防窗口！', 'Phase 2 shield up — break the rune for a stagger burst!');
  }

  /** Step 11 Hardcore rule: answering wrong in a live boss chamber immediately re-shields the boss! */
  onHardcoreQuizWrong() {
    if (!hardcoreModifiers(G.hardcore).wrongAnswerReshieldsBoss) return;
    if (!this.boss?.active || this.boss.dead) return;
    const P = cp(this.ch.id);
    if (P.done) return;
    P.bossShielded = true;
    this.boss.hp = Math.min(this.boss.maxHp, this.boss.hp + 1);
    updateHud();
    this.boss.setTint(0xff6b84);
    setActorRimGlow(this, this.boss, { active: true, color: 0xff6b84, outerStrength: 2.5, innerStrength: 0.5 });
    const bossRune = (this.interactables || []).find((it) => it.kind === 'rune' && it.bossRune);
    if (bossRune) {
      bossRune.alive = true;
      if (bossRune.qid) G.answered.delete(bossRune.qid);
      if (bossRune.sprite?.active) bossRune.sprite.clearTint();
      if (bossRune.glow?.active) bossRune.glow.setVisible(true).setTint(0xff6b84);
    }
    emitBossHp();
    this.shakeCamera('medium', 220, 0.005);
    this.floatText(this.boss.x, this.boss.y - 170, t('★ 极限反噬！答错导致 Boss 护盾重组！', '★ HARDCORE: Wrong answer re-shielded the Boss!'), '#ff7b8a');
  }

  breakBossShield() {
    const P = cp(this.ch.id);
    P.bossShielded = false;
    updateHud();
    if (!this.boss || !this.boss.active) return;
    sfx.shieldBreak();
    bgm.setTrack(this.ch.final ? 'final_boss' : 'boss');
    if (this.boss._phase2Reshielded) bgm.setIntensity('enraged');
    this.boss.clearTint();
    this.instrument?.release();
    setActorRimGlow(this, this.boss, { active: false });
    if (this.boss._phase2Reshielded) {
      const sMult = computeGrowthModifiers(G).staggerMult || 1;
      const stagMs = Math.round(BOSS_STAGGER_BASE_MS * sMult);
      const now = this.time?.now || 0;
      this.boss.staggeredUntil = Math.max(this.boss.staggeredUntil || 0, now + stagMs);
      this.boss.stunnedUntil = Math.max(this.boss.stunnedUntil || 0, now + stagMs);
      addBoostPoints(G, 2);
      this.hitstop?.(BOSS_STAGGER_HITSTOP_MS);
    }
    emitBossHp();
    spawnShieldShatter(this, this.boss.x, this.boss.y);
    this.flashCamera(180, 150, 225, 255);
    this.shakeCamera('large', 300, 0.006);
    pulseCameraImpact(this, { zoomBump: 0.018, bloomBump: 0.22, durationMs: 185 });
    const breakMsg = this.boss._phase2Reshielded
      ? t('⚡ 二阶段破防！Boss 硬直 +2 BP！', '⚡ Phase 2 Stagger Break! +2 BP!')
      : t('护盾破碎了！', 'Shield shattered!');
    this.floatText(this.boss.x, this.boss.y - 32, breakMsg, '#ff9db3');
    showHeroCallout('determined', '护盾已破，一鼓作气！', 'Shield shattered — strike now!');
    if (this.textures?.exists('sf_ui_icon_boss_key')) {
      const bk = this.add.image(this.boss.x, this.boss.y - 44, 'sf_ui_icon_boss_key')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(64, 96)
        .setDepth(this.boss.y + 40);
      this.tweens?.add({
        targets: bk,
        y: bk.y - 68,
        alpha: 0,
        duration: 720,
        ease: 'Cubic.easeOut',
        onComplete: () => bk.destroy(),
      });
    }
  }

  onBossDefeated() {
    this.settling = true;
    this._clearProjectiles();
    this.player.setVelocity(0, 0);
    const bx = this.boss?.x ?? this.player.x;
    const by = this.boss?.y ?? (this.player.y - 40);

    // AAA Track 1: Dramatic slow-motion Boss Defeat purification finisher before Victory Seal
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      showCinemaBarsOnly(1050);
      this.time.timeScale = 0.30;
      this.tweens.timeScale = 0.48;
      pulseCameraImpact(this, { zoomBump: 0.048, bloomBump: 0.28, durationMs: 820 });
    }
    this.flashCamera(340, 255, 246, 212);
    spawnGroundImpact(this, bx, by, { tint: 0xffd257, size: 540 });
    if (this.textures?.exists('fx_sunbeam')) {
      const pillar = this.add.image(bx, by - 220, 'fx_sunbeam')
        .setDisplaySize(260, 1200)
        .setTint(0xfff0b0)
        .setAlpha(0.68)
        .setBlendMode(1)
        .setDepth(by + 60);
      this.tweens?.add({
        targets: pillar,
        scaleX: pillar.scaleX * 1.45,
        alpha: 0,
        duration: 860,
        ease: 'Cubic.easeOut',
        onComplete: () => { if (pillar.active) pillar.destroy(); },
      });
    }
    const burstT1 = setTimeout(() => {
      if (this.sys?.isActive?.()) spawnGroundImpact(this, bx - 46, by - 24, { tint: 0xffe896, size: 420 });
    }, 260);
    const burstT2 = setTimeout(() => {
      if (this.sys?.isActive?.()) spawnGroundImpact(this, bx + 44, by - 36, { tint: 0x8cf2ff, size: 460 });
    }, 520);

    const P = cp(this.ch.id);
    const firstClear = !P.done;
    P.bossDefeated = true;
    P.done = true;
    if (firstClear) {
      addCoins(10);
      if (this.textures?.exists('sf_loot_coins_stack_2')) {
        const jp = this.add.image(bx, by, 'sf_loot_coins_stack_2')
          .setDisplaySize(86, 86)
          .setDepth(by + 30);
        this.tweens?.add({ targets: jp, y: by - 46, duration: 700, ease: 'Back.easeOut' });
      }
    }
    const rankInfo = finalizeChapterRank(G, this.ch.id);
    grantGrowthReward(G, 'boss_clear');
    if ((G.chapterStats?.[this.ch.id]?.damageTaken || 0) === 0) unlockBounty(G, 'flawless_boss');
    bgm.playVictoryFanfare('victory');
    updateHud();
    const next = getChapter(this.ch.id + 1);
    const hasNext = !!next && next.id > this.ch.id;
    const victoryTimer = setTimeout(() => {
      if (this.time) this.time.timeScale = 1;
      if (this.tweens) this.tweens.timeScale = 1;
      hideBossIntro();
      if (this.sys?.isActive?.()) this.scene.pause();
      showVictory(this.ch, {
        hasNext,
        rankInfo,
        onNext: () => this.scene.start(
          hasNext ? next.fieldKey : CHAPTERS[0].fieldKey,
          { spawn: hasNext ? 'fromPrev' : 'start' },
        ),
        onBossRush: () => this.scene.start('BossRush', {
          returnScene: CHAPTERS[0].fieldKey,
          returnSpawn: 'start',
          hardcore: !!G.hardcore,
        }),
      });
    }, reduced ? 320 : 1050);
    this.events.once('shutdown', () => {
      clearTimeout(burstT1);
      clearTimeout(burstT2);
      clearTimeout(victoryTimer);
      if (this.time) this.time.timeScale = 1;
      if (this.tweens) this.tweens.timeScale = 1;
      hideBossIntro();
      hideVictory();
    });
  }
}

/** 工厂：为章节生成绑定好的场景类（Phaser 需要每章独立类注册唯一 key） */
export function makeFieldScene(ch) {
  return class extends FieldScene {
    constructor() { super(ch.fieldKey, ch); }
  };
}

export function makeLairScene(ch) {
  return class extends LairScene {
    constructor() { super(ch.lairKey, ch); }
  };
}
