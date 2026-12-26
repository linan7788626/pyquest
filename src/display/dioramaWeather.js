// ============================================================
// Pooled Biome Diorama Weather FX (Pass 10 / M30 — P2.8)
// - Pure ESM config & scene resolver (safe in Node unit tests)
// - Pre-allocates a small fixed sprite pool per scene (zero per-frame GC!)
// - Smoothly wraps particles across cameras.main.worldView and obeys
//   the live Diorama FX toggle (applyDioramaFxPref)
// ============================================================

export const WEATHER_CONFIGS = Object.freeze({
  sunmotes: Object.freeze({
    count: 18,
    vx: 22,
    vy: -14,
    swayAmp: 18,
    swayFreq: 1.1,
    sizeMin: 16,
    sizeMax: 28,
    alpha: 0.42,
    tints: Object.freeze([0xfff1a8, 0xffe48a, 0xfff8d6]),
    texPref: Object.freeze(['vfx_star_sparks', 'particle']),
    additive: true,
    spinSpeed: 22,
  }),
  leaves: Object.freeze({
    count: 20,
    vx: 46,
    vy: 34,
    swayAmp: 34,
    swayFreq: 1.8,
    sizeMin: 22,
    sizeMax: 36,
    alpha: 0.72,
    tints: Object.freeze([0xb4df72, 0xe8b85a, 0x8cc962, 0xf2d178]),
    texPref: Object.freeze(['sf_leaf_mote', 'sf_petal_mote', 'particle']),
    additive: false,
    spinSpeed: 58,
  }),
  snow: Object.freeze({
    count: 24,
    vx: -24,
    vy: 66,
    swayAmp: 28,
    swayFreq: 1.6,
    sizeMin: 14,
    sizeMax: 26,
    alpha: 0.78,
    tints: Object.freeze([0xffffff, 0xe4f4ff, 0xcce8ff]),
    texPref: Object.freeze(['vfx_star_sparks', 'particle']),
    additive: true,
    spinSpeed: 32,
  }),
  embers: Object.freeze({
    count: 20,
    vx: 16,
    vy: -58,
    swayAmp: 24,
    swayFreq: 2.3,
    sizeMin: 14,
    sizeMax: 26,
    alpha: 0.76,
    tints: Object.freeze([0xff8844, 0xffd257, 0xff5a36]),
    texPref: Object.freeze(['vfx_fire_burst', 'vfx_star_sparks', 'particle']),
    additive: true,
    spinSpeed: 48,
  }),
  fireflies: Object.freeze({
    count: 20,
    vx: 10,
    vy: -8,
    swayAmp: 38,
    swayFreq: 1.4,
    sizeMin: 18,
    sizeMax: 30,
    alpha: 0.70,
    tints: Object.freeze([0x9cf0ff, 0xffe98a, 0xc2a8ff]),
    texPref: Object.freeze(['vfx_star_sparks', 'particle']),
    additive: true,
    spinSpeed: 18,
    pulse: true,
  }),
  spores: Object.freeze({
    count: 18,
    vx: 8,
    vy: -16,
    swayAmp: 32,
    swayFreq: 1.3,
    sizeMin: 16,
    sizeMax: 28,
    alpha: 0.68,
    tints: Object.freeze([0x7ef7b2, 0xc6ff8a, 0x9ef0e8]),
    texPref: Object.freeze(['vfx_star_sparks', 'particle']),
    additive: true,
    spinSpeed: 16,
    pulse: true,
  }),
});

// Rule 5 (docs/art-direction.md): Weather OFF on calm sunny meadows/forests/coasts;
// reserved strictly for signature atmospheric moments (Alpine snow, Forge embers, Moss spores, Astral night).
const SCENE_WEATHER_MAP = Object.freeze({
  C4F: 'snow',
  C7F: 'snow',
  C4L: 'embers',
  C5F: 'embers',
  C5L: 'embers',
  C6L: 'spores',
  C8F: 'fireflies',
  C8L: 'fireflies',
  C9L: 'fireflies',
  C10F: 'fireflies',
  C10L: 'fireflies',
  C11L: 'fireflies',
  MasterTrial: 'fireflies',
});

/** Pure biome-to-weather preset resolver (returns null for cottages / non-weather lairs) */
export function weatherPresetForScene(def) {
  if (!def || def.interiorStyle === 'cottage') return null;
  return SCENE_WEATHER_MAP[def.key] || null;
}

