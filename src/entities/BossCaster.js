// ============================================================
// BossCaster (Arcane Projectile Caster — Ch. 4 Unit Warlock,
// Ch. 7 Fourier Phantom, Ch. 9 Bayesian Priest)
// - Teleports between arena anchors & casts dodgeable projectile volleys
//   (Ch. 7 Fourier Phantom fires sinusoidal wave orbs; Ch. 4/9 cast radial bursts)
// - Honors knockUntil for deterministic E2E pinBoss()
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { hardcoreModifiers } from '../core/combat.js';
import { sfx } from '../audio/sfx.js';
import { Slime } from './Slime.js';
import { L, t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { spawnBossExplosion, spawnGroundImpact, spawnHitSparks } from '../display/softVfx.js';

const CASTER_TINTS = {
  4: 0x7fd8ff, // Astropy celestial cyan
  7: 0xc89bff, // Fourier spectral violet
  9: 0xffd87a, // Bayesian golden amber
};

export class BossCaster extends Slime {
  constructor(scene, x, y) {
    super(scene, x, y);
    const hasKnight = !!scene.textures?.exists('sf_boss_knight');
    this.hasKnight = hasKnight;
    if (hasKnight) {
      this.setTexture('sf_boss_knight', 0);
      this.baseScale = 2.05;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 216 / 256);
      this.body.setSize(88, 42).setOffset(84, 180);
      this.animIdle = 'sf_boss_knight_idle';
      this.animRun = scene.anims?.exists('sf_boss_knight_walk') ? 'sf_boss_knight_walk' : 'sf_boss_knight_idle';
      this.animGuard = 'sf_boss_knight_guard';
      this.animSlash = 'sf_boss_knight_slash';
      this.animStagger = scene.anims?.exists('sf_boss_knight_stagger') ? 'sf_boss_knight_stagger' : null;
    } else {
      this.setTexture('warrior_purple_idle');
      this.baseScale = 1.25;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 136 / 192);
      this.body.setSize(145, 65).setOffset(165, 330);
    }
    this.anims.stop();
    this.play(this.animIdle);

    this.hp = 10;
    this.maxHp = 10;
    this.isBoss = true;
    this.homeX = x;
    this.homeY = y;
    this.accentTint = CASTER_TINTS[scene.ch?.id] || 0xb78fff;
    this.isFourier = scene.ch?.id === 7;

    this.nextCastAt = scene.time.now + 2200;
    this.nextBlinkAt = scene.time.now + 4400;
    this.teleUntil = 0;
    this.staggerUntil = 0;

    if (G.progress[scene.ch.id].bossShielded) this.setTint(0x9fb8ff);
    else this.setTint(this.accentTint);
    this.shadow.setDisplaySize(210, 105);

    const shardKey = scene.textures?.exists('sf_hud_shard') ? 'sf_hud_shard' : 'shard';
    this.aura = scene.add.image(x, y - 280, shardKey)
      .setDisplaySize(84, 84).setTint(this.accentTint).setDepth(this.y + 1);
  }

  _castVolley(p) {
    const scene = this.scene;
    if (!scene.spawnEnemyProjectile || !p || this.dead) return;
    const baseAngle = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
    spawnHitSparks(scene, this.x, this.y - 70, { tint: this.accentTint, size: 240 });
    sfx.skillCast();

    if (this.isFourier) {
      // Sine-wave spectral 3-orb volley
      for (const offset of [-0.28, 0, 0.28]) {
        scene.spawnEnemyProjectile(this.x, this.y - 40, baseAngle + offset, {
          speed: 560, tint: 0xd09bff, radius: 26, lifeMs: 2400, waveAmp: 110,
        });
      }
    } else {
      // Radial burst (6 orbs at normal HP, 8 orbs when enraged)
      const count = this.enraged ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i / count) * Math.PI * 2;
        scene.spawnEnemyProjectile(this.x, this.y - 40, a, {
          speed: 520, tint: this.accentTint, radius: 24, lifeMs: 2200,
        });
      }
    }
  }

  _blink() {
    const anchors = [
      [this.homeX, this.homeY],
      [this.homeX - 520, this.homeY + 110],
      [this.homeX + 520, this.homeY + 110],
      [this.homeX, this.homeY + 210],
    ];
    const [tx, ty] = Phaser.Utils.Array.GetRandom(anchors);
    spawnGroundImpact(this.scene, this.x, this.y, { tint: this.accentTint, size: 220 });
    this.setPosition(tx, ty);
    this.body.reset(tx, ty);
    spawnGroundImpact(this.scene, tx, ty, { tint: this.accentTint, size: 260 });
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil) {
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
      if (this.aura) this.aura.setPosition(this.x, this.y - 280 + Math.sin(now / 360) * 14).setDepth(this.y + 1);
      return;
    }

    const p = this.scene.player;
    const shielded = G.progress[this.scene.ch.id].bossShielded;

    if (shielded) {
      // Gentle hover drift while shielded
      this.setVelocity(Math.cos(now / 900) * 90, Math.sin(now / 900) * 60);
    } else if (now < this.teleUntil) {
      this.setVelocity(0, 0);
    } else if (p && !p.dying) {
      // Keep mid-range distance & cast periodically
      const dist = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
      const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
      const spdMult = hardcoreModifiers(G.hardcore).enemySpeedMult;
      const moveSpd = 240 * spdMult;
      const orbitSpd = 190 * spdMult;
      if (dist < 420) this.setVelocity(-Math.cos(a) * moveSpd, -Math.sin(a) * moveSpd);
      else if (dist > 820) this.setVelocity(Math.cos(a) * moveSpd, Math.sin(a) * moveSpd);
      else this.setVelocity(Math.cos(a + Math.PI / 2) * orbitSpd, Math.sin(a + Math.PI / 2) * orbitSpd);

      if (now > this.nextCastAt) {
        this.nextCastAt = now + (this.enraged ? 2400 : 3200);
        this.teleUntil = now + 420;
        spawnGroundImpact(this.scene, this.x, this.y, { tint: this.accentTint, size: 240 });
        this.scene.time.delayedCall(420, () => {
          if (!this.dead && this.scene.time.now >= this.knockUntil) this._castVolley(p);
        });
      } else if (now > this.nextBlinkAt) {
        this.nextBlinkAt = now + 4800;
        this._blink();
      }
    }

    const moving = Math.abs(this.body.velocity.x) + Math.abs(this.body.velocity.y) > 10;
    this.setFlipX(p ? p.x < this.x : false);
    if (this.hasKnight) {
      if (this.animStagger && now < this.staggerUntil) this.anims.play(this.animStagger, true);
      else if (now < this.teleUntil) this.anims.play(this.animSlash, true);
      else if (shielded) this.anims.play(this.animGuard, true);
      else this.anims.play(moving ? this.animRun : this.animIdle, true);
    }
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
    if (this.aura) this.aura.setPosition(this.x, this.y - 280 + Math.sin(now / 360) * 14).setDepth(this.y + 1);
  }

  hurt(dmg, fromX, fromY, opts) {
    if (this.dead) return;
    if (G.progress[this.scene.ch.id].bossShielded) {
      const now = this.scene.time.now;
      if (now < this.hurtCdUntil) return;
      this.hurtCdUntil = now + 400;
      this.scene.floatText(this.x, this.y - 100, t('法术护盾抵消了攻击！', 'Arcane shield deflected the attack!'), '#9fb8ff');
      sfx.hitEnemy();
      return;
    }
    super.hurt(dmg, fromX, fromY, opts);
    if (!this.dead) {
      this.staggerUntil = this.scene.time.now + 240;
      this.scene.time.delayedCall(80, () => {
        if (!this.dead && this.active) {
          this.setTintMode?.(Phaser.TintModes?.MULTIPLY ?? 0);
          this.setTint(this.accentTint);
        }
      });
    }
    emitBossHp();
  }

  die() {
    this.dead = true;
    const scene = this.scene;
    sfx.bossDie();
    this.burst([this.accentTint, 0xffd257, 0xffffff], 32);
    spawnBossExplosion(scene, this.x, this.y, 1.3);
    scene.cameras.main.flash(400);
    if (this.aura) this.aura.destroy();
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
