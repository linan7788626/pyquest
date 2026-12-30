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
  const isWoodland = def.key === 'Forest';
  const baseAlpha = isWoodland ? 0.115 : 0.075;
  const beams = [];
  for (let i = 0; i < (isWoodland ? 4 : 3); i++) {
    const bx = worldW * (0.16 + i * (isWoodland ? 0.23 : 0.3));
    const by = worldH * (0.30 + (i % 2) * 0.28);
    const beam = scene.add.image(bx, by, 'fx_sunbeam')
      .setDisplaySize(540 + i * 80, 1780)
      .setAngle(-26)
      .setAlpha(baseAlpha + (i % 2) * 0.025)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(fixedFxDepth(scene, 1420));
    scene.tweens.add({
      targets: beam,
      x: bx + (i % 2 === 0 ? 220 : -220),
      alpha: baseAlpha * 0.45,
      duration: 9500 + i * 2400,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    beams.push(beam);
  }
  return beams;
}

/** Spawn fluttering hand-painted miniature butterflies & blossom petals (zero square particle dots!) */
export function spawnOutdoorLife(scene, view, layout = 'crossroad') {
  if (!scene?.add || !view) return;
  const r = Math.random();
  const x0 = view.x + Phaser.Math.Between(90, Math.max(120, view.width - 90));
  const y0 = view.y + Phaser.Math.Between(90, Math.max(120, view.height - 90));

  if (r < 0.36) {
    const palette = layout === 'observatory'
      ? [0x9beeff, 0xd8b8ff, 0xfff0a8]
      : [0xfff08a, 0xffb3c8, 0xa8ecff];
    const tint = palette[Phaser.Math.Between(0, palette.length - 1)];
    const hasButterfly = scene.textures?.exists('sf_vfx_butterfly') && scene.anims?.exists('sf_butterfly_flap');
    if (hasButterfly) {
      const b = scene.add.sprite(x0, y0, 'sf_vfx_butterfly')
        .setDisplaySize(44, 44)
        .setTint(tint)
        .setAlpha(0.95)
        .setDepth(fixedFxDepth(scene, 1260));
      b.play('sf_butterfly_flap');
      const dx = Phaser.Math.Between(-210, 210);
      b.setFlipX(dx < 0);
      scene.tweens.add({
        targets: b,
        x: x0 + dx,
        y: y0 + Phaser.Math.Between(-150, 90),
        alpha: { from: 0.95, to: 0 },
        duration: 2800,
        ease: 'sine.inout',
        onComplete: () => b.destroy(),
      });
      return;
    }
  } else if (r < 0.46 && typeof scene.add.graphics === 'function') {
    // Koholint breezy wind ribbon gently sweeping across sunlit meadows
    const rib = scene.add.graphics({ x: x0 - 90, y: y0 }).setDepth(fixedFxDepth(scene, 1235)).setAlpha(0);
    rib.lineStyle(3, 0xfffdf2, 0.72);
    rib.beginPath();
    rib.moveTo(0, 6);
    rib.lineTo(54, -4);
    rib.lineTo(118, 4);
    rib.lineTo(176, -6);
    rib.strokePath();
    scene.tweens?.add({
      targets: rib,
      x: x0 + 180,
      y: y0 - 18,
      alpha: { from: 0, to: 0.34 },
      duration: 620,
      yoyo: true,
      hold: 340,
      ease: 'Sine.easeInOut',
      onComplete: () => { if (rib.active) rib.destroy(); },
    });
    return;
  }

  // Painted sunlit blossom petal or emerald leaf mote
  const usePetal = scene.textures?.exists('sf_petal_mote');
  const key = usePetal ? (r < 0.78 ? 'sf_petal_mote' : (scene.textures?.exists('sf_leaf_mote') ? 'sf_leaf_mote' : 'sf_petal_mote')) : 'particle';
  if (!scene.textures?.exists(key)) return;
  const petalTint = layout === 'sanctum' ? 0xffe494 : (r < 0.66 ? 0xfff4c2 : 0xffd1dc);
  const p = scene.add.image(x0, y0, key)
    .setAlpha(0.88)
    .setDepth(fixedFxDepth(scene, 1220));
  if (key === 'particle') p.setTint(petalTint).setScale(6.2);
  else {
    p.setDisplaySize(26, 26).setAngle(Phaser.Math.Between(-40, 40));
    if (key === 'sf_petal_mote') p.setTint(petalTint);
  }
  scene.tweens.add({
    targets: p,
    x: x0 + Phaser.Math.Between(65, 165),
    y: y0 + Phaser.Math.Between(-95, 55),
    angle: p.angle + Phaser.Math.Between(-120, 120),
    alpha: 0,
    duration: 2600,
    ease: 'sine.inout',
    onComplete: () => p.destroy(),
  });
}

/** Cozy Mabe-Village billowing ivory smoke puffs rising lazily from chimneys */
export function attachChimneySmoke(scene, x, y, depth = 1600) {
  if (!scene?.add || typeof scene.add.circle !== 'function' || !scene.time) return null;
  const spawnPuff = () => {
    if (!scene.sys?.isActive?.()) return;
    const puff = scene.add.circle(x + Phaser.Math.Between(-4, 4), y, 10, 0xfffaf0, 0.56)
      .setDepth(depth);
    scene.tweens?.add({
      targets: puff,
      x: x + Phaser.Math.Between(28, 52),
      y: y - Phaser.Math.Between(68, 96),
      scaleX: 2.35,
      scaleY: 2.05,
      alpha: 0,
      duration: 2200,
      ease: 'Sine.easeOut',
      onComplete: () => { if (puff.active) puff.destroy(); },
    });
  };
  spawnPuff();
  const timer = scene.time.addEvent({ delay: 980, loop: true, callback: spawnPuff });
  scene.events?.once?.('shutdown', () => timer.remove(false));
  return timer;
}

/** Inviting warm floor threshold light spill at open interior doorways of multi-room dungeons */
export function attachDungeonDoorwaySpills(scene, def) {
  if (!scene?.textures?.exists('fx_light_pool') || !def?.multiRoom) return [];
  const spills = [];
  const TILE = 128;
  // The standalone Master Trial retains its fixed six thresholds.
  const coords = def.thresholds ?? [
    [16 * TILE, 9.5 * TILE],
    [5 * TILE, 19.5 * TILE],
    [16 * TILE, 19.5 * TILE],
    [(def.w - 5) * TILE, 19.5 * TILE],
    [10.5 * TILE, 15 * TILE],
    [21.5 * TILE, 15 * TILE],
  ];
  for (let i = 0; i < coords.length; i++) {
    const [x, y] = coords[i];
    const pool = scene.add.image(x, y, 'fx_light_pool')
      .setDisplaySize(230, 170)
      .setTint(def.thresholdTint ?? 0xffe0a0)
      .setAlpha(0.16)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(-4.2);
    scene.tweens?.add({
      targets: pool,
      alpha: 0.25,
      scaleX: pool.scaleX * 1.06,
      duration: 1850 + i * 190,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inout',
    });
    spills.push(pool);
  }
  return spills;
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
    this.icon = scene.textures?.exists('sf_ui_keycap_e')
      ? scene.add.image(0, -1, 'sf_ui_keycap_e').setOrigin(0.5, 0.5).setVisible(false).setDepth(fixedFxDepth(scene, 1981))
      : null;
    this.text = scene.add.text(0, 0, 'E', {
      fontFamily: '"JetBrains Mono","ZCOOL KuaiLe",monospace',
      fontSize: '42px',
      fontStyle: 'bold',
      color: '#4c2f10',
    }).setOrigin(0.5).setDepth(fixedFxDepth(scene, 1982));
    const children = this.icon ? [this.bg, this.icon, this.text] : [this.bg, this.text];
    this.container = scene.add.container(0, 0, children)
      .setDepth(fixedFxDepth(scene, 1980))
      .setVisible(false);

    this._redraw('E');
  }

  _redraw(label) {
    this.bg.clear();
    const useKeycapE = label === 'E' && this.icon && this.scene.textures?.exists('sf_ui_keycap_e');
    const useGamepadA = label === 'A' && this.icon && this.scene.textures?.exists('sf_ui_gamepad_abxy');
    if (useKeycapE) {
      this.icon.setTexture('sf_ui_keycap_e').setPosition(0, -2).setDisplaySize(58, 54).setVisible(true);
      this.text.setVisible(false);
      // Soft drop shadow + gold downward caret below painted keycap
      this.bg.fillStyle(0x2b1908, 0.34);
      this.bg.fillEllipse(0, 26, 52, 16);
      this.bg.fillStyle(0xffd257, 0.96);
      this.bg.fillTriangle(-10, 24, 10, 24, 0, 36);
      this.bg.lineStyle(3, 0x6f4915, 1);
      this.bg.lineBetween(-10, 24, 0, 36);
      this.bg.lineBetween(10, 24, 0, 36);
      return;
    }
    if (useGamepadA) {
      this.icon.setTexture('sf_ui_gamepad_abxy').setPosition(-20, 0).setDisplaySize(44, 44).setVisible(true);
      this.text.setText('A').setPosition(22, 0).setVisible(true);
      const w = 104;
      const h = 64;
      this.bg.fillStyle(0x2b1908, 0.32);
      this.bg.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 20);
      this.bg.fillStyle(0xfff8e6, 0.96);
      this.bg.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
      this.bg.lineStyle(5, 0xc78f34, 1);
      this.bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
      this.bg.fillStyle(0xfff8e6, 0.96);
      this.bg.fillTriangle(-12, h / 2 - 2, 12, h / 2 - 2, 0, h / 2 + 12);
      this.bg.lineStyle(4, 0xc78f34, 1);
      this.bg.lineBetween(-11, h / 2, 0, h / 2 + 12);
      this.bg.lineBetween(11, h / 2, 0, h / 2 + 12);
      return;
    }
    if (this.icon) this.icon.setVisible(false);
    this.text.setPosition(0, 0).setVisible(true).setText(label);
    const padX = 24;
    const w = Math.max(72, this.text.width + padX * 2);
    const h = 64;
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
    const cast = scene.add.image(x + Math.round(width * 0.18), y + Math.round(height * 0.22), 'ts_shadow')
      .setDisplaySize(Math.round(width * 1.24), Math.round(height * 0.98))
      .setAngle(-14)
      .setTint(0x1b2b46)
      .setAlpha(0.34)
      .setDepth(Math.min(depth - 0.6, -6.5));
    out.push(cast);
  }
  const contact = scene.add.image(x, y, 'ts_shadow')
    .setDisplaySize(width, height)
    .setTint(0x151824)
    .setAlpha(indoor ? 0.54 : 0.50)
    .setDepth(depth);
  out.push(contact);
  return out;
}