const BLEND_ADD = 1; // Phaser.BlendModes.ADD === 1

/** Attach a zero-allocation pooled biome weather layer to WorldScene */
export function attachBiomeWeather(scene, def) {
  const presetKey = weatherPresetForScene(def);
  if (!presetKey || !scene?.add?.image) return null;
  const cfg = WEATHER_CONFIGS[presetKey];
  if (!cfg) return null;

  const texKey = cfg.texPref.find((k) => scene.textures?.exists?.(k)) || 'particle';
  if (!scene.textures?.exists?.(texKey)) return null;

  const view = scene.cameras?.main?.worldView;
  const vw = view?.width > 0 ? view.width : Math.min(2800, (def.w || 24) * 128);
  const vh = view?.height > 0 ? view.height : Math.min(1900, (def.h || 18) * 128);
  const vx0 = view?.x || 0;
  const vy0 = view?.y || 0;
  const depth = (def.h || 24) * 128 + 16;

  const pool = [];
  for (let i = 0; i < cfg.count; i++) {
    const seed = ((i + 1) * 2654435761) >>> 0;
    const f1 = (seed % 1000) / 1000;
    const f2 = ((seed >>> 10) % 1000) / 1000;
    const f3 = ((seed >>> 20) % 1000) / 1000;
    const size = cfg.sizeMin + (cfg.sizeMax - cfg.sizeMin) * f3;
    const x = vx0 + f1 * vw;
    const y = vy0 + f2 * vh;
    const sp = scene.add.image(x, y, texKey)
      .setDisplaySize(size, size)
      .setTint(cfg.tints[i % cfg.tints.length])
      .setAlpha(cfg.alpha * (0.65 + 0.35 * f3))
      .setDepth(depth);
    if (cfg.additive && typeof sp.setBlendMode === 'function') sp.setBlendMode(BLEND_ADD);
    pool.push({
      sprite: sp,
      x,
      y,
      phase: f1 * Math.PI * 2,
      speedMult: 0.72 + f2 * 0.56,
      baseAlpha: cfg.alpha * (0.65 + 0.35 * f3),
      spin: (i % 2 === 0 ? 1 : -1) * cfg.spinSpeed * (0.6 + f3 * 0.8),
    });
  }

  let enabled = true;
  let elapsed = 0;

  return {
    preset: presetKey,
    count: pool.length,

    setEnabled(on) {
      enabled = !!on;
      for (let i = 0; i < pool.length; i++) {
        const sp = pool[i].sprite;
        if (sp?.active) sp.setVisible(enabled);
      }
    },

    update(dtSec = 0.016) {
      if (!enabled || !pool.length) return;
      const dt = Math.min(0.05, Math.max(0, dtSec));
      elapsed += dt;
      const wv = scene.cameras?.main?.worldView;
      const pad = 96;
      const left = (wv?.width > 0 ? wv.x : 0) - pad;
      const top = (wv?.height > 0 ? wv.y : 0) - pad;
      const width = (wv?.width > 0 ? wv.width : vw) + pad * 2;
      const height = (wv?.height > 0 ? wv.height : vh) + pad * 2;

      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        const sp = p.sprite;
        if (!sp?.active) continue;
        const sway = Math.sin(elapsed * cfg.swayFreq + p.phase) * cfg.swayAmp;
        p.x += (cfg.vx * p.speedMult + sway) * dt;
        p.y += (cfg.vy * p.speedMult) * dt;

        // Smooth toroidal wrap around active camera viewport
        if (p.x < left) p.x += width;
        else if (p.x > left + width) p.x -= width;
        if (p.y < top) p.y += height;
        else if (p.y > top + height) p.y -= height;

        sp.setPosition(p.x, p.y);
        if (p.spin) sp.angle += p.spin * dt;
        if (cfg.pulse) {
          const pulse = 0.48 + 0.52 * Math.sin(elapsed * 2.4 + p.phase);
          sp.setAlpha(p.baseAlpha * pulse);
        }
      }
    },

    destroy() {
      for (let i = 0; i < pool.length; i++) {
        const sp = pool[i].sprite;
        if (sp?.active) sp.destroy();
      }
      pool.length = 0;
    },
  };
}
