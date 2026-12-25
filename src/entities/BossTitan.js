// ============================================================
// BossTitan (Shockwave Golem / Gravity Halo — Ch. 5 Lag Troll,
// Ch. 8 NFW Dragon, Ch. 11 Tri-Path Gatekeeper)
// - Telegraphs expanding ground shockwave slam rings
// - On Ch. 8 (NFW Dark Matter Halo), adds a visible Gravity Well pull!
// - Honors knockUntil for deterministic E2E pinBoss()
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
import { L, t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { spawnBossExplosion, spawnGroundImpact, spawnDarkMatterBurst } from '../display/softVfx.js';
import { spawnWorldProjectile } from '../scenes/worldHazards.js';

const TITAN_TINTS = {
  5: 0xffb38a,  // Molten Forge glow
  8: 0x9fa8ff,  // NFW Dark Matter cosmic violet
  11: 0xffe49e, // Graduation Trial gilded stone
};

export class BossTitan extends Slime {
  constructor(scene, x, y, opts = {}) {
    super(scene, x, y);
    const wantDragon = opts?.variant === 'dragon'
      || scene.def?.boss?.type === 'dragon'
      || (!scene.isBossRush && scene.ch?.id === 8);
    const hasDragon = wantDragon && !!scene.textures?.exists('sf_boss_astral_dragon');
    const hasGolem = !hasDragon && !!scene.textures?.exists('sf_boss_golem');
    this.useAstralDragon = hasDragon;
    if (hasDragon) {
      this.setTexture('sf_boss_astral_dragon', 0);
      this.baseScale = 2.55;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 220 / 256);
      this.body.setSize(108, 50).setOffset(74, 172);
    } else if (hasGolem) {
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
    this.hasDragonAnim = hasDragon && !!scene.anims?.exists('sf_boss_dragon_idle');
    this.hasGolemAnim = hasGolem && !!scene.anims?.exists('sf_boss_golem_idle');
    this.slamAnimUntil = 0;
    this.hurtAnimUntil = 0;
    if (this.hasDragonAnim) this.play('sf_boss_dragon_idle', true);
    else if (this.hasGolemAnim) this.play('sf_boss_golem_idle', true);
    else this.anims.stop();

    this.bossArchetype = hasDragon ? 'dragon' : 'titan';
    const maxHp = bossMaxHpFor(this.bossArchetype, { isBossRush: !!scene.isBossRush });
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.isBoss = true;
    this.chaseSpeed = Math.round(260 * hardcoreModifiers(G.hardcore).enemySpeedMult);
    this.hasGravity = hasDragon || scene.ch?.id === 8;
    this.accentTint = hasDragon ? 0xb59eff : (TITAN_TINTS[scene.ch?.id] || 0xffd257);
    this.nextSlamAt = scene.time.now + 2800;
    this.teleUntil = 0;
    this.gravityUntil = 0;
    this.ringGfx = null;
    this.shockwave = null;
    this.shockwaveGfx = null;

    const shielded0 = !!G.progress[scene.ch.id]?.bossShielded;
    this._lastShielded = shielded0;
    if (shielded0) this.setTint(0x9fb8ff);
    else if (hasDragon) this.clearTint();
    else this.setTint(this.accentTint);
    this.shadow.setDisplaySize(318, 148);
    if (this._p4Outline) this._p4Outline.thickness = 2.0;

    if (hasDragon) {
      this.crest = null; // Celestial Astral Dragon features its own painted celestial horns
    } else {
      const shardKey = scene.textures?.exists('sf_hud_shard') ? 'sf_hud_shard' : 'shard';
      this.crest = scene.add.image(x, y - 338, shardKey)
        .setDisplaySize(84, 84).setTint(this.accentTint).setDepth(this.y + 1);
    }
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
      this.shockwaveGfx.lineStyle(12 * (1 - progress * 0.45), sw.color, 0.85 * (1 - progress * 0.35));
      this.shockwaveGfx.strokeCircle(sw.x, sw.y, curR);
      this.shockwaveGfx.lineStyle(4, 0xffffff, 0.55 * (1 - progress * 0.4));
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

  _startSlam() {
    const scene = this.scene;
    const now = scene.time.now;
    this.teleUntil = now + 700;
    this.nextSlamAt = now + (this.enraged ? 3200 : 4200);
    if (this.hasDragonAnim && scene.anims?.exists('sf_boss_dragon_windup')) {
      this.play('sf_boss_dragon_windup', true);
    } else if (this.hasGolemAnim && scene.anims?.exists('sf_boss_golem_windup')) {
      this.play('sf_boss_golem_windup', true);
    }
    if (this.hasGravity) {
      this.gravityUntil = now + 1100;
      const bname = L(scene.ch)?.bossName || scene.ch?.bossName || 'NFW';
      scene.floatText(this.x, this.y - 160, t(`${bname}引力井启动！`, `${bname} Gravity Well!`), '#b8a8ff');
      spawnDarkMatterBurst(scene, this.x, this.y - 24, 18);
    }

    const radius = this.enraged ? 375 : 330;
    this._teleStartAt = now;
    this._teleDurationMs = 700;
    this._teleRadius = radius;
    this._teleColor = this.hasGravity ? 0xa38cff : 0xff6e52;
    if (this.ringGfx) { this.ringGfx.destroy(); this.ringGfx = null; }
    const g = scene.add.graphics().setDepth(this.y - 1);
    drawFilledGroundTelegraph(g, { x: this.x, y: this.y, maxRadius: radius, progress: 0.08, color: this._teleColor });
    this.ringGfx = g;

    scene.time.delayedCall(700, () => {
      if (this.ringGfx) { this.ringGfx.destroy(); this.ringGfx = null; }
      if (this.dead || scene.time.now < this.knockUntil) return;
      sfx.openGate();
      if (this.hasDragonAnim && scene.anims?.exists('sf_boss_dragon_sweep')) {
        this.slamAnimUntil = scene.time.now + 420;
        this.play('sf_boss_dragon_sweep', true);
      } else if (this.hasGolemAnim && scene.anims?.exists('sf_boss_golem_slam')) {
        this.slamAnimUntil = scene.time.now + 360;
        this.play('sf_boss_golem_slam', true);
      }
      if (scene.shakeCamera) scene.shakeCamera('large', 220, 0.006);
      else scene.cameras.main.shake(220, 0.006);
      spawnGroundImpact(scene, this.x, this.y, { tint: this.accentTint, size: 460 });
      if (this.hasGravity) spawnDarkMatterBurst(scene, this.x, this.y - 20, 14);
      // Pass 58 (M78): Celestial Astral Dragon unleashes a parriable 3-orb Starfire Breath fan
      if (this.useAstralDragon && scene.player && !scene.player.dying) {
        const aim = Phaser.Math.Angle.Between(this.x, this.y - 36, scene.player.x, scene.player.y - 24);
        const spd = Math.round(440 * hardcoreModifiers(G.hardcore).enemySpeedMult);
        for (const off of [-0.32, 0, 0.32]) {
          spawnWorldProjectile(scene, this.x, this.y - 36, Math.cos(aim + off) * spd, Math.sin(aim + off) * spd, { tint: 0xb99eff });
        }
      }
      // Launch expanding hollow shockwave ring (vaultable with Roc's Feather Jump U/Z!)
      if (this.shockwaveGfx) { this.shockwaveGfx.destroy(); this.shockwaveGfx = null; }
      this.shockwaveGfx = scene.add.graphics().setDepth(this.y - 0.6);
      this.shockwave = {
        x: this.x,
        y: this.y,
        startAt: scene.time.now,
        durationMs: 380,
        maxRadius: radius,
        color: this.hasGravity ? 0xa38cff : 0xffb35c,
        resolved: false,
      };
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
    const shielded = !!G.progress[this.scene.ch.id]?.bossShielded;
    if (this._lastShielded !== shielded) {
      this._lastShielded = shielded;
      if (shielded) this.setTint(0x9fb8ff);
      else if (this.useAstralDragon) this.clearTint();
      else this.setTint(this.accentTint);
    }

    // Gentle NFW gravity pull toward boss during telegraph
    if (!shielded && this.hasGravity && now < this.gravityUntil && p && !p.dying && now >= p.dashUntil) {
      const a = Phaser.Math.Angle.Between(p.x, p.y, this.x, this.y);
      p.x += Math.cos(a) * 4.5;
      p.y += Math.sin(a) * 4.5;
    }

    if (shielded) {
      this.setVelocity(0, 0);
      if (this.hasDragonAnim) this.play('sf_boss_dragon_idle', true);
      else if (this.hasGolemAnim) this.play('sf_boss_golem_idle', true);
    } else if (now < this.teleUntil) {
      this.setVelocity(0, 0);
      if (this.ringGfx) {
        const prog = (now - (this._teleStartAt || now)) / Math.max(1, this._teleDurationMs || 700);
        drawFilledGroundTelegraph(this.ringGfx, { x: this.x, y: this.y, maxRadius: this._teleRadius || 330, progress: prog, color: this._teleColor || 0xff6e52 });
      }
      const sh = 1 + Math.sin(now / 28) * 0.05;
      if (!this._recoiling) this.setScale(this.baseScale * sh, this.baseScale * (2 - sh));
    } else if (p && !p.dying) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      const speed = this.enraged ? this.chaseSpeed * 1.35 : this.chaseSpeed;
      this.scene.physics.moveTo(this, p.x, p.y, speed);
      if (now >= this.slamAnimUntil && now >= this.hurtAnimUntil) {
        if (this.hasDragonAnim) this.play('sf_boss_dragon_hover', true);
        else if (this.hasGolemAnim) this.play('sf_boss_golem_walk', true);
      }
      const dist = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
      if (dist < 540 && now > this.nextSlamAt) this._startSlam();
    }

    this.setFlipX(this.body.velocity.x < 0);
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
    if (this.crest) this.crest.setPosition(this.x, this.y - 270 + Math.sin(now / 420) * 12).setDepth(this.y + 1);
  }

  hurt(dmg, fromX, fromY, opts) {
    if (this.dead) return;
    if (G.progress[this.scene.ch.id].bossShielded) {
      const now = this.scene.time.now;
      if (now < this.hurtCdUntil) return;
      this.hurtCdUntil = now + 400;
      this.scene.floatText(this.x, this.y - 110, t('护盾抵消了攻击！', 'Shield deflected the attack!'), '#9fb8ff');
      sfx.hitEnemy();
      return;
    }
    super.hurt(dmg, fromX, fromY, opts);
    if (!this.dead) {
      if (this.hasDragonAnim && this.scene.anims?.exists('sf_boss_dragon_hurt')) {
        this.hurtAnimUntil = this.scene.time.now + 280;
        this.play('sf_boss_dragon_hurt', true);
      } else if (this.hasGolemAnim && this.scene.anims?.exists('sf_boss_golem_hurt')) {
        this.hurtAnimUntil = this.scene.time.now + 280;
        this.play('sf_boss_golem_hurt', true);
      }
      this.scene.time.delayedCall(80, () => {
        if (!this.dead && this.active) {
          this.setTintMode?.(Phaser.TintModes?.MULTIPLY ?? 0);
          if (this.useAstralDragon && !G.progress[this.scene.ch.id]?.bossShielded) this.clearTint();
          else this.setTint(this.accentTint);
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
    this.burst([this.accentTint, 0xffd257, 0xffffff], 32);
    spawnBossExplosion(scene, this.x, this.y, 1.35);
    scene.cameras.main.flash(400);
    if (this.crest) this.crest.destroy();
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
