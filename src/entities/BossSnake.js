// ============================================================
// List Serpent Bison (Chapter 2 boss)
// - Body = a moving "list": slime head + slime body segments follow the trail
// - Invulnerable during rune shield (break with the boss2 rune quiz)
// - After shield break, damage the head; every 2 HP lost drops a tail segment and speeds up
// - Charges forward in a lunging bite
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { hardcoreModifiers, snakeTailDrops, evaluateSerpentTailHit } from '../core/combat.js';
import { bossMaxHpFor } from '../core/bossGrammar.js';
import { sfx } from '../audio/sfx.js';
import {
  pointAlongTrail, recordTrail, buildInitialSnakeTrail,
  SNAKE_SEG_COUNT, SNAKE_SEG_GAP, SNAKE_TRAIL_HEAD_OFFSET_Y,
} from '../core/trail.js';
import { Slime } from './Slime.js';
import { L, t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { spawnBossExplosion, spawnBlueSweep, spawnHitSparks } from '../display/softVfx.js';

const SEG_GAP = SNAKE_SEG_GAP; // 体节沿轨迹的世界距离
const HEAD_SCALE = 2.5; // 基础 ×2 后保持 1.25 比例
const SEG_SCALE = 1.24;

export class BossSnake extends Slime {
  constructor(scene, x, y) {
    super(scene, x, y);
    const hasSerpent = !!scene.textures?.exists('sf_boss_serpent_head') && !!scene.textures?.exists('sf_boss_serpent_seg');
    const hasSfSlime = !!scene.textures?.exists('sf_enemy_slime') && !!scene.anims?.exists('sf_enemy_slime_move');
    this.useSerpent = hasSerpent;
    this.hasSfSlime = !hasSerpent && hasSfSlime;
    if (hasSerpent) {
      this.setTexture('sf_boss_serpent_head', 0);
      this.baseScale = 1.32;
      this.setScale(this.baseScale);
      this.setOrigin(0.5, 210 / 256);
      this.body.setSize(148, 112).setOffset(54, 110);
      this.animIdle = 'sf_boss_serpent_idle';
      this.animRun = 'sf_boss_serpent_idle';
      this.animWindup = 'sf_boss_serpent_windup';
      this.animLunge = 'sf_boss_serpent_lunge';
      this.animHurt = 'sf_boss_serpent_hurt';
    } else if (hasSfSlime) {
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
    if (scene.anims?.exists(this.animIdle)) this.play(this.animIdle);

    const spdMult = hardcoreModifiers(G.hardcore).enemySpeedMult;
    this.bossArchetype = 'snake';
    const maxHp = bossMaxHpFor('snake', { isBossRush: !!scene.isBossRush });
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.isBoss = true;
    this.chaseRange = 1280;
    this.chaseSpeed = Math.round(350 * spdMult);
    this.wanderSpeed = Math.round(170 * spdMult);
    this.lost = 0; // 已断掉的体节数（决定提速）

    // 体节（Moldorm-style armored emerald-brass body + glowing ruby-amber tail core weakpoint）
    this.segs = [];
    this.segShadows = [];
    const segTints = [0x88ffb8, 0x9cf8a4, 0xb8f28e, 0xd4eb7c, 0xede06e, 0xffd264];
    for (let i = 0; i < SNAKE_SEG_COUNT; i++) {
      if (hasSerpent) {
        const isTail = i === SNAKE_SEG_COUNT - 1;
        const sizePx = isTail ? 212 : Math.max(172, 220 - i * 10);
        const s = scene.add.sprite(x, y + SNAKE_TRAIL_HEAD_OFFSET_Y, 'sf_boss_serpent_seg', isTail ? 2 : (i % 2))
          .setOrigin(0.5, 152 / 192)
          .setDisplaySize(sizePx, sizePx);
        this.segs.push(s);
        const sh = scene.textures?.exists('ts_shadow')
          ? scene.add.image(x, y + SNAKE_TRAIL_HEAD_OFFSET_Y + 6, 'ts_shadow')
            .setDisplaySize(Math.round(sizePx * 0.72), Math.round(sizePx * 0.34)).setAlpha(0.42)
          : null;
        this.segShadows.push(sh);
      } else if (hasSfSlime) {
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
      const tPos = pointAlongTrail(this.trail, (i + 1) * SEG_GAP);
      seg.setPosition(tPos.x, tPos.y);
      if (this.segShadows[i]) this.segShadows[i].setPosition(tPos.x, tPos.y + 4).setDepth(tPos.y - 0.5);
    });

    this.syncSegmentAnims();
    this.refreshShieldVisual();
    this.shadow.setDisplaySize(hasSerpent ? 260 : 180, hasSerpent ? 118 : 90);
    if (this._p4Outline) this._p4Outline.thickness = 2.0;

    this.nextDartAt = scene.time.now + 3000;
    this.teleUntil = 0;
    this.dartUntil = 0;
    this._teleLine = null;
    this._teleRing = null;
    this._tailLightId = 'boss:serpent_tail';
    const wp0 = this.getTailWeakpoint();
    if (wp0 && scene.pointLightRig?.addLight) {
      scene.pointLightRig.addLight({
        id: this._tailLightId,
        x: wp0.x,
        y: wp0.y,
        preset: 'crystal_warm',
        color: 0xff6e48,
        radius: 195,
        intensity: 0.24,
        attenuation: 0.052,
      });
    }
    scene.events?.once('shutdown', () => {
      if (this._teleLine?.active) this._teleLine.destroy();
      this._teleLine = null;
      if (this._teleRing?.active) this._teleRing.destroy();
      this._teleRing = null;
      scene.pointLightRig?.removeLight?.(this._tailLightId);
    });
  }

  /** Promote the active terminal segment to the glowing ruby-amber Moldorm Tail Core */
  syncSegmentAnims() {
    if (!this.useSerpent || !this.segs?.length) return;
    const last = this.segs.length - 1;
    this.segs.forEach((s, i) => {
      if (!s?.active) return;
      const isTail = i === last;
      const animKey = isTail ? 'sf_boss_serpent_tail' : 'sf_boss_serpent_body';
      const sizePx = isTail ? 168 : Math.max(144, 178 - i * 8);
      s.setDisplaySize(sizePx, sizePx);
      if (this.scene.anims?.exists(animKey)) {
        if (s.anims?.currentAnim?.key !== animKey) {
          s.play({ key: animKey, startFrame: isTail ? 0 : (i % 2) });
        }
      }
    });
  }

  /** True-color painted rendering when unshielded; subtle arcane ward tint while rune-shielded */
  refreshShieldVisual() {
    const shielded = !!G.progress[this.scene.ch.id]?.bossShielded;
    if (this.useSerpent) {
      if (shielded) {
        this.setTint(0x9bc4ff);
        this.segs?.forEach((s) => s?.active && s.setTint(0x9bc4ff));
      } else {
        this.clearTint();
        this.segs?.forEach((s) => s?.active && s.clearTint());
      }
      return;
    }
    if (shielded) this.setTint(0x7f9dff);
    else if (this.hasSfSlime) this.setTint(0x88ffb8);
    else this.clearTint();
  }

  /** World anchor of the active terminal glowing tail weakpoint core */
  getTailWeakpoint() {
    if (!this.segs?.length) return null;
    const tail = this.segs[this.segs.length - 1];
    if (!tail?.active) return null;
    return { x: tail.x, y: tail.y - 30, sprite: tail };
  }

  /** Classic Link's Awakening Moldorm Tail Core Weakpoint Crit (melee AABB) */
  tryHitTailWeakpointRect(rect, baseDmg, fromX, fromY, opts = {}) {
    if (this.dead) return false;
    const wp = this.getTailWeakpoint();
    if (!wp) return false;
    const evalRes = evaluateSerpentTailHit({ tailX: wp.x, tailY: wp.y, tailRadius: 74, rect, baseDmg });
    if (!evalRes.hit) return false;
    return this._applyTailWeakpointHit(wp, baseDmg, evalRes.critDmg, fromX, fromY, opts);
  }

  /** Moldorm Tail Core Weakpoint Crit for ranged Hero Arrows & Gale Boomerang */
  tryHitTailWeakpointPoint(px, py, radius, baseDmg, opts = {}) {
    if (this.dead) return false;
    const wp = this.getTailWeakpoint();
    if (!wp) return false;
    const evalRes = evaluateSerpentTailHit({ tailX: wp.x, tailY: wp.y, tailRadius: 74, point: { x: px, y: py, r: radius }, baseDmg });
    if (!evalRes.hit) return false;
    return this._applyTailWeakpointHit(wp, baseDmg, evalRes.critDmg, px, py, opts);
  }

  _applyTailWeakpointHit(wp, baseDmg, critDmg, fromX, fromY, opts = {}) {
    const shielded = !!G.progress[this.scene.ch.id]?.bossShielded;
    if (shielded) {
      this.hurt(baseDmg, fromX, fromY, opts);
      return true;
    }
    const before = this.hp;
    this.hurt(critDmg, wp.x, wp.y, { ...opts, tailCrit: true });
    if (this.dead || this.hp < before) {
      spawnHitSparks(this.scene, wp.x, wp.y, { tint: 0xffe066, size: 225, duration: 360 });
      this.scene.floatText?.(wp.x, wp.y - 96, t('⚡ 蛇尾核心暴击！', '⚡ Tail Core Crit!'), '#ffe066');
    }
    return true;
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil) return;

    const p = this.scene.player;
    const dist = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 9999;

    const shielded = !!G.progress[this.scene.ch.id]?.bossShielded;
    if (this._lastShielded !== shielded) {
      this._lastShielded = shielded;
      this.refreshShieldVisual();
    }

    if (shielded) {
      // 护盾期：缓慢游荡（象征符文封印）
      if (now > this.wanderUntil) {
        this.wanderUntil = now + Phaser.Math.Between(1200, 2200);
        const a = Math.random() * Math.PI * 2;
        this.setVelocity(Math.cos(a) * 55, Math.sin(a) * 55);
      }
    } else if (now < this.teleUntil) {
      // 蓄力：短暂定身 + 抖动 + 金色琥珀预警环（Pass 55 / M75）
      this.setVelocity(0, 0);
      if (!this._recoiling) {
        const sh = Math.sin(now / 24) * 0.06;
        const bs = this.baseScale || HEAD_SCALE;
        this.setScale(bs * (1 + sh), bs * (1 - sh));
      }
      if (this.useSerpent) this.setTint(0xff9c8c);
      if (this.scene.add?.graphics) {
        if (!this._teleRing?.active) {
          this._teleRing = this.scene.add.graphics().setDepth(this.y - 0.55);
          this._teleRing.setBlendMode?.(Phaser.BlendModes?.ADD ?? 1);
        }
        const rem = Math.max(0, Math.min(1, (this.teleUntil - now) / 420));
        const r = 82 + (1 - rem) * 58 + Math.sin(now / 28) * 6;
        this._teleRing.clear();
        this._teleRing.setDepth(this.y - 0.55);
        this._teleRing.lineStyle(12, 0xf3a83b, 0.34 + (1 - rem) * 0.26);
        this._teleRing.strokeCircle(this.x, this.y - 24, r);
        this._teleRing.lineStyle(4, 0xffdd78, 0.68);
        this._teleRing.strokeCircle(this.x, this.y - 24, Math.max(46, r - 12));
      }
    } else if (now < this.dartUntil) {
      if (this._teleRing?.active) { this._teleRing.destroy(); this._teleRing = null; }
      // 冲刺：保持触发时设置的速度
      if (this.useSerpent && !this._recoiling) {
        const bs = this.baseScale || HEAD_SCALE;
        this.setScale(bs, bs);
        this.clearTint();
      }
    } else if (p && !p.dying && dist < this.chaseRange) {
      if (this.useSerpent && !this._recoiling) {
        const bs = this.baseScale || HEAD_SCALE;
        this.setScale(bs, bs);
        this.clearTint();
      }
      const speed = this.chaseSpeed + this.lost * 36;
      const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
      // 蛇形走位
      const tAng = a + Math.sin(now / 240) * 0.5;
      this.setVelocity(Math.cos(tAng) * speed, Math.sin(tAng) * speed);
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

    if ((shielded || now >= this.teleUntil) && this._teleRing?.active) {
      this._teleRing.destroy();
      this._teleRing = null;
    }

    const moving = Math.abs(this.body.velocity.x) + Math.abs(this.body.velocity.y) > 10;
    this.setFlipX(this.body.velocity.x < 0);
    if (this.useSerpent) {
      if (now < this.hurtAnimUntil && this.scene.anims?.exists(this.animHurt)) {
        this.anims.play(this.animHurt, true);
      } else if (now < this.teleUntil && this.scene.anims?.exists(this.animWindup)) {
        this.anims.play(this.animWindup, true);
      } else if (now < this.dartUntil && this.scene.anims?.exists(this.animLunge)) {
        this.anims.play(this.animLunge, true);
      } else if (this.scene.anims?.exists(this.animIdle)) {
        this.anims.play(this.animIdle, true);
      }
    } else if (this.hasSfSlime && (now < this.teleUntil || now < this.hurtAnimUntil)) {
      this.anims.play(this.animHurt, true);
    } else {
      this.anims.play(moving ? this.animRun : this.animIdle, true);
    }
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);

    // 记录轨迹 + 让体节跟随
    recordTrail(this.trail, { x: this.x, y: this.y - 32 }, SEG_GAP * 8);
    this.segs.forEach((s, i) => {
      const tPos = pointAlongTrail(this.trail, (i + 1) * SEG_GAP);
      if (tPos) s.setPosition(tPos.x, tPos.y);
      s.setFlipX(this.body.velocity.x < 0);
      s.setDepth(s.y);
      const sh = this.segShadows?.[i];
      if (sh?.active) sh.setPosition(s.x, s.y + 4).setDepth(s.y - 0.5);
      // 体节接触伤害（头部走 slimeGroup 的 overlap）
      if (p && !p.dying && Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y) < 208) {
        p.takeDamage(1, s.x, s.y);
      }
    });
    const wp = this.getTailWeakpoint();
    if (wp) this.scene.pointLightRig?.setLightPosition?.(this._tailLightId, wp.x, wp.y);
    else this.scene.pointLightRig?.removeLight?.(this._tailLightId);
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
    if (!this.segs.length) this.scene.pointLightRig?.removeLight?.(this._tailLightId);
    this.syncSegmentAnims();
    this.refreshShieldVisual();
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
    if (this._teleRing?.active) { this._teleRing.destroy(); this._teleRing = null; }
    scene.pointLightRig?.removeLight?.(this._tailLightId);
    if (this.shadow) this.shadow.destroy();
    this.destroy();
    emitBossHp();
    scene.onBossDefeated();
  }
}
