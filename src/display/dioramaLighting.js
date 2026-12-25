// ============================================================
// Real-Time Multiplicative Dynamic Lightmap for Indoor Dungeons & Boss Lairs
// - Renders a compact 320x214 CanvasTexture mounted in WORLD coordinates
//   (covers 100% of cam.worldView cleanly at any camera zoom, incl. 0.7x!)
// - Blended via Phaser MULTIPLY (BlendModes.MULTIPLY = 2) below floating prompts/VFX
// - Pure-ESM import safe in headless Node tests (no import-time Phaser/DOM dependency)
// ============================================================

const LM_W = 320;
const LM_H = 214;
const BLEND_MULTIPLY = 2; // Phaser.BlendModes.MULTIPLY === 2 (verified in Phaser 4.3.0)

/** Biome-calibrated ambient shadow tones (harmonized ceramic warmth + classroom readability) */
export const INDOOR_AMBIENT_RGB = Object.freeze({
  Dungeon:  [178, 168, 194],
  Cave:     [158, 180, 174],
  SciLair:  [166, 158, 194],
  C4L:      [154, 174, 198],
  C5F:      [190, 154, 138],
  C5L:      [182, 146, 132],
  C6F:      [164, 184, 172],
  C6L:      [156, 178, 170],
  C7L:      [162, 152, 196],
  C8F:      [150, 158, 194],
  C8L:      [146, 154, 194],
  C9L:      [160, 168, 198],
  C10F:     [164, 156, 194],
  C10L:     [158, 150, 192],
  C11L:     [186, 178, 198],
  BossRush: [168, 156, 196],
  MasterTrial: [192, 184, 214],
  VillageShop:    [224, 206, 184],
  VillageSmithy:  [218, 194, 172],
  VillageInn:     [212, 182, 168],
  VillageSanctum: [232, 224, 212],
});

/** Pure directional forward torch/lantern projection offset from hero facing */
export function heroLanternOffset(facing = 'down', dist = 92) {
  switch (facing) {
    case 'right': return { dx: dist, dy: -16 };
    case 'left': return { dx: -dist, dy: -16 };
    case 'up': return { dx: 0, dy: -(dist + 8) };
    default: return { dx: 0, dy: Math.round(dist * 0.65) };
  }
}

/** Pure coordinate mapper from world coordinates to lightmap pixel space (unit-tested) */
export function worldToLightmap(wx, wy, radius, view, lmW = LM_W, lmH = LM_H) {
  const vw = Math.max(1, view.width || 1);
  const vh = Math.max(1, view.height || 1);
  return {
    x: ((wx - view.x) / vw) * lmW,
    y: ((wy - view.y) / vh) * lmH,
    r: (radius / vw) * lmW,
  };
}

