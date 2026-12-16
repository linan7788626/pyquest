// ============================================================
// Link's Awakening Miniature Diorama VFX & World [E] Prompt
// - Outdoor drifting golden-hour sunbeams & fluttering butterflies/petals
// - Indoor flickering floor torchlight & lantern pools
// - Toy-box micro-sway for foliage, shrooms & unopened chests
// - Spring-popping world-space [E] prompt bubble above nearby interactables
// ============================================================
import Phaser from 'phaser';
import { fixedFxDepth } from './nliDisplay.js';

/** Attach 3 slow-drifting diagonal sunlit shafts across outdoor maps */
export function attachSunbeams(scene, def) {
  if (!scene?.textures?.exists('fx_sunbeam') || !def) return [];
  const worldW = def.w * 128;
  const worldH = def.h * 128;
  const beams = [];
  for (let i = 0; i < 3; i++) {
    const bx = worldW * (0.2 + i * 0.3);
    const by = worldH * (0.32 + (i % 2) * 0.28);
    const beam = scene.add.image(bx, by, 'fx_sunbeam')
      .setDisplaySize(540 + i * 90, 1750)
      .setAngle(-26)
      .setAlpha(0.10 + (i % 2) * 0.03)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(fixedFxDepth(scene, 1420));
    scene.tweens.add({
      targets: beam,
      x: bx + (i % 2 === 0 ? 220 : -220),
      alpha: 0.055,
      duration: 9500 + i * 2400,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    beams.push(beam);
  }
  return beams;
}

/** Spawn fluttering miniature butterflies, fireflies, or sunlit dandelion petals */
export function spawnOutdoorLife(scene, view, layout = 'crossroad') {
  if (!scene?.textures?.exists('particle') || !view) return;
  const r = Math.random();
  const x0 = view.x + Phaser.Math.Between(90, Math.max(120, view.width - 90));
  const y0 = view.y + Phaser.Math.Between(90, Math.max(120, view.height - 90));

  if (r < 0.34) {
    // Fluttering pastel miniature butterfly (two tiny fluttering wings)
    const palette = layout === 'observatory'
      ? [0x9beeff, 0xd8b8ff, 0xfff0a8]
      : [0xfff08a, 0xffb3c8, 0xa8ecff];
    const tint = palette[Phaser.Math.Between(0, palette.length - 1)];
    const b = scene.add.image(x0, y0, 'particle')
      .setTint(tint)
      .setScale(5.5, 3.6)
      .setAlpha(0.92)
      .setDepth(fixedFxDepth(scene, 1260));
    scene.tweens.add({
      targets: b,
      scaleX: 2.0,
      scaleY: 5.8,
      duration: 135,
      yoyo: true,
      repeat: 18,
    });
    scene.tweens.add({
      targets: b,
      x: x0 + Phaser.Math.Between(-210, 210),
      y: y0 + Phaser.Math.Between(-150, 90),
      alpha: { from: 0.92, to: 0 },
      duration: 2700,
      ease: 'sine.inout',
      onComplete: () => b.destroy(),
    });
    return;
  }

  // Sunlit drifting dandelion mote / blossom petal
  const petalTint = layout === 'sanctum' ? 0xffe494 : (r < 0.66 ? 0xfff6c4 : 0xffd1dc);
  const p = scene.add.image(x0, y0, 'particle')
    .setTint(petalTint)
    .setScale(6.2)
    .setAlpha(0.84)
    .setDepth(fixedFxDepth(scene, 1220));
  scene.tweens.add({
    targets: p,
    x: x0 + Phaser.Math.Between(65, 165),
    y: y0 + Phaser.Math.Between(-95, 55),
    alpha: 0,
    duration: 2600,
    ease: 'sine.inout',
    onComplete: () => p.destroy(),
  });
}

/** Grounded warm radial light pool on indoor dungeon stone beneath torches & lanterns */
export function attachFloorLightPool(scene, x, y, { tint = 0xffc66e, size = 280, alpha = 0.28 } = {}) {
  if (!scene?.textures?.exists('fx_light_pool')) return null;
  const pool = scene.add.image(x, y, 'fx_light_pool')
    .setDisplaySize(size, size * 0.78)
    .setTint(tint)
    .setAlpha(alpha)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(-4);
  scene.tweens.add({
    targets: pool,
    scaleX: pool.scaleX * 1.07,
    scaleY: pool.scaleY * 1.07,
    alpha: alpha * 1.24,
    duration: Phaser.Math.Between(480, 740),
    yoyo: true,
    repeat: -1,
    ease: 'sine.inout',
  });
  return pool;
}

/** Subtle toy-box breathing/sway tween preserving sprite's display-size base scale */
export function attachToySway(scene, sprite, { amp = 0.032, dur = 2100 } = {}) {
  if (!scene?.tweens || !sprite?.active) return null;
  const baseY = sprite.scaleY;
  const baseX = sprite.scaleX;
  return scene.tweens.add({
    targets: sprite,
    scaleY: baseY * (1 + amp),
    scaleX: baseX * (1 - amp * 0.5),
    duration: dur + Phaser.Math.Between(-240, 260),
    delay: Phaser.Math.Between(0, 900),
    yoyo: true,
    repeat: -1,
    ease: 'sine.inout',
  });
}

/** Miniature floating world-space [E] prompt bubble above nearby interactables */
export class WorldPromptBubble {
  constructor(scene) {
    this.scene = scene;
    this._targetKey = null;
    this._bobTween = null;

    this.bg = scene.add.graphics().setDepth(fixedFxDepth(scene, 1980));
    this.text = scene.add.text(0, 0, 'E', {
      fontFamily: '"JetBrains Mono","ZCOOL KuaiLe",monospace',
      fontSize: '42px',
      fontStyle: 'bold',
      color: '#4c2f10',
    }).setOrigin(0.5).setDepth(fixedFxDepth(scene, 1981));
    this.container = scene.add.container(0, 0, [this.bg, this.text])
      .setDepth(fixedFxDepth(scene, 1980))
      .setVisible(false);

    this._redraw('E');
  }

  _redraw(label) {
    this.text.setText(label);
    const padX = 24;
    const w = Math.max(72, this.text.width + padX * 2);
    const h = 64;
    this.bg.clear();
    // Soft drop shadow
    this.bg.fillStyle(0x2b1908, 0.32);
    this.bg.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 20);
    // Warm cream parchment pill + golden border
    this.bg.fillStyle(0xfff8e6, 0.96);
    this.bg.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    this.bg.lineStyle(5, 0xc78f34, 1);
    this.bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
    // Tiny downward pointer caret
    this.bg.fillStyle(0xfff8e6, 0.96);
    this.bg.fillTriangle(-12, h / 2 - 2, 12, h / 2 - 2, 0, h / 2 + 12);
    this.bg.lineStyle(4, 0xc78f34, 1);
    this.bg.lineBetween(-11, h / 2, 0, h / 2 + 12);
    this.bg.lineBetween(11, h / 2, 0, h / 2 + 12);
  }

  show(x, y, label = 'E', key = '') {
    if (!this.container?.active) return;
    const tag = `${key}:${label}`;
    if (this._targetKey === tag && this.container.visible) return;
    this._targetKey = tag;
    this._redraw(label);
    if (this._bobTween) { this._bobTween.stop(); this._bobTween = null; }
    this.container.setPosition(x, y).setScale(0.65).setVisible(true);
    this.scene.tweens.add({
      targets: this.container,
      scaleX: 1,
      scaleY: 1,
      duration: 160,
      ease: 'Back.easeOut',
    });
    this._bobTween = this.scene.tweens.add({
      targets: this.container,
      y: y - 14,
      duration: 680,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
  }

  hide() {
    if (!this.container?.active) return;
    if (!this.container.visible && this._targetKey === null) return;
    this._targetKey = null;
    if (this._bobTween) { this._bobTween.stop(); this._bobTween = null; }
    this.container.setVisible(false);
  }

  destroy() {
    if (this._bobTween) { this._bobTween.stop(); this._bobTween = null; }
    if (this.container?.active) this.container.destroy(true);
    this.container = null;
  }
}
