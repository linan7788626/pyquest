// ============================================================
// Enemy Minion (6 Multi-Frame Soft-Fantasy Families):
//   'red'      : Mushroom (Ch.1/2 steady waddle chase)
//   'slime'    : Slime (Ch.1 Dungeon/Ch.3 bouncy hop chase)
//   'goblin'   : Goblin (Ch.2/4/7 agile flanker + mid-range pebble throw)
//   'crimson'  : Alias -> Goblin/Warrior (keeps legacy map configs working)
//   'bat'      : Bat (caves/lairs fast swooping glide)
//   'boar'     : Boar (Ch.3/5/9 telegraphed linear charge burst)
//   'skeleton' : Skeleton (Ch.4/6/7/8/11 sturdy knight guard, high poise)
// Frame spec: 192×192/frame, feet y≈134
// ============================================================
import Phaser from 'phaser';
import { G, healHearts } from '../core/state.js';
import { grantGrowthReward, addBoostPoints, computeGrowthModifiers, ensureGrowth } from '../core/growth.js';
import { evaluateEnemyArchetypeHit } from '../core/enemyArchetypes.js';
import {
  BOSS_STAGGER_HITSTOP_MS,
  shouldTriggerPhase2Reshield,
  evaluateBossWeakpointHit,
  flashSpriteWhite,
} from '../core/bossGrammar.js';
import { hardcoreModifiers, recoilTweenConfig } from '../core/combat.js';
import { sfx } from '../audio/sfx.js';
import { computeWorldStereoPan } from '../audio/foley.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { showHeroCallout } from '../ui/HeroCallout.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { spawnHitSparks, spawnSmokePoof, spawnRunDust, spawnGroundImpact, burstPooledSparks } from '../display/softVfx.js';
import { setActorRimGlow, applyActorOutline, triggerBossPhase2Atmosphere } from '../display/phaser4Fx.js';
import { spawnWorldEmeraldPotionDrop } from '../scenes/worldInteractions.js';
import { staggerSpriteAnim } from '../scenes/worldProps.js';
import { hasGridLineOfSight, stepAggroHysteresis, computeTacticalMove } from '../core/enemyAi.js';

const SCALE = 2;
const FOOT_Y = 134;

const VARIANT_SPECS = {
  red:      { family: 'mushroom', hp: 2, chaseRange: 840, chaseSpeed: 420, wanderSpeed: 240, knockMult: 1.0, shadow: 94 },
  slime:    { family: 'slime',    hp: 2, chaseRange: 820, chaseSpeed: 440, wanderSpeed: 240, knockMult: 1.05, shadow: 102 },
  crimson:  { family: 'goblin',   hp: 3, chaseRange: 880, chaseSpeed: 490, wanderSpeed: 280, knockMult: 0.95, shadow: 108 },
  goblin:   { family: 'goblin',   hp: 3, chaseRange: 920, chaseSpeed: 470, wanderSpeed: 270, knockMult: 0.95, shadow: 108, ranged: true },
  bat:      { family: 'bat',      hp: 2, chaseRange: 940, chaseSpeed: 540, wanderSpeed: 320, knockMult: 1.15, shadow: 82, flying: true },
  boar:     { family: 'boar',     hp: 3, chaseRange: 900, chaseSpeed: 430, wanderSpeed: 260, knockMult: 0.72, shadow: 126, charger: true },
  skeleton: { family: 'skeleton', hp: 4, chaseRange: 860, chaseSpeed: 410, wanderSpeed: 220, knockMult: 0.55, shadow: 112 },
  mage:     { family: 'mage',     hp: 3, chaseRange: 960, chaseSpeed: 420, wanderSpeed: 240, knockMult: 0.92, shadow: 102, ranged: true, arcane: true },
  mimic:    { family: 'mimic',    hp: 4, chaseRange: 560, chaseSpeed: 460, wanderSpeed: 0,   knockMult: 0.72, shadow: 114, ambushMimic: true },
};

export class Slime extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, variant = 'red') {
    const spec = VARIANT_SPECS[variant] || VARIANT_SPECS.red;
    const sfKey = `sf_enemy_${spec.family}`;
    const hasSf = !!scene.textures?.exists(sfKey) && !!scene.anims?.exists(`${sfKey}_idle`);
    const fallbackTex = variant === 'crimson' ? 'warrior_black_idle' : 'pawn_red_idle';

