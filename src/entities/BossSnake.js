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
    const hasSfSlime = !!scene.textures?.exists('sf_enemy_slime') && !!scene.anims?.exists('sf_enemy_slime_move');
    this.hasSfSlime = hasSfSlime;
    if (hasSfSlime) {
      this.setTexture('sf_enemy_slime', 0);
      this.baseScale = 2.95;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 134 / 192);
      this.body.setSize(60, 26).setOffset(66, 132);
      this.animIdle = 'sf_enemy_slime_idle';
      this.animRun = 'sf_enemy_slime_move';
      this.animHurt = 'sf_enemy_slime_hurt';
    } else {
      this.setTexture('warrior_black_idle');
      this.baseScale = HEAD_SCALE;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 136 / 192);
      this.body.setSize(60, 26).setOffset(66, 132);
      this.animIdle = 'ts_warrior_black_idle';
      this.animRun = 'ts_warrior_black_run';
    }
    this.anims.stop();
    this.play(this.animIdle);

    const spdMult = hardcoreModifiers(G.hardcore).enemySpeedMult;
    this.hp = 12;
    this.maxHp = 12;
    this.isBoss = true;
    this.chaseRange = 1280;
    this.chaseSpeed = Math.round(350 * spdMult);
    this.wanderSpeed = Math.round(170 * spdMult);
    this.lost = 0; // 已断掉的体节数（决定提速）

    // 体节（Moldorm-style phase-staggered multi-frame undulating serpent segments）
    this.segs = [];
    this.segShadows = [];
    const segTints = [0x88ffb8, 0x9cf8a4, 0xb8f28e, 0xd4eb7c, 0xede06e, 0xffd264];
    for (let i = 0; i < SNAKE_SEG_COUNT; i++) {
      if (hasSfSlime) {
        const sc = Math.max(1.18, 1.72 - i * 0.09);
        const s = scene.add.sprite(x, y + SNAKE_TRAIL_HEAD_OFFSET_Y, 'sf_enemy_slime', i % 4)
          .setScale(sc).setOrigin(0.5, 134 / 192).setTint(segTints[i % segTints.length]);
        s.play({ key: 'sf_enemy_slime_move', startFrame: i % 4 });
        this.segs.push(s);
        const sh = scene.textures?.exists('ts_shadow')
          ? scene.add.image(x, y + SNAKE_TRAIL_HEAD_OFFSET_Y + 4, 'ts_shadow')
            .setDisplaySize(Math.round(96 * sc * 0.65), Math.round(48 * sc * 0.65)).setAlpha(0.42)
          : null;
        this.segShadows.push(sh);
      } else {
        const s = scene.add.sprite(x, y + SNAKE_TRAIL_HEAD_OFFSET_Y, 'pawn_black_idle')
          .setScale(SEG_SCALE).setOrigin(0.5, 134 / 192);
        s.play('ts_pawn_black_idle');
        this.segs.push(s);
        this.segShadows.push(null);
      }
    }
    this.trail = buildInitialSnakeTrail(scene.def, x, y);
    this.segs.forEach((seg, i) => {
      const t = pointAlongTrail(this.trail, (i + 1) * SEG_GAP);
      seg.setPosition(t.x, t.y);
      if (this.segShadows[i]) this.segShadows[i].setPosition(t.x, t.y + 4).setDepth(t.y - 0.5);
    });

    if (G.progress[scene.ch.id].bossShielded) this.setTint(0x7f9dff);
    else if (hasSfSlime) this.setTint(0x88ffb8);
    this.shadow.setDisplaySize(180, 90);

    this.nextDartAt = scene.time.now + 3000;
    this.teleUntil = 0;
    this.dartUntil = 0;
    this._teleLine = null;
    scene.events?.once('shutdown', () => {
      if (this._teleLine?.active) this._teleLine.destroy();
      this._teleLine = null;
    });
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
        const bs = this.baseScale || HEAD_SCALE;
        this.setScale(bs * (1 + sh), bs * (1 - sh));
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
        if (this._teleLine?.active) this._teleLine.destroy();
        if (this.scene.add?.graphics) {
          const g = this.scene.add.graphics().setDepth(this.y - 0.6);
          g.setBlendMode?.(Phaser.BlendModes?.ADD ?? 1);
          g.lineStyle(12, 0x88ffb8, 0.36);
          for (let step = 40; step < 520; step += 68) {
            g.beginPath();
            g.moveTo(this.x + Math.cos(dash) * step, this.y + Math.sin(dash) * step);
            g.lineTo(this.x + Math.cos(dash) * (step + 38), this.y + Math.sin(dash) * (step + 38));
            g.strokePath();
          }
          this._teleLine = g;
        }
        this.scene.time.delayedCall(420, () => {
          if (this._teleLine?.active) this._teleLine.destroy();
          this._teleLine = null;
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
    if (this.hasSfSlime && (now < this.teleUntil || now < this.hurtAnimUntil)) {
      this.anims.play(this.animHurt, true);
    } else {
      this.anims.play(moving ? this.animRun : this.animIdle, true);
    }
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);

    // 记录轨迹 + 让体节跟随
    recordTrail(this.trail, { x: this.x, y: this.y - 32 }, SEG_GAP * 8);
    this.segs.forEach((s, i) => {
      const t = pointAlongTrail(this.trail, (i + 1) * SEG_GAP);
      if (t) s.setPosition(t.x, t.y);
      s.setFlipX(this.body.velocity.x < 0);
      s.setDepth(s.y);
      const sh = this.segShadows?.[i];
      if (sh?.active) sh.setPosition(s.x, s.y + 4).setDepth(s.y - 0.5);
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
    const sh = this.segShadows?.pop();
    if (sh?.active) sh.destroy();
    if (!s) return;
    this.lost++;
    sfx.enemyDie();
    spawnBossExplosion(this.scene, s.x, s.y, 0.72);
    this.scene.spawnCoinDrop?.(s.x, s.y, 1);
    const sparkTex = this.scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle';
    for (let i = 0; i < 6; i++) {
      const p = this.scene.add.image(s.x, s.y, sparkTex)
        .setTint([0x6fce5e, 0xb5e48c, 0xffffff][i % 3]).setDepth(fixedFxDepth(this.scene, 1800));
      if (sparkTex === 'particle') p.setScale(4);
      else p.setDisplaySize(38, 38).setAngle(Phaser.Math.Between(-30, 30));
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 190;
      this.scene.tweens.add({
        targets: p, x: s.x + Math.cos(a) * sp, y: s.y + Math.sin(a) * sp - 20,
        angle: p.angle + 80, alpha: 0, duration: 480, onComplete: () => p.destroy(),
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
    const sparkTex = scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle';
    this.segs.forEach((s, i) => {
      const sh = this.segShadows?.[i];
      if (sh?.active) sh.destroy();
      scene.time.delayedCall(i * 90, () => {
        if (!s.active) return;
        for (let j = 0; j < 5; j++) {
          const p = scene.add.image(s.x, s.y, sparkTex)
            .setTint([0x6fce5e, 0xffffff, 0xffd257][j % 3]).setDepth(fixedFxDepth(scene, 1800));
          if (sparkTex === 'particle') p.setScale(4);
          else p.setDisplaySize(34, 34);
          const a = Math.random() * Math.PI * 2;
          scene.tweens.add({
            targets: p, x: s.x + Math.cos(a) * 150, y: s.y + Math.sin(a) * 150 - 40,
            alpha: 0, duration: 460, onComplete: () => p.destroy(),
          });
        }
        s.destroy();
      });
    });
    this.segShadows = [];
    if (this._teleLine?.active) { this._teleLine.destroy(); this._teleLine = null; }
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
