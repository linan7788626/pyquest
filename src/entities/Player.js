// ============================================================
// Player: NLI soft-fantasy chibi knight (Hero_Poses) — move / slash / hurt / respawn
// Frame 192×192 (body ~79×89, feet at frame y≈136 → origin 0.71)
// ============================================================
import Phaser from 'phaser';
import { G, updateHud } from '../core/state.js';
import { sfx } from '../audio/sfx.js';
import { wipeTransition, transitionRunning, currentTransitionId } from '../ui/wipe.js';
import { spawnSwordSlash, spawnRunDust, spawnHitSparks } from '../display/softVfx.js';

const SCALE = 2;      // 角色图标放大一倍（192×192 帧 → 384×384 显示）
const FOOT_Y = 136; // 角色脚底在帧内的 y 坐标

export class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'warrior_idle');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, FOOT_Y / 192);
    this.setScale(SCALE);
    this.body.setSize(60, 26).setOffset(66, 132);
    this.setCollideWorldBounds(true);

    this.speed = 1120;
    this.facing = 'right';
    this.invulUntil = 0;
    this.attackCdUntil = 0;
    this.attackAnimUntil = 0;
    this.dying = false;
    this.knockUntil = 0;
    this.nextDust = 0;
    this.setDepth(this.y);
    this.play('ts_warrior_idle');

    // Foot soft shadow (synthetic ellipse shadow)
    this.shadow = scene.add.image(x, y + 4, 'ts_shadow')
      .setDisplaySize(152, 76).setAlpha(0.55).setDepth(this.y - 0.5);
  }

  update(keys) {
    if (this.dying || transitionRunning() || this.scene.settling) { this.setVelocity(0, 0); return; }
    const now = this.scene.time.now;
    // 击退期间跳过输入驱动，保留 takeDamage 设置的击退速度（无敌闪烁由 tween 驱动，不受影响）
    if (now < this.knockUntil) return;
    const speed = this.speed;

    let vx = 0, vy = 0;
    if (keys.left.isDown || keys.a.isDown) vx = -speed;
    else if (keys.right.isDown || keys.d.isDown) vx = speed;
    if (keys.up.isDown || keys.w.isDown) vy = -speed;
    else if (keys.down.isDown || keys.s.isDown) vy = speed;
    const length = Math.hypot(vx, vy);
    if (length) { vx = vx / length * speed; vy = vy / length * speed; }
    this.setVelocity(vx, vy);

    const moving = vx !== 0 || vy !== 0;
    if (vx > 0) this.facing = 'right';
    else if (vx < 0) this.facing = 'left';
    else if (vy > 0) this.facing = 'down';
    else if (vy < 0) this.facing = 'up';

    this.setFlipX(this.facing === 'left');
    // 攻击动画期间锁定攻击帧，否则按移动状态切换
    if (now < this.attackAnimUntil) this.anims.play('ts_warrior_attack', true);
    else this.anims.play(moving ? 'ts_warrior_run' : 'ts_warrior_idle', true);
    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 4).setDepth(this.y - 0.5);

    // Run dust (painterly soft-fantasy puff)
    if (moving && now > this.nextDust) {
      this.nextDust = now + 220;
      spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 136);
    }
  }

  tryAttack() {
    const scene = this.scene;
    const now = scene.time.now;
    if (this.dying || transitionRunning() || scene.settling || now < this.attackCdUntil) return;
    this.attackCdUntil = now + 340;
    this.attackAnimUntil = now + 280;
    sfx.swing();

    const offsets = { down: [0, 104], up: [0, -112], left: [-116, 0], right: [116, 0] };
    const [ox, oy] = offsets[this.facing];

    // Painterly golden sword slash arc (fallback to sprite anim if texture absent)
    if (scene.textures?.exists('vfx_gold_sweep')) {
      spawnSwordSlash(scene, this.x + ox, this.y + oy - 36, this.facing, this.depth);
    } else {
      const slash = scene.add.sprite(this.x + ox, this.y + oy - 40, 'slash_0')
        .setDisplaySize(210, 210)
        .setDepth(this.depth + 10);
      if (this.facing === 'left') slash.setFlipX(true);
      if (this.facing === 'up') slash.setRotation(-Math.PI / 2);
      if (this.facing === 'down') slash.setRotation(Math.PI / 2);
      slash.play('slash');
      slash.once('animationcomplete', () => slash.destroy());
    }
    spawnRunDust(scene, this.x, this.y + 8, this.y - 0.4, 118);

    // 攻击判定：矩形相交检测（确定性，避免物理刚体同步问题）
    const wide = this.facing === 'left' || this.facing === 'right';
    const w = wide ? 250 : 170;
    const h = wide ? 170 : 250;
    const rect = new Phaser.Geom.Rectangle(this.x + ox - w / 2, this.y + oy - h / 2, w, h);
    this.scene.applyAttack(rect);
  }

  takeDamage(amount, sx, sy) {
    const scene = this.scene;
    const now = scene.time.now;
    if (this.dying || transitionRunning() || scene.settling || now < this.invulUntil) return;

    G.hearts -= amount;
    updateHud();
    sfx.hurt();
    spawnHitSparks(scene, this.x, this.y - 40, { tint: 0xff8a8a, size: 170, duration: 340 });
    spawnRunDust(scene, this.x, this.y + 8, this.y - 0.4, 148);
    scene.cameras.main.shake(120, 0.004);
    // 受击镜头微缩放（冲击感）
    scene.cameras.main.zoomTo(0.78, 70, 'Sine.easeOut');
    scene.time.delayedCall(100, () => scene.cameras.main.zoomTo(0.7, 140));

    // 击退
    const angle = Phaser.Math.Angle.Between(sx, sy, this.x, this.y);
    this.knockUntil = now + 140;
    this.setVelocity(Math.cos(angle) * 1520, Math.sin(angle) * 1520);
    scene.time.delayedCall(140, () => { if (!this.dying) this.setVelocity(0, 0); });

    // 无敌闪烁
    this.invulUntil = now + 1000;
    this.setTint(0xff8a8a);
    scene.tweens.add({
      targets: this, alpha: 0.25, duration: 90, yoyo: true, repeat: 5,
      onComplete: () => { this.clearTint(); this.setAlpha(1); },
    });

    if (G.hearts <= 0) this.die();
  }

  die() {
    if (this.dying) return;
    this.dying = true;
    this.setVelocity(0, 0);
    sfx.die();
    this.anims.stop();
    this.setTint(0x888888);
    const scene = this.scene;
    // 塞尔达式圆形转场：回到本章野外重生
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
