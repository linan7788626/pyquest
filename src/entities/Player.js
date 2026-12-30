// ============================================================
// Player: 4-directional Soft-Fantasy chibi knight —
// move / 3-frame attack / hurt recoil / Shift-K dash / Q Python skill
// Frame 192×192 (feet pinned at y=136 -> origin 0.5, 136/192)
// ============================================================
import Phaser from 'phaser';
import { G, updateHud, healHearts } from '../core/state.js';
import { saveGame } from '../core/save.js';
import { tryConsumeFairyRevival } from '../core/fairyBottle.js';
import { sfx } from '../audio/sfx.js';
import { t } from '../core/i18n.js';
import { HERO_DIR_MAP } from '../assets/animSheets.js';
import { activeSkill, castSkill } from '../core/skills.js';
import { getRelicModifiers } from '../core/relics.js';
import { getActiveCloak } from '../core/treasures.js';
import { computeGrowthModifiers, consumeArmedBoost, addBoostPoints } from '../core/growth.js';
import { DUNGEON_ITEMS, hasDungeonItem } from '../core/dungeonGear.js';
import { COMBO_SPECS, CLOAK_TRAIL_TINTS, nextComboStep, hardcoreModifiers } from '../core/combat.js';
import { evaluateShieldGuard } from '../core/dungeonPuzzles.js';
import {
  JUMP_DURATION_MS,
  JUMP_COOLDOWN_MS,
  BOW_COOLDOWN_MS,
  BOW_ANIM_MS,
  SWIM_SPEED_MULT,
  SPIN_SLASH_RADIUS,
  BOOMERANG_COOLDOWN_MS,
  PEGASUS_SPRINT_MS,
  PEGASUS_SPRINT_SPEED_MULT,
  PEGASUS_IMPACT_DMG,
  computeJumpState,
  computeSpinChargeState,
  computePegasusChargeState,
  evaluateAerialJumpSlash,
  isShallowSwimTile,
} from '../core/zeldaActions.js';
import { eachGroupMember } from '../core/groupIter.js';
import { applyWorldSpinAttack } from '../scenes/worldInteractions.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { wipeTransition, transitionRunning, currentTransitionId } from '../ui/wipe.js';
import { spawnSwordSlash, spawnRunDust, spawnHitSparks, spawnGroundImpact, spawnDarkMatterBurst } from '../display/softVfx.js';
import { setActorRimGlow, applyActorOutline, addCameraTrauma } from '../display/phaser4Fx.js';
import { loadScreenShakeEnabled } from '../core/gameFeel.js';
import { spawnPaintedLeafBurst, spawnWaterRipple, spawnSandFootprint, isCoastalSandAt, isNearWaterTile } from '../display/worldReactivity.js';
import { T } from '../data/maps.js';

const SCALE = 2;      // 192×192 帧 → 384×384 显示
const FOOT_Y = 136;   // 角色脚底在帧内的 y 坐标

