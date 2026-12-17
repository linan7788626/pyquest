// ============================================================
// Enemy Minion (6 Multi-Frame Soft-Fantasy Families):
//   'red'      : Mushroom (Ch.1/2 steady waddle chase)
//   'slime'    : Slime (Ch.1 Dungeon/Ch.3 bouncy hop chase)
//   'goblin'   : Goblin (Ch.2/4/7 agile flanker + mid-range pebble throw)
//   'crimson'  : Alias -> Goblin/Warrior (keeps legacy map configs working)
//   'bat'      : Bat (caves/lairs fast swooping glide)
//   'boar'     : Boar (Ch.3/5/9 telegraphed linear charge burst)
//   'skeleton' : Skeleton (Ch.4/6/7/8/11 sturdy knight guard, high poise)
// Frame spec: 192×192/frame, feet y≈134
// ============================================================
import Phaser from 'phaser';
import { G } from '../core/state.js';
import { hardcoreModifiers, recoilTweenConfig } from '../core/combat.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { spawnHitSparks, spawnSmokePoof, spawnRunDust, spawnGroundImpact } from '../display/softVfx.js';

const SCALE = 2;
const FOOT_Y = 134;

const VARIANT_SPECS = {
  red:      { family: 'mushroom', hp: 2, chaseRange: 840, chaseSpeed: 420, wanderSpeed: 240, knockMult: 1.0, shadow: 112 },
  slime:    { family: 'slime',    hp: 2, chaseRange: 820, chaseSpeed: 440, wanderSpeed: 240, knockMult: 1.05, shadow: 110 },
  crimson:  { family: 'goblin',   hp: 3, chaseRange: 880, chaseSpeed: 490, wanderSpeed: 280, knockMult: 0.95, shadow: 124 },
  goblin:   { family: 'goblin',   hp: 3, chaseRange: 920, chaseSpeed: 470, wanderSpeed: 270, knockMult: 0.95, shadow: 124, ranged: true },
  bat:      { family: 'bat',      hp: 2, chaseRange: 940, chaseSpeed: 540, wanderSpeed: 320, knockMult: 1.15, shadow: 96, flying: true },
  boar:     { family: 'boar',     hp: 3, chaseRange: 900, chaseSpeed: 430, wanderSpeed: 260, knockMult: 0.72, shadow: 138, charger: true },
  skeleton: { family: 'skeleton', hp: 4, chaseRange: 860, chaseSpeed: 410, wanderSpeed: 220, knockMult: 0.55, shadow: 128 },
};

export class Slime extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, variant = 'red') {
    const spec = VARIANT_SPECS[variant] || VARIANT_SPECS.red;
    const sfKey = `sf_enemy_${spec.family}`;
    const hasSf = !!scene.textures?.exists(sfKey) && !!scene.anims?.exists(`${sfKey}_idle`);
    const fallbackTex = variant === 'crimson' ? 'warrior_black_idle' : 'pawn_red_idle';

    super(scene, x, y, hasSf ? sfKey : fallbackTex);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.variant = variant;
    this.spec = spec;
    this.hasSf = hasSf;
    const big = spec.hp >= 3;

    this.setOrigin(0.5, FOOT_Y / 192);
    this.baseScale = SCALE;
    this.setScale(this.baseScale);
    this.body.setSize(big ? 58 : 48, big ? 28 : 24).setOffset(big ? 67 : 72, big ? 132 : 134);
    this.setCollideWorldBounds(true);

    const spdMult = hardcoreModifiers(G.hardcore).enemySpeedMult;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.enraged = false;
    this._recoiling = false;
    this._recoilTween = null;
    this._enrageTimer = null;
    this.hpBar = null;
    this.chaseRange = spec.chaseRange;
    this.chaseSpeed = Math.round(spec.chaseSpeed * spdMult);
    this.wanderSpeed = Math.round(spec.wanderSpeed * spdMult);
    this.dead = false;
    this.knockUntil = 0;
    this.hurtCdUntil = 0;
    this.hurtAnimUntil = 0;
    this.wanderUntil = 0;
    this.actionCdUntil = scene.time.now + Phaser.Math.Between(1400, 2600);
    this.teleUntil = 0;
    this.chargeUntil = 0;
    this.phaseOffset = Math.random() * Math.PI * 2;

    if (hasSf) {
      this.animIdle = `${sfKey}_idle`;
      this.animRun = `${sfKey}_move`;
      this.animHurt = `${sfKey}_hurt`;
    } else {
      this.animIdle = variant === 'crimson' ? 'ts_warrior_black_idle' : 'ts_pawn_red_idle';
      this.animRun = variant === 'crimson' ? 'ts_warrior_black_run' : 'ts_pawn_red_run';
      this.animHurt = null;
    }
    this.play(this.animIdle);
    this.setDepth(this.y);

