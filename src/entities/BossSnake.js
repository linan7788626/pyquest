// ============================================================
// List Serpent Bison (Chapter 2 boss)
// - Body = a moving "list": slime head + slime body segments follow the trail
// - Invulnerable during rune shield (break with the boss2 rune quiz)
// - After shield break, damage the head; every 2 HP lost drops a tail segment and speeds up
// - Charges forward in a lunging bite
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { hardcoreModifiers, snakeTailDrops } from '../core/combat.js';
import { sfx } from '../audio/sfx.js';
import {
  pointAlongTrail, recordTrail, buildInitialSnakeTrail,
  SNAKE_SEG_COUNT, SNAKE_SEG_GAP, SNAKE_TRAIL_HEAD_OFFSET_Y,
} from '../core/trail.js';
import { Slime } from './Slime.js';
import { L, t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { spawnBossExplosion, spawnBlueSweep } from '../display/softVfx.js';

const SEG_GAP = SNAKE_SEG_GAP; // 体节沿轨迹的世界距离
const HEAD_SCALE = 2.5; // 基础 ×2 后保持 1.25 比例
const SEG_SCALE = 1.24;

export class BossSnake extends Slime {
  constructor(scene, x, y) {
    super(scene, x, y);
    this.setTexture('warrior_black_idle');
    this.baseScale = HEAD_SCALE;
    this.setScale(this.baseScale);
    this.setOrigin(0.5, 136 / 192);
    this.body.setSize(60, 26).setOffset(66, 132);
    this.anims.stop();
    this.play('ts_warrior_black_idle');
    this.animIdle = 'ts_warrior_black_idle';
    this.animRun = 'ts_warrior_black_run';

    const spdMult = hardcoreModifiers(G.hardcore).enemySpeedMult;
    this.hp = 12;
    this.maxHp = 12;
    this.isBoss = true;
    this.chaseRange = 1280;
    this.chaseSpeed = Math.round(350 * spdMult);
    this.wanderSpeed = Math.round(170 * spdMult);
    this.lost = 0; // 已断掉的体节数（决定提速）

    // 体节（无物理体的跟随精灵）
    this.segs = [];
    for (let i = 0; i < SNAKE_SEG_COUNT; i++) {
      const s = scene.add.sprite(x, y + SNAKE_TRAIL_HEAD_OFFSET_Y, 'pawn_black_idle')
        .setScale(SEG_SCALE).setOrigin(0.5, 134 / 192);
      s.play('ts_pawn_black_idle');
      this.segs.push(s);
    }
    this.trail = buildInitialSnakeTrail(scene.def, x, y);
    this.segs.forEach((seg, i) => {
      const t = pointAlongTrail(this.trail, (i + 1) * SEG_GAP);
      seg.setPosition(t.x, t.y);
    });

    if (G.progress[scene.ch.id].bossShielded) this.setTint(0x7f9dff);
    this.shadow.setDisplaySize(180, 90);

    this.nextDartAt = scene.time.now + 3000;
    this.teleUntil = 0;
    this.dartUntil = 0;
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil) return;

    const p = this.scene.player;
    const dist = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 9999;

    if (G.progress[this.scene.ch.id].bossShielded) {
      // 护盾期：缓慢游荡（象征符文封印）
      if (now > this.wanderUntil) {
        this.wanderUntil = now + Phaser.Math.Between(1200, 2200);
        const a = Math.random() * Math.PI * 2;
        this.setVelocity(Math.cos(a) * 55, Math.sin(a) * 55);
      }
    } else if (now < this.teleUntil) {
      // 蓄力：短暂定身 + 抖动
      this.setVelocity(0, 0);
      if (!this._recoiling) {
        const sh = Math.sin(now / 24) * 0.06;
        this.setScale(HEAD_SCALE * (1 + sh), HEAD_SCALE * (1 - sh));
      }
    } else if (now < this.dartUntil) {
      // 冲刺：保持触发时设置的速度
    } else if (p && !p.dying && dist < this.chaseRange) {
      const speed = this.chaseSpeed + this.lost * 36;
      const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
      // 蛇形走位
      const t = a + Math.sin(now / 240) * 0.5;
      this.setVelocity(Math.cos(t) * speed, Math.sin(t) * speed);
      // 触发冲刺突咬
      if (dist < 1040 && now > this.nextDartAt) {
        this.nextDartAt = now + 3600;
        this.teleUntil = now + 420;
        this.dartUntil = now + 940;
        const dash = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
        const dashSpd = Math.round(1280 * hardcoreModifiers(G.hardcore).enemySpeedMult);
        spawnBlueSweep(this.scene, this.x, this.y, dash);
        this.scene.time.delayedCall(420, () => {
          if (this.dead) return;
          this.setVelocity(Math.cos(dash) * dashSpd, Math.sin(dash) * dashSpd);
        });
        sfx.swing();
      }
    } else if (now > this.wanderUntil) {
      this.wanderUntil = now + Phaser.Math.Between(800, 1600);
      const a = Math.random() * Math.PI * 2;
      this.setVelocity(Math.cos(a) * this.wanderSpeed, Math.sin(a) * this.wanderSpeed);
    }

    const moving = Math.abs(this.body.velocity.x) + Math.abs(this.body.velocity.y) > 10;
    this.setFlipX(this.body.velocity.x < 0);
    this.anims.play(moving ? this.animRun : this.animIdle, true);
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);

    // 记录轨迹 + 让体节跟随
    recordTrail(this.trail, { x: this.x, y: this.y - 32 }, SEG_GAP * 8);
    this.segs.forEach((s, i) => {
      const t = pointAlongTrail(this.trail, (i + 1) * SEG_GAP);
      if (t) s.setPosition(t.x, t.y);
      s.setFlipX(this.body.velocity.x < 0);
      s.setDepth(s.y);
      // 体节接触伤害（头部走 slimeGroup 的 overlap）
      if (p && !p.dying && Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y) < 208) {
        p.takeDamage(1, s.x, s.y);
      }
    });
  }

  hurt(dmg, fromX, fromY, opts) {
    if (this.dead) return;
    if (G.progress[this.scene.ch.id].bossShielded) {
      const now = this.scene.time.now;
      if (now < this.hurtCdUntil) return;
      this.hurtCdUntil = now + 400;
      this.scene.floatText(this.x, this.y - 110, t('符文护盾抵消了攻击！', 'Rune shield deflected the attack!'), '#9fb8ff');
      sfx.hitEnemy();
      const angle = Phaser.Math.Angle.Between(fromX, fromY, this.x, this.y);
      this.setVelocity(Math.cos(angle) * 520, Math.sin(angle) * 520);
      this.knockUntil = now + 160;
      return;
    }
    const previousHp = this.hp;
    super.hurt(dmg, fromX, fromY, opts);
    emitBossHp();
    if (this.dead) return;
    // 每跨越 2 HP 档位断一节尾巴（兼容 1 伤普攻与 2 伤三连终结技）
    const drops = snakeTailDrops(previousHp, this.hp);
    for (let i = 0; i < drops; i++) this.popSegment();
  }

  popSegment() {
    const s = this.segs.pop();
    if (!s) return;
    this.lost++;
    sfx.enemyDie();
    spawnBossExplosion(this.scene, s.x, s.y, 0.72);
    for (let i = 0; i < 8; i++) {
      const p = this.scene.add.image(s.x, s.y, 'particle')
        .setTint([0x6fce5e, 0xb5e48c, 0xffffff][i % 3]).setScale(4).setDepth(fixedFxDepth(this.scene, 1800));
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 190;
      this.scene.tweens.add({
        targets: p, x: s.x + Math.cos(a) * sp, y: s.y + Math.sin(a) * sp - 20,
        alpha: 0, duration: 480, onComplete: () => p.destroy(),
      });
    }
    s.destroy();
    const bname = L(this.scene.ch)?.bossName || this.scene.ch?.bossName || 'BOSS';
    this.scene.floatText(this.x, this.y - 120, t(`${bname}的尾巴断了一节！`, `${bname} lost a tail segment!`), '#9dff9d');
  }

  die() {
    this.dead = true;
    const scene = this.scene;
    sfx.bossDie();
    this.burst([0x6fce5e, 0xb5e48c, 0xffffff, 0xffd257], 28);
    spawnBossExplosion(scene, this.x, this.y, 1.25);
    scene.cameras.main.flash(400);
    // 剩余体节依次爆裂
    this.segs.forEach((s, i) => {
      scene.time.delayedCall(i * 90, () => {
        if (!s.active) return;
        for (let j = 0; j < 6; j++) {
          const p = scene.add.image(s.x, s.y, 'particle')
            .setTint([0x6fce5e, 0xffffff, 0xffd257][j % 3]).setScale(4).setDepth(fixedFxDepth(scene, 1800));
          const a = Math.random() * Math.PI * 2;
          scene.tweens.add({
            targets: p, x: s.x + Math.cos(a) * 150, y: s.y + Math.sin(a) * 150 - 40,
            alpha: 0, duration: 460, onComplete: () => p.destroy(),
          });
        }
        s.destroy();
      });
    });
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
