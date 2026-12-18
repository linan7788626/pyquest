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

/**
 * Dual-layer Link's Awakening grounding shadow:
 *   1) Tight warm-dark contact AO crease right at the base of the miniature prop
 *   2) Soft angled directional sun cast shadow (+24,+10, -16°) on sunlit outdoor ground
 */
export function attachDioramaShadow(scene, x, y, width, height, { depth = y - 1, indoor = false } = {}) {
  if (!scene?.textures?.exists('ts_shadow')) return [];
  const out = [];
  if (!indoor) {
    const cast = scene.add.image(x + Math.round(width * 0.14), y + Math.round(height * 0.16), 'ts_shadow')
      .setDisplaySize(Math.round(width * 1.18), Math.round(height * 0.92))
      .setAngle(-14)
      .setTint(0x28301e)
      .setAlpha(0.22)
      .setDepth(Math.min(depth - 0.6, -6.5));
    out.push(cast);
  }
  const contact = scene.add.image(x, y, 'ts_shadow')
    .setDisplaySize(width, height)
    .setTint(0x1f160e)
    .setAlpha(indoor ? 0.48 : 0.42)
    .setDepth(depth);
  out.push(contact);
  return out;
}

/**
 * Mount gentle animated water ripples inside outdoor ponds (sf_vfx_shoreline)
 * and a 3-frame cascading waterfall (sf_vfx_waterfall) on non-Village outdoor pond banks.
 */
export function attachLivingWater(scene, def) {
  if (!scene || !def || def.ambient || !scene.waterTiles?.length) return [];
  const handles = [];
  // Group contiguous water tiles into pond bounding boxes
  const tileSet = new Set(scene.waterTiles.map((t) => `${t.x},${t.y}`));
  const visited = new Set();
  const ponds = [];
  for (const t of scene.waterTiles) {
    const key = `${t.x},${t.y}`;
    if (visited.has(key)) continue;
    const queue = [t];
    visited.add(key);
    let minX = t.x, maxX = t.x, minY = t.y, maxY = t.y;
    while (queue.length) {
      const cur = queue.shift();
      if (cur.x < minX) minX = cur.x;
      if (cur.x > maxX) maxX = cur.x;
      if (cur.y < minY) minY = cur.y;
      if (cur.y > maxY) maxY = cur.y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = `${cur.x + dx},${cur.y + dy}`;
        if (tileSet.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          queue.push({ x: cur.x + dx, y: cur.y + dy });
        }
      }
    }
    ponds.push({ minX, maxX, minY, maxY });
  }

  const hasFall = scene.textures?.exists('sf_vfx_waterfall') && scene.anims?.exists('sf_waterfall');
  const hasParticle = scene.textures?.exists('particle');

  for (const pond of ponds) {
    const cx = ((pond.minX + pond.maxX + 1) / 2) * 128;
    const cy = ((pond.minY + pond.maxY + 1) / 2) * 128;
    const pw = (pond.maxX - pond.minX + 1) * 128;
    const ph = (pond.maxY - pond.minY + 1) * 128;
    // Gentle organic sunlit water-glint shimmer ribbons inside the pond (zero square-edge seams!)
    if (hasParticle) {
      const glintCount = Math.min(6, Math.max(2, Math.round((pw * ph) / 110000)));
      for (let i = 0; i < glintCount; i++) {
        const gx = pond.minX * 128 + 110 + ((i * 197 + 73) % Math.max(64, pw - 220));
        const gy = pond.minY * 128 + 115 + ((i * 131 + 41) % Math.max(64, ph - 200));
        const glint = scene.add.image(gx, gy, 'particle')
          .setDisplaySize(54 + (i % 3) * 18, 12)
          .setTint(0xe8fdff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.14)
          .setDepth(-6);
        scene.tweens.add({
          targets: glint,
          x: gx + 22,
          scaleX: glint.scaleX * 1.35,
          alpha: 0.42,
          duration: 1500 + (i % 3) * 420,
          delay: i * 310,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inout',
        });
        handles.push(glint);
      }
    }
    // Keep Village's frozen cliffOverlay bank untouched; add animated waterfall on Ch. 2-11 ponds!
    if (hasFall && def.key !== 'Village' && pw >= 384 && pond.minY >= 2) {
      const fall = scene.add.sprite(cx, pond.minY * 128 + 64, 'sf_vfx_waterfall')
        .setOrigin(0.5, 0.85)
        .setDisplaySize(116, 152)
        .setAlpha(0.92)
        .setDepth(-5.5);
      fall.play('sf_waterfall');
      handles.push(fall);
    }
  }
  return handles;
}