    this.shadow = scene.add.image(x, y + 4, 'ts_shadow')
      .setDisplaySize(spec.shadow, spec.shadow / 2)
      .setAlpha(spec.flying ? 0.34 : 0.5)
      .setDepth(this.y - 0.5);
    scene.events?.once('shutdown', () => {
      this._destroyHpBar();
      this._stopEnrageAura();
    });
  }

  _stopEnrageAura() {
    if (this._enrageTimer) {
      this._enrageTimer.remove(false);
      this._enrageTimer = null;
    }
  }

  _destroyHpBar() {
    if (this.hpBar) { this.hpBar.destroy(); this.hpBar = null; }
  }

  _updateHpBar() {
    if (this.isBoss || this.isClone || this.dead || this.maxHp <= 1 || this.hp >= this.maxHp || this.hp <= 0) {
      this._destroyHpBar();
      return;
    }
    if (!this.hpBar) this.hpBar = this.scene.add.graphics();
    const w = 86, h = 11;
    const x = this.x - w / 2;
    const y = this.y - 168;
    const ratio = Math.max(0, Math.min(1, this.hp / this.maxHp));
    this.hpBar.clear();
    this.hpBar.setDepth(this.y + 4);
    this.hpBar.fillStyle(0x181224, 0.84);
    this.hpBar.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 4);
    this.hpBar.fillStyle(ratio > 0.45 ? 0xf07842 : 0xe54646, 1);
    this.hpBar.fillRoundedRect(x, y, Math.max(4, Math.round(w * ratio)), h, 3);
  }

  checkPhaseTwoEnrage() {
    if (!this.isBoss || this.dead || this.enraged || !this.maxHp) return;
    if (this.knockUntil > 1e9) return; // pinned by deterministic E2E harness
    const ratio = hardcoreModifiers(G.hardcore).bossEnrageRatio;
    if (this.hp > 0 && this.hp <= Math.ceil(this.maxHp * ratio)) {
      this.enraged = true;
      sfx.openGate();
      bgm.setIntensity?.('enraged');
      this.scene.cameras?.main?.shake(240, 0.006);
      spawnGroundImpact(this.scene, this.x, this.y, { tint: 0xff6b6b, size: 420 });
      this.scene.floatText?.(this.x, this.y - 190, t('🔥 狂暴阶段！攻击加速！', '🔥 Phase 2 Enrage!'), '#ff8c6b');
      // Continuous crackling Phase-2 aura sparks across all 5 Boss classes
      this._stopEnrageAura();
      this._enrageTimer = this.scene.time?.addEvent?.({
        delay: 260,
        loop: true,
        callback: () => {
          if (this.dead || !this.active || !this.scene?.textures?.exists('particle')) {
            this._stopEnrageAura();
            return;
          }
          const ox = Phaser.Math.Between(-95, 95);
          const oy = Phaser.Math.Between(-130, 10);
          const sp = this.scene.add.image(this.x + ox, this.y + oy, 'particle')
            .setTint(Math.random() < 0.5 ? 0xff704d : 0xffe066)
            .setScale(5.5)
            .setAlpha(0.92)
            .setDepth(this.depth + 2);
          this.scene.tweens?.add({
            targets: sp, y: sp.y - 95, alpha: 0, scale: 1.5, duration: 520,
            onComplete: () => sp.destroy(),
          });
        },
      });
    }
  }

  update() {
    if (this.dead) return;
    const now = this.scene.time.now;
    if (now < this.knockUntil) {
      this.setDepth(this.y);
      this.shadow.setPosition(this.x, this.y + 4).setDepth(this.y - 0.5);
      this._updateHpBar();
      return;
    }

    const p = this.scene.player;
    const dist = p ? Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) : 9999;

    // Boar telegraphed linear charge
    if (this.spec.charger && now < this.teleUntil) {
      this.setVelocity(0, 0);
      const pulse = 1 + Math.sin(now / 26) * 0.06;
      if (!this._recoiling) this.setScale(this.baseScale * pulse, this.baseScale * (2 - pulse));
    } else if (this.spec.charger && now < this.chargeUntil) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      if (Math.random() < 0.35) spawnRunDust(this.scene, this.x, this.y + 6, this.y - 0.4, 120);
    } else if (p && !p.dying && dist < this.chaseRange) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      if (this.spec.charger && dist < 680 && now > this.actionCdUntil) {
        this.actionCdUntil = now + 3400;
        this.teleUntil = now + 380;
        this.chargeUntil = now + 820;
        this.setTint(0xffaa88);
        const angle = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
        const chargeSpd = Math.round(1080 * hardcoreModifiers(G.hardcore).enemySpeedMult);
        this.scene.time.delayedCall(380, () => {
          if (this.dead) return;
          this.clearTint();
          this.setVelocity(Math.cos(angle) * chargeSpd, Math.sin(angle) * chargeSpd);
          spawnRunDust(this.scene, this.x, this.y + 8, this.y - 0.4, 155);
        });
      } else if (this.spec.ranged && dist > 360 && dist < 780 && now > this.actionCdUntil && this.scene.spawnEnemyProjectile) {
        // Goblin tosses a slow dodgeable stone/bolt
        this.actionCdUntil = now + 2600;
        const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y);
        this.setVelocity(Math.cos(a) * 120, Math.sin(a) * 120);
        this.scene.spawnEnemyProjectile(this.x, this.y - 26, a, { speed: 620, tint: 0xffc86b, radius: 22, lifeMs: 1600 });
      } else if (this.spec.flying) {
        // Bat swoops with a sinusoidal weave
        const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y) + Math.sin(now / 260 + this.phaseOffset) * 0.45;
        this.setVelocity(Math.cos(a) * this.chaseSpeed, Math.sin(a) * this.chaseSpeed);
      } else {
        this.scene.physics.moveTo(this, p.x, p.y, this.chaseSpeed);
      }
    } else if (now > this.wanderUntil) {
      if (!this._recoiling) this.setScale(this.baseScale, this.baseScale);
      this.wanderUntil = now + Phaser.Math.Between(700, 2000);
      if (Math.random() < 0.35) {
        this.setVelocity(0, 0);
      } else {
        const a = Math.random() * Math.PI * 2;
        this.setVelocity(Math.cos(a) * this.wanderSpeed, Math.sin(a) * this.wanderSpeed);
      }
    }

    const moving = Math.abs(this.body.velocity.x) + Math.abs(this.body.velocity.y) > 10;
    this.setFlipX(this.body.velocity.x < 0);
    if (this.animHurt && now < this.hurtAnimUntil) this.anims.play(this.animHurt, true);
    else this.anims.play(moving ? this.animRun : this.animIdle, true);

    this.setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + (this.spec.flying ? 26 : 4)).setDepth(this.y - 0.5);
    this._updateHpBar();
  }

  hurt(dmg, fromX, fromY, { knockMult = 1 } = {}) {
    const now = this.scene.time.now;
    if (this.dead || now < this.hurtCdUntil) return;
    this.hurtCdUntil = now + 280;
    this.hurtAnimUntil = now + 220;

    this.hp -= dmg;
    sfx.hitEnemy();
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => this.dead || !this.active || this.clearTint());

    // Toy-like scale-safe squash-and-stretch recoil (preserves resting scale synchronously at t=0)
    const bs = this.baseScale || SCALE;
    if (this.scene.tweens && this.hp > 0) {
      if (this._recoilTween) { this._recoilTween.stop(); this._recoilTween = null; }
      this._recoiling = true;
      this._recoilTween = this.scene.tweens.add({
        targets: this,
        ...recoilTweenConfig(bs),
        onComplete: () => {
          this._recoiling = false;
          this._recoilTween = null;
          if (this.active) this.setScale(bs, bs);
        },
      });
    }

    if (this.scene.floatDamage) this.scene.floatDamage(this.x, this.y - 110, dmg);
    this.burst([0xffffff, 0xffd257], 6);
    spawnHitSparks(this.scene, this.x, this.y - 40, { tint: this.isBoss ? 0xffe488 : 0xffffff, size: this.isBoss ? 220 : 175 });
    spawnRunDust(this.scene, this.x, this.y + 6, this.y - 0.4, 130);

    const angle = Phaser.Math.Angle.Between(fromX, fromY, this.x, this.y);
    const kb = 1400 * (this.spec?.knockMult ?? 1) * knockMult;
    this.setVelocity(Math.cos(angle) * kb, Math.sin(angle) * kb);
    this.knockUntil = now + 220;

    if (this.hp <= 0) {
      this.die();
    } else {
      this._updateHpBar();
      this.checkPhaseTwoEnrage();
    }
  }

  burst(colors, count = 10) {
    for (let i = 0; i < count; i++) {
      const p = this.scene.add.image(this.x, this.y - 20, 'particle')
        .setTint(colors[i % colors.length]).setScale(2.5).setDepth(fixedFxDepth(this.scene, 1800));
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 200;
      this.scene.tweens.add({
        targets: p,
        x: this.x + Math.cos(a) * sp, y: this.y + Math.sin(a) * sp - 30,
        alpha: 0, duration: 550,
        onComplete: () => p.destroy(),
      });
    }
  }

  die() {
    this.dead = true;
    if (this.body) this.body.enable = false;
    this.setVelocity?.(0, 0);
    this._stopEnrageAura();
    sfx.enemyDie();
    this.burst([0xffd257, 0xff9eb5, 0x8cf2ff, 0xffffff], 12);
    spawnSmokePoof(this.scene, this.x, this.y - 16, 210);
    if (Math.random() < 0.22) this.scene.spawnHeartDrop(this.x, this.y);
    this._destroyHpBar();
    if (this.shadow) { this.shadow.destroy(); this.shadow = null; }
    // Playful toy-like 65ms pop burst before disappearing
    const bs = this.baseScale || SCALE;
    if (this.scene?.tweens && this.active) {
      this.scene.tweens.add({
        targets: this,
        scaleX: bs * 1.24,
        scaleY: bs * 1.24,
        alpha: 0,
        duration: 65,
        ease: 'Quad.easeOut',
        onComplete: () => { if (this.active) this.destroy(); },
      });
    } else if (this.active) {
      this.destroy();
    }
  }

  destroy(fromScene) {
    this._destroyHpBar();
    this._stopEnrageAura();
    super.destroy(fromScene);
  }
}
