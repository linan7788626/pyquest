// ============================================================
// BossMossGuardian (Ancient Moss & Waterfall Guardian — Ch. 6 C6L & Boss Rush Stage 3)
// - Full 8-frame 256×256 animated boss (sf_boss_moss_guardian)
// - Alternates Verdant Root-Slam Shockwave (vaultable via Roc's Feather Jump U/Z)
//   and Waterfall Spore Volley (3 / 5 parryable turquoise spore orbs)
// - Honors hp = 10, knockUntil (pinBoss), bossShielded, and Phase-2 enrage
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { hardcoreModifiers } from '../core/combat.js';
import { computeShockwaveRingHit } from '../core/bossPatterns.js';
import { bossMaxHpFor, drawFilledGroundTelegraph } from '../core/bossGrammar.js';
import { unlockBounty } from '../core/bounties.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import { Slime } from './Slime.js';
import { t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { spawnBossExplosion, spawnGroundImpact, spawnHitSparks } from '../display/softVfx.js';

export class BossMossGuardian extends Slime {
  constructor(scene, x, y) {
    super(scene, x, y);
    const hasMoss = !!scene.textures?.exists('sf_boss_moss_guardian');
    if (hasMoss) {
      this.setTexture('sf_boss_moss_guardian');
      this.baseScale = 2.44;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 216 / 256);
      this.body.setSize(108, 48).setOffset(74, 174);
    } else if (scene.textures?.exists('sf_boss_golem')) {
      this.setTexture('sf_boss_golem');
      this.baseScale = 2.44;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 216 / 256);
      this.body.setSize(108, 48).setOffset(74, 174);
    } else {
      this.setTexture('warrior_purple_idle');
      this.baseScale = 1.25;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 136 / 192);
      this.body.setSize(150, 65).setOffset(165, 330);
    }
    this.hasMossAnim = hasMoss && !!scene.anims?.exists('sf_boss_moss_idle');
    this.slamAnimUntil = 0;
    this.hurtAnimUntil = 0;
    if (this.hasMossAnim) this.play('sf_boss_moss_idle', true);
    else this.anims.stop();

    this.bossArchetype = 'moss_guardian';
    const maxHp = bossMaxHpFor('moss_guardian', { isBossRush: !!scene.isBossRush });
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.isBoss = true;
    this.chaseSpeed = Math.round(255 * hardcoreModifiers(G.hardcore).enemySpeedMult);
    this.accentTint = 0xffffff;
    this.nextActionAt = scene.time.now + 2400;
    this.actionParity = 0;
    this.teleUntil = 0;
    this.ringGfx = null;
    this.shockwave = null;
    this.shockwaveGfx = null;

    if (G.progress[scene.ch.id]?.bossShielded) this.setTint(0x9fb8ff);
    else this.clearTint();
    this.shadow.setDisplaySize(318, 148);
    if (this._p4Outline) this._p4Outline.thickness = 2.0;

    const shardKey = scene.textures?.exists('sf_hud_shard') ? 'sf_hud_shard' : 'shard';
    this.crest = scene.add.image(x, y - 338, shardKey)
      .setDisplaySize(84, 84).setTint(0x66f2c4).setDepth(this.y + 1);
    scene.events?.once('shutdown', () => {
      if (this.ringGfx) { this.ringGfx.destroy(); this.ringGfx = null; }
      if (this.shockwaveGfx) { this.shockwaveGfx.destroy(); this.shockwaveGfx = null; }
      this.shockwave = null;
    });
  }

  _stepShockwave(now, p) {
    const sw = this.shockwave;
    if (!sw) return;
    const elapsed = now - sw.startAt;
    if (elapsed > sw.durationMs) {
      if (this.shockwaveGfx) { this.shockwaveGfx.destroy(); this.shockwaveGfx = null; }
      this.shockwave = null;
      return;
    }
    const progress = Math.max(0, Math.min(1, elapsed / sw.durationMs));
    const curR = progress * sw.maxRadius;
    if (this.shockwaveGfx) {
      this.shockwaveGfx.clear();
      this.shockwaveGfx.lineStyle(12 * (1 - progress * 0.45), sw.color, 0.86 * (1 - progress * 0.35));
      this.shockwaveGfx.strokeCircle(sw.x, sw.y, curR);
      this.shockwaveGfx.lineStyle(4, 0xd8fff2, 0.58 * (1 - progress * 0.4));
      this.shockwaveGfx.strokeCircle(sw.x, sw.y, Math.max(4, curR - 6));
    }
    if (p && !p.dying && !sw.resolved) {
      const dist = Phaser.Math.Distance.Between(sw.x, sw.y, p.x, p.y);
      const res = computeShockwaveRingHit({
        dist,
        elapsedMs: elapsed,
        durationMs: sw.durationMs,
        maxRadius: sw.maxRadius,
        bandHalfWidth: 56,
        isAirborne: !!p.clearsFloorHazards?.(now),
        isDashing: now < (p.dashUntil || 0),
      });
      if (res.vaulted) {
        sw.resolved = true;
        sfx.jumpFeather?.();
        this.scene.floatText?.(p.x, p.y - 145, t('🪶 飞羽跃震波！', '🪶 Vaulted Shockwave!'), '#8cf5ff');
        if (unlockBounty(G, 'sky_vaulter')) saveGame();
      } else if (res.hit) {
        sw.resolved = true;
        p.takeDamage(1, sw.x, sw.y);
      }
    }
  }

  _startRootSlam() {
    const scene = this.scene;
    const now = scene.time.now;
    this.teleUntil = now + 680;
    this.nextActionAt = now + (this.enraged ? 2800 : 3700);
    if (this.hasMossAnim && scene.anims?.exists('sf_boss_moss_windup')) {
      this.play('sf_boss_moss_windup', true);
    }
    const radius = this.enraged ? 380 : 335;
    this._teleStartAt = now;
    this._teleDurationMs = 680;
    this._teleRadius = radius;
    if (this.ringGfx) { this.ringGfx.destroy(); this.ringGfx = null; }
    const g = scene.add.graphics().setDepth(this.y - 1);
    drawFilledGroundTelegraph(g, { x: this.x, y: this.y, maxRadius: radius, progress: 0.08, color: 0x52e5b8 });
    this.ringGfx = g;

    scene.time.delayedCall(680, () => {
      if (this.ringGfx) { this.ringGfx.destroy(); this.ringGfx = null; }
      if (this.dead || !this.active || scene.time.now < this.knockUntil) return;
      sfx.openGate();
      if (this.hasMossAnim && scene.anims?.exists('sf_boss_moss_slam')) {
        this.slamAnimUntil = scene.time.now + 380;
        this.play('sf_boss_moss_slam', true);
      }
      if (scene.shakeCamera) scene.shakeCamera('large', 210, 0.0055);
      else scene.cameras?.main?.shake?.(210, 0.0055);
      spawnGroundImpact(scene, this.x, this.y, { tint: 0x66f2c4, size: 460 });
      if (this.shockwaveGfx) { this.shockwaveGfx.destroy(); this.shockwaveGfx = null; }
      this.shockwaveGfx = scene.add.graphics().setDepth(this.y - 0.6);
      this.shockwave = {
        x: this.x,
        y: this.y,
        startAt: scene.time.now,
        durationMs: 390,
        maxRadius: radius,
        color: 0x66f2c4,
        resolved: false,
      };
    });
  }

  _startSporeVolley(p) {
    const scene = this.scene;
    const now = scene.time.now;
    this.teleUntil = now + 420;
    this.nextActionAt = now + (this.enraged ? 2600 : 3400);
    if (this.hasMossAnim && scene.anims?.exists('sf_boss_moss_windup')) {
      this.play('sf_boss_moss_windup', true);
    }
    spawnHitSparks(scene, this.x, this.y - 76, { tint: 0x62f5c8, size: 170, duration: 360 });
    scene.time.delayedCall(420, () => {
      if (this.dead || !this.active || scene.time.now < this.knockUntil || !scene.spawnEnemyProjectile) return;
      if (this.hasMossAnim && scene.anims?.exists('sf_boss_moss_slam')) {
        this.slamAnimUntil = scene.time.now + 320;
        this.play('sf_boss_moss_slam', true);
      }
      const tp = scene.player || p;
      const baseAngle = tp ? Phaser.Math.Angle.Between(this.x, this.y - 54, tp.x, tp.y) : Math.PI / 2;
      const count = this.enraged ? 5 : 3;
      const half = (count - 1) / 2;
      const step = 0.28;
      for (let i = 0; i < count; i++) {
        const ang = baseAngle + (i - half) * step;
        scene.spawnEnemyProjectile(this.x, this.y - 54, ang, {
          speed: this.enraged ? 570 : 510,
          tint: 0x62f5c8,
          radius: 24,
          lifeMs: 2200,
          waveAmp: 18,
          kind: 'orb',
        });
      }
      sfx.skillCast?.();
    });
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil || now < (this.staggeredUntil || 0)) {
      if (now < (this.staggeredUntil || 0) && now >= this.knockUntil) this.setVelocity(0, 0);
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
      if (this.crest) this.crest.setPosition(this.x, this.y - 270 + Math.sin(now / 420) * 12).setDepth(this.y + 1);
      return;
    }

    const p = this.scene.player;
    this._stepShockwave(now, p);
    const shielded = G.progress[this.scene.ch.id]?.bossShielded;

    if (shielded) {
      this.setVelocity(0, 0);
      if (this.hasMossAnim) this.play('sf_boss_moss_idle', true);
    } else if (now < this.teleUntil) {
      this.setVelocity(0, 0);
      if (this.ringGfx) {
        const prog = (now - (this._teleStartAt || now)) / Math.max(1, this._teleDurationMs || 680);
        drawFilledGroundTelegraph(this.ringGfx, { x: this.x, y: this.y, maxRadius: this._teleRadius || 335, progress: prog, color: 0x52e5b8 });
      }
      const sh = 1 + Math.sin(now / 28) * 0.05;
      if (!this._recoiling) this.setScale(this.baseScale * sh, this.baseScale * (2 - sh));
    } else if (p && !p.dying) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      const speed = this.enraged ? this.chaseSpeed * 1.32 : this.chaseSpeed;
      this.scene.physics.moveTo(this, p.x, p.y, speed);
      if (this.hasMossAnim && now >= this.slamAnimUntil && now >= this.hurtAnimUntil) {
        this.play('sf_boss_moss_walk', true);
      }
      const dist = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
      if (now > this.nextActionAt && dist < 760) {
        this.actionParity = (this.actionParity + 1) % 2;
        if (this.actionParity === 1 && dist < 540) this._startRootSlam();
        else this._startSporeVolley(p);
      }
    }

    this.setFlipX(this.body.velocity.x < 0);
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
    if (this.crest) this.crest.setPosition(this.x, this.y - 270 + Math.sin(now / 420) * 12).setDepth(this.y + 1);
  }

  hurt(dmg, fromX, fromY, opts) {
    if (this.dead) return;
    if (G.progress[this.scene.ch.id]?.bossShielded) {
      const now = this.scene.time.now;
      if (now < this.hurtCdUntil) return;
      this.hurtCdUntil = now + 400;
      this.scene.floatText(this.x, this.y - 110, t('护盾抵消了攻击！', 'Shield deflected the attack!'), '#9fb8ff');
      sfx.hitEnemy();
      return;
    }
    super.hurt(dmg, fromX, fromY, opts);
    if (!this.dead) {
      if (this.hasMossAnim && this.scene.anims?.exists('sf_boss_moss_hurt')) {
        this.hurtAnimUntil = this.scene.time.now + 280;
        this.play('sf_boss_moss_hurt', true);
      }
      this.scene.time.delayedCall(80, () => {
        if (!this.dead && this.active) {
          this.setTintMode?.(Phaser.TintModes?.MULTIPLY ?? 0);
          this.clearTint();
        }
      });
    }
    emitBossHp();
  }

  die() {
    this.dead = true;
    const scene = this.scene;
    if (this.ringGfx) { this.ringGfx.destroy(); this.ringGfx = null; }
    if (this.shockwaveGfx) { this.shockwaveGfx.destroy(); this.shockwaveGfx = null; }
    this.shockwave = null;
    sfx.bossDie();
    this.burst([0x66f2c4, 0xffd257, 0xffffff], 32);
    spawnBossExplosion(scene, this.x, this.y, 1.35);
    scene.cameras?.main?.flash?.(400);
    if (this.crest) this.crest.destroy();
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