    super(scene, x, y, hasSf ? sfKey : fallbackTex);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.variant = variant;
    this.spec = spec;
    this.hasSf = hasSf;
    const big = spec.hp >= 3;

    this.setOrigin(0.5, FOOT_Y / 192);
    this.baseScale = SCALE;
    this.setScale(this.baseScale);
    this.body.setSize(big ? 58 : 48, big ? 28 : 24).setOffset(big ? 67 : 72, big ? 132 : 134);
    this.setCollideWorldBounds(true);

    const spdMult = hardcoreModifiers(G.hardcore).enemySpeedMult;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.enraged = false;
    this._recoiling = false;
    this._recoilTween = null;
    this._enrageTimer = null;
    this.hpBar = null;
    this.chaseRange = spec.chaseRange;
    this.chaseSpeed = Math.round(spec.chaseSpeed * spdMult);
    this.wanderSpeed = Math.round(spec.wanderSpeed * spdMult);
    this.dead = false;
    this.knockUntil = 0;
    this.hurtCdUntil = 0;
    this.hurtAnimUntil = 0;
    this.attackAnimUntil = 0;
    this.wanderUntil = 0;
    this.actionCdUntil = scene.time.now + Phaser.Math.Between(1400, 2600);
    this.teleUntil = 0;
    this.chargeUntil = 0;
    this.phaseOffset = Math.random() * Math.PI * 2;
    this.isChasing = false;
    this.aggroMemoryUntil = 0;
    this.flankSign = Math.random() < 0.5 ? 1 : -1;
    this.stunnedUntil = 0;
    this.awakened = !spec.ambushMimic;

    if (hasSf) {
      this.animIdle = `${sfKey}_idle`;
      this.animRun = `${sfKey}_move`;
      this.animHurt = `${sfKey}_hurt`;
      this.animAttack = scene.anims?.exists(`${sfKey}_attack`) ? `${sfKey}_attack` : null;
      this.animTelegraph = scene.anims?.exists(`${sfKey}_telegraph`) ? `${sfKey}_telegraph` : null;
      this.animCharge = scene.anims?.exists(`${sfKey}_charge`) ? `${sfKey}_charge` : null;
      this.hasNs = !!scene.textures?.exists(`${sfKey}_ns`) && !!scene.anims?.exists(`${sfKey}_move_south`);
      this.sfKey = sfKey;
    } else {
      this.animIdle = variant === 'crimson' ? 'ts_warrior_black_idle' : 'ts_pawn_red_idle';
      this.animRun = variant === 'crimson' ? 'ts_warrior_black_run' : 'ts_pawn_red_run';
      this.animHurt = null;
      this.animAttack = null;
      this.animTelegraph = null;
      this.animCharge = null;
      this.hasNs = false;
      this.sfKey = null;
    }
    this.play(this.animIdle);
    staggerSpriteAnim(this, x, y);
    this.setDepth(this.y);
    applyActorOutline(scene, this, { thickness: 1.6, color: 0x1a1322 }, Phaser);

