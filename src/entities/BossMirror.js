// ============================================================
// BossMirror (Ch. 10 Hallucination Golem — Vibe Coding & Verification)
// - Spawns 2 shimmering "hallucinated" clones that shatter on 1 hit;
//   only the real boss (marked by a subtle golden verification sigil at its feet)
//   takes real HP damage!
// - Honors knockUntil for deterministic E2E pinBoss()
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { hardcoreModifiers } from '../core/combat.js';
import { unlockBounty } from '../core/bounties.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import { Slime } from './Slime.js';
import { t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { spawnBossExplosion, spawnGroundImpact, spawnSmokePoof } from '../display/softVfx.js';

export class BossMirror extends Slime {
  constructor(scene, x, y) {
    super(scene, x, y);
    const hasGolem = !!scene.textures?.exists('sf_boss_golem');
    if (hasGolem) {
      this.setTexture('sf_boss_golem');
      this.baseScale = 2.05;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 216 / 256);
      this.body.setSize(102, 46).setOffset(77, 174);
    } else {
      this.setTexture('warrior_purple_idle');
      this.baseScale = 1.25;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 136 / 192);
      this.body.setSize(145, 65).setOffset(165, 330);
    }
    this.hasGolemAnim = hasGolem && !!scene.anims?.exists('sf_boss_golem_idle');
    this.hurtAnimUntil = 0;
    if (this.hasGolemAnim) this.play('sf_boss_golem_idle', true);
    else this.anims.stop();

    this.hp = 10;
    this.maxHp = 10;
    this.isBoss = true;
    this.homeX = x;
    this.homeY = y;
    this.chaseSpeed = Math.round(300 * hardcoreModifiers(G.hardcore).enemySpeedMult);
    this.clones = [];
    this.nextCloneAt = scene.time.now + 3200;

    if (G.progress[scene.ch.id].bossShielded) this.setTint(0x9fb8ff);
    else this.setTint(0xa799ff);
    this.shadow.setDisplaySize(230, 115);

    // Subtle golden verification ring under the real boss (rewards observant players!)
    this.verifyRing = scene.add.image(x, y + 6, scene.textures?.exists('vfx_gold_ring') ? 'vfx_gold_ring' : 'ts_shadow')
      .setDisplaySize(210, 116).setTint(0xffe066).setAlpha(0.55).setDepth(this.y - 0.8);
    this._sweepGfx = null;
    scene.events?.once('shutdown', () => {
      this._clearSweepGfx();
      this._clearClones();
    });
  }

  _clearSweepGfx() {
    if (this._sweepGfx?.active) this._sweepGfx.destroy();
    this._sweepGfx = null;
  }

  _flashSplitTelegraph(spots) {
    this._clearSweepGfx();
    const scene = this.scene;
    if (!scene?.add?.graphics) return;
    const g = scene.add.graphics().setDepth(this.y - 0.5);
    g.setBlendMode?.(Phaser.BlendModes?.ADD ?? 1);
    for (const [sx, sy] of spots) {
      g.lineStyle(8, 0xc4a8ff, 0.42);
      g.beginPath();
      g.moveTo(this.x, this.y - 24);
      g.lineTo(sx, sy);
      g.strokePath();
      g.lineStyle(5, 0xffe066, 0.55);
      g.strokeCircle(sx, sy, 68);
    }
    this._sweepGfx = g;
    scene.time?.delayedCall(340, () => this._clearSweepGfx());
  }

  _clearClones() {
    for (const c of this.clones) {
      if (c && c.active) {
        if (c.shadow) c.shadow.destroy();
        c.destroy();
      }
    }
    this.clones = [];
  }

  _spawnHallucinations() {
    this._clearClones();
    const scene = this.scene;
    const spots = [
      [this.homeX - 420, this.homeY + 120],
      [this.homeX, this.homeY + 40],
      [this.homeX + 420, this.homeY + 120],
    ];
    Phaser.Utils.Array.Shuffle(spots);
    this._flashSplitTelegraph(spots);
    const [realX, realY] = spots[0];
    this.setPosition(realX, realY);
    this.body.reset(realX, realY);
    spawnGroundImpact(scene, realX, realY, { tint: 0xa799ff, size: 260 });

    for (const [cx, cy] of spots.slice(1)) {
      const clone = new Slime(scene, cx, cy, 'skeleton');
      clone.setTexture(this.texture.key);
      if (this.hasGolemAnim) clone.play('sf_boss_golem_idle', true);
      clone.setScale(this.scaleX, this.scaleY);
      clone.setOrigin(this.originX, this.originY);
      clone.setAlpha(0.76);
      clone.setTint(0x9980ff);
      clone.hp = 1;
      clone.isClone = true;
      clone.hurt = () => {
        if (clone.dead) return;
        clone.dead = true;
        sfx.enemyDie();
        spawnSmokePoof(scene, clone.x, clone.y - 30, 260);
        scene.floatText(clone.x, clone.y - 120, t('幻觉分身！（用验证找出本体）', 'Hallucination decoy! (Verify the real one)'), '#c4a8ff');
        if (clone.shadow) clone.shadow.destroy();
        clone.destroy();
      };
      scene.slimeGroup.add(clone);
      this.clones.push(clone);
    }
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil) {
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
      if (this.verifyRing) this.verifyRing.setPosition(this.x, this.y + 6).setDepth(this.y - 0.8);
      return;
    }

    const p = this.scene.player;
    const shielded = G.progress[this.scene.ch.id].bossShielded;
    if (shielded) {
      this.setVelocity(0, 0);
      if (this.hasGolemAnim) this.play('sf_boss_golem_idle', true);
    } else if (p && !p.dying) {
      this.scene.physics.moveTo(this, p.x, p.y, this.chaseSpeed);
      if (this.hasGolemAnim && now >= this.hurtAnimUntil) this.play('sf_boss_golem_walk', true);
      if (now > this.nextCloneAt) {
        this.nextCloneAt = now + (this.enraged ? 4400 : 6200);
        this._spawnHallucinations();
      }
    }

    this.setFlipX(this.body.velocity.x < 0);
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
    if (this.verifyRing) {
      this.verifyRing.setPosition(this.x, this.y + 6).setDepth(this.y - 0.8);
      this.verifyRing.setAlpha(shielded ? 0.25 : 0.45 + Math.sin(now / 320) * 0.15);
    }
  }

  hurt(dmg, fromX, fromY, opts) {
    if (this.dead) return;
    if (G.progress[this.scene.ch.id].bossShielded) {
      const now = this.scene.time.now;
      if (now < this.hurtCdUntil) return;
      this.hurtCdUntil = now + 400;
      this.scene.floatText(this.x, this.y - 110, t('幻言护盾抵消了攻击！', 'Illusion shield deflected the attack!'), '#9fb8ff');
      sfx.hitEnemy();
      return;
    }
    const isArrowCrit = Boolean(opts?.isArrow);
    const finalDmg = isArrowCrit ? dmg + 1 : dmg;
    if (isArrowCrit) {
      this.scene.floatText?.(this.x, this.y - 165, t('⚡ 破幻暴击！', '⚡ Verified Crit!'), '#ffe066');
      if (unlockBounty(G, 'sharpshooter')) saveGame();
    }
    super.hurt(finalDmg, fromX, fromY, opts);
    if (!this.dead) {
      if (this.hasGolemAnim && this.scene.anims?.exists('sf_boss_golem_hurt')) {
        this.hurtAnimUntil = this.scene.time.now + 280;
        this.play('sf_boss_golem_hurt', true);
      }
      this.scene.time.delayedCall(80, () => {
        if (!this.dead && this.active) {
          this.setTintMode?.(Phaser.TintModes?.MULTIPLY ?? 0);
          this.setTint(0xa799ff);
        }
      });
    }
    emitBossHp();
  }

  die() {
    this.dead = true;
    this._clearSweepGfx();
    this._clearClones();
    const scene = this.scene;
    sfx.bossDie();
    this.burst([0xa799ff, 0xffd257, 0xffffff], 32);
    spawnBossExplosion(scene, this.x, this.y, 1.35);
    scene.cameras.main.flash(400);
    if (this.verifyRing) this.verifyRing.destroy();
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