function hexToRgb(hex) {
  if (typeof hex !== 'number') return [150, 124, 72];
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

export class DioramaLighting {
  constructor(scene, def) {
    this.scene = scene;
    this.def = def;
    this.pulses = [];
    this.lanterns = [];
    this._lanternDx = 0;
    this._lanternDy = 48;
    this.enabled = false;
    this.texKey = null;
    this.canvasTex = null;
    this.sprite = null;

    if (!def?.ambient || !scene?.textures?.createCanvas || typeof document === 'undefined') return;

    this.texKey = `__pyquest_lm_${scene.scene?.key || def.key || 'room'}`;
    if (scene.textures.exists(this.texKey)) {
      scene.textures.remove(this.texKey);
    }
    this.canvasTex = scene.textures.createCanvas(this.texKey, LM_W, LM_H);
    this.ctx = this.canvasTex.getContext();
    this.ambient = INDOOR_AMBIENT_RGB[def.key] || [150, 142, 176];

    this.sprite = scene.add.image(0, 0, this.texKey)
      .setOrigin(0, 0)
      .setBlendMode(BLEND_MULTIPLY)
      .setDepth(def.h * 128 + 16);
    this.enabled = true;
  }

  registerLantern(x, y, tint = 0xffe299) {
    this.lanterns.push({ x, y, tint });
  }

  /** Add a transient dynamic light flash (3-hit sword finisher, Q Python skills, rune solve, Boss slam) */
  pulse(x, y, { tint = 0xffe082, radius = 420, durationMs = 420, intensity = 1.0 } = {}) {
    if (!this.enabled) return;
    const now = this.scene?.time?.now || 0;
    const [r, g, b] = hexToRgb(tint);
    this.pulses.push({
      x, y, radius,
      r: Math.round(r * 0.65 * intensity),
      g: Math.round(g * 0.65 * intensity),
      b: Math.round(b * 0.65 * intensity),
      bornAt: now,
      expiresAt: now + durationMs,
    });
  }

  _drawGlow(ctx, view, wx, wy, radius, r, g, b, alpha = 1) {
    const p = worldToLightmap(wx, wy, radius, view, LM_W, LM_H);
    if (p.r <= 0.5 || p.x + p.r < 0 || p.y + p.r < 0 || p.x - p.r > LM_W || p.y - p.r > LM_H) return;
    const grad = ctx.createRadialGradient(p.x, p.y, p.r * 0.05, p.x, p.y, p.r);
    grad.addColorStop(0, `rgba(${r},${g},${b},${(alpha * 0.94).toFixed(3)})`);
    grad.addColorStop(0.42, `rgba(${r},${g},${b},${(alpha * 0.44).toFixed(3)})`);
    grad.addColorStop(0.82, `rgba(${r},${g},${b},${(alpha * 0.10).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
  }

  update(now = 0) {
    if (!this.enabled || !this.sprite?.active || !this.canvasTex) return;
    const cam = this.scene.cameras?.main;
    const rawView = cam?.worldView;
    if (!rawView || rawView.width <= 0 || rawView.height <= 0) return;

    // Derive full viewport bounds from live zoom & scroll (never stale pre-zoom worldView) + generous pad
    const zoom = Math.max(0.25, Number(cam?.zoom) || 1);
    const pad = 480;
    const baseW = Math.max(rawView.width, (cam?.width || rawView.width) / zoom);
    const baseH = Math.max(rawView.height, (cam?.height || rawView.height) / zoom);
    const cx = Number.isFinite(cam?.midPoint?.x) ? cam.midPoint.x : (rawView.x + rawView.width * 0.5);
    const cy = Number.isFinite(cam?.midPoint?.y) ? cam.midPoint.y : (rawView.y + rawView.height * 0.5);
    const view = {
      x: cx - baseW * 0.5 - pad,
      y: cy - baseH * 0.5 - pad,
      width: baseW + pad * 2,
      height: baseH + pad * 2,
    };
    this.sprite.setPosition(view.x, view.y).setDisplaySize(view.width, view.height);

    const ctx = this.ctx;
    const [ar, ag, ab] = this.ambient;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgb(${ar},${ag},${ab})`;
    ctx.fillRect(0, 0, LM_W, LM_H);

    ctx.globalCompositeOperation = 'lighter';

    // 1. Player warm lantern visibility pool + directional forward dungeon cone projection
    const pl = this.scene.player;
    if (pl?.active && !pl.dying) {
      const emp = now < (pl.empowerUntil || 0);
      this._drawGlow(ctx, view, pl.x, pl.y - 24, emp ? 460 : 370, emp ? 156 : 124, emp ? 144 : 114, emp ? 88 : 96, 0.96);
      if (this.def?.ambient && !this.def?.interiorStyle) {
        const tgt = heroLanternOffset(pl.facing || 'down', emp ? 112 : 92);
        this._lanternDx += (tgt.dx - this._lanternDx) * 0.16;
        this._lanternDy += (tgt.dy - this._lanternDy) * 0.16;
        this._drawGlow(
          ctx, view,
          pl.x + this._lanternDx, pl.y - 18 + this._lanternDy,
          emp ? 330 : 285,
          emp ? 148 : 118, emp ? 132 : 104, emp ? 78 : 80,
          0.72,
        );
      }
    }

    // 2. Flickering wall torches
    for (let i = 0; i < (this.scene.torches?.length || 0); i++) {
      const t = this.scene.torches[i];
      const flick = Math.sin(now * 0.008 + i * 2.1) * 22 + Math.cos(now * 0.015 + i * 1.3) * 12;
      this._drawGlow(ctx, view, t.flameX ?? t.x, (t.flameY ?? t.y) + 28, 460 + flick, 156, 118, 64, 0.95);
    }

    // 3. Floor lanterns
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const flick = Math.sin(now * 0.006 + i * 1.7) * 14;
      this._drawGlow(ctx, view, l.x, l.y - 10, 340 + flick, 136, 114, 68, 0.88);
    }

    // 4. Unsolved Rune Stones, Chests & Unlocked Portals
    for (const it of (this.scene.interactables || [])) {
      if (!it.alive && it.kind !== 'doorlink') continue;
      if (it.kind === 'rune') {
        const pulse = 1 + Math.sin(now * 0.004 + it.x) * 0.08;
        if (it.bossRune) this._drawGlow(ctx, view, it.x, it.y - 30, 310 * pulse, 152, 76, 118, 0.86);
        else if (it.healRune) this._drawGlow(ctx, view, it.x, it.y - 30, 290 * pulse, 64, 144, 118, 0.82);
        else this._drawGlow(ctx, view, it.x, it.y - 30, 290 * pulse, 144, 124, 62, 0.84);
      } else if (it.kind === 'chest' && it.alive) {
        this._drawGlow(ctx, view, it.x, it.y - 16, 260, 146, 122, 56, 0.82);
      } else if (it.kind === 'doorlink' && !it.locked) {
        this._drawGlow(ctx, view, it.x, it.y - 40, 340, 62, 138, 156, 0.86);
      }
    }

    // 5. Crystal switches & enraged Boss aura
    for (const sw of (this.scene.crystalSwitches || [])) {
      if (!sw.sprite?.active) continue;
      const lit = sw.activatedAt && now - sw.activatedAt < 9000;
      this._drawGlow(ctx, view, sw.x, sw.y - 20, lit ? 370 : 250, lit ? 148 : 66, lit ? 136 : 134, lit ? 78 : 152, lit ? 0.96 : 0.78);
    }
    const boss = this.scene.boss;
    if (boss?.active && !boss.dead) {
      if (boss.enraged) this._drawGlow(ctx, view, boss.x, boss.y - 60, 380, 156, 78, 58, 0.90);
      else this._drawGlow(ctx, view, boss.x, boss.y - 60, 290, 108, 96, 136, 0.70);
    }

    // 6. Flying arcane projectiles
    for (const pr of (this.scene.enemyProjectiles || [])) {
      if (!pr.sprite?.active) continue;
      const [r, g, b] = hexToRgb(pr.reflected ? 0xffe066 : (pr.sprite.tintTopLeft || 0x8fd8ff));
      this._drawGlow(ctx, view, pr.sprite.x, pr.sprite.y, 190, Math.round(r * 0.55), Math.round(g * 0.55), Math.round(b * 0.55), 0.85);
    }

    // 7. Transient spell / finisher / explosion light bursts
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const pu = this.pulses[i];
      if (now >= pu.expiresAt) {
        this.pulses.splice(i, 1);
        continue;
      }
      const t = 1 - (now - pu.bornAt) / Math.max(1, pu.expiresAt - pu.bornAt);
      this._drawGlow(ctx, view, pu.x, pu.y, pu.radius * (0.75 + 0.35 * (1 - t)), pu.r, pu.g, pu.b, t);
    }

    this.canvasTex.refresh();
  }

  destroy() {
    this.enabled = false;
    this.pulses = [];
    this.lanterns = [];
    if (this.sprite?.active) this.sprite.destroy();
    this.sprite = null;
    if (this.texKey && this.scene?.textures?.exists(this.texKey)) {
      this.scene.textures.remove(this.texKey);
    }
    this.canvasTex = null;
  }
}