/**
 * Plant crisp painted grass tufts overlapping the bottom 5–8px plinth of outdoor
 * structures/trees/wells/runes so nothing looks pasted onto oval shadows.
 */
export function attachPlantedGrounding(scene, x, y, halfW, { depth = y + 0.4, def = null, size = 46 } = {}) {
  if (!scene?.textures?.exists('sf_grass_tuft') || def?.ambient) return [];
  const out = [];
  const offsets = [
    [-Math.round(halfW * 0.68), 2, false],
    [Math.round(halfW * 0.64), 3, true],
  ];
  for (const [ox, oy, flip] of offsets) {
    const wx = x + ox;
    const wy = y + oy;
    if (def?.grid) {
      const tx = Math.floor(wx / 128);
      const ty = Math.floor(wy / 128);
      const cell = def.grid[ty]?.[tx];
      // Skip planting grass tufts on cobblestone/dirt paths or water cells
      if (cell === 2 || cell === 3 || cell === 4 || cell === 9) continue;
    }
    const tuft = scene.add.image(wx, wy, 'sf_grass_tuft')
      .setOrigin(0.5, 0.88)
      .setDisplaySize(size, Math.round(size * 0.82))
      .setFlipX(flip)
      .setAlpha(0.95)
      .setDepth(depth);
    out.push(tuft);
  }
  return out;
}

