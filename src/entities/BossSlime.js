// ============================================================
// Loop King (Chapter 1 boss): NLI Crimson Knight, giant + golden crest
// Invulnerable while shielded (break with the boss rune quiz); summons minions at 6/3 HP
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { sfx } from '../audio/sfx.js';
import { Slime } from './Slime.js';
import { L, t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { spawnBossExplosion, spawnGroundImpact } from '../display/softVfx.js';

const BOSS_SCALE = 1.28; // 480px 帧（密度2.5）；世界尺寸仍 614.4×614.4

export class BossSlime extends Slime {
  constructor(scene, x, y) {
    super(scene, x, y);
    this.setTexture('warrior_purple_idle');
    this.setScale(BOSS_SCALE);
    this.setOrigin(0.5, 136 / 192);
    this.body.setSize(150, 65).setOffset(165, 330); // local×2.5，世界 body 192×83.2 不变
    this.anims.stop();
    this.play('ts_warrior_purple_idle');
    this.animIdle = 'ts_warrior_purple_idle';
    this.animRun = 'ts_warrior_purple_run';

    this.hp = 10;
    this.maxHp = 10;
    this.isBoss = true;
    this.chaseRange = 1240;
    this.chaseSpeed = 320;
    this.wanderSpeed = 160;

    if (G.progress[scene.ch.id].bossShielded) this.setTint(0x9fb8ff);
    this.shadow.setDisplaySize(220, 110);

    // 头顶金色王徽（代码碎片贴图，缓慢浮动）
    this.crown = scene.add.image(x, y - 300, 'shard')
      .setDisplaySize(88, 88).setDepth(this.y + 1);
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil) return;

    const p = this.scene.player;
    const dist = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 9999;
    const moving = Math.abs(this.body.velocity.x) + Math.abs(this.body.velocity.y) > 10;

    if (p && !p.dying && dist < this.chaseRange) {
      this.scene.physics.moveTo(this, p.x, p.y, this.chaseSpeed);
    } else if (now > this.wanderUntil) {
      this.wanderUntil = now + Phaser.Math.Between(800, 1600);
      const a = Math.random() * Math.PI * 2;
      this.setVelocity(Math.cos(a) * this.wanderSpeed, Math.sin(a) * this.wanderSpeed);
    }
    this.setFlipX(this.body.velocity.x < 0);
    this.anims.play(moving ? this.animRun : this.animIdle, true);
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
    this.crown.setPosition(this.x, this.y - 292 + Math.sin(now / 400) * 14).setDepth(this.y + 1);
  }

  hurt(dmg, fromX, fromY) {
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
    super.hurt(dmg, fromX, fromY);
    emitBossHp();
    if (this.dead) return;

    if (this.hp <= 6 && !this.spawnedWave1) {
      this.spawnedWave1 = true;
      this.scene.spawnSlime(this.x - 240, this.y);
      this.scene.spawnSlime(this.x + 240, this.y);
      spawnGroundImpact(this.scene, this.x, this.y, { tint: 0xff8ab0, size: 280 });
      const bname = L(this.scene.ch)?.bossName || this.scene.ch?.bossName || 'BOSS';
      this.scene.floatText(this.x, this.y - 130, t(`${bname}召唤了帮手！`, `${bname} summoned minions!`), '#ff9db3');
    }
    if (this.hp <= 3 && !this.spawnedWave2) {
      this.spawnedWave2 = true;
      this.scene.spawnSlime(this.x - 240, this.y);
      this.scene.spawnSlime(this.x + 240, this.y);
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
    if (this.crown) this.crown.destroy();
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
