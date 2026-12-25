// ============================================================
// BossSlime (Ch. 1 Royal Crowned Slime King / Ch. 3 Crimson Knight)
// - Ch. 1 Dungeon & Boss Rush Stage 1: 8-frame Royal Crowned Slime King
// - Ch. 3 SciLair & Boss Rush Stage 3: 10-frame Crimson Knight
// - Invulnerable while shielded; summons minions at 6 and 3 HP.
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { hardcoreModifiers } from '../core/combat.js';
import { computeShockwaveRingHit } from '../core/bossPatterns.js';
import { bossMaxHpFor } from '../core/bossGrammar.js';
import { unlockBounty } from '../core/bounties.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import { Slime } from './Slime.js';
import { L, t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { spawnBossExplosion, spawnGroundImpact } from '../display/softVfx.js';

export class BossSlime extends Slime {
  constructor(scene, x, y, opts = {}) {
    super(scene, x, y);
    const wantKnight = opts?.variant === 'crimson_knight'
      || scene.def?.boss?.type === 'crimson_knight'
      || (!scene.isBossRush && (scene.ch?.id || 1) >= 3);
    const hasSlimeKing = !wantKnight && !!scene.textures?.exists('sf_boss_slime_king');
    const hasKnight = !hasSlimeKing && !!scene.textures?.exists('sf_boss_knight');
    this.useSlimeKing = hasSlimeKing;
    this.hasKnight = hasKnight;
    if (hasSlimeKing) {
      this.setTexture('sf_boss_slime_king', 0);
      this.baseScale = 2.48;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 220 / 256);
      this.body.setSize(104, 52).setOffset(76, 172);
      this.animIdle = 'sf_boss_slime_king_idle';
      this.animRun = scene.anims?.exists('sf_boss_slime_king_wobble') ? 'sf_boss_slime_king_wobble' : 'sf_boss_slime_king_idle';
      this.animGuard = 'sf_boss_slime_king_idle';
      this.animSlash = 'sf_boss_slime_king_slam';
      this.animStagger = scene.anims?.exists('sf_boss_slime_king_hurt') ? 'sf_boss_slime_king_hurt' : null;
      this.hasKnightNs = false;
    } else if (hasKnight) {
      this.setTexture('sf_boss_knight', 0);
      this.baseScale = 2.52;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 216 / 256);
      this.body.setSize(90, 42).setOffset(83, 180);
      this.animIdle = 'sf_boss_knight_idle';
      this.animRun = scene.anims?.exists('sf_boss_knight_walk') ? 'sf_boss_knight_walk' : 'sf_boss_knight_idle';
      this.animGuard = 'sf_boss_knight_guard';
      this.animSlash = 'sf_boss_knight_slash';
      this.animStagger = scene.anims?.exists('sf_boss_knight_stagger') ? 'sf_boss_knight_stagger' : null;
      this.hasKnightNs = !!scene.textures?.exists('sf_boss_knight_ns') && !!scene.anims?.exists('sf_boss_knight_walk_south');
    } else {
      this.hasKnightNs = false;
      this.setTexture('warrior_purple_idle');
      this.baseScale = 1.28;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 136 / 192);
      this.body.setSize(150, 65).setOffset(165, 330);
      this.animIdle = 'ts_warrior_purple_idle';
      this.animRun = 'ts_warrior_purple_run';
    }
    this.anims.stop();
    if (scene.anims?.exists(this.animIdle)) this.play(this.animIdle);

    const spdMult = hardcoreModifiers(G.hardcore).enemySpeedMult;
    this.bossArchetype = wantKnight ? 'crimson_knight' : 'slime';
    const maxHp = bossMaxHpFor(this.bossArchetype, { isBossRush: !!scene.isBossRush });
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.isBoss = true;
    this.chaseRange = 1240;
    this.chaseSpeed = Math.round(330 * spdMult);
    this.wanderSpeed = Math.round(160 * spdMult);
    this.slashUntil = 0;
    this.leapUntil = 0;
    this.staggerUntil = 0;
    this.nextMeleeAt = scene.time.now + 1800;
    this.nextHopAt = scene.time.now + (hasSlimeKing ? 3800 : 4400);
    this.hopShockwave = null;
    this.hopShockwaveGfx = null;
    scene.events?.once('shutdown', () => {
      if (this.hopShockwaveGfx) { this.hopShockwaveGfx.destroy(); this.hopShockwaveGfx = null; }
      this.hopShockwave = null;
    });

    const shielded0 = !!G.progress[scene.ch.id]?.bossShielded;
    this._lastShielded = shielded0;
    if (shielded0) this.setTint(0x9fb8ff);
    else this.clearTint();
    this.shadow.setDisplaySize(286, 136);
    this.sunShadow?.setDisplaySize(324, 124);
    if (this._p4Outline) this._p4Outline.thickness = 2.0;

    if (hasSlimeKing) {
      this.crown = null; // Royal Slime King wears its own hand-painted golden crown
    } else {
      const shardKey = scene.textures?.exists('sf_hud_shard') ? 'sf_hud_shard' : 'shard';
      this.crown = scene.add.image(x, y - 365, shardKey)
        .setDisplaySize(96, 96).setDepth(this.y + 1);
    }
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil || now < (this.staggeredUntil || 0)) {
      if (now < (this.staggeredUntil || 0) && now >= this.knockUntil) {
        this.setVelocity(0, 0);
        if (this.animStagger && this.scene.anims?.exists(this.animStagger)) this.play(this.animStagger, true);
      }
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
      this.sunShadow?.setPosition(this.x + 28, this.y + 10).setDepth(this.y - 0.8);
      if (this.crown) this.crown.setPosition(this.x, this.y - 302 + Math.sin(now / 400) * 14).setDepth(this.y + 1);
      return;
    }

    const p = this.scene.player;
    if (this.hopShockwave) {
      const sw = this.hopShockwave;
      const elapsed = now - sw.startAt;
      if (elapsed > sw.durationMs) {
        if (this.hopShockwaveGfx) { this.hopShockwaveGfx.destroy(); this.hopShockwaveGfx = null; }
        this.hopShockwave = null;
      } else {
        const progress = Math.max(0, Math.min(1, elapsed / sw.durationMs));
        const curR = progress * sw.maxRadius;
        if (this.hopShockwaveGfx) {
          this.hopShockwaveGfx.clear();
          if (typeof this.hopShockwaveGfx.fillRadialGradient === 'function' && curR > 16) {
            this.hopShockwaveGfx.fillRadialGradient(sw.x, sw.y, Math.max(4, curR - 44), curR, [
              { color: 0xffd257, alpha: 0 },
              { color: 0xffd257, alpha: 0.24 * (1 - progress * 0.4) },
            ]);
            this.hopShockwaveGfx.fillCircle(sw.x, sw.y, curR);
          }
          this.hopShockwaveGfx.lineStyle(10 * (1 - progress * 0.4), 0xffd257, 0.8 * (1 - progress * 0.35));
          this.hopShockwaveGfx.strokeCircle(sw.x, sw.y, curR);
        }
        if (p && !p.dying && !sw.resolved) {
          const d = Phaser.Math.Distance.Between(sw.x, sw.y, p.x, p.y);
          const res = computeShockwaveRingHit({
            dist: d,
            elapsedMs: elapsed,
            durationMs: sw.durationMs,
            maxRadius: sw.maxRadius,
            bandHalfWidth: 50,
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
    }
    const dist = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 9999;
    const shielded = !!G.progress[this.scene.ch.id]?.bossShielded;
    if (this._lastShielded !== shielded) {
      this._lastShielded = shielded;
      if (shielded) this.setTint(0x9fb8ff);
      else this.clearTint();
    }

    if (p && !p.dying && dist < this.chaseRange) {
      const speed = shielded ? 140 : (this.enraged ? this.chaseSpeed * 1.3 : this.chaseSpeed);
      this.scene.physics.moveTo(this, p.x, p.y, speed);
      if (!shielded && (this.enraged || this.useSlimeKing) && dist < 440 && now > this.nextHopAt) {
        this.nextHopAt = now + (this.enraged ? 3800 : 5000);
        const baseOy = this.useSlimeKing ? 220 / 256 : (this.hasKnight ? 216 / 256 : 136 / 192);
        if (this.useSlimeKing) this.leapUntil = now + 360;
        this.scene.tweens?.add({
          targets: this,
          originY: baseOy + 0.16,
          duration: 180,
          yoyo: true,
          ease: 'Sine.easeOut',
          onComplete: () => {
            if (this.active) this.setOrigin(0.5, baseOy);
            if (this.dead || !this.active || this.scene.time.now < this.knockUntil) return;
            if (this.useSlimeKing) this.slashUntil = this.scene.time.now + 380;
            spawnGroundImpact(this.scene, this.x, this.y, { tint: this.useSlimeKing ? 0x62f2e0 : 0xffd257, size: 320 });
            if (this.hopShockwaveGfx) { this.hopShockwaveGfx.destroy(); this.hopShockwaveGfx = null; }
            this.hopShockwaveGfx = this.scene.add.graphics().setDepth(this.y - 0.6);
            this.hopShockwave = { x: this.x, y: this.y, startAt: this.scene.time.now, durationMs: 360, maxRadius: 300, resolved: false };
          },
        });
      }
      if (!shielded && dist < 245 && now > this.nextMeleeAt) {
        this.nextMeleeAt = now + (this.enraged ? 1800 : 2400);
        this.slashUntil = now + 420;
        spawnGroundImpact(this.scene, this.x, this.y, { tint: this.useSlimeKing ? 0x62f2e0 : 0xff887a, size: 220 });
      }
    } else if (now > this.wanderUntil) {
      this.wanderUntil = now + Phaser.Math.Between(800, 1600);
      const a = Math.random() * Math.PI * 2;
      this.setVelocity(Math.cos(a) * this.wanderSpeed, Math.sin(a) * this.wanderSpeed);
    }
    const vx = this.body.velocity.x;
    const vy = this.body.velocity.y;
    const moving = Math.abs(vx) + Math.abs(vy) > 10;
    const useKnightNs = this.hasKnightNs && !shielded && now >= this.staggerUntil && (moving || now < this.slashUntil) && Math.abs(vy) > Math.abs(vx) * 1.15;
    if (useKnightNs) {
      const vDir = vy < 0 ? 'north' : 'south';
      this.setFlipX(false);
      this.anims.play(now < this.slashUntil ? `sf_boss_knight_slash_${vDir}` : `sf_boss_knight_walk_${vDir}`, true);
    } else {
      this.setFlipX(vx < 0);
      if (this.useSlimeKing) {
        if (this.animStagger && now < this.staggerUntil) this.anims.play(this.animStagger, true);
        else if (now < this.leapUntil && this.scene.anims?.exists('sf_boss_slime_king_leap')) this.anims.play('sf_boss_slime_king_leap', true);
        else if (now < this.slashUntil && this.scene.anims?.exists(this.animSlash)) this.anims.play(this.animSlash, true);
        else this.anims.play(moving ? this.animRun : this.animIdle, true);
      } else if (this.hasKnight) {
        if (this.animStagger && now < this.staggerUntil) this.anims.play(this.animStagger, true);
        else if (now < this.slashUntil) this.anims.play(this.animSlash, true);
        else if (shielded) this.anims.play(this.animGuard, true);
        else this.anims.play(moving ? this.animRun : this.animIdle, true);
      } else {
        this.anims.play(moving ? this.animRun : this.animIdle, true);
      }
    }

    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
    this.sunShadow?.setPosition(this.x + 28, this.y + 10).setDepth(this.y - 0.8);
    if (this.crown) this.crown.setPosition(this.x, this.y - 302 + Math.sin(now / 400) * 14).setDepth(this.y + 1);
  }

  hurt(dmg, fromX, fromY, opts) {
    if (this.dead) return;
    if (G.progress[this.scene.ch.id].bossShielded) {
      const now = this.scene.time.now;
      if (now < this.hurtCdUntil) return;
      this.hurtCdUntil = now + 400;
      this.scene.floatText(this.x, this.y - 100, t('护盾抵消了攻击！', 'Shield deflected the attack!'), '#9fb8ff');
      sfx.hitEnemy();
      const angle = Phaser.Math.Angle.Between(fromX, fromY, this.x, this.y);
      this.setVelocity(Math.cos(angle) * 520, Math.sin(angle) * 520);
      this.knockUntil = now + 160;
      return;
    }
    super.hurt(dmg, fromX, fromY, opts);
    if (!this.dead) this.staggerUntil = this.scene.time.now + 240;
    emitBossHp();
    if (this.dead) return;

    const summonVariant = this.scene.ch?.id >= 3 ? 'slime' : 'red';
    if (this.hp <= 6 && !this.spawnedWave1) {
      this.spawnedWave1 = true;
      this.slashUntil = this.scene.time.now + 420;
      this.scene.spawnSlime(this.x - 240, this.y, summonVariant);
      this.scene.spawnSlime(this.x + 240, this.y, summonVariant);
      spawnGroundImpact(this.scene, this.x, this.y, { tint: 0xff8ab0, size: 280 });
      const bname = L(this.scene.ch)?.bossName || this.scene.ch?.bossName || 'BOSS';
      this.scene.floatText(this.x, this.y - 130, t(`${bname}召唤了帮手！`, `${bname} summoned minions!`), '#ff9db3');
    }
    if (this.hp <= 3 && !this.spawnedWave2) {
      this.spawnedWave2 = true;
      this.slashUntil = this.scene.time.now + 420;
      this.scene.spawnSlime(this.x - 240, this.y, summonVariant);
      this.scene.spawnSlime(this.x + 240, this.y, summonVariant);
    }
  }

  die() {
    this.dead = true;
    const scene = this.scene;
    sfx.bossDie();
    this.burst([0xb57ae0, 0xffd257, 0xffffff, 0x9355c7], 30);
    spawnBossExplosion(scene, this.x, this.y, 1.25);
    spawnBossExplosion(scene, this.x - 110, this.y + 40, 0.85);
    spawnBossExplosion(scene, this.x + 110, this.y - 30, 0.85);
    scene.cameras.main.flash(400);
    if (this.hopShockwaveGfx) { this.hopShockwaveGfx.destroy(); this.hopShockwaveGfx = null; }
    this.hopShockwave = null;
    if (this.crown) this.crown.destroy();
    if (this.shadow) this.shadow.destroy();
    if (this.sunShadow) { this.sunShadow.destroy(); this.sunShadow = null; }
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