/**
 * Mount gentle animated water ripples inside outdoor ponds (sf_water_ripple)
 * and a 3-frame cascading waterfall (sf_vfx_waterfall) on non-Village outdoor pond banks.
 */
export function attachLivingWater(scene, def) {
  if (!scene || !def || def.ambient || !scene.waterTiles?.length) return [];
  const handles = [];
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
  const hasRipple = scene.textures?.exists('sf_water_ripple');
  const glintTex = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : (scene.textures?.exists('particle') ? 'particle' : null);

  for (const pond of ponds) {
    const cx = ((pond.minX + pond.maxX + 1) / 2) * 128;
    const pw = (pond.maxX - pond.minX + 1) * 128;
    const ph = (pond.maxY - pond.minY + 1) * 128;
    if (hasRipple || glintTex) {
      const glintCount = Math.min(5, Math.max(2, Math.round((pw * ph) / 120000)));
      for (let i = 0; i < glintCount; i++) {
        const gx = pond.minX * 128 + 120 + ((i * 197 + 73) % Math.max(64, pw - 240));
        const gy = pond.minY * 128 + 125 + ((i * 131 + 41) % Math.max(64, ph - 210));
        const tx = Math.floor(gx / 128), ty = Math.floor(gy / 128);
        if (!tileSet.has(`${tx},${ty}`)) continue;
        const useRip = hasRipple && i % 2 === 0;
        const glint = scene.add.image(gx, gy, useRip ? 'sf_water_ripple' : glintTex)
          .setDisplaySize(useRip ? 72 : 66 + (i % 3) * 18, useRip ? 40 : 14)
          .setTint(0xe8fdff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(useRip ? 0.22 : 0.14)
          .setDepth(-6);
        scene.tweens.add({
          targets: glint,
          x: gx + (useRip ? 8 : 20),
          scaleX: glint.scaleX * 1.32,
          scaleY: glint.scaleY * (useRip ? 1.24 : 1.08),
          alpha: useRip ? 0.52 : 0.36,
          duration: 1650 + (i % 3) * 420,
          delay: i * 330,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inout',
        });
        handles.push(glint);
      }
    }
    if (hasFall && def.key !== 'Village' && pw >= 384 && pond.minY >= 2) {
      const fall = scene.add.sprite(cx, pond.minY * 128 + 64, 'sf_vfx_waterfall')
        .setOrigin(0.5, 0.85)
        .setDisplaySize(116, 152)
        .setAlpha(0.92)
        .setDepth(-5.5);
      fall.play('sf_waterfall');
      handles.push(fall);
    }
    if ((def.key === 'C9F' || def.key === 'C11F') && hasRipple) {
      // Subtle translucent seafoam shoreline shimmer along curved Wang sand beach (zero opaque square tile stamp)
      const shoreY = (pond.maxY + 1) * 128 - 44;
      for (const offsetX of [-112, 112]) {
        const sx = cx + offsetX;
        const stx = Math.floor(sx / 128);
        if (!tileSet.has(`${stx},${pond.maxY}`)) continue;
        const lap = scene.add.image(sx, shoreY, 'sf_water_ripple')
          .setDisplaySize(96, 36)
          .setTint(0xeefdff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.24)
          .setDepth(-5.4);
        scene.tweens.add({
          targets: lap,
          y: shoreY + 10,
          scaleX: lap.scaleX * 1.18,
          alpha: 0.48,
          duration: 1850,
          delay: offsetX > 0 ? 700 : 0,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inout',
        });
        handles.push(lap);
      }
    }
    // Switch Link's Awakening pond ecosystem: gently bobbing lily pads & underwater fish silhouettes
    if (typeof scene.add?.graphics === 'function' && pw >= 384 && ph >= 256) {
      const padSpots = [
        [pond.minX * 128 + 116, pond.minY * 128 + 132, true],
        [(pond.maxX + 1) * 128 - 118, (pond.maxY + 1) * 128 - 112, false],
      ];
      for (let pi = 0; pi < padSpots.length; pi++) {
        const [px, py, hasLotus] = padSpots[pi];
        const ptx = Math.floor(px / 128);
        const pty = Math.floor(py / 128);
        if (!tileSet.has(`${ptx},${pty}`)) continue;
        const pad = scene.add.graphics({ x: px, y: py }).setDepth(-5.7);
        // Subtle water contact shadow under lily pad
        pad.fillStyle(0x0b4b6b, 0.32);
        pad.fillEllipse(3, 5, 42, 32);
        // Glossy notched emerald lily pad
        pad.fillStyle(0x4cb85b, 0.94);
        pad.slice(0, 0, 19, Phaser.Math.DegToRad(26 + pi * 140), Phaser.Math.DegToRad(342 + pi * 140), false);
        pad.fillPath();
        pad.fillStyle(0x88e070, 0.55);
        pad.fillEllipse(-4, -4, 18, 12);
        if (hasLotus) {
          pad.fillStyle(0xffb7ce, 0.96);
          pad.fillCircle(2, -2, 6);
          pad.fillStyle(0xfff4c2, 0.98);
          pad.fillCircle(2, -2, 2.6);
        }
        scene.tweens?.add({
          targets: pad,
          y: py + 4,
          angle: pi === 0 ? 7 : -7,
          duration: 2400 + pi * 500,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inout',
        });
        handles.push(pad);
      }

      // Lazy darting underwater fish silhouette below caustic layer
      const fish = scene.add.graphics({ x: cx - pw * 0.18, y: (pond.minY + pond.maxY + 1) * 64 + 18 }).setDepth(-6.4);
      fish.fillStyle(0x0b4c6e, 0.34);
      fish.fillEllipse(0, 0, 24, 10);
      fish.fillTriangle(-12, 0, -20, -6, -20, 6);
      fish.fillStyle(0x58d4e8, 0.22);
      fish.fillEllipse(2, -1, 14, 5);
      scene.tweens?.add({
        targets: fish,
        x: cx + pw * 0.18,
        y: fish.y - 24,
        duration: 4600,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inout',
        onYoyo: () => { if (fish.active) fish.setScale(-1, 1); },
        onRepeat: () => { if (fish.active) fish.setScale(1, 1); },
      });
      handles.push(fish);
    }
  }
  return handles;
}