export class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    const use4Dir = !!scene.anims?.exists('sf_hero_idle_south');
    super(scene, x, y, use4Dir ? 'sf_hero_idle_4dir' : 'warrior_idle');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.use4Dir = use4Dir;
    this.setOrigin(0.5, FOOT_Y / 192);
    this.setScale(SCALE);
    this.body.setSize(60, 26).setOffset(66, 132);
    this.setCollideWorldBounds(true);

    this.speed = 1120;
    this.facing = 'down';
    this.invulUntil = 0;
    this.attackCdUntil = 0;
    this.attackAnimUntil = 0;
    this.hurtAnimUntil = 0;
    this.dashUntil = 0;
    this.dashCdUntil = 0;
    this.skillCdUntil = 0;
    this.dying = false;
    this.knockUntil = 0;
    this.nextDust = 0;
    this.nextGhost = 0;
    this.nextStepSfx = 0;
    this._lastFootFrame = -1;
    this.comboStep = 0;
    this.lastAttackAt = 0;
    this._squashTween = null;
    this.shielding = false;
    this.shieldRaisedAt = 0;
    this.guardCdUntil = 0;
    this.pushingUntil = 0;
    this.carryingProp = null;
    this.celebrateUntil = 0;
    this.jumpStartAt = -9999;
    this.jumpUntil = 0;
    this.jumpCdUntil = 0;
    this.bowAnimUntil = 0;
    this.bowCdUntil = 0;
    this.boomerangCdUntil = 0;
    this.galeUntil = 0;
    this.spinChargeStartAt = 0;
    this._spinReadyChimed = false;
    this._nextChargeSparkAt = 0;
    this.isSwimming = false;
    this._jumpZ = 0;
    this._nextSwimRipple = 0;
    this.moveIntentX = 0;
    this.moveIntentY = 0;
    this.gamepadInput = { moveX: 0, moveY: 0, shield: false };
    this._p4RimMode = 'none';
    this.setDepth(this.y);
    this.play(use4Dir ? 'sf_hero_idle_south' : 'ts_warrior_idle');

    // Grounded dual-layer Link's Awakening diorama shadow (tight contact AO + cool sky-bounce SE cast)
    this.shadow = scene.add.image(x, y + 4, 'ts_shadow')
      .setDisplaySize(128, 60).setAlpha(0.54).setDepth(this.y - 0.5);
    this.shadow.setTint?.(0x151824);
    this.sunShadow = null;
    if (!scene.def?.ambient && scene.textures?.exists?.('ts_shadow')) {
      this.sunShadow = scene.add.image(x + 20, y + 12, 'ts_shadow')
        .setDisplaySize(150, 58).setAlpha(0.32).setDepth(this.y - 0.8);
      this.sunShadow.setTint?.(0x1b2b46);
      this.sunShadow.setAngle?.(-14);
    }
    this.applyBaseTint();
    applyActorOutline(scene, this, { thickness: 1.6, color: 0x1a1322 }, Phaser);
    this._onCloak = () => { if (this.active && !this.dying) this.applyBaseTint(); };
    if (typeof document !== 'undefined') document.addEventListener('pyquest:cloak', this._onCloak);
    scene.events?.once('shutdown', () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('pyquest:cloak', this._onCloak);
        document.getElementById('hud-eq-sword-slot')?.classList.remove('spin-ready');
      }
      if (this.sunShadow) { this.sunShadow.destroy(); this.sunShadow = null; }
      if (this.carryingProp?.sprite?.active) this.carryingProp.sprite.destroy();
      this.carryingProp = null;
    });
  }

  applyBaseTint() {
    const cloak = getActiveCloak(G);
    const growthMods = computeGrowthModifiers(G);
    const tint = cloak?.tint || growthMods.jobCloakTint || null;
    if (tint) this.setTint(tint);
    else this.clearTint();
  }

  _dirSuffix() {
    return HERO_DIR_MAP[this.facing] || 'south';
  }

  _playToyScalePulse(sx, sy, durationMs = 58) {
    const scene = this.scene;
    if (!scene?.tweens || !this.active) return;
    if (this._squashTween) { this._squashTween.stop(); this._squashTween = null; }
    this._squashTween = scene.tweens.add({
      targets: this,
      scaleX: { from: SCALE, to: SCALE * sx },
      scaleY: { from: SCALE, to: SCALE * sy },
      duration: durationMs,
      yoyo: true,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this._squashTween = null;
        if (this.active) this.setScale(SCALE, SCALE);
      },
    });
  }

  _spawnDashGhost() {
    const trailTint = CLOAK_TRAIL_TINTS[G.activeCloak] || 0x7ad8ff;
    const g = this.scene.add.image(this.x, this.y, this.texture.key, this.frame?.name ?? 0)
      .setOrigin(this.originX, this.originY)
      .setScale(this.scaleX, this.scaleY)
      .setFlipX(this.flipX)
      .setTint(trailTint)
      .setAlpha(0.45)
      .setDepth(this.depth - 0.6);
    this.scene.tweens?.add({
      targets: g, alpha: 0, duration: 200, ease: 'Quad.easeOut',
      onComplete: () => g.destroy(),
    });
  }

  update(keys) {
    if (this.dying || transitionRunning() || this.scene.settling) { this.setVelocity(0, 0); return; }
    const now = this.scene.time.now;
    // 击退期间跳过输入驱动，保留 takeDamage 设置的击退速度
    if (now < this.knockUntil) {
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 4).setDepth(this.y - 0.5);
      if (this.carryingProp?.sprite?.active) {
        this.carryingProp.sprite.setPosition(this.x, this.y - 186).setDepth(this.y + 3);
      }
      return;
    }

    // 冲刺期间保持冲刺速度并留残影
    if (now < this.dashUntil) {
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 4).setDepth(this.y - 0.5);
      this.sunShadow?.setPosition(this.x + 18, this.y + 10).setDepth(this.y - 0.8);
      if (this.carryingProp?.sprite?.active) {
        this.carryingProp.sprite.setPosition(this.x, this.y - 186).setDepth(this.y + 3);
      }
      if (now > this.nextGhost) {
        this.nextGhost = now + 48;
        this._spawnDashGhost();
        spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 128);
      }
      return;
    }

    // Pass 54 (M74): Pegasus Boots Sprint-Charge active dash (smashes bushes/pots/barrels & impacts minor foes!)
    if (now < (this.pegasusUntil || 0)) {
      const dirVec = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[this.facing] || [1, 0];
      const oppDown =
        (this.facing === 'left' && (keys?.right?.isDown || keys?.d?.isDown)) ||
        (this.facing === 'right' && (keys?.left?.isDown || keys?.a?.isDown)) ||
        (this.facing === 'up' && (keys?.down?.isDown || keys?.s?.isDown)) ||
        (this.facing === 'down' && (keys?.up?.isDown || keys?.w?.isDown));
      const hitWall = Boolean(
        (this.facing === 'left' && this.body?.blocked?.left) ||
        (this.facing === 'right' && this.body?.blocked?.right) ||
        (this.facing === 'up' && this.body?.blocked?.up) ||
        (this.facing === 'down' && this.body?.blocked?.down)
      );
      if (hitWall) {
        this.pegasusUntil = 0;
        this.setVelocity(-dirVec[0] * 320, -dirVec[1] * 320);
        this.knockUntil = now + 140;
        sfx.shieldBlock?.();
        spawnHitSparks(this.scene, this.x + dirVec[0] * 48, this.y + dirVec[1] * 48 - 28, { tint: 0xffe066, size: 190, duration: 280 });
        this.scene.shakeCamera?.('medium', 120, 0.0035);
        if (typeof document !== 'undefined') document.getElementById('hud-eq-boots-slot')?.classList.remove('gear-active');
        return;
      }
      if (oppDown) {
        this.pegasusUntil = 0;
        if (typeof document !== 'undefined') document.getElementById('hud-eq-boots-slot')?.classList.remove('gear-active');
      } else {
        const pSpd = this.speed * PEGASUS_SPRINT_SPEED_MULT;
        this.setVelocity(dirVec[0] * pSpd, dirVec[1] * pSpd);
        this.setDepth(this.y);
        this.shadow.setPosition(this.x, this.y + 4).setDepth(this.y - 0.5);
        this.sunShadow?.setPosition(this.x + 18, this.y + 10).setDepth(this.y - 0.8);
        if (this.use4Dir) this.anims.play(`sf_hero_walk_${this._dirSuffix()}`, true);
        if (now > this.nextGhost) {
          this.nextGhost = now + 46;
          this._spawnDashGhost();
          spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 148);
        }
        for (const b of (this.scene.breakables || [])) {
          if (b.broken || !b.sprite?.active) continue;
          if (Math.hypot(this.x - b.x, this.y - b.y) < 92) this.scene._shatterBreakable?.(b);
        }
        let bonkedBoss = false;
        eachGroupMember(this.scene.slimeGroup, (s) => {
          if (bonkedBoss || !s || !s.active || s.dead) return;
          if (Math.hypot(this.x - s.x, this.y - s.y) > 108) return;
          if (s.isBoss) {
            bonkedBoss = true;
            this.pegasusUntil = 0;
            this.setVelocity(-dirVec[0] * 340, -dirVec[1] * 340);
            this.knockUntil = now + 150;
            sfx.shieldBlock?.();
            spawnHitSparks(this.scene, s.x, s.y - 36, { tint: 0xffe066, size: 195, duration: 280 });
            return;
          }
          if (!this._pegasusHitSet) this._pegasusHitSet = new Set();
          if (this._pegasusHitSet.has(s)) return;
          this._pegasusHitSet.add(s);
          s.hurt(PEGASUS_IMPACT_DMG, this.x, this.y, { knockMult: 1.45 });
          spawnHitSparks(this.scene, s.x, s.y - 36, { tint: 0xffe066, size: 210, duration: 300 });
          this.scene.floatText?.(s.x, s.y - 115, t('⚡ 飞马冲撞！', '⚡ Pegasus Impact!'), '#ffe066');
          this.scene.hitstop?.(38);
          this.scene.shakeCamera?.('small', 80, 0.0026);
        });
        if (bonkedBoss && typeof document !== 'undefined') {
          document.getElementById('hud-eq-boots-slot')?.classList.remove('gear-active');
        }
        return;
      }
    } else if (this._pegasusActiveUi) {
      this._pegasusActiveUi = false;
      if (typeof document !== 'undefined') document.getElementById('hud-eq-boots-slot')?.classList.remove('gear-active');
    }

    const empowered = now < (this.empowerUntil || 0);
    const gp = this.gamepadInput;
    const jp = computeJumpState(now, this.jumpStartAt, JUMP_DURATION_MS);
    if (jp.airborne) {
      this._jumpZ = jp.zPx;
      const liftUnscaled = jp.zPx / SCALE;
      this.setOrigin(0.5, (FOOT_Y + liftUnscaled) / 192);
      this.body.setOffset(66, 132 + liftUnscaled);
    } else if (this._jumpZ > 0) {
      this._jumpZ = 0;
      this.setOrigin(0.5, FOOT_Y / 192);
      this.body.setOffset(66, 132);
      spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 136);
      sfx.step?.(!!this.scene.def?.ambient);
      this._playToyScalePulse(1.09, 0.90, 60);
      if (this._aerialLandingImpact) {
        this._aerialLandingImpact = false;
        spawnGroundImpact(this.scene, this.x, this.y + 8, { tint: 0xffe066, size: 240 });
        addCameraTrauma(this.scene, 'small');
        if (typeof document !== 'undefined') {
          document.getElementById('hud-eq-feather-slot')?.classList.remove('gear-active');
        }
      }
    }

    const footTx = Math.floor(this.x / 128);
    const footTy = Math.floor((this.y + 4) / 128);
    const footTile = this.scene.def?.grid?.[footTy]?.[footTx];
    this.isSwimming = !jp.airborne && isShallowSwimTile(this.scene.def, footTile);

    const wantShield = !this.carryingProp && !jp.airborne && !this.isSwimming && !!(this.scene._isControlDown?.('shield') || keys?.l?.isDown || keys?.c?.isDown || gp?.shield) && now >= this.attackAnimUntil && now >= this.bowAnimUntil && now >= this.hurtAnimUntil;
    if (wantShield && !this.shielding) {
      this.shielding = true;
      this.shieldRaisedAt = now;
      sfx.shieldRaise?.();
    } else if (!wantShield && this.shielding) {
      this.shielding = false;
    }

    const holdingAttack = !!(this.scene._isControlDown?.('attack') || keys?.j?.isDown || keys?.space?.isDown || gp?.attack);
    const spinBlocked = this.dying || this.carryingProp || this.isSwimming || jp.airborne || this.shielding || now < this.knockUntil || now < this.dashUntil;
    let spinCharging = false;
    if (holdingAttack && !spinBlocked && now >= this.attackAnimUntil) {
      if (!this.spinChargeStartAt) {
        this.spinChargeStartAt = now;
        this._spinReadyChimed = false;
      }
      const sc = computeSpinChargeState({ holdingAttack: true, chargeStartAt: this.spinChargeStartAt, nowMs: now });
      spinCharging = sc.charging;
      if (now >= (this._nextChargeSparkAt || 0)) {
        this._nextChargeSparkAt = now + (sc.ready ? 95 : 135);
        spawnHitSparks(this.scene, this.x, this.y - 36, {
          tint: sc.ready ? 0xfff3a8 : 0xffd257,
          size: sc.ready ? 155 : 96,
          duration: 210,
        });
      }
      if (sc.ready && !this._spinReadyChimed) {
        this._spinReadyChimed = true;
        sfx.chargeReady?.();
        sfx.spinReady?.();
        if (typeof document !== 'undefined') {
          document.getElementById('hud-eq-sword-slot')?.classList.add('spin-ready');
        }
      }
    } else if (this.spinChargeStartAt || this._spinReadyChimed) {
      const shouldUnleash = !holdingAttack && !spinBlocked && this._spinReadyChimed;
      this.spinChargeStartAt = 0;
      this._spinReadyChimed = false;
      if (typeof document !== 'undefined') {
        document.getElementById('hud-eq-sword-slot')?.classList.remove('spin-ready');
      }
      if (shouldUnleash) this.unleashSpinAttack();
    }

    // Pass 54 (M74): Hold Shift / K (320ms) to wind up & launch Pegasus Boots Sprint-Charge (gated by Boots chest in Ch. 5!)
    const holdingDash = !!(this.scene._isControlDown?.('dash') || keys?.shift?.isDown || keys?.k?.isDown || gp?.dash);
    const hasBoots = hasDungeonItem(G, 'boots', { isBossRush: !!this.scene?.isBossRush });
    const pegasusBlocked = !hasBoots || this.dying || this.carryingProp || this.isSwimming || jp.airborne || this.shielding || now < this.knockUntil || now < this.dashUntil || now < (this.pegasusCdUntil || 0);
    if (holdingDash && !pegasusBlocked) {
      if (!this.pegasusChargeStartAt) this.pegasusChargeStartAt = now;
      const pc = computePegasusChargeState({ holdingDash: true, chargeStartAt: this.pegasusChargeStartAt, nowMs: now });
      if (pc.charging && now >= (this._nextPegasusDustAt || 0)) {
        this._nextPegasusDustAt = now + 110;
        spawnRunDust(this.scene, this.x, this.y + 10, this.y - 0.4, 124);
      }
      if (pc.ready) {
        this.pegasusChargeStartAt = 0;
        this.pegasusUntil = now + PEGASUS_SPRINT_MS;
        this.pegasusCdUntil = now + PEGASUS_SPRINT_MS + 420;
        this.invulUntil = Math.max(this.invulUntil, now + 220);
        this._pegasusHitSet = new Set();
        this._pegasusActiveUi = true;
        sfx.chargeReady?.();
        sfx.dash();
        spawnHitSparks(this.scene, this.x, this.y - 24, { tint: 0xffe066, size: 175, duration: 260 });
        if (typeof document !== 'undefined') document.getElementById('hud-eq-boots-slot')?.classList.add('gear-active');
      }
    } else if (this.pegasusChargeStartAt) {
      this.pegasusChargeStartAt = 0;
    }

    const growthMods = computeGrowthModifiers(G);
    const boostArmed = G.growth?.boostArmed || 0;
    const rimMode = this.shielding ? 'shield' : (this._spinReadyChimed ? 'spin' : (boostArmed > 0 ? 'boost' : (empowered ? 'empower' : 'none')));
    if (rimMode !== this._p4RimMode) {
      this._p4RimMode = rimMode;
      if (rimMode === 'shield') {
        setActorRimGlow(this.scene, this, { active: true, color: 0x7fd8ff, outerStrength: 2.0 });
      } else if (rimMode === 'spin') {
        setActorRimGlow(this.scene, this, { active: true, color: 0xfff08a, outerStrength: 2.6 });
      } else if (rimMode === 'boost') {
        setActorRimGlow(this.scene, this, { active: true, color: growthMods.jobAuraTint || 0xffe066, outerStrength: 2.5 });
      } else if (rimMode === 'empower') {
        setActorRimGlow(this.scene, this, { active: true, color: 0xffe47a, outerStrength: 2.2 });
      } else {
        setActorRimGlow(this.scene, this, { active: false });
      }
    }

    const galeActive = now < (this.galeUntil || 0);
    const baseSpeed = this.speed * growthMods.moveSpeedMult * (empowered ? 1.22 : 1) * (galeActive ? 1.15 : 1) * (spinCharging ? 0.80 : 1);
    const speed = this.isSwimming
      ? baseSpeed * SWIM_SPEED_MULT
      : jp.airborne
        ? baseSpeed * 1.12
        : this.shielding
          ? baseSpeed * 0.52
          : (this.carryingProp ? baseSpeed * 0.86 : baseSpeed);
    if (empowered && now >= this.invulUntil && now >= this.dashUntil) {
      this.setTint(0xfff1a8);
    } else if (!empowered && this.tintTopLeft === 0xfff1a8) {
      this.applyBaseTint();
    }
    let ix = 0, iy = 0;
    if (keys?.left?.isDown || keys?.a?.isDown) ix = -1;
    else if (keys?.right?.isDown || keys?.d?.isDown) ix = 1;
    if (keys?.up?.isDown || keys?.w?.isDown) iy = -1;
    else if (keys?.down?.isDown || keys?.s?.isDown) iy = 1;
    if (ix === 0 && iy === 0 && gp && (gp.moveX || gp.moveY)) {
      ix = gp.moveX;
      iy = gp.moveY;
    }
    this.moveIntentX = ix;
    this.moveIntentY = iy;
    let vx = ix * speed, vy = iy * speed;
    const length = Math.hypot(vx, vy);
    if (length > speed) { vx = vx / length * speed; vy = vy / length * speed; }
    this.setVelocity(vx, vy);

    const moving = vx !== 0 || vy !== 0;
    if (moving || this.shielding || this.carryingProp) this.celebrateUntil = 0;
    if (vx > 0) this.facing = 'right';
    else if (vx < 0) this.facing = 'left';
    else if (vy > 0) this.facing = 'down';
    else if (vy < 0) this.facing = 'up';

    if (this.use4Dir) {
      this.setFlipX(false);
      const d = this._dirSuffix();
      if (now < this.hurtAnimUntil) this.anims.play(`sf_hero_hurt_${d}`, true);
      else if (jp.airborne && this.scene.anims?.exists?.(`sf_hero_jump_${d}`)) this.anims.play(`sf_hero_jump_${d}`, true);
      else if (now < this.attackAnimUntil) this.anims.play(`sf_hero_attack_${d}`, true);
      else if (now < this.bowAnimUntil && this.scene.anims?.exists?.(`sf_hero_bow_${d}`)) this.anims.play(`sf_hero_bow_${d}`, true);
      else if (this.isSwimming && this.scene.anims?.exists?.(`sf_hero_swim_${d}`)) this.anims.play(`sf_hero_swim_${d}`, true);
      else if (this.carryingProp && this.scene.anims?.exists?.(`sf_hero_lift_${d}`)) this.anims.play(`sf_hero_lift_${d}`, true);
      else if (this.shielding && this.scene.anims?.exists?.(`sf_hero_shield_${d}`)) this.anims.play(`sf_hero_shield_${d}`, true);
      else if (now < (this.pushingUntil || 0) && moving && this.scene.anims?.exists?.(`sf_hero_push_${d}`)) this.anims.play(`sf_hero_push_${d}`, true);
      else if (!moving && now < (this.celebrateUntil || 0) && this.scene.anims?.exists?.('sf_hero_item_get')) this.anims.play('sf_hero_item_get', true);
      else if (!moving && now < (this.celebrateUntil || 0) && this.scene.anims?.exists?.('sf_hero_lift_south')) this.anims.play('sf_hero_lift_south', true);
      else this.anims.play(moving ? `sf_hero_walk_${d}` : `sf_hero_idle_${d}`, true);
    } else {
      this.setFlipX(this.facing === 'left');
      if (now < this.attackAnimUntil) this.anims.play('ts_warrior_attack', true);
      else this.anims.play(moving ? 'ts_warrior_run' : 'ts_warrior_idle', true);
    }

    this.setDepth(this.y);
    const shScale = jp.airborne ? jp.shadowScale : 1;
    this.shadow
      .setPosition(this.x, this.y + 4)
      .setDisplaySize(124 * shScale, 58 * shScale)
      .setAlpha(this.isSwimming ? 0.22 : 0.50 * shScale)
      .setDepth(this.y - 0.5);
    if (this.sunShadow) {
      this.sunShadow
        .setPosition(this.x + 20, this.y + 12)
        .setAlpha(this.isSwimming ? 0 : 0.32 * shScale)
        .setDepth(this.y - 0.8);
    }
    if (this.carryingProp?.sprite?.active) {
      const bob = moving ? Math.sin(now * 0.018) * 5 : 0;
      this.carryingProp.sprite.setPosition(this.x, this.y - 186 + bob).setDepth(this.y + 3);
    }

    if (this.isSwimming && moving && now > this._nextSwimRipple) {
      this._nextSwimRipple = now + 240;
      spawnWaterRipple(this.scene, this.x, this.y + 10, this.y - 0.6);
      if (now > (this._nextSwimSfx || 0)) {
        this._nextSwimSfx = now + 480;
        sfx.swimStroke?.();
      }
    }

    // Walk-cycle-synced terrain-aware footfalls (frames 1 & 4 plant feet -> dust on paths/stone, leaf on turf, ripple by ponds!)
    if (moving && !jp.airborne && !this.isSwimming) {
      const frameIdx = Number(this.anims?.currentFrame?.index ?? -1);
      const footPlant = this.use4Dir && (frameIdx === 2 || frameIdx === 5) && frameIdx !== this._lastFootFrame;
      if (footPlant || (!this.use4Dir && now > this.nextDust)) {
        this._lastFootFrame = frameIdx;
        this.nextDust = now + 220;
        const def = this.scene.def;
        const tx = Math.floor(this.x / 128);
        const ty = Math.floor((this.y + 6) / 128);
        const tile = def?.grid?.[ty]?.[tx];
        if (isCoastalSandAt(def, this.x, this.y + 8)) {
          this._sandStepParity = (this._sandStepParity || 0) + 1;
          spawnSandFootprint(this.scene, this.x, this.y + 10, this.facing, this._sandStepParity);
          spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 86);
        } else if (!def?.ambient && isNearWaterTile(def, this.x, this.y + 8)) {
          spawnWaterRipple(this.scene, this.x, this.y + 10, this.y - 0.6);
        } else if (!def?.ambient && (tile === T.GRASS || tile === T.GRASS2 || tile === T.GRASS3 || tile === T.GRASS4 || tile === T.FLOWER)) {
          if (Math.random() < 0.55) spawnPaintedLeafBurst(this.scene, this.x, this.y + 6, { count: 1, spread: 42 });
          spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 96);
        } else {
          spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 132);
        }
      }
      if (now > this.nextStepSfx) {
        this.nextStepSfx = now + 260;
        sfx.step?.(!!this.scene.def?.ambient);
      }
    } else {
      this._lastFootFrame = -1;
    }
  }

  canDash(now = this.scene?.time?.now ?? 0) {
    return !this.dying && !transitionRunning() && !this.scene?.settling && now >= this.knockUntil && now >= this.dashCdUntil;
  }

  canSkill(now = this.scene?.time?.now ?? 0) {
    return !this.dying && !transitionRunning() && !this.scene?.settling && now >= this.skillCdUntil && !!activeSkill(G);
  }

  canAttack(now = this.scene?.time?.now ?? 0) {
    return !this.dying && !transitionRunning() && !this.scene?.settling && !this.isSwimming && now >= this.attackCdUntil;
  }

  isJumping(now = this.scene?.time?.now ?? 0) {
    return now < this.jumpUntil;
  }

  clearsFloorHazards(now = this.scene?.time?.now ?? 0) {
    return this.isJumping(now) && computeJumpState(now, this.jumpStartAt, JUMP_DURATION_MS).clearsGroundHazards;
  }

  canJump(now = this.scene?.time?.now ?? 0) {
    return !this.dying && !transitionRunning() && !this.scene?.settling && !this.carryingProp && !this.isSwimming && now >= this.knockUntil && now >= this.jumpCdUntil;
  }

  canBow(now = this.scene?.time?.now ?? 0) {
    return !this.dying && !transitionRunning() && !this.scene?.settling && !this.carryingProp && !this.isSwimming && now >= this.knockUntil && now >= this.bowCdUntil;
  }

  canBoomerang(now = this.scene?.time?.now ?? 0) {
    return !this.dying && !transitionRunning() && !this.scene?.settling && !this.carryingProp && !this.isSwimming && !this.scene?.heroBoomerang?.active && now >= this.knockUntil && now >= this.boomerangCdUntil;
  }

  tryBoomerang() {
    const scene = this.scene;
    const now = scene.time.now;
    if (!hasDungeonItem(G, 'boomerang', { isBossRush: !!scene?.isBossRush })) {
      scene.floatText?.(this.x, this.y - 140, t(`🔒 ${DUNGEON_ITEMS.boomerang.nameZh}将在第 3 章迷宫宝箱解锁`, `🔒 Find ${DUNGEON_ITEMS.boomerang.nameEn} in Ch.3 Dungeon`), '#e2d5f5');
      return false;
    }
    if (!this.canBoomerang(now)) return false;
    this.shielding = false;
    this.celebrateUntil = 0;
    this.attackAnimUntil = now + 180;
    this.boomerangCdUntil = now + BOOMERANG_COOLDOWN_MS;
    sfx.boomerangThrow?.();
    if (this.use4Dir && scene.anims?.exists?.(`sf_hero_attack_${this._dirSuffix()}`)) {
      this.anims.play(`sf_hero_attack_${this._dirSuffix()}`, true);
    }
    scene.spawnHeroBoomerang?.(this.x, this.y - 40, this.facing);
    return true;
  }

  tryJump() {
    const scene = this.scene;
    const now = scene.time.now;
    if (!hasDungeonItem(G, 'feather', { isBossRush: !!scene?.isBossRush })) {
      scene.floatText?.(this.x, this.y - 140, t(`🔒 ${DUNGEON_ITEMS.feather.nameZh}将在第 4 章迷宫宝箱解锁`, `🔒 Find ${DUNGEON_ITEMS.feather.nameEn} in Ch.4 Dungeon`), '#e2d5f5');
      return false;
    }
    if (!this.canJump(now)) return false;
    this.shielding = false;
    this.celebrateUntil = 0;
    this.jumpStartAt = now;
    this.jumpUntil = now + JUMP_DURATION_MS;
    this.jumpCdUntil = now + JUMP_COOLDOWN_MS;
    sfx.jumpFeather?.();
    spawnRunDust(scene, this.x, this.y + 8, this.y - 0.4, 152);
    if (this.use4Dir && scene.anims?.exists?.(`sf_hero_jump_${this._dirSuffix()}`)) {
      this.anims.play(`sf_hero_jump_${this._dirSuffix()}`, true);
    }
    this._playToyScalePulse(1.07, 0.92, 56);
    return true;
  }

  tryBow() {
    const scene = this.scene;
    const now = scene.time.now;
    if (!hasDungeonItem(G, 'bow', { isBossRush: !!scene?.isBossRush })) {
      scene.floatText?.(this.x, this.y - 140, t(`🔒 ${DUNGEON_ITEMS.bow.nameZh}将在第 2 章洞窟宝箱解锁`, `🔒 Find ${DUNGEON_ITEMS.bow.nameEn} in Ch.2 Cavern`), '#e2d5f5');
      return false;
    }
    if (!this.canBow(now)) return false;
    this.shielding = false;
    this.celebrateUntil = 0;
    const growthMods = computeGrowthModifiers(G);
    this.bowAnimUntil = now + BOW_ANIM_MS;
    this.bowCdUntil = now + Math.round(BOW_COOLDOWN_MS * growthMods.bowCdMult);
    sfx.bowShoot?.();
    if (this.use4Dir && scene.anims?.exists?.(`sf_hero_bow_${this._dirSuffix()}`)) {
      this.anims.play(`sf_hero_bow_${this._dirSuffix()}`, true);
    }
    scene.spawnHeroArrow?.(this.x, this.y - 44, this.facing, now < (this.empowerUntil || 0));
    return true;
  }

  tryDash() {
    const scene = this.scene;
    const now = scene.time.now;
    if (!this.canDash(now)) return false;
    const k = scene.keys;
    let dx = 0, dy = 0;
    if (k?.left?.isDown || k?.a?.isDown) dx = -1;
    else if (k?.right?.isDown || k?.d?.isDown) dx = 1;
    if (k?.up?.isDown || k?.w?.isDown) dy = -1;
    else if (k?.down?.isDown || k?.s?.isDown) dy = 1;
    if (dx === 0 && dy === 0 && this.gamepadInput && (this.gamepadInput.moveX || this.gamepadInput.moveY)) {
      dx = this.gamepadInput.moveX;
      dy = this.gamepadInput.moveY;
    }
    if (dx === 0 && dy === 0) {
      const f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[this.facing] || [1, 0];
      [dx, dy] = f;
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len; dy /= len;
    }
    this.shielding = false;
    if (this._jumpZ > 0) {
      this._jumpZ = 0;
      this.jumpUntil = 0;
      this.setOrigin(0.5, FOOT_Y / 192);
      this.body.setOffset(66, 132);
    }
    if (this._squashTween) { this._squashTween.stop(); this._squashTween = null; }
    this.setScale(SCALE, SCALE);
    const growthMods = computeGrowthModifiers(G);
    this.dashUntil = now + 175;
    this.dashCdUntil = now + Math.round((now < (this.galeUntil || 0) ? 560 : 820) * growthMods.dashCdMult);
    this.invulUntil = Math.max(this.invulUntil, now + 240 + growthMods.dashIFrameBonusMs);
    this.setVelocity(dx * this.speed * 2.25, dy * this.speed * 2.25);
    sfx.dash();
    this._spawnDashGhost();
    spawnRunDust(scene, this.x, this.y + 8, this.y - 0.4, 165);
    scene.notifyDojoAction?.('dash', this.x, this.y);
    return true;
  }

  trySkill() {
    const scene = this.scene;
    const now = scene.time.now;
    if (!this.canSkill(now)) return false;
    const sk = activeSkill(G);
    if (!sk) return false;
    this.shielding = false;
    const relicMods = getRelicModifiers(G);
    const growthMods = computeGrowthModifiers(G);
    const boost = consumeArmedBoost(G);
    const clarityMult = now < (this.clarityUntil || 0) ? 0.55 : 1;
    const effectiveCd = Math.round(sk.cooldownMs * (relicMods.skillCooldownMult || 1) * growthMods.skillCdMult * clarityMult);
    this.skillCdUntil = now + effectiveCd;
    this.attackAnimUntil = now + 280;
    if (boost.spent > 0) {
      sfx.chargeReady?.();
      spawnGroundImpact(scene, this.x, this.y, { tint: 0xffe066, size: Math.round(320 * boost.radiusMult) });
      scene.shakeCamera?.('medium', 120, 0.0038);
      if (growthMods.celestialEchoHeal && G.hearts < G.maxHearts) {
        healHearts(0.5);
      }
    }
    sfx.skillCast();
    if (this.use4Dir) this.anims.play(`sf_hero_attack_${this._dirSuffix()}`, true);
    const hcDmgMult = hardcoreModifiers(G.hardcore).playerDamageMult || 1;
    castSkill(scene, this, sk.id, {
      fxDepth: fixedFxDepth,
      groundImpact: spawnGroundImpact,
      darkMatterBurst: spawnDarkMatterBurst,
      bonusDmg: Math.round((sk.damage + growthMods.skillBonusDmg + boost.bonusDmg) * hcDmgMult) - sk.damage,
      radiusMult: boost.radiusMult,
      auraTint: boost.spent > 0 ? 0xffe066 : growthMods.jobAuraTint,
      healBonus: growthMods.healBonus,
      healPlayer: (n) => {
        if (G.hearts < G.maxHearts) {
          healHearts(n);
          sfx.heal();
        }
      },
    });
    if (typeof document !== 'undefined') {
      document.dispatchEvent(new CustomEvent('pyquest:skill-cd', { detail: { cooldownMs: effectiveCd } }));
    }
    const castLabel = boost.maxBoost
      ? t(`⚡ 满额增幅 · ${sk.nameZh}！`, `⚡ MAX BOOST · ${sk.nameEn}!`)
      : boost.spent > 0
        ? t(`⚡ 增幅×${boost.spent} · ${sk.nameZh}`, `⚡ BOOST ×${boost.spent} · ${sk.nameEn}`)
        : t(sk.nameZh, sk.nameEn);
    scene.floatText(this.x, this.y - 160, castLabel, '#ffe066');
    return true;
  }

  tryAttack() {
    const scene = this.scene;
    const now = scene.time.now;
    if (!this.canAttack(now)) return false;
    if (this.carryingProp) {
      scene.throwCarriedBarrel?.();
      return true;
    }
    const step = nextComboStep(this.comboStep, this.lastAttackAt, now);
    this.comboStep = step;
    this.lastAttackAt = now;
    const spec = COMBO_SPECS[step] || COMBO_SPECS[1];

    const growthMods = computeGrowthModifiers(G);
    const boost = consumeArmedBoost(G);
    this.shielding = false;
    this.attackCdUntil = now + Math.round(340 * growthMods.attackCdMult);
    this.attackAnimUntil = now + 260;
    if (boost.spent > 0) sfx.chargeReady?.();
    sfx.swing(step);
    if (this.use4Dir) this.anims.play(`sf_hero_attack_${this._dirSuffix()}`, true);

    // Subtle toy-like attack squash anchored strictly to constant SCALE (t=0 preserves SCALE synchronously)
    if (scene.tweens) {
      if (this._squashTween) { this._squashTween.stop(); this._squashTween = null; }
      this._squashTween = scene.tweens.add({
        targets: this,
        scaleX: { from: SCALE, to: SCALE * (step === 3 ? 1.12 : 1.07) },
        scaleY: { from: SCALE, to: SCALE * (step === 3 ? 0.90 : 0.94) },
        duration: 62,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          this._squashTween = null;
          if (this.active) this.setScale(SCALE, SCALE);
        },
      });
    }

    const offsets = { down: [0, 104], up: [0, -112], left: [-116, 0], right: [116, 0] };
    const [ox, oy] = offsets[this.facing] || offsets.right;
    const cloak = getActiveCloak(G);
    const finisherExtra = step === 3 ? growthMods.finisherBonusDmg : 0;
    const hcDmgMult = hardcoreModifiers(G.hardcore).playerDamageMult || 1;
    const baseDmg = ((now < (this.empowerUntil || 0) ? 2 : 1) + spec.dmgBonus + finisherExtra + boost.bonusDmg) * hcDmgMult;
    const aerial = evaluateAerialJumpSlash({ isAirborne: this.isJumping(now), baseDmg, baseReachMult: spec.reachMult * growthMods.swordReachMult * (boost.spent > 0 ? 1.12 : 1) });
    const slashTint = boost.spent > 0
      ? 0xffe066
      : (step === 3 || aerial.isAerial)
        ? (cloak?.tint || growthMods.jobAuraTint || 0xffe985)
        : (cloak?.tint || growthMods.jobAuraTint || null);

    if (aerial.isAerial && scene.textures?.exists('sf_vfx_gold_sweep')) {
      const rot = { right: 0, down: 90, left: 180, up: -90 }[this.facing] || 0;
      const sweep = scene.add.image(this.x + ox, this.y + oy - 44, 'sf_vfx_gold_sweep')
        .setDisplaySize(230, 190).setAngle(rot).setAlpha(0.95).setDepth(this.depth + 12);
      scene.tweens?.add({
        targets: sweep, scaleX: sweep.scaleX * 1.24, scaleY: sweep.scaleY * 1.24, alpha: 0,
        duration: 240, ease: 'Cubic.easeOut', onComplete: () => sweep.destroy(),
      });
      this._aerialLandingImpact = true;
      if (typeof document !== 'undefined') {
        document.getElementById('hud-eq-feather-slot')?.classList.add('gear-active');
      }
    } else if (scene.textures?.exists('vfx_gold_sweep')) {
      spawnSwordSlash(scene, this.x + ox, this.y + oy - 36, this.facing, this.depth, { step, tint: slashTint });
    } else {
      const slash = scene.add.sprite(this.x + ox, this.y + oy - 40, 'slash_0')
        .setDisplaySize(210 * spec.arcScale, 210 * spec.arcScale)
        .setDepth(this.depth + 10);
      if (this.facing === 'left') slash.setFlipX(true);
      if (this.facing === 'up') slash.setRotation(-Math.PI / 2);
      if (this.facing === 'down') slash.setRotation(Math.PI / 2);
      slash.play('slash');
      slash.once('animationcomplete', () => slash.destroy());
    }
    if (step === 3 || aerial.isAerial || boost.spent > 0) {
      spawnHitSparks(scene, this.x + ox, this.y + oy - 36, { tint: boost.spent > 0 ? 0xffe066 : (growthMods.jobAuraTint || 0xffe985), size: boost.spent > 0 ? 280 : 230, duration: 360 });
    }
    if (boost.spent > 0) {
      spawnGroundImpact(scene, this.x + ox, this.y + oy, { tint: 0xffe066, size: 280 });
      scene.floatText?.(this.x, this.y - 165, boost.maxBoost ? t('⚡ 满额增幅斩！', '⚡ MAX BOOST SLASH!') : t(`⚡ 增幅×${boost.spent} 斩！`, `⚡ BOOST ×${boost.spent}!`), '#ffe066');
    }
    spawnRunDust(scene, this.x, this.y + 8, this.y - 0.4, (step === 3 || aerial.isAerial) ? 156 : 118);

    // 攻击判定：矩形相交检测（确定性，避免物理刚体同步问题）
    const wide = this.facing === 'left' || this.facing === 'right';
    const w = Math.round((wide ? 250 : 170) * aerial.reachMult);
    const h = Math.round((wide ? 170 : 250) * aerial.reachMult);
    const rect = new Phaser.Geom.Rectangle(this.x + ox - w / 2, this.y + oy - h / 2, w, h);
    this.scene.applyAttack(rect, aerial.totalDmg, null, { knockMult: spec.knockMult, comboStep: step, isAerial: aerial.isAerial, boosted: boost.spent > 0 });
    if (aerial.isAerial) {
      scene.floatText?.(this.x, this.y - 170, t('🪶 飞羽跳劈！', '🪶 Aerial Slash!'), '#ffe066');
    }
    return true;
  }

  unleashSpinAttack() {
    const scene = this.scene;
    if (!scene || this.dying || transitionRunning() || scene.settling) return false;
    const now = scene.time.now;
    this.shielding = false;
    this.spinChargeStartAt = 0;
    this._spinReadyChimed = false;
    if (typeof document !== 'undefined') {
      document.getElementById('hud-eq-sword-slot')?.classList.remove('spin-ready');
    }
    this.attackCdUntil = now + 380;
    this.attackAnimUntil = now + 290;
    this.invulUntil = Math.max(this.invulUntil, now + 210);
    if (this.use4Dir) this.anims.play(`sf_hero_attack_${this._dirSuffix()}`, true);
    this._playToyScalePulse(1.13, 0.88, 70);
    const growthMods = computeGrowthModifiers(G);
    const boost = consumeArmedBoost(G);
    const hcDmgMult = hardcoreModifiers(G.hardcore).playerDamageMult || 1;
    const dmg = ((now < (this.empowerUntil || 0) ? 3 : 2) + growthMods.finisherBonusDmg + boost.bonusDmg) * hcDmgMult;
    const spinRadius = Math.round(SPIN_SLASH_RADIUS * boost.radiusMult);
    if (boost.spent > 0) sfx.chargeReady?.();
    applyWorldSpinAttack(scene, this.x, this.y, spinRadius, dmg);
    return true;
  }

  takeDamage(amount, sx, sy) {
    const scene = this.scene;
    const now = scene.time.now;
    if (this.dying || transitionRunning() || scene.settling || now < this.invulUntil) return;

    const growthMods = computeGrowthModifiers(G);
    const guard = evaluateShieldGuard({
      shielding: this.shielding,
      shieldRaisedAt: this.shieldRaisedAt,
      guardCdUntil: this.guardCdUntil,
      now,
      facing: this.facing,
      heroX: this.x,
      heroY: this.y,
      sourceX: sx,
      sourceY: sy,
      perfectWindowBonusMs: growthMods.guardWindowBonusMs,
    });
    if (guard.blocked) {
      this.guardCdUntil = guard.nextGuardCdUntil;
      this.invulUntil = Math.max(this.invulUntil, now + (guard.perfect ? 380 : 260));
      sfx.shieldBlock?.();
      spawnHitSparks(scene, this.x, this.y - 36, {
        tint: guard.perfect ? 0xffe066 : 0x8cf5ff,
        size: guard.perfect ? 220 : 175,
        duration: 320,
      });
      const angle = Phaser.Math.Angle.Between(sx ?? this.x, sy ?? this.y, this.x, this.y);
      this.knockUntil = now + 90;
      this.setVelocity(Math.cos(angle) * 440, Math.sin(angle) * 440);
      scene.time?.delayedCall?.(90, () => { if (!this.dying && this.active) this.setVelocity(0, 0); });
      scene.hitstop?.(guard.perfect ? 45 : 28);
      if (guard.perfect) {
        this.empowerUntil = Math.max(this.empowerUntil || 0, now + 4000);
        addBoostPoints(G, 1);
        scene.floatText?.(this.x, this.y - 150, t('🛡️ 完美格挡！+1 BP', '🛡️ PERFECT GUARD! +1 BP'), '#ffe066');
      } else {
        scene.floatText?.(this.x, this.y - 150, t('🛡️ 格挡！', '🛡️ BLOCKED!'), '#8cf5ff');
      }
      return;
    }

    const effectiveAmount = Math.max(1, Math.round(amount * (hardcoreModifiers(G.hardcore).enemyDamageMult || 1)));
    G.hearts -= effectiveAmount;
    if (scene.onPlayerDamaged) scene.onPlayerDamaged(effectiveAmount);
    if (scene.ch && !scene.ch.isBossRush && G.chapterStats?.[scene.ch.id]) {
      G.chapterStats[scene.ch.id].damageTaken = (G.chapterStats[scene.ch.id].damageTaken || 0) + effectiveAmount;
    }
    updateHud();
    sfx.hurt();
    spawnHitSparks(scene, this.x, this.y - 40, { tint: 0xff8a8a, size: 170, duration: 340 });
    spawnRunDust(scene, this.x, this.y + 8, this.y - 0.4, 148);
    addCameraTrauma(scene, 'large');
    if (loadScreenShakeEnabled()) {
      scene.cameras.main.shake(120, 0.004);
      scene.cameras.main.zoomTo(0.78, 70, 'Sine.easeOut');
      scene.time.delayedCall(100, () => scene.cameras.main.zoomTo(0.7, 140));
    }

    // 击退 + 受击帧
    const angle = Phaser.Math.Angle.Between(sx, sy, this.x, this.y);
    this.knockUntil = now + 140;
    this.hurtAnimUntil = now + 260;
    if (this.use4Dir) this.anims.play(`sf_hero_hurt_${this._dirSuffix()}`, true);
    this.setVelocity(Math.cos(angle) * 1520, Math.sin(angle) * 1520);
    scene.time.delayedCall(140, () => { if (!this.dying) this.setVelocity(0, 0); });

    // 无敌闪烁
    this.invulUntil = now + 1000 + growthMods.hurtIFrameBonusMs;
    this.setTint(0xff8a8a);
    scene.tweens.add({
      targets: this, alpha: 0.25, duration: 90, yoyo: true, repeat: 5,
      onComplete: () => { if (!this.dying && this.active) { this.applyBaseTint(); this.setAlpha(1); } },
    });

    if (G.hearts <= 0) {
      const rev = tryConsumeFairyRevival(G);
      if (rev.revived) {
        this.invulUntil = Math.max(this.invulUntil, now + 1600);
        this.empowerUntil = Math.max(this.empowerUntil || 0, now + 6000);
        updateHud();
        saveGame();
        sfx.innRest?.();
        sfx.heal?.();
        spawnGroundImpact(scene, this.x, this.y + 8, { tint: 0x7ef2ff, size: 320 });
        spawnHitSparks(scene, this.x, this.y - 36, { tint: 0xffe680, size: 250, duration: 480 });
        scene.floatText?.(
          this.x,
          this.y - 165,
          t(`🧚 星光复苏！+${rev.restoredHearts} ❤`, `🧚 Fairy Revival! +${rev.restoredHearts} ❤`),
          '#8cf5ff',
        );
        return;
      }
      this.die();
    }
  }

  die() {
    if (this.dying) return;
    this.dying = true;
    this._jumpZ = 0;
    this.jumpUntil = 0;
    if (this._squashTween) { this._squashTween.stop(); this._squashTween = null; }
    this.setScale(SCALE, SCALE);
    this.setOrigin(0.5, FOOT_Y / 192);
    this.body?.setOffset?.(66, 132);
    if (this.carryingProp?.sprite?.active) this.carryingProp.sprite.destroy();
    this.carryingProp = null;
    this.setVelocity(0, 0);
    sfx.die();
    if (this.scene.anims?.exists('sf_hero_defeat')) {
      this.anims.play('sf_hero_defeat', true);
    } else {
      this.anims.stop();
    }
    this.setTint(0x888888);
    const scene = this.scene;
    if (scene.onPlayerDeath) {
      scene.onPlayerDeath();
      return;
    }
    const ch = scene.ch;
    if (wipeTransition(() => {
      G.hearts = G.maxHearts;
      updateHud();
      scene.scene.start(ch.fieldKey, { spawn: ch.id === 1 ? 'start' : 'fromPrev' });
    })) {
      scene._wipeId = currentTransitionId();
    }
  }
}