    this.shadow = scene.add.image(x, y + 4, 'ts_shadow')
      .setDisplaySize(spec.shadow, spec.shadow / 2)
      .setAlpha(spec.flying ? 0.38 : 0.54)
      .setDepth(this.y - 0.5);
    this.shadow.setTint?.(0x151824);
    this._sunShadowOx = Math.round(spec.shadow * 0.18);
    this.sunShadow = null;
    if (!scene.def?.ambient && !spec.flying && scene.textures?.exists?.('ts_shadow')) {
      this.sunShadow = scene.add.image(x + this._sunShadowOx, y + 11, 'ts_shadow')
        .setDisplaySize(Math.round(spec.shadow * 1.22), Math.round(spec.shadow * 0.48))
        .setAlpha(0.30)
        .setDepth(this.y - 0.8);
      this.sunShadow.setTint?.(0x1b2b46);
      this.sunShadow.setAngle?.(-14);
    }
    scene.events?.once('shutdown', () => {
      this._destroyHpBar();
      this._stopEnrageAura();
    });
  }

  _stopEnrageAura() {
    if (this._enrageTimer) {
      this._enrageTimer.remove(false);
      this._enrageTimer = null;
    }
  }

  _destroyHpBar() {
    if (this.hpBar) { this.hpBar.destroy(); this.hpBar = null; }
  }

  _updateHpBar() {
    if (this.isBoss || this.isClone || this.dead || this.maxHp <= 1 || this.hp >= this.maxHp || this.hp <= 0) {
      this._destroyHpBar();
      return;
    }
    if (!this.hpBar) this.hpBar = this.scene.add.graphics();
    const w = 82, h = 11;
    const x = this.x - w / 2;
    const y = this.y - 148;
    const ratio = Math.max(0, Math.min(1, this.hp / this.maxHp));
    const fillW = Math.max(6, Math.round(w * ratio));
    this.hpBar.clear();
    this.hpBar.setDepth(this.y + 4);
    // Miniature gilded-enamel diorama HP capsule (shadow + warm gold rim + ruby enamel + top gloss)
    this.hpBar.fillStyle(0x140d1e, 0.45);
    this.hpBar.fillRoundedRect(x - 3, y - 1, w + 6, h + 6, 5);
    this.hpBar.fillStyle(0xd8a84e, 0.96);
    this.hpBar.fillRoundedRect(x - 3, y - 3, w + 6, h + 6, 5);
    this.hpBar.fillStyle(0x1b1326, 0.94);
    this.hpBar.fillRoundedRect(x - 1, y - 1, w + 2, h + 2, 4);
    this.hpBar.fillStyle(ratio > 0.45 ? 0xe85a4f : 0xd93644, 1);
    this.hpBar.fillRoundedRect(x, y, fillW, h, 3);
    this.hpBar.fillStyle(0xffffff, 0.36);
    this.hpBar.fillRoundedRect(x + 1, y + 1, Math.max(4, fillW - 2), 3, 2);
  }

  checkPhaseTwoEnrage() {
    if (!this.isBoss || this.dead || this.enraged || !this.maxHp) return;
    if (this.knockUntil > 1e9) return; // pinned by deterministic E2E harness
    const ratio = hardcoreModifiers(G.hardcore).bossEnrageRatio;
    if (this.hp > 0 && this.hp <= Math.ceil(this.maxHp * ratio)) {
      this.enraged = true;
      sfx.bossRoar?.(computeWorldStereoPan(this.x, this.scene?.player?.x));
      bgm.setIntensity?.('enraged');
      this.scene.hitstop?.(BOSS_STAGGER_HITSTOP_MS);
      flashSpriteWhite(this.scene, this, Phaser, 110);
      if (this.scene.shakeCamera) this.scene.shakeCamera('large', 240, 0.006);
      else this.scene.cameras?.main?.shake(240, 0.006);
      setActorRimGlow(this.scene, this, { active: true, color: 0xff7b54, outerStrength: 2.5, innerStrength: 0.45 });
      spawnGroundImpact(this.scene, this.x, this.y, { tint: 0xff6b6b, size: 420 });
      triggerBossPhase2Atmosphere(this.scene, this.x, this.y);
      // Step 11 Hardcore Enrage Move: radial 4-orb astral shockwave burst on Phase-2 trigger!
      if (hardcoreModifiers(G.hardcore).enrageExtraWave && typeof this.scene?.spawnEnemyOrb === 'function') {
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI / 4) + (i * Math.PI) / 2;
          this.scene.spawnEnemyOrb(this.x, this.y - 24, Math.cos(ang) * 440, Math.sin(ang) * 440, { tint: 0xff6b84 });
        }
      }
      const wantReshield = shouldTriggerPhase2Reshield({
        hp: this.hp,
        maxHp: this.maxHp,
        alreadyTriggered: !!this._phase2Reshielded,
        isBossRush: !!this.scene?.isBossRush,
        pinned: this.knockUntil > 1e9,
        enrageRatio: ratio,
      });
      if (wantReshield && typeof this.scene?.triggerBossPhase2Shield === 'function') {
        this._phase2Reshielded = true;
        this.scene.triggerBossPhase2Shield(this);
      } else {
        this.scene.floatText?.(this.x, this.y - 190, t('🔥 狂暴阶段！攻击加速！', '🔥 Phase 2 Enrage!'), '#ff8c6b');
      }
      // Continuous crackling Phase-2 aura sparks across all Boss classes
      this._stopEnrageAura();
      this._enrageTimer = this.scene.time?.addEvent?.({
        delay: 260,
        loop: true,
        callback: () => {
          const tex = this.scene?.textures?.exists('sf_vfx_fire_burst')
            ? 'sf_vfx_fire_burst'
            : (this.scene?.textures?.exists('vfx_fire_burst')
              ? 'vfx_fire_burst'
              : (this.scene?.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle'));
          if (this.dead || !this.active || !this.scene?.textures?.exists(tex)) {
            this._stopEnrageAura();
            return;
          }
          const ox = Phaser.Math.Between(-95, 95);
          const oy = Phaser.Math.Between(-130, 10);
          const sp = this.scene.add.image(this.x + ox, this.y + oy, tex)
            .setTint(Math.random() < 0.5 ? 0xff704d : 0xffe066)
            .setAlpha(0.9)
            .setDepth(this.depth + 2);
          if (tex === 'particle') sp.setScale(5.5);
          else sp.setDisplaySize(46, 46).setAngle(Phaser.Math.Between(-35, 35));
          this.scene.tweens?.add({
            targets: sp, y: sp.y - 95, angle: sp.angle + 65, alpha: 0,
            scaleX: sp.scaleX * 0.45, scaleY: sp.scaleY * 0.45, duration: 520,
            onComplete: () => sp.destroy(),
          });
        },
      });
    }
  }

  // Lock the aim when the tell appears. A dodge must work even on the last frame.
  windUp(target, duration, range, color, strike) {
    const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    this.teleUntil = this.scene.time.now + duration;
    this.setVelocity(0, 0);
    this.setTint(color);
    const line = this.scene.add.rectangle(this.x, this.y - 12, range, 9, color, 0.65)
      .setOrigin(0, 0.5).setRotation(angle).setDepth(this.y - 1);
    this.attackTell = line;
    this.scene.time.delayedCall(duration, () => {
      if (!this.active || this.dead) { line.destroy(); return; }
      if (this.attackTell !== line) return;
      this.cancelWindUp();
      const now = this.scene.time.now;
      if (now < this.stunnedUntil || now < this.knockUntil || this.scene.player?.dying || this.scene.settling) return;
      strike(angle);
    });
  }

  cancelWindUp() {
    if (!this.attackTell) return;
    this.attackTell.destroy();
    this.attackTell = null;
    this.teleUntil = 0;
    this.chargeUntil = 0;
    this.clearTint();
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < (this.stunnedUntil || 0)) {
      this.cancelWindUp();
      this.setVelocity(0, 0);
      this.setTint(0x9beeff);
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + (this.spec.flying ? 26 : 4)).setDepth(this.y - 0.5);
      this.sunShadow?.setPosition(this.x + this._sunShadowOx, this.y + 9).setDepth(this.y - 0.8);
      this._updateHpBar();
      return;
    }
    if (this.tintTopLeft === 0x9beeff && now >= (this.stunnedUntil || 0) && now >= this.teleUntil) {
      this.clearTint();
    }
    if (now < this.knockUntil) {
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 4).setDepth(this.y - 0.5);
      this.sunShadow?.setPosition(this.x + this._sunShadowOx, this.y + 9).setDepth(this.y - 0.8);
      this._updateHpBar();
      return;
    }

    const p = this.scene.player;
    const dist = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 9999;
    // Pass 30 (M50): Mimic Chest Ambush stays disguised as a closed treasure chest until hero approaches <= 210px or hits it
    if (this.spec.ambushMimic && !this.awakened) {
      if (p && !p.dying && dist <= 210) {
        this.awakened = true;
        sfx.mimicChomp?.(computeWorldStereoPan(this.x, p.x));
        spawnHitSparks(this.scene, this.x, this.y - 44, { tint: 0xffd257, size: 170, duration: 300 });
        this.scene.floatText?.(this.x, this.y - 120, t('⚠️ 宝箱怪！', '⚠️ Mimic!'), '#ffd257');
        showHeroCallout('surprised', '？！小心，是伪装的宝箱怪！', '?! Watch out — it’s a Mimic!');
      } else {
        this.setVelocity(0, 0);
        if (this.animIdle) this.anims.play(this.animIdle, true);
        this.setDepth(this.y);
        this.shadow.setPosition(this.x, this.y + 4).setDepth(this.y - 0.5);
        return;
      }
    }
    const hasLos = !!(p && !p.dying && dist < this.chaseRange * 1.35)
      ? hasGridLineOfSight(this.scene.def?.grid, this.x, this.y, p.x, p.y)
      : false;
    const aggro = stepAggroHysteresis({
      chasing: this.isChasing,
      dist: p && !p.dying ? dist : 9999,
      chaseRange: this.chaseRange,
      hasLos,
      nowMs: now,
      memoryUntilMs: this.aggroMemoryUntil,
    });
    this.isChasing = aggro.chasing;
    this.aggroMemoryUntil = aggro.memoryUntilMs;

    // Universal attack wind-up telegraph (Boar charge, Goblin throw, Skeleton/Mushroom lunge)
    if (now < this.teleUntil) {
      this.setVelocity(0, 0);
      const pulse = 1 + Math.sin(now / 26) * 0.06;
      if (!this._recoiling) this.setScale(this.baseScale * pulse, this.baseScale * (2 - pulse));
    } else if (now < this.chargeUntil) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      if (Math.random() < 0.35) spawnRunDust(this.scene, this.x, this.y + 6, this.y - 0.4, 120);
    } else if (p && !p.dying && this.isChasing) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      if (this.spec.charger && hasLos && dist < 680 && now > this.actionCdUntil) {
        this.actionCdUntil = now + 3400;
        const chargeSpd = Math.round(1080 * hardcoreModifiers(G.hardcore).enemySpeedMult);
        this.windUp(p, G.hardcore ? 380 : 480, chargeSpd * 0.44, 0xffaa88, angle => {
          this.chargeUntil = this.scene.time.now + 440;
          this.setVelocity(Math.cos(angle) * chargeSpd, Math.sin(angle) * chargeSpd);
          spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 155);
        });
      } else if (this.spec.ranged && hasLos && dist > 300 && dist < 840 && now > this.actionCdUntil && this.scene.spawnEnemyProjectile) {
        // Goblin rock throw or Arcane Mage wand orb cast
        const isArcane = !!this.spec.arcane;
        this.actionCdUntil = now + (isArcane ? 2800 : 2600);
        this.windUp(p, G.hardcore ? 260 : 400, Math.min(840, dist + 90), isArcane ? 0xd99eff : 0xffd480, a => {
          this.attackAnimUntil = this.scene.time.now + 360;
          this.setVelocity(Math.cos(a) * 100, Math.sin(a) * 100);
          if (isArcane) {
            this.scene.spawnEnemyProjectile(this.x, this.y - 34, a, {
              speed: 540, tint: 0xd98cff, radius: 26, lifeMs: 2200, waveAmp: 34, kind: 'arcane',
            });
          } else {
            this.scene.spawnEnemyProjectile(this.x, this.y - 26, a, {
              speed: 620, tint: 0xffd28a, radius: 22, lifeMs: 1600, kind: 'rock',
            });
          }
        });
      } else if (this.spec.flying) {
        // Bat swoops with a sinusoidal weave
        const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y) + Math.sin(now / 260 + this.phaseOffset) * 0.45;
        this.setVelocity(Math.cos(a) * this.chaseSpeed, Math.sin(a) * this.chaseSpeed);
      } else {
        // A short lunge follows the glint; the direction is committed before movement.
        if (this.animAttack && !this.spec.ranged && !this.spec.charger && dist < 175 && now > this.actionCdUntil) {
          this.actionCdUntil = now + 1900;
          this.windUp(p, G.hardcore ? 200 : 320, 165, 0xffe082, angle => {
            this.attackAnimUntil = this.scene.time.now + 320;
            this.chargeUntil = this.scene.time.now + 180;
            this.setVelocity(Math.cos(angle) * 560, Math.sin(angle) * 560);
          });
          return;
        }
        const move = computeTacticalMove({
          x: this.x,
          y: this.y,
          targetX: p.x,
          targetY: p.y,
          speed: this.chaseSpeed,
          ranged: !!this.spec.ranged,
          flankSign: this.flankSign,
          blockedX: Boolean(this.body?.blocked?.left || this.body?.blocked?.right),
          blockedY: Boolean(this.body?.blocked?.up || this.body?.blocked?.down),
        });
        this.setVelocity(move.vx, move.vy);
      }
    } else if (now > this.wanderUntil) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      this.wanderUntil = now + Phaser.Math.Between(700, 2000);
      if (Math.random() < 0.35) {
        this.setVelocity(0, 0);
      } else {
        const a = Math.random() * Math.PI * 2;
        this.setVelocity(Math.cos(a) * this.wanderSpeed, Math.sin(a) * this.wanderSpeed);
      }
    }

    const vx = this.body.velocity.x;
    const vy = this.body.velocity.y;
    const moving = Math.abs(vx) + Math.abs(vy) > 10;
    const useVerticalNs = this.hasNs && moving && now >= this.hurtAnimUntil && Math.abs(vy) > Math.abs(vx) * 1.15;
    if (useVerticalNs) {
      const vDir = vy < 0 ? 'north' : 'south';
      this.setFlipX(false);
      const nsCharge = `${this.sfKey}_charge_${vDir}`;
      const nsAtk = `${this.sfKey}_attack_${vDir}`;
      const nsMove = `${this.sfKey}_move_${vDir}`;
      if ((now < this.chargeUntil || now < this.teleUntil) && this.scene.anims?.exists(nsCharge)) {
        this.anims.play(nsCharge, true);
      } else if (now < this.attackAnimUntil && this.scene.anims?.exists(nsAtk)) {
        this.anims.play(nsAtk, true);
      } else {
        this.anims.play(nsMove, true);
      }
    } else {
      this.setFlipX(vx < 0);
      if (this.animHurt && now < this.hurtAnimUntil) this.anims.play(this.animHurt, true);
      else if (this.animTelegraph && now < this.teleUntil) this.anims.play(this.animTelegraph, true);
      else if (this.animCharge && now < this.chargeUntil) this.anims.play(this.animCharge, true);
      else if (this.animAttack && now < this.attackAnimUntil) this.anims.play(this.animAttack, true);
      else this.anims.play(moving ? this.animRun : this.animIdle, true);
    }

    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + (this.spec.flying ? 26 : 4)).setDepth(this.y - 0.5);
    this.sunShadow?.setPosition(this.x + this._sunShadowOx, this.y + 9).setDepth(this.y - 0.8);
    this._updateHpBar();
  }

  hurt(dmg, fromX, fromY, opts = {}) {
    const { knockMult = 1 } = opts || {};
    const now = this.scene.time.now;
    if (this.dead || now < this.hurtCdUntil) return;
    if (this.spec?.ambushMimic && !this.awakened) {
      this.awakened = true;
      sfx.mimicChomp?.(computeWorldStereoPan(this.x, this.scene.player?.x));
      this.scene.floatText?.(this.x, this.y - 120, t('⚠️ 宝箱怪！', '⚠️ Mimic!'), '#ffd257');
      showHeroCallout('surprised', '？！小心，是伪装的宝箱怪！', '?! Watch out — it’s a Mimic!');
    }

    let finalDmg = dmg;
    const growthMods = computeGrowthModifiers(G);

    // Step 10B: Enemy Archetype Kit Counterplay (Armored Front, Air Crit, Aerial Counter, Reflected Bolt)
    if (!this.isBoss && !this.isClone) {
      const enemyFacing = this.nsFacing || (this.flipX ? 'left' : 'right');
      const arch = evaluateEnemyArchetypeHit({
        variant: this.variant,
        dmg,
        enemyX: this.x,
        enemyY: this.y,
        enemyFacing,
        fromX: fromX ?? this.x,
        fromY: fromY ?? this.y,
        isStunned: now < (this.stunnedUntil || 0),
        isArrow: !!opts?.isArrow,
        isBoomerang: !!opts?.isBoomerang,
        isAerial: !!opts?.isAerial,
        isReflected: !!opts?.isReflected,
        isSkill: !!opts?.isSkill,
        comboStep: opts?.comboStep || 1,
        boosted: !!opts?.boosted,
      });
      if (arch.blocked) {
        this.hurtCdUntil = now + 260;
        sfx.shieldBlock?.();
        spawnHitSparks(this.scene, this.x, this.y - 36, { tint: 0x9beeff, size: 175, duration: 260 });
        this.scene.floatText?.(this.x, this.y - 120, t(arch.tagZh, arch.tagEn), '#9beeff');
        return;
      }
      finalDmg = arch.finalDmg;
      if (arch.bonusStunMs > 0) {
        this.stunnedUntil = Math.max(this.stunnedUntil || 0, now + Math.round(arch.bonusStunMs * growthMods.staggerMult));
      }
      if (arch.crit && arch.tagZh) {
        this.scene.floatText?.(this.x, this.y - 125, t(arch.tagZh, arch.tagEn), '#ffe066');
      }
    } else if (this.isBoss) {
      const bossType = this.bossArchetype || this.scene?.def?.boss?.type || 'slime';
      const wp = evaluateBossWeakpointHit({
        bossType,
        isArrow: !!opts?.isArrow,
        isBoomerang: !!opts?.isBoomerang,
        isAerial: !!opts?.isAerial,
        isTelegraphing: now < (this.teleUntil || 0),
        isStaggered: now < (this.staggeredUntil || 0),
        staggerMult: growthMods.staggerMult,
      });
      if (wp.weakHit) {
        finalDmg += wp.bonusDmg;
        if (wp.staggerMs > 0) {
          this.staggeredUntil = Math.max(this.staggeredUntil || 0, now + wp.staggerMs);
          this.stunnedUntil = Math.max(this.stunnedUntil || 0, now + wp.staggerMs);
          this.scene.hitstop?.(BOSS_STAGGER_HITSTOP_MS);
        }
        if (wp.bonusBp > 0) addBoostPoints(G, wp.bonusBp);
        if (wp.tagZh) this.scene.floatText?.(this.x, this.y - 170, t(wp.tagZh, wp.tagEn), '#ffe066');
      }
    }

    this.hurtCdUntil = now + 280;
    this.hurtAnimUntil = now + 220;
    if (!this.isBoss) {
      this.cancelWindUp();
      this.chargeUntil = 0;
    }

    this.hp -= finalDmg;
    sfx.hitEnemy(computeWorldStereoPan(this.x, this.scene.player?.x));
    flashSpriteWhite(this.scene, this, Phaser, 80, () => {
      if (!this.dead && this.active) this.clearTint();
    });

    // Toy-like scale-safe squash-and-stretch recoil (preserves resting scale synchronously at t=0)
    const bs = this.baseScale || SCALE;
    if (this.scene.tweens && this.hp > 0) {
      if (this._recoilTween) { this._recoilTween.stop(); this._recoilTween = null; }
      this._recoiling = true;
      this._recoilTween = this.scene.tweens.add({
        targets: this,
        ...recoilTweenConfig(bs),
        onComplete: () => {
          this._recoiling = false;
          this._recoilTween = null;
          if (this.active) this.setScale(bs, bs);
        },
      });
    }

    if (this.scene.floatDamage) this.scene.floatDamage(this.x, this.y - 110, finalDmg);
    this.burst([0xffffff, 0xffd257], 6);
    spawnHitSparks(this.scene, this.x, this.y - 40, { tint: this.isBoss ? 0xffe488 : 0xffffff, size: this.isBoss ? 220 : 175 });
    spawnRunDust(this.scene, this.x, this.y + 6, this.y - 0.4, 130);

    const angle = Phaser.Math.Angle.Between(fromX, fromY, this.x, this.y);
    const kb = 1400 * (this.spec?.knockMult ?? 1) * knockMult;
    this.setVelocity(Math.cos(angle) * kb, Math.sin(angle) * kb);
    this.knockUntil = now + 220;

    if (opts?.comboStep === 3 && !this.isClone) {
      addBoostPoints(G, 1);
    }
    if (this.hp <= 0) {
      this.die();
    } else {
      this._updateHpBar();
      this.checkPhaseTwoEnrage();
    }
  }

  burst(colors, count = 10) {
    if (burstPooledSparks(this.scene, this.x, this.y - 20, { count: Math.max(4, Math.min(12, count)), tint: colors?.[0] ?? 0xffffff })) {
      return;
    }
    const tex = this.scene?.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle';
    const n = tex === 'particle' ? count : Math.min(8, Math.max(4, Math.ceil(count * 0.6)));
    for (let i = 0; i < n; i++) {
      const p = this.scene.add.image(this.x, this.y - 20, tex)
        .setTint(colors[i % colors.length]).setDepth(fixedFxDepth(this.scene, 1800));
      if (tex === 'particle') p.setScale(2.5);
      else p.setDisplaySize(34, 34).setAngle(Phaser.Math.Between(-35, 35));
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 200;
      this.scene.tweens.add({
        targets: p,
        x: this.x + Math.cos(a) * sp, y: this.y + Math.sin(a) * sp - 30,
        angle: p.angle + 90,
        alpha: 0, duration: 550,
        onComplete: () => p.destroy(),
      });
    }
  }

  die() {
    this.dead = true;
    if (this.body) this.body.enable = false;
    this.setVelocity?.(0, 0);
    this._stopEnrageAura();
    sfx.enemyDie();
    this.burst([0xffd257, 0xff9eb5, 0x8cf2ff, 0xffffff], 12);
    spawnSmokePoof(this.scene, this.x, this.y - 16, 210);
    if (Math.random() < 0.22) this.scene.spawnHeartDrop(this.x, this.y);
    if (!this.isBoss && !this.isClone) {
      grantGrowthReward(G, 'enemy_kill');
      const gMods = computeGrowthModifiers(G);
      if (gMods.vigorousVictor) {
        const gr = ensureGrowth(G);
        gr.killsSinceHeal = (gr.killsSinceHeal || 0) + 1;
        if (gr.killsSinceHeal >= 3) {
          gr.killsSinceHeal = 0;
          if (G.hearts < G.maxHearts) {
            healHearts(0.5);
            sfx.heal?.();
          }
        }
      }
      if (this.variant === 'mimic') {
        this.scene.spawnCoinDrop?.(this.x + 18, this.y + 8, 5);
        if (Math.random() < 0.6) spawnWorldEmeraldPotionDrop(this.scene, this.x - 22, this.y + 10);
        else this.scene.spawnHeartDrop?.(this.x - 22, this.y + 10);
      } else {
        const coinAmt = (this.variant === 'skeleton' || this.variant === 'boar' || this.variant === 'mage') ? 2 : 1;
        this.scene.spawnCoinDrop?.(this.x + 18, this.y + 8, coinAmt);
        if (this.variant === 'mage' && Math.random() < 0.35) {
          this.scene.spawnSapphirePotionDrop?.(this.x - 24, this.y + 10);
        } else if ((this.variant === 'boar' || this.variant === 'goblin') && Math.random() < 0.28) {
          spawnWorldEmeraldPotionDrop(this.scene, this.x - 22, this.y + 10);
        }
      }
    }
    this._destroyHpBar();
    if (this.shadow) { this.shadow.destroy(); this.shadow = null; }
    if (this.sunShadow) { this.sunShadow.destroy(); this.sunShadow = null; }
    // Playful toy-like 65ms pop burst before disappearing
    const bs = this.baseScale || SCALE;
    if (this.scene?.tweens && this.active) {
      this.scene.tweens.add({
        targets: this,
        scaleX: bs * 1.24,
        scaleY: bs * 1.24,
        alpha: 0,
        duration: 65,
        ease: 'Quad.easeOut',
        onComplete: () => { if (this.active) this.destroy(); },
      });
    } else if (this.active) {
      this.destroy();
    }
  }

  destroy(fromScene) {
    this._destroyHpBar();
    this._stopEnrageAura();
    if (this.sunShadow) { this.sunShadow.destroy(); this.sunShadow = null; }
    super.destroy(fromScene);
  }
}
