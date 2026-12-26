// ============================================================
// Phaser 4.3 Native WebGL Visual Polish (Milestone 15)
// Built following official phaser.io (4.3.0) skills:
//   - custom-rendering (single-pass BaseFilterShader + Controller `FilterDioramaGrade`
//     combining highlight bloom + luminance-safe saturation + smooth vignette in 1 GPU pass;
//     inline GLSL ShaderQuad for animated pond water caustics)
//   - filters-and-postfx (Glow + setPaddingOverride(null) with frustum culling,
//     AddEffectShine on secret chests, pre-allocated inactive modal Blur behind DOM modals)
//   - phaser4-core (strict WebGL guard for Phaser.AUTO Canvas fallback & Node stubs)
//   - game-feel (non-accumulating camera zoom + bloom impact micro-punch)
// - Pure-ESM import safe in headless Node tests (no import-time Phaser/DOM dependency)
// ============================================================
import { T } from '../data/maps.js';
import { createTraumaShaker, loadScreenShakeEnabled } from '../core/gameFeel.js';
import {
  DUNGEON_ROOM_PAN_MS,
  computeChamberVeilRects,
  computeRoomCameraBounds,
  easeOutCubic,
  lerpRect,
  resolveDungeonChamber,
} from '../core/dungeonCamera.js';
import { fixedFxDepth } from './nliDisplay.js';

const WEBGL_TYPE = 2; // Phaser.WEBGL === 2 (verified in Phaser 4.3.0)
const BLEND_ADD = 1;  // Phaser.BlendModes.ADD === 1 (verified in Phaser 4.3.0)
const isWaterTile = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;
const isVoidTile = (v) => v === T.VOID;

/** Guard for WebGL-only Phaser 4 features (safe under Canvas fallback & headless Node stubs) */
export function isWebGLScene(scene) {
  return Boolean(scene?.renderer && scene.renderer.type === WEBGL_TYPE);
}

/**
 * Pure decomposition of contiguous water tiles into maximal non-overlapping
 * horizontal rectangles (exact water-only coverage even for L-shaped ponds!).
 */
export function computeWaterRects(grid, w, h, isWater = isWaterTile, { tileSize = 128, inset = 26 } = {}) {
  if (!Array.isArray(grid) || w <= 0 || h <= 0) return [];
  const rowRuns = [];
  for (let y = 0; y < h; y++) {
    const row = grid[y] || [];
    let x = 0;
    while (x < w) {
      if (!isWater(row[x])) { x++; continue; }
      const x0 = x;
      while (x < w && isWater(row[x])) x++;
      rowRuns.push({ x0, x1: x - 1, y0: y, y1: y });
    }
  }
  // Merge vertically adjacent runs sharing identical horizontal bounds [x0, x1]
  const merged = [];
  for (const run of rowRuns) {
    const prev = merged.find((r) => r.x0 === run.x0 && r.x1 === run.x1 && r.y1 === run.y0 - 1);
    if (prev) prev.y1 = run.y1;
    else merged.push({ ...run });
  }
  const out = [];
  for (const r of merged) {
    // Only inset edges that border non-water land so joined pond sub-rects meet cleanly!
    const hasNorthWater = r.y0 > 0 && isWater(grid[r.y0 - 1]?.[r.x0]);
    const hasSouthWater = r.y1 + 1 < h && isWater(grid[r.y1 + 1]?.[r.x0]);
    const hasWestWater = r.x0 > 0 && isWater(grid[r.y0]?.[r.x0 - 1]);
    const hasEastWater = r.x1 + 1 < w && isWater(grid[r.y0]?.[r.x1 + 1]);
    const left = r.x0 * tileSize + (hasWestWater ? 0 : inset);
    const right = (r.x1 + 1) * tileSize - (hasEastWater ? 0 : inset);
    const top = r.y0 * tileSize + (hasNorthWater ? 0 : inset);
    const bottom = (r.y1 + 1) * tileSize - (hasSouthWater ? 0 : inset);
    const width = right - left;
    const height = bottom - top;
    if (width >= 48 && height >= 48) {
      out.push({ x: left + width / 2, y: top + height / 2, width, height });
    }
  }
  return out;
}

/** Pure decomposition of contiguous T.VOID abyssal chasm tiles into maximal rectangles */
export function computeVoidChasmRects(grid, w, h, { tileSize = 128, inset = 22 } = {}) {
  return computeWaterRects(grid, w, h, isVoidTile, { tileSize, inset });
}

const COSMIC_BACKDROP_KEYS = new Set(['C7L', 'C8F', 'C8L', 'C9L', 'C10F', 'C10L', 'C11L', 'MasterTrial', 'BossRush']);

/** Calibrated Phaser 4.3 Sky/SkyStars + NoiseSimplex2D astronomy preset per indoor biome */
export function astronomyBackdropPreset(def) {
  if (!def?.ambient || def?.interiorStyle === 'cottage') return null;
  const k = def.key || '';
  if (COSMIC_BACKDROP_KEYS.has(k)) {
    return {
      kind: 'cosmic',
      skyColors: [0x040412, 0x0d0b26],
      starColor: 0xeef6ff,
      farColor: 0x7b96ff,
      nebulaStart: 0x020208,
      nebulaEnd: 0x1a1444,
      overlayAlpha: 0,
      chasmAlpha: 0.56,
    };
  }
  if (k === 'C4L' || k === 'C5F' || k === 'C5L') {
    return {
      kind: 'forge',
      skyColors: [0x140603, 0x2c0e07],
      starColor: 0xffd27a,
      farColor: 0xff6e3a,
      nebulaStart: 0x160502,
      nebulaEnd: 0x5c1c0a,
      overlayAlpha: 0,
      chasmAlpha: 0.52,
    };
  }
  return {
    kind: 'abyss',
    skyColors: [0x03030a, 0x090818],
    starColor: 0xdbeeff,
    farColor: 0x6f7ec4,
    nebulaStart: 0x03030a,
    nebulaEnd: 0x151232,
    overlayAlpha: 0,
    chasmAlpha: 0.48,
  };
}

/**
 * Mount Phaser 4.3 WebGL Sky/SkyStars & NoiseSimplex2D cosmic backdrops:
 *   - Inside every 2x2 T.VOID abyssal chasm (deep-space starfield or molten forge glow)
 *   - Restrained parallax cosmic nebula/starfield shimmer on cosmic chapters (C4L, C7L, C8F/L, C10F/L, C11L, BossRush)
 * Strictly guarded for Canvas fallback & headless Node stubs; toggled live via setEnabled(on).
 */
export function attachAstronomyBackdrop(scene, def) {
  const preset = astronomyBackdropPreset(def);
  const canSky = Boolean(isWebGLScene(scene) && typeof scene?.add?.sky === 'function');
  const canNoise = Boolean(isWebGLScene(scene) && typeof scene?.add?.noisesimplex2d === 'function');
  if (!preset || (!canSky && !canNoise)) {
    return {
      enabled: false,
      objects: [],
      chasmCount: 0,
      setEnabled() {},
      update() {},
      destroy() {},
    };
  }

  const objects = [];
  const noises = [];
  const chasms = computeVoidChasmRects(def.grid, def.w, def.h);

  for (const r of chasms) {
    const cw = Math.max(64, r.width - 36);
    const ch = Math.max(64, r.height - 36);
    if (preset.kind === 'forge' && canNoise) {
      const n = scene.add.noisesimplex2d({
        noiseCells: [3, 3],
        noiseIterations: 3,
        noiseColorStart: preset.nebulaStart,
        noiseColorEnd: preset.nebulaEnd,
      }, r.x, r.y, cw, ch);
      n.setDepth(-9.4).setBlendMode(BLEND_ADD);
      objects.push(n);
      noises.push(n);
    } else {
      if (canSky) {
        const sky = scene.add.sky(preset.skyColors, r.x, r.y, cw, ch);
        sky.setScrollFactor?.(1);
        sky.setDepth?.(-9.4);
        sky.setBlendMode?.(BLEND_ADD);
        sky.addStars?.({ count: preset.kind === 'cosmic' ? 36 : 28, layers: 3, color: preset.starColor, farColor: preset.farColor });
        objects.push(sky);
      }
      if (preset.kind === 'cosmic' && canNoise) {
        const neb = scene.add.noisesimplex2d({
          noiseCells: [3, 3],
          noiseIterations: 3,
          noiseColorStart: preset.nebulaStart,
          noiseColorEnd: preset.nebulaEnd,
        }, r.x, r.y, cw, ch);
        neb.setDepth?.(-9.35);
        neb.setBlendMode?.(BLEND_ADD);
        objects.push(neb);
        noises.push(neb);
      }
    }
  }

  let active = true;
  return {
    enabled: objects.length > 0,
    objects,
    chasmCount: chasms.length,
    setEnabled(flag) {
      active = Boolean(flag);
      for (const obj of objects) obj?.setVisible?.(active);
    },
    update(dtSec = 0.016) {
      if (!active || !noises.length) return;
      const step = Math.min(0.05, Math.max(0, dtSec)) * 0.22;
      for (const n of noises) {
        if (typeof n.noiseFlow === 'number') n.noiseFlow += step;
      }
    },
    destroy() {
      for (const obj of objects) {
        if (obj?.active !== false) obj?.destroy?.();
      }
      objects.length = 0;
      noises.length = 0;
    },
  };
}

/** Pass 55 (M75): Time-of-Day diorama atmosphere presets for outdoor chapters */
export const TIME_OF_DAY_MODES = Object.freeze(['auto', 'day', 'golden', 'twilight']);
export const TIME_OF_DAY_PRESETS = Object.freeze({
  day: Object.freeze({ warmth: 1.0, coolShadow: 0.85, bloomDelta: 0, lightScale: 1.0 }),
  golden: Object.freeze({ warmth: 1.16, coolShadow: 0.80, bloomDelta: 0.03, lightScale: 1.22 }),
  twilight: Object.freeze({ warmth: 0.90, coolShadow: 1.22, bloomDelta: 0.04, lightScale: 1.42 }),
});
const TOD_STORAGE_KEY = 'pyquest:tod';
const GOLDEN_OUTDOOR_KEYS = new Set(['C4F', 'C5F', 'C6F']);
const TWILIGHT_OUTDOOR_KEYS = new Set(['C7F', 'C8F', 'C9F', 'C10F']);

export function loadTimeOfDayPref() {
  try {
    const raw = globalThis.localStorage?.getItem(TOD_STORAGE_KEY);
    if (raw && TIME_OF_DAY_MODES.includes(raw)) return raw;
  } catch { /* ignore */ }
  return 'auto';
}

export function saveTimeOfDayPref(mode) {
  const safe = TIME_OF_DAY_MODES.includes(mode) ? mode : 'auto';
  try { globalThis.localStorage?.setItem(TOD_STORAGE_KEY, safe); } catch { /* ignore */ }
  return safe;
}

/** Pure resolver mapping an outdoor scene key + user mode ('auto'|'day'|'golden'|'twilight') to active Time-of-Day */
export function resolveOutdoorTimeOfDay(defKey = '', mode = 'auto') {
  if (mode === 'day' || mode === 'golden' || mode === 'twilight') return mode;
  const k = String(defKey || '');
  if (GOLDEN_OUTDOOR_KEYS.has(k)) return 'golden';
  if (TWILIGHT_OUTDOOR_KEYS.has(k)) return 'twilight';
  return 'day';
}

/** Restrained Link's Awakening diorama camera post-processing presets per scene/biome */
export function cameraPostFxPreset(def, { todMode = null } = {}) {
  if (!def?.ambient) {
    const base = {
      bloomThreshold: 0.78,
      bloomRadius: 2.5,
      bloomAmount: 0.20,
      saturation: 0.11,
      vignetteRadius: 0.78,
      vignetteStrength: 0.14,
      vignetteColor: 0x161a2a,
      tiltShift: 0.84,
      warmth: 1.0,
      coolShadow: 0.85,
    };
    if (todMode == null) return base;
    const tod = resolveOutdoorTimeOfDay(def?.key, todMode);
    const tp = TIME_OF_DAY_PRESETS[tod] || TIME_OF_DAY_PRESETS.day;
    return {
      ...base,
      bloomAmount: Number((base.bloomAmount + tp.bloomDelta).toFixed(4)),
      warmth: tp.warmth,
      coolShadow: tp.coolShadow,
      tod,
    };
  }
  if (def?.interiorStyle === 'cottage') {
    const isEvening = def?.moodPreset === 'evening';
    return {
      bloomThreshold: isEvening ? 0.72 : 0.75,
      bloomRadius: isEvening ? 2.5 : 2.3,
      bloomAmount: isEvening ? 0.27 : 0.24,
      saturation: isEvening ? 0.09 : 0.08,
      vignetteRadius: isEvening ? 0.71 : 0.74,
      vignetteStrength: isEvening ? 0.22 : 0.16,
      vignetteColor: isEvening ? 0x221024 : 0x1e120a,
      tiltShift: 0.62,
      warmth: isEvening ? 1.24 : 1.15,
      coolShadow: isEvening ? 0.70 : 0.55,
    };
  }
  const k = def.key || '';
  if (k === 'C4L' || k === 'C5F' || k === 'C5L') {
    return {
      bloomThreshold: 0.72,
      bloomRadius: 2.5,
      bloomAmount: 0.28,
      saturation: 0.07,
      vignetteRadius: 0.70,
      vignetteStrength: 0.20,
      vignetteColor: 0x1c0d08,
      tiltShift: 0.58,
      warmth: 1.15,
      coolShadow: 0.45,
    };
  }
  if (k === 'C8F' || k === 'C8L' || k === 'C7L' || k === 'C10F' || k === 'C10L') {
    return {
      bloomThreshold: 0.70,
      bloomRadius: 2.6,
      bloomAmount: 0.30,
      saturation: 0.08,
      vignetteRadius: 0.69,
      vignetteStrength: 0.22,
      vignetteColor: 0x0c0b1e,
      tiltShift: 0.58,
      warmth: 0.65,
      coolShadow: 1.15,
    };
  }
  return {
    bloomThreshold: 0.73,
    bloomRadius: 2.4,
    bloomAmount: 0.26,
    saturation: 0.06,
    vignetteRadius: 0.71,
    vignetteStrength: 0.20,
    vignetteColor: 0x120e1c,
    tiltShift: 0.68,
    warmth: 0.88,
    coolShadow: 0.95,
  };
}

const DIORAMA_GRADE_FRAG = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform vec3 uBloom;
uniform float uSaturation;
uniform vec2 uVignette;
uniform vec3 uVigColor;
uniform vec3 uTilt;
uniform float uFocusY;
varying vec2 outTexCoord;

vec3 extractBright(vec3 c, float thresh) {
  return max(vec3(0.0), c - vec3(thresh)) / max(0.10, 1.0 - thresh);
}

void main () {
  vec4 base = texture2D(uMainSampler, outTexCoord);

  // 1. Switch Link's Awakening 13-tap 2-ring creamy optical tilt-shift miniature bokeh
  // Center ~42% band around hero screen row stays 100.0% razor-sharp; top & bottom bloom smoothly.
  float distFromHero = abs(outTexCoord.y - clamp(uFocusY, 0.28, 0.72));
  float edgeDof = smoothstep(0.20, 0.47, distFromHero) * clamp(uTilt.x, 0.0, 1.0);
  vec3 rgb = base.rgb;
  if (edgeDof > 0.004) {
    vec2 px = (1.0 / uResolution) * (edgeDof * 6.8);
    vec2 pxIn = px * 0.48;
    vec2 pxDiag = px * 0.78;
    vec3 g = base.rgb * 0.16;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(  pxIn.x,      0.0), 0.0, 1.0)).rgb * 0.09;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2( -pxIn.x,      0.0), 0.0, 1.0)).rgb * 0.09;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(     0.0,   pxIn.y), 0.0, 1.0)).rgb * 0.09;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(     0.0,  -pxIn.y), 0.0, 1.0)).rgb * 0.09;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(    px.x,      0.0), 0.0, 1.0)).rgb * 0.06;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(   -px.x,      0.0), 0.0, 1.0)).rgb * 0.06;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(     0.0,     px.y), 0.0, 1.0)).rgb * 0.06;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(     0.0,    -px.y), 0.0, 1.0)).rgb * 0.06;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2( pxDiag.x,  pxDiag.y), 0.0, 1.0)).rgb * 0.06;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(-pxDiag.x,  pxDiag.y), 0.0, 1.0)).rgb * 0.06;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2( pxDiag.x, -pxDiag.y), 0.0, 1.0)).rgb * 0.06;
    g += texture2D(uMainSampler, clamp(outTexCoord + vec2(-pxDiag.x, -pxDiag.y), 0.0, 1.0)).rgb * 0.06;
    rgb = mix(base.rgb, g, smoothstep(0.0, 0.92, edgeDof));
  }

  // 2. Glossy porcelain highlight bloom (creamy sunlit gleam on roofs, helmets, water & gems)
  rgb += extractBright(rgb, uBloom.x) * (uBloom.z * 0.65);

  // 3. Luminance-preserving saturation + warm sunlight key / cool sky-bounce indigo shadows
  float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = mix(vec3(luma), rgb, 1.0 + uSaturation);
  float hiMask = smoothstep(0.42, 0.92, luma);
  float loMask = smoothstep(0.52, 0.04, luma);
  rgb += vec3(0.024, 0.015, -0.010) * (hiMask * uTilt.y);
  rgb += vec3(-0.011, -0.002, 0.022) * (loMask * uTilt.z);
  rgb = mix(rgb, smoothstep(0.0, 1.0, rgb), 0.06);

  // 4. Smooth subtle circular vignette
  float d = length(outTexCoord - vec2(0.5, 0.5));
  float vig = smoothstep(uVignette.x * 0.54, uVignette.x * 1.15, d) * uVignette.y;
  rgb = mix(rgb, uVigColor, clamp(vig, 0.0, 1.0));

  gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), base.a);
}
`;

const ACTOR_OUTLINE_FRAG = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uThickness;
uniform vec3 uOutlineColor;
uniform float uOutlineAlpha;
varying vec2 outTexCoord;

void main () {
  vec4 base = texture2D(uMainSampler, outTexCoord);
  if (base.a > 0.72) {
    gl_FragColor = base;
    return;
  }
  vec2 px = (uThickness / max(uResolution, vec2(1.0)));
  float maxA = 0.0;
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2( px.x,  0.0), 0.0, 1.0)).a);
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2(-px.x,  0.0), 0.0, 1.0)).a);
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2( 0.0,  px.y), 0.0, 1.0)).a);
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2( 0.0, -px.y), 0.0, 1.0)).a);
  vec2 dg = px * 0.72;
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2( dg.x,  dg.y), 0.0, 1.0)).a);
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2(-dg.x,  dg.y), 0.0, 1.0)).a);
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2( dg.x, -dg.y), 0.0, 1.0)).a);
  maxA = max(maxA, texture2D(uMainSampler, clamp(outTexCoord + vec2(-dg.x, -dg.y), 0.0, 1.0)).a);
  float edge = smoothstep(0.18, 0.65, maxA) * (1.0 - base.a) * uOutlineAlpha;
  vec3 outRgb = mix(uOutlineColor, base.rgb, base.a);
  float outA = max(base.a, edge);
  gl_FragColor = vec4(outRgb * outA, outA);
}
`;

let _cachedGradeClasses = null;
function ensureDioramaGradeClasses(PhaserNs) {
  if (_cachedGradeClasses) return _cachedGradeClasses;
  const ControllerBase = PhaserNs?.Filters?.Controller;
  const ShaderBase = PhaserNs?.Renderer?.WebGL?.RenderNodes?.BaseFilterShader;
  if (!ControllerBase || !ShaderBase) return null;

  class DioramaGradeController extends ControllerBase {
    constructor(camera, preset) {
      super(camera, 'FilterDioramaGrade');
      this.bloomThreshold = preset.bloomThreshold;
      this.bloomRadius = preset.bloomRadius;
      this.bloomAmount = preset.bloomAmount;
      this.saturation = preset.saturation;
      this.vignetteRadius = preset.vignetteRadius;
      this.vignetteStrength = preset.vignetteStrength;
      this.tiltShift = preset.tiltShift ?? 0.65;
      this.warmth = preset.warmth ?? 1.0;
      this.coolShadow = preset.coolShadow ?? 0.85;
      this.focusY = 0.5;
      const hex = preset.vignetteColor ?? 0x120e1c;
      this.vignetteColorRgb = [
        ((hex >> 16) & 255) / 255,
        ((hex >> 8) & 255) / 255,
        (hex & 255) / 255,
      ];
    }
  }

  class FilterDioramaGrade extends ShaderBase {
    constructor(manager) {
      super('FilterDioramaGrade', manager, null, DIORAMA_GRADE_FRAG);
    }

    setupUniforms(controller, drawingContext) {
      const pm = this.programManager;
      pm.setUniform('uResolution', [Math.max(1, drawingContext.width), Math.max(1, drawingContext.height)]);
      pm.setUniform('uBloom', [controller.bloomThreshold, controller.bloomRadius, controller.bloomAmount]);
      pm.setUniform('uSaturation', controller.saturation);
      pm.setUniform('uVignette', [controller.vignetteRadius, controller.vignetteStrength]);
      pm.setUniform('uVigColor', controller.vignetteColorRgb);
      pm.setUniform('uTilt', [controller.tiltShift, controller.warmth, controller.coolShadow]);
      pm.setUniform('uFocusY', controller.focusY ?? 0.5);
    }
  }

  class ActorOutlineController extends ControllerBase {
    constructor(camera, { thickness = 1.6, color = 0x1a1322, alpha = 0.88 } = {}) {
      super(camera, 'FilterActorOutline');
      this.thickness = thickness;
      this.outlineAlpha = alpha;
      this.outlineColorRgb = [
        ((color >> 16) & 255) / 255,
        ((color >> 8) & 255) / 255,
        (color & 255) / 255,
      ];
      this.setPaddingOverride?.(null);
    }
  }

  class FilterActorOutline extends ShaderBase {
    constructor(manager) {
      super('FilterActorOutline', manager, null, ACTOR_OUTLINE_FRAG);
    }

    setupUniforms(controller, drawingContext) {
      const pm = this.programManager;
      pm.setUniform('uResolution', [Math.max(1, drawingContext.width), Math.max(1, drawingContext.height)]);
      pm.setUniform('uThickness', controller.thickness ?? 1.6);
      pm.setUniform('uOutlineColor', controller.outlineColorRgb || [0.1, 0.075, 0.133]);
      pm.setUniform('uOutlineAlpha', controller.outlineAlpha ?? 0.88);
    }
  }

  _cachedGradeClasses = { DioramaGradeController, FilterDioramaGrade, ActorOutlineController, FilterActorOutline };
  return _cachedGradeClasses;
}

/**
 * Attach a crisp, constant-width dark storybook ink outline to Hero / Enemy / Boss sprites
 * so actors read effortlessly against every biome floor (Rule 8, Step 7).
 * Strictly WebGL-guarded and skipped in low-power mode or headless stubs.
 */
export function applyActorOutline(scene, sprite, { thickness = 1.6, color = 0x1a1322, alpha = 0.88 } = {}, PhaserNs = null) {
  if (!isWebGLScene(scene) || !sprite?.enableFilters) return null;
  if (scene._perfSettings?.lowPower) return null;
  const ns = PhaserNs || globalThis.Phaser || null;
  const classes = ensureDioramaGradeClasses(ns);
  const nodes = scene.renderer?.renderNodes;
  if (!classes || !nodes) return null;
  if (!nodes.hasNode('FilterActorOutline')) {
    nodes.addNodeConstructor('FilterActorOutline', classes.FilterActorOutline);
  }
  sprite.enableFilters();
  const internal = sprite.filters?.internal;
  if (!internal) return null;
  if (sprite._p4Outline) {
    sprite._p4Outline.thickness = thickness;
    sprite._p4Outline.setActive?.(true);
    sprite.setRenderFilters?.(true);
    return sprite._p4Outline;
  }
  const ctrl = internal.add(new classes.ActorOutlineController(sprite.filterCamera, { thickness, color, alpha }));
  ctrl?.setPaddingOverride?.(null);
  sprite._p4Outline = ctrl;
  sprite.setRenderFilters?.(true);
  return ctrl;
}

/**
 * Option A 2.5D Diorama Foreground Parallax Frame (Step 6):
 * Subtle darkened edge canopy leaves scrolling at 1.08× camera speed strictly outside
 * the center playfield, creating the tactile "looking down into a toy box" frame.
 */
export function attachForegroundParallax(scene, def) {
  if (!def || def.ambient || def.interiorStyle === 'cottage' || !scene?.add?.image) return null;
  const texKey = scene.textures?.exists?.('sf_tree_canopy')
    ? 'sf_tree_canopy'
    : (scene.textures?.exists?.('sf_moss_bush') ? 'sf_moss_bush' : null);
  if (!texKey) return null;

  const worldW = (def.w || 30) * 128;
  const worldH = (def.h || 22) * 128;
  const depth = worldH + 22;
  const sprites = [];
  // Place subtle foreground silhouettes along outer perimeter corners & bottom margins
  const spots = [
    [160, 140, 340, 320, 0.22],
    [worldW - 160, 140, 340, 320, 0.22],
    [180, worldH - 96, 360, 320, 0.25],
    [worldW - 180, worldH - 96, 360, 320, 0.25],
    [worldW * 0.5, worldH - 64, 340, 260, 0.20],
  ];
  for (const [x, y, w, h, alpha] of spots) {
    const sp = scene.add.image(x, y, texKey)
      .setDisplaySize(w, h)
      .setTint(0x18281e)
      .setAlpha(alpha)
      .setScrollFactor?.(1.08, 1.08) || null;
    if (sp) {
      sp.setDepth?.(depth);
      sprites.push(sp);
    }
  }
  return {
    enabled: sprites.length > 0,
    scrollFactor: 1.08,
    sprites,
    setEnabled(flag) {
      const on = Boolean(flag);
      for (const sp of sprites) sp?.setVisible?.(on);
    },
    destroy() {
      for (const sp of sprites) {
        if (sp?.active !== false) sp?.destroy?.();
      }
      sprites.length = 0;
    },
  };
}

/**
 * Mount single-pass Phaser 4 custom WebGL Camera external filter:
 *   1) `FilterDioramaGrade`: highlight bloom + luminance-safe saturation + smooth vignette in 1 pass
 *   2) Pre-allocated inactive Blur controller toggled behind Pause / Spellbook / WorldMap (0 cost in play)
 */
export function attachCameraPostFx(scene, def, PhaserNs = null) {
  if (!isWebGLScene(scene)) return null;
  const cam = scene.cameras?.main;
  const external = cam?.filters?.external;
  if (!external) return null;

  const p = cameraPostFxPreset(def);
  let grade = null;
  const classes = ensureDioramaGradeClasses(PhaserNs);
  const nodes = scene.renderer?.renderNodes;
  if (classes && nodes) {
    if (!nodes.hasNode('FilterDioramaGrade')) {
      nodes.addNodeConstructor('FilterDioramaGrade', classes.FilterDioramaGrade);
    }
    grade = external.add(new classes.DioramaGradeController(cam, p));
  }

  const modalBlur = external.addBlur(0, 2.0, 2.0, 1, 0xffffff, 2);
  if (modalBlur?.setActive) modalBlur.setActive(false);

  return {
    grade,
    bloom: grade,
    colorMatrix: grade,
    vignette: grade,
    modalBlur,
    baseBloomAmount: p.bloomAmount,
    _defaultBloomAmount: p.bloomAmount,
    baseZoom: cam.zoom || 1.05,
    currentTod: !def?.ambient ? 'day' : null,
    _enabled: true,
    _impactTween: null,
    _bloomTween: null,
    setTimeOfDay(todKey) {
      if (def?.ambient) return null;
      const tod = resolveOutdoorTimeOfDay(def?.key, todKey);
      const tp = TIME_OF_DAY_PRESETS[tod] || TIME_OF_DAY_PRESETS.day;
      this.currentTod = tod;
      this.baseBloomAmount = Number((this._defaultBloomAmount + tp.bloomDelta).toFixed(4));
      if (grade) {
        grade.warmth = tp.warmth;
        grade.coolShadow = tp.coolShadow;
        grade.bloomAmount = this.baseBloomAmount;
      }
      return tod;
    },
    setEnabled(flag) {
      this._enabled = !!flag;
      if (grade) {
        if (typeof grade.setActive === 'function') grade.setActive(this._enabled);
        else grade.active = this._enabled;
      }
      return this._enabled;
    },
    isEnabled() {
      return Boolean(this._enabled && (!grade || grade.active !== false));
    },
  };
}

/** Toggle pre-allocated GPU frosted-glass blur behind DOM modals (zero rebuild cost) */
export function syncModalCameraBlur(scene, blurred) {
  const mb = scene?.phaser4CameraFx?.modalBlur;
  if (!mb || typeof mb.setActive !== 'function') return;
  const want = !!blurred;
  if (mb.active !== want) mb.setActive(want);
}

/** Non-accumulating game-feel camera micro-zoom + GPU bloom swell on big combat moments */
export function pulseCameraImpact(scene, { zoomBump = 0.012, bloomBump = 0.16, durationMs = 135 } = {}) {
  if (!loadScreenShakeEnabled()) return;
  const fx = scene?.phaser4CameraFx;
  const cam = scene?.cameras?.main;
  if (!fx || !cam || !scene?.tweens) return;

  if (fx._impactTween) { fx._impactTween.stop(); fx._impactTween = null; }
  cam.setZoom(fx.baseZoom + zoomBump);
  fx._impactTween = scene.tweens.add({
    targets: cam,
    zoom: fx.baseZoom,
    duration: durationMs,
    ease: 'Sine.easeOut',
    onComplete: () => {
      fx._impactTween = null;
      if (cam) cam.setZoom(fx.baseZoom);
    },
  });

  const grade = fx.grade;
  if (grade && typeof grade.bloomAmount === 'number') {
    if (fx._bloomTween) { fx._bloomTween.stop(); fx._bloomTween = null; }
    grade.bloomAmount = Math.min(0.65, fx.baseBloomAmount + bloomBump);
    fx._bloomTween = scene.tweens.add({
      targets: grade,
      bloomAmount: fx.baseBloomAmount,
      duration: durationMs + 55,
      ease: 'Quad.easeOut',
      onComplete: () => {
        fx._bloomTween = null;
        grade.bloomAmount = fx.baseBloomAmount;
      },
    });
  }
}

/**
 * Dramatic Switch Link's Awakening Boss Phase-2 Arena Atmosphere Shift:
 *   - Surges FilterDioramaGrade warmth & bloom into heightened crimson-amber battle tension
 *   - Expands twin concentric crimson-gold shockwave rings outward across the Boss Chamber
 *   - Pulses dynamic arena lighting around the enraged Boss
 */
export function triggerBossPhase2Atmosphere(scene, x, y) {
  if (!scene) return false;
  const fx = scene.phaser4CameraFx;
  const grade = fx?.grade;
  if (grade && scene.tweens) {
    const targetWarmth = Math.min(1.38, (grade.warmth ?? 0.9) + 0.24);
    const targetVig = Math.min(0.32, (grade.vignetteStrength ?? 0.20) + 0.06);
    scene.tweens.add({
      targets: grade,
      warmth: targetWarmth,
      vignetteStrength: targetVig,
      duration: 420,
      ease: 'Cubic.easeOut',
    });
  }
  pulseCameraImpact(scene, { zoomBump: 0.032, bloomBump: 0.22, durationMs: 360 });
  scene.dioramaLighting?.pulse?.(x, y, { tint: 0xff5a48, radius: 680, durationMs: 780, intensity: 1.25 });

  // Twin concentric expanding crimson-gold battle shockwave rings across the arena floor
  if (typeof scene.add?.circle === 'function' && scene.tweens) {
    const specs = [
      { r: 44, col: 0xff6b54, endScale: 9.2, dur: 540, delay: 0 },
      { r: 34, col: 0xffe066, endScale: 7.4, dur: 480, delay: 95 },
    ];
    for (const sp of specs) {
      const ring = scene.add.circle(x, y, sp.r, sp.col, 0)
        .setStrokeStyle?.(6, sp.col, 0.92)
        ?.setDepth?.(fixedFxDepth(scene, 1885))
        ?.setBlendMode?.(BLEND_ADD);
      if (ring) {
        scene.tweens.add({
          targets: ring,
          scaleX: sp.endScale,
          scaleY: sp.endScale * 0.72,
          alpha: 0,
          delay: sp.delay,
          duration: sp.dur,
          ease: 'Cubic.easeOut',
          onComplete: () => { if (ring.active) ring.destroy(); },
        });
      }
    }
  }
  return true;
}

const WATER_CAUSTICS_FRAG = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform float uTime;
uniform vec2 uSize;
varying vec2 outTexCoord;

float causticLayer(vec2 uv, float t) {
  vec2 p = uv * 2.85;
  float a = sin(p.x * 1.7 + t * 0.95 + cos(p.y * 1.4 - t * 0.65));
  float b = cos(p.y * 1.9 - t * 0.85 + sin(p.x * 1.5 + t * 0.55));
  float ridge = 1.0 - abs(a + b) * 0.5;
  return pow(clamp(ridge, 0.0, 1.0), 3.6);
}

void main () {
  vec2 uv = outTexCoord * (uSize / 128.0);
  // 1. Crisp scrolling caustic light web
  float c1 = causticLayer(uv, uTime);
  float c2 = causticLayer(uv * 1.24 + vec2(1.7, -0.9), -uTime * 0.78);
  float caustic = clamp((c1 * 0.65 + c2 * 0.55), 0.0, 1.0);

  // 2. Switch Link's Awakening glossy diagonal sky-reflection sheen bands
  float diag = uv.x * 0.62 + uv.y * 0.85 - uTime * 0.24;
  float sheen = pow(clamp(0.5 + 0.5 * sin(diag * 2.4 + sin(uv.x * 1.3 + uTime * 0.4) * 0.6), 0.0, 1.0), 8.0);

  // 3. Soft breathing shoreline foam band near pond perimeter
  float distEdge = min(min(outTexCoord.x, 1.0 - outTexCoord.x), min(outTexCoord.y, 1.0 - outTexCoord.y));
  float breath = 0.055 + 0.018 * sin(uTime * 2.1 + uv.x * 1.5);
  float shoreFoam = smoothstep(breath + 0.055, breath, distEdge) * smoothstep(0.0, 0.025, distEdge);

  float edgeX = smoothstep(0.0, 0.08, outTexCoord.x) * smoothstep(0.0, 0.08, 1.0 - outTexCoord.x);
  float edgeY = smoothstep(0.0, 0.10, outTexCoord.y) * smoothstep(0.0, 0.10, 1.0 - outTexCoord.y);
  float mask = edgeX * edgeY;

  float alpha = clamp((caustic * 0.28 + sheen * 0.22 + shoreFoam * 0.30) * mask, 0.0, 0.52);
  vec3 col = mix(vec3(0.52, 0.94, 1.0), vec3(1.0, 1.0, 0.94), clamp(caustic * 0.5 + sheen * 0.75 + shoreFoam * 0.85, 0.0, 1.0));
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/** Mount lightweight Phaser 4 GLSL water caustic shimmer quads inside outdoor ponds */
export function attachWaterCausticsShader(scene, def) {
  if (!def || def.ambient || !isWebGLScene(scene) || typeof scene.add?.shader !== 'function') return [];
  const rects = computeWaterRects(def.grid, def.w, def.h, isWaterTile);
  const shaders = [];
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const sh = scene.add.shader({
      name: 'PyQuestWaterCaustics',
      fragmentSource: WATER_CAUSTICS_FRAG,
      initialUniforms: { uTime: 0, uSize: [r.width, r.height] },
      setupUniforms: (setUniform) => {
        setUniform('uTime', (scene.time?.now || 0) * 0.001);
        setUniform('uSize', [r.width, r.height]);
      },
    }, r.x, r.y, r.width, r.height);
    sh.setDepth(-6.2).setBlendMode(BLEND_ADD);
    shaders.push(sh);
  }
  return shaders;
}

/** Stochastic Phaser 4 Glow halo on unsolved runestones (auto-padded, frustum-culled, retired on solve) */
export function attachRuneGpuGlow(scene, sprite, { bossRune = false, healRune = false } = {}) {
  if (!isWebGLScene(scene) || !sprite?.enableFilters) return null;
  sprite.enableFilters();
  const internal = sprite.filters?.internal;
  if (!internal) return null;

  const color = bossRune ? 0xff70a6 : healRune ? 0x5effb8 : 0xffd866;
  const glow = internal.addGlow(color, 1.6, 0.22, 1, false, 4, 6);
  glow.setPaddingOverride(null);

  const tween = scene.tweens?.add({
    targets: glow,
    outerStrength: 2.6,
    duration: 1450,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inout',
  }) || null;

  return { kind: 'glow', sprite, glow, tween, _inView: true };
}

/** Frustum-cull offscreen unsolved rune filterCameras so only visible runes render Glow passes */
export function syncVisibleRuneGlows(scene) {
  const view = scene?.cameras?.main?.worldView;
  if (!view || !view.width || !scene?.interactables?.length) return;
  const pad = 220;
  const left = view.x - pad;
  const right = view.x + view.width + pad;
  const top = view.y - pad;
  const bottom = view.y + view.height + pad;
  for (const it of scene.interactables) {
    if ((it.kind !== 'rune' && it.kind !== 'chest') || !it.alive || !it.gpuFx || !it.sprite?.active) continue;
    const inView = it.x >= left && it.x <= right && it.y >= top && it.y <= bottom;
    if (it.gpuFx._inView !== inView) {
      it.gpuFx._inView = inView;
      it.sprite.setRenderFilters?.(inView);
    }
  }
}

/** Golden breathing Phaser 4 Glow (+ VRAM-capped AddEffectShine sweep) on unopened secret treasure chests */
export function attachChestGpuShine(scene, sprite) {
  if (!isWebGLScene(scene) || !sprite?.enableFilters) return null;
  sprite.enableFilters();
  const internal = sprite.filters?.internal;
  if (!internal) return null;
  const glow = internal.addGlow(0xffe27a, 1.5, 0.35, 1, false, 4, 6);
  glow.setPaddingOverride(null);
  const tween = scene.tweens?.add({
    targets: glow,
    outerStrength: 2.7,
    innerStrength: 0.65,
    duration: 1300,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inout',
  }) || null;

  let shineEntry = null;
  const AddEffectShine = globalThis.Phaser?.Actions?.AddEffectShine;
  if (typeof AddEffectShine === 'function' && (scene._chestShineCount || 0) < 1) {
    try {
      const res = AddEffectShine(sprite, {
        radius: 0.36,
        direction: Math.PI / 4,
        scale: 1.5,
        duration: 2200,
        repeat: -1,
        repeatDelay: 2400,
      });
      shineEntry = Array.isArray(res) ? res[0] : res;
      if (shineEntry) {
        scene._chestShineCount = (scene._chestShineCount || 0) + 1;
      }
    } catch {
      shineEntry = null;
    }
  }

  const handle = { kind: 'glow', scene, sprite, glow, tween, shineEntry, _inView: true, _retired: false };
  sprite.once?.('destroy', () => retireObjectGpuFx(handle));
  return handle;
}

/** Cleanly retire an object's GPU filters so solved runes / opened chests cost 0 GPU passes */
export function retireObjectGpuFx(handle) {
  if (!handle || handle._retired) return;
  handle._retired = true;
  const sp = handle.sprite;
  if (handle.tween) {
    try { handle.tween.stop?.(); } catch {}
    handle.tween = null;
  }
  if (handle.shineEntry) {
    try { handle.shineEntry.tween?.stop?.(); } catch {}
    try { handle.shineEntry.tween?.remove?.(); } catch {}
    try { handle.shineEntry.dynamicTexture?.destroy?.(); } catch {}
    handle.shineEntry = null;
    if (handle.scene && (handle.scene._chestShineCount || 0) > 0) {
      handle.scene._chestShineCount -= 1;
    }
  }
  if (sp?.active) {
    try { sp.filters?.internal?.clear?.(); } catch {}
    sp.setRenderFilters?.(false);
  }
}

/** Lazily managed rim glow for Boss Shield / Phase-2 Enrage & Hero Starlight Empowerment */
export function setActorRimGlow(scene, sprite, { active = false, color = 0xffe47a, outerStrength = 2.2, innerStrength = 0.35 } = {}) {
  if (!isWebGLScene(scene) || !sprite?.active || !sprite?.enableFilters) return null;
  if (!active) {
    if (sprite._p4RimGlow) {
      if (typeof sprite._p4RimGlow.setActive === 'function') sprite._p4RimGlow.setActive(false);
      else sprite._p4RimGlow.active = false;
      if (!sprite._p4Outline) sprite.setRenderFilters?.(false);
    }
    return null;
  }
  if (!sprite._p4RimGlow) {
    sprite.enableFilters();
    const internal = sprite.filters?.internal;
    if (!internal) return null;
    const glow = internal.addGlow(color, outerStrength, innerStrength, 1, false, 4, 6);
    glow.setPaddingOverride(null);
    sprite._p4RimGlow = glow;
  } else {
    sprite._p4RimGlow.color = color;
    sprite._p4RimGlow.outerStrength = outerStrength;
    sprite._p4RimGlow.innerStrength = innerStrength;
    if (typeof sprite._p4RimGlow.setActive === 'function') sprite._p4RimGlow.setActive(true);
    else sprite._p4RimGlow.active = true;
  }
  sprite.setRenderFilters?.(true);
  return sprite._p4RimGlow;
}

// ============================================================
// Koholint Tabletop Adventure Camera (camera-systems + Phaser 4 cameras)
// - Built-in Phaser 4 deadzone (116x80) eliminates combat micro-jitter
// - Frame-rate-independent exponential smoothing (1 - exp(-rate * dt))
// - Directional look-ahead + Boss/Elder/Gate POI framing magnetism
// - Non-blocking dramatic reveal impulses on Boss entrance & Gate unlock
// ============================================================

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Pure target look-ahead + POI framing offset in world units (+dx/+dy shifts view center right/down) */
export function computeAdventureCameraOffset({
  vx = 0,
  vy = 0,
  speed = 1120,
  playerX = 0,
  playerY = 0,
  poiX = null,
  poiY = null,
  poiWeight = 0,
  impulseX = 0,
  impulseY = 0,
} = {}) {
  const spd = Math.max(1, speed);
  const nx = clamp(vx / spd, -1, 1);
  const ny = clamp(vy / spd, -1, 1);
  // Subtle -18 world-px upward headroom bias so 2.5D roofs, trees & bosses breathe nicely
  let dx = nx * 68;
  let dy = -18 + ny * 52;
  if (poiX != null && poiY != null && poiWeight > 0) {
    dx += clamp((poiX - playerX) * poiWeight, -115, 115);
    dy += clamp((poiY - playerY) * poiWeight, -90, 90);
  }
  dx += impulseX;
  dy += impulseY;
  return {
    dx: clamp(dx, -145, 145),
    dy: clamp(dy, -115, 115),
  };
}

/**
 * Option A 2.5D Diorama camera framing (docs/art-direction.md):
 * - Outdoors: 1.05x (hero ~11% of viewport height, crisp non-downscaled sprites)
 * - Dungeons / Boss Rush: 0.92x (intimate arena framing with clear boss sightlines)
 * - Cottages: 1.00x (clean 1:1 miniature interior framing)
 */
export function resolveSceneCameraZoom({ isCottageInterior = false, isLair = false, isBossRush = false } = {}) {
  if (isCottageInterior) return 1.0;
  if (isLair || isBossRush) return 0.92;
  return 1.05;
}

function syncChamberVeilSprites(veil, chamberRect, worldW, worldH) {
  if (!veil || !chamberRect) return;
  const rects = computeChamberVeilRects(chamberRect, worldW, worldH, 1024);
  if (!rects) return;
  for (const side of ['top', 'bottom', 'left', 'right']) {
    const r = rects[side];
    const obj = veil[side];
    if (!obj) continue;
    const visible = r.w > 0.5 && r.h > 0.5;
    obj.setVisible?.(visible);
    if (visible) {
      obj.setPosition?.(r.x, r.y);
      if (typeof obj.setSize === 'function') obj.setSize(r.w, r.h);
      else obj.setDisplaySize?.(r.w, r.h);
    }
  }
}

function createChamberVeil(scene, def) {
  if (!def?.multiRoom || typeof scene?.add?.rectangle !== 'function') return null;
  const veilColor = typeof def.ambient === 'number' ? def.ambient : 0x0c0916;
  const veilDepth = fixedFxDepth(scene, 4200);
  const makeSide = () => scene.add.rectangle(0, 0, 1, 1, veilColor, 1.0)
    .setOrigin(0, 0)
    .setDepth(veilDepth);
  const veil = {
    top: makeSide(),
    bottom: makeSide(),
    left: makeSide(),
    right: makeSide(),
    destroy() {
      this.top?.destroy?.();
      this.bottom?.destroy?.();
      this.left?.destroy?.();
      this.right?.destroy?.();
    },
  };
  scene.events?.once?.('shutdown', () => veil.destroy());
  return veil;
}

/** Configure Phaser 4 tabletop comfort deadzone + initial diorama follow headroom + trauma shaker + multi-room dungeon camera lock */
export function initAdventureCamera(scene) {
  const cam = scene?.cameras?.main;
  if (!cam) return null;
  cam.setDeadzone?.(96, 64);
  // Phaser 4 Camera.js subtracts followOffset from target position => offset = (-dx, -dy)
  cam.setFollowOffset?.(0, 18);
  const def = scene?.def;
  const pl = scene?.player;
  const adv = {
    dx: 0,
    dy: -18,
    impX: 0,
    impY: 0,
    impBorn: 0,
    impUntil: 0,
    shaker: createTraumaShaker(),
    lastWallMs: typeof performance !== 'undefined' ? performance.now() : 0,
    roomId: null,
    curChamber: null,
    curBounds: null,
    roomPan: null,
    roomVeil: null,
    lastPlX: pl?.x ?? 0,
    lastPlY: pl?.y ?? 0,
  };
  if (def?.multiRoom && pl) {
    const chamber = resolveDungeonChamber(pl.x, pl.y, def, null);
    if (chamber) {
      const zoom = cam.zoom || 1;
      const viewW = (cam.width || 1280) / zoom;
      const viewH = (cam.height || 800) / zoom;
      const bounds = computeRoomCameraBounds(chamber, viewW, viewH);
      adv.roomId = chamber.id;
      adv.curChamber = { ...chamber };
      adv.curBounds = { ...bounds };
      cam.setBounds?.(bounds.x, bounds.y, bounds.w, bounds.h);
      cam.centerOn?.(pl.x, pl.y);
      adv.roomVeil = createChamberVeil(scene, def);
      syncChamberVeilSprites(adv.roomVeil, adv.curChamber, def.w * 128, def.h * 128);
    }
  }
  scene._advCam = adv;
  return adv;
}

/** Add decaying quadratic camera trauma (`small` | `medium` | `large` | 0..1), honoring comfort toggle */
export function addCameraTrauma(scene, tierOrAmount = 'small') {
  if (!loadScreenShakeEnabled()) return 0;
  return scene?._advCam?.shaker?.add?.(tierOrAmount) ?? 0;
}

/** Non-blocking dramatic focus bias toward a Boss entrance or newly unlocked Gate/Portal */
export function focusCameraMoment(
  scene,
  worldX,
  worldY,
  { weight = 0.32, durationMs = 850, zoomBump = 0.016, bloomBump = 0.12 } = {},
) {
  const adv = scene?._advCam;
  const pl = scene?.player;
  if (!adv || !pl) return;
  const now = scene.time?.now || 0;
  adv.impX = clamp((worldX - pl.x) * weight, -140, 140);
  adv.impY = clamp((worldY - pl.y) * weight, -105, 105);
  adv.impBorn = now;
  adv.impUntil = now + Math.max(120, durationMs);
  if (zoomBump > 0) {
    pulseCameraImpact(scene, {
      zoomBump,
      bloomBump,
      durationMs: Math.min(480, Math.round(durationMs * 0.55)),
    });
  }
}

/** Frame-rate-independent smooth look-ahead & POI framing (called after player.update in WorldScene.update) */
export function updateAdventureCamera(scene, deltaMs = 16.6, { modalOpen = false } = {}) {
  const adv = scene?._advCam;
  const cam = scene?.cameras?.main;
  const pl = scene?.player;
  if (!adv || !cam?.setFollowOffset || !pl?.active) return;
  if (modalOpen) return;

  const now = scene.time?.now || 0;
  const def = scene.def;

  // Zelda Link's Awakening Room-Locked Chamber Transitions & Veil (multi-room dungeons)
  if (def?.multiRoom) {
    const nextChamber = resolveDungeonChamber(pl.x, pl.y, def, adv.roomId);
    if (nextChamber) {
      const zoom = cam.zoom || 1;
      const viewW = (cam.width || 1280) / zoom;
      const viewH = (cam.height || 800) / zoom;
      const targetBounds = computeRoomCameraBounds(nextChamber, viewW, viewH);
      const worldW = def.w * 128;
      const worldH = def.h * 128;

      if (!adv.roomId || nextChamber.id !== adv.roomId) {
        const jumped = !adv.roomId || Math.hypot(pl.x - adv.lastPlX, pl.y - adv.lastPlY) > 480;
        adv.roomId = nextChamber.id;
        if (jumped || !adv.curBounds || !adv.curChamber) {
          adv.roomPan = null;
          adv.curChamber = { ...nextChamber };
          adv.curBounds = { ...targetBounds };
          cam.setBounds?.(targetBounds.x, targetBounds.y, targetBounds.w, targetBounds.h);
          cam.centerOn?.(pl.x, pl.y);
          syncChamberVeilSprites(adv.roomVeil, adv.curChamber, worldW, worldH);
        } else {
          adv.roomPan = {
            elapsedMs: 0,
            durationMs: DUNGEON_ROOM_PAN_MS,
            fromBounds: { ...adv.curBounds },
            toBounds: { ...targetBounds },
            fromChamber: { ...adv.curChamber },
            toChamber: { ...nextChamber },
          };
        }
      } else if (adv.roomPan) {
        adv.roomPan.toBounds = targetBounds;
        adv.roomPan.elapsedMs += Math.max(4, Math.min(50, deltaMs || 16.6));
        const rawT = Math.min(1, adv.roomPan.elapsedMs / Math.max(1, adv.roomPan.durationMs));
        const k = easeOutCubic(rawT);
        const curB = lerpRect(adv.roomPan.fromBounds, adv.roomPan.toBounds, k);
        const curC = lerpRect(adv.roomPan.fromChamber, adv.roomPan.toChamber, k);
        adv.curBounds = curB;
        adv.curChamber = curC;
        cam.setBounds?.(curB.x, curB.y, Math.max(viewW, curB.w), Math.max(viewH, curB.h));
        syncChamberVeilSprites(adv.roomVeil, curC, worldW, worldH);
        if (rawT >= 1) {
          adv.roomPan = null;
          adv.curBounds = { ...targetBounds };
          adv.curChamber = { ...nextChamber };
          cam.setBounds?.(targetBounds.x, targetBounds.y, targetBounds.w, targetBounds.h);
          syncChamberVeilSprites(adv.roomVeil, adv.curChamber, worldW, worldH);
        }
      } else if (
        !adv.curBounds ||
        Math.abs(adv.curBounds.w - targetBounds.w) > 1 ||
        Math.abs(adv.curBounds.h - targetBounds.h) > 1 ||
        Math.abs(adv.curBounds.x - targetBounds.x) > 1 ||
        Math.abs(adv.curBounds.y - targetBounds.y) > 1
      ) {
        adv.curBounds = { ...targetBounds };
        cam.setBounds?.(targetBounds.x, targetBounds.y, targetBounds.w, targetBounds.h);
      }
    }
    adv.lastPlX = pl.x;
    adv.lastPlY = pl.y;
  }

  let poiX = null;
  let poiY = null;
  let poiWeight = 0;

  // Priority 1: Live Boss within arena engagement radius (820 world px; gated to Boss chamber in multi-room dungeons)
  const boss = scene.boss;
  if (boss?.active && !boss.dead && (!def?.multiRoom || adv.roomId === 'boss')) {
    const d = Math.hypot(boss.x - pl.x, boss.y - pl.y);
    if (d < 820) {
      poiX = boss.x;
      poiY = boss.y - 30;
      poiWeight = 0.24;
    }
  }
  // Priority 2: Nearby Elder / Guide NPC (340 world px)
  if (poiWeight === 0 && scene.npc?.sprite?.active) {
    const d = Math.hypot(scene.npc.x - pl.x, scene.npc.y - pl.y);
    if (d < 340) {
      poiX = scene.npc.x;
      poiY = scene.npc.y - 24;
      poiWeight = 0.14;
    }
  }
  // Priority 3: Nearby Stone Gate / Lair Portal (320 world px)
  if (poiWeight === 0 && scene.gate?.sprite?.active) {
    const d = Math.hypot(scene.gate.x - pl.x, scene.gate.y - pl.y);
    if (d < 320) {
      poiX = scene.gate.x;
      poiY = scene.gate.y;
      poiWeight = 0.12;
    }
  }

  let impFactor = 0;
  if (now < adv.impUntil) {
    const rem = 1 - (now - adv.impBorn) / Math.max(1, adv.impUntil - adv.impBorn);
    impFactor = rem > 0 ? rem * rem : 0;
  }

  const target = computeAdventureCameraOffset({
    vx: pl.body?.velocity?.x || 0,
    vy: pl.body?.velocity?.y || 0,
    speed: pl.speed || 1120,
    playerX: pl.x,
    playerY: pl.y,
    poiX,
    poiY,
    poiWeight,
    impulseX: adv.impX * impFactor,
    impulseY: adv.impY * impFactor,
  });

  const dt = clamp((deltaMs || 16.6) / 1000, 0.004, 0.05);
  const alpha = 1 - Math.exp(-5.5 * dt);
  adv.dx += (target.dx - adv.dx) * alpha;
  adv.dy += (target.dy - adv.dy) * alpha;
  const nowWall = typeof performance !== 'undefined' ? performance.now() : 0;
  const realDt = adv.lastWallMs > 0 && nowWall > adv.lastWallMs
    ? clamp((nowWall - adv.lastWallMs) / 1000, 0.004, 0.05)
    : dt;
  adv.lastWallMs = nowWall;
  const shakeScale = loadScreenShakeEnabled() ? 1 : 0;
  const shake = adv.shaker ? adv.shaker.step(realDt, shakeScale) : { ox: 0, oy: 0 };
  cam.setFollowOffset(-(adv.dx + shake.ox), -(adv.dy + shake.oy));

  // Drive depth-driven miniature tilt-shift focus row dynamically from hero screen Y
  const grade = scene?.phaser4CameraFx?.grade;
  const view = cam.worldView;
  if (grade && view && view.height > 0) {
    // WebGL texture V=0 is bottom, V=1 is top -> flip normalized screen Y cleanly
    const normScreenY = clamp((pl.y - 40 - view.y) / view.height, 0.25, 0.75);
    const targetFocusY = 1.0 - normScreenY;
    grade.focusY = (grade.focusY ?? 0.5) + (targetFocusY - (grade.focusY ?? 0.5)) * 0.14;
  }
}

// ============================================================
// Batched Phaser 4.3 WebGL PointLight Rig (Milestone 16)
// Adapted from soft-fantasy-arpg-assets@47c49c9 sdk/fx-kit.js:
// - Single Layer batches all PointLights into 1 WebGL draw call (BatchHandlerPointLight)
// - Signature: scene.add.pointlight(x, y, color, radius, intensity, attenuation) (color BEFORE radius!)
// - Never calls .setOrigin() (PointLight has fixed origin 0.5)
// - Frustum-culls offscreen PointLights against camera worldView (Phaser 4 PointLights are unculled by default)
// - Pure-ESM safe no-op in Canvas fallback & headless Node tests
// ============================================================

export const LIGHT_PRESETS = Object.freeze({
  torch: Object.freeze({
    color: 0xff9a3c, radius: 210, intensity: 0.20, attenuation: 0.052,
    flickerAmp: 0.042, flickerHz: 3.1, radiusJitter: 12,
  }),
  lantern: Object.freeze({
    color: 0xffcf70, radius: 228, intensity: 0.18, attenuation: 0.048,
    flickerAmp: 0.024, flickerHz: 1.9, radiusJitter: 8,
  }),
  crystal_blue: Object.freeze({
    color: 0x5be6ff, radius: 192, intensity: 0.17, attenuation: 0.054,
    flickerAmp: 0.028, flickerHz: 1.4, radiusJitter: 8,
  }),
  crystal_warm: Object.freeze({
    color: 0xff9e68, radius: 198, intensity: 0.19, attenuation: 0.054,
    flickerAmp: 0.030, flickerHz: 1.6, radiusJitter: 8,
  }),
  portal: Object.freeze({
    color: 0x6ef2ff, radius: 256, intensity: 0.20, attenuation: 0.046,
    flickerAmp: 0.034, flickerHz: 1.8, radiusJitter: 14,
  }),
  mushroom_glow: Object.freeze({
    color: 0x63f5d8, radius: 188, intensity: 0.16, attenuation: 0.052,
    flickerAmp: 0.026, flickerHz: 1.2, radiusJitter: 10,
  }),
  shrine: Object.freeze({
    color: 0xffe08a, radius: 232, intensity: 0.18, attenuation: 0.048,
    flickerAmp: 0.022, flickerHz: 1.1, radiusJitter: 8,
  }),
  rune_gold: Object.freeze({
    color: 0xffd86b, radius: 248, intensity: 0.21, attenuation: 0.048,
    flickerAmp: 0.026, flickerHz: 1.3, radiusJitter: 10,
  }),
  rune_boss: Object.freeze({
    color: 0xff74ac, radius: 276, intensity: 0.24, attenuation: 0.048,
    flickerAmp: 0.032, flickerHz: 1.7, radiusJitter: 12,
  }),
  rune_heal: Object.freeze({
    color: 0x68ffc0, radius: 248, intensity: 0.21, attenuation: 0.048,
    flickerAmp: 0.026, flickerHz: 1.3, radiusJitter: 10,
  }),
});

/** Infer a calibrated PointLight preset key from an asset/prop identifier */
export function inferLightPreset(assetId = '') {
  const s = String(assetId || '').toLowerCase();
  if (!s) return null;
  if (
    s.includes('torch') ||
    s.includes('brazier') ||
    s.includes('hearth') ||
    s.includes('fireplace') ||
    s.includes('campfire') ||
    s.includes('bonfire') ||
    s.includes('furnace') ||
    s.includes('stove') ||
    (s.includes('forge') && !s.includes('anvil'))
  ) return 'torch';
  if (s.includes('lantern') || s.includes('cave_arch') || s.includes('doormat') || s.includes('chandelier') || s.includes('candle')) return 'lantern';
  if (s.includes('crystal_warm')) return 'crystal_warm';
  if (s.includes('crystal') || s.includes('minecart')) return 'crystal_blue';
  if (s.includes('portal') || s.includes('stairs') || s.includes('gate')) return 'portal';
  if (s.includes('glow_mushroom') || s.includes('glow_shroom')) return 'mushroom_glow';
  if (s.includes('shrine') || s.includes('lectern')) return 'shrine';
  if (s.includes('rune_boss')) return 'rune_boss';
  if (s.includes('rune_heal')) return 'rune_heal';
  if (s.includes('rune')) return 'rune_gold';
  return null;
}

/**
 * Create a single-draw-call batched Phaser 4 WebGL PointLight rig.
 * Returns a safe disabled no-op handle under Canvas fallback or headless Node stubs.
 */
export function createDioramaPointLightRig(scene, { depth = 9000, intensityScale = 1.0 } = {}) {
  if (!isWebGLScene(scene) || typeof scene?.add?.pointlight !== 'function') {
    return {
      enabled: false,
      layer: null,
      lights: [],
      addLight: () => null,
      setLightColor: () => false,
      setLightPosition: () => false,
      setIntensityMultiplier: () => 1.0,
      removeLight: () => false,
      update: () => {},
      getCount: () => 0,
      getVisibleCount: () => 0,
      destroy: () => {},
    };
  }

  let layer = typeof scene.add.layer === 'function' ? scene.add.layer() : null;
  layer?.setDepth?.(depth);
  const entries = [];
  let scale = Math.max(0.05, Number(intensityScale) || 1.0);

  return {
    enabled: true,
    layer,
    lights: entries,

    addLight({ id = null, x = 0, y = 0, preset = 'torch', color, radius, intensity, attenuation } = {}) {
      const p = LIGHT_PRESETS[preset] || LIGHT_PRESETS.torch;
      const resolvedColor = color ?? p.color;
      const baseRadius = radius ?? p.radius;
      const rawIntensity = intensity ?? p.intensity;
      const baseIntensity = rawIntensity * scale;
      const att = attenuation ?? p.attenuation;
      // Phaser 4 PointLightFactory signature: (x, y, color, radius, intensity, attenuation) — NEVER call setOrigin!
      const light = scene.add.pointlight(x, y, resolvedColor, baseRadius, baseIntensity, att);
      if (layer?.add) layer.add(light);
      else light?.setDepth?.(depth);
      entries.push({
        id,
        light,
        x,
        y,
        preset: p,
        baseColor: resolvedColor,
        baseRadius,
        rawIntensity,
        baseIntensity,
        phase: (x * 0.037 + y * 0.053 + entries.length * 1.7) % (Math.PI * 2),
      });
      return light;
    },

    setLightPosition(id, x, y) {
      if (id == null) return false;
      let changed = false;
      for (const e of entries) {
        if (e.id !== id || !e.light) continue;
        e.x = x;
        e.y = y;
        if (typeof e.light.setPosition === 'function') e.light.setPosition(x, y);
        else { e.light.x = x; e.light.y = y; }
        changed = true;
      }
      return changed;
    },

    setIntensityMultiplier(mult) {
      scale = Math.max(0.05, Number(mult) || 1.0);
      for (const e of entries) {
        e.baseIntensity = e.rawIntensity * scale;
        if (e.light && e.light.active !== false) e.light.intensity = e.baseIntensity;
      }
      return scale;
    },

    setLightColor(id, hexColor) {
      if (id == null) return false;
      let changed = false;
      const r = (hexColor >> 16) & 255;
      const g = (hexColor >> 8) & 255;
      const b = hexColor & 255;
      for (const e of entries) {
        if (e.id !== id || !e.light) continue;
        if (typeof e.light.color?.setTo === 'function') {
          e.light.color.setTo(r, g, b);
        } else {
          e.light.color = hexColor;
        }
        e.baseColor = hexColor;
        changed = true;
      }
      return changed;
    },

    removeLight(id) {
      if (id == null) return false;
      let removed = false;
      for (let i = entries.length - 1; i >= 0; i--) {
        if (entries[i].id !== id) continue;
        try { entries[i].light?.destroy?.(); } catch {}
        entries.splice(i, 1);
        removed = true;
      }
      return removed;
    },

    update(timeSec = 0, worldView = null) {
      const hasView = !!(worldView && worldView.width > 0 && worldView.height > 0);
      const t = Number(timeSec) || 0;
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const l = e.light;
        if (!l || l.active === false) continue;
        let inView = true;
        if (hasView) {
          const pad = e.baseRadius + 160;
          inView = (
            e.x >= worldView.x - pad &&
            e.x <= worldView.x + worldView.width + pad &&
            e.y >= worldView.y - pad &&
            e.y <= worldView.y + worldView.height + pad
          );
        }
        if (typeof l.setVisible === 'function') l.setVisible(inView);
        else l.visible = inView;
        if (!inView) continue;

        const w = t * e.preset.flickerHz * Math.PI * 2;
        const wave = 0.65 * Math.sin(w + e.phase) + 0.35 * Math.sin(w * 2.17 + e.phase * 1.3);
        l.intensity = Math.max(0.03, e.baseIntensity + wave * (e.preset.flickerAmp * scale));
        l.radius = Math.max(24, e.baseRadius + wave * e.preset.radiusJitter);
      }
    },

    getCount() {
      return entries.length;
    },

    getVisibleCount() {
      let n = 0;
      for (const e of entries) {
        if (e.light && e.light.visible !== false && e.light.active !== false) n++;
      }
      return n;
    },

    destroy() {
      for (const e of entries) {
        try { e.light?.destroy?.(); } catch {}
      }
      entries.length = 0;
      if (layer) {
        try { layer.destroy?.(); } catch {}
        layer = null;
      }
      this.layer = null;
    },
  };
}

// ------------------------------------------------------------
// Pass 10 (M30): Low-VRAM Dynamic Darkness Mask for Deep Chambers
// - Compact 320x214 CanvasTexture (~0.27 MB) world-aligned to cam.worldView
//   (zero 0.7x zoom seam, zero 3840x3072 WebGL Filter FBO OOM on laptops!)
// - Smooth destination-out radial gradient holes around hero lantern,
//   unsolved runes, wall torches & newly ignited Dungeon Braziers
// - Lighting all braziers smoothly banishes the shadow veil
// ------------------------------------------------------------
const DARK_MASK_KEYS = new Set(['Cave', 'C8L', 'C10L']);
const DM_W = 320;
const DM_H = 214;

/** Pure classifier: true for deep subterranean chambers using dynamic darkness masks */
export function isDarkMaskChamber(def) {
  return Boolean(def?.key && DARK_MASK_KEYS.has(def.key));
}

const FACING_ANGLES = Object.freeze({
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
});

/** Pure directional hero lantern cone geometry in world space for dark chambers (Pass 21 / M41) */
export function computeLanternConeGeometry(x, y, facing = 'down', length = 410, halfSpreadRad = 0.56) {
  const angleRad = Object.prototype.hasOwnProperty.call(FACING_ANGLES, facing)
    ? FACING_ANGLES[facing]
    : FACING_ANGLES.down;
  const len = Math.max(40, Number(length) || 410);
  const spread = Math.max(0.15, Math.min(1.4, Number(halfSpreadRad) || 0.56));
  const originX = Number(x) || 0;
  const originY = Number(y) || 0;
  return {
    originX,
    originY,
    angleRad,
    halfSpreadRad: spread,
    length: len,
    tipX: originX + Math.cos(angleRad) * len,
    tipY: originY + Math.sin(angleRad) * len,
    leftX: originX + Math.cos(angleRad - spread) * len,
    leftY: originY + Math.sin(angleRad - spread) * len,
    rightX: originX + Math.cos(angleRad + spread) * len,
    rightY: originY + Math.sin(angleRad + spread) * len,
  };
}

export function attachChamberDarknessMask(scene, def) {
  if (!isDarkMaskChamber(def)) return null;
  if (!scene?.textures?.createCanvas || typeof scene.add?.image !== 'function') return null;

  const worldW = (def.w || 30) * 128;
  const worldH = (def.h || 24) * 128;
  const texKey = `__pyquest_dm_${scene.scene?.key || def.key || 'dark'}`;
  if (scene.textures.exists?.(texKey)) {
    scene.textures.remove(texKey);
  }
  const canvasTex = scene.textures.createCanvas(texKey, DM_W, DM_H);
  const ctx = canvasTex?.getContext?.();
  if (!ctx) return null;

  const veil = scene.add.image(0, 0, texKey)
    .setOrigin(0, 0)
    .setDepth(worldH + 15);

  let enabled = true;
  let banished = false;

  const punchHole = (view, wx, wy, worldRadius, strength = 1) => {
    const px = ((wx - view.x) / view.width) * DM_W;
    const py = ((wy - view.y) / view.height) * DM_H;
    const pr = (worldRadius / view.width) * DM_W;
    if (pr <= 0.5 || px + pr < 0 || py + pr < 0 || px - pr > DM_W || py - pr > DM_H) return;
    const grad = ctx.createRadialGradient(px, py, pr * 0.08, px, py, pr);
    grad.addColorStop(0, `rgba(0,0,0,${strength.toFixed(3)})`);
    grad.addColorStop(0.52, `rgba(0,0,0,${(strength * 0.62).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  };

  const punchCone = (view, wx, wy, facing, worldLength = 420, halfSpreadRad = 0.56, strength = 0.92) => {
    const cone = computeLanternConeGeometry(wx, wy, facing, worldLength, halfSpreadRad);
    if (typeof ctx.beginPath !== 'function' || typeof ctx.arc !== 'function' || typeof ctx.save !== 'function') {
      punchHole(view, cone.originX + Math.cos(cone.angleRad) * 92, cone.originY + Math.sin(cone.angleRad) * 92, 260, strength);
      return;
    }
    const sx = DM_W / view.width;
    const sy = DM_H / view.height;
    const px = (cone.originX - view.x) * sx;
    const py = (cone.originY - view.y) * sy;
    const pr = cone.length * sx;
    if (pr <= 2 || px + pr < -20 || py + pr < -20 || px - pr > DM_W + 20 || py - pr > DM_H + 20) return;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, sy / sx);
    const grad = ctx.createRadialGradient(0, 0, pr * 0.06, 0, 0, pr);
    grad.addColorStop(0, `rgba(0,0,0,${strength.toFixed(3)})`);
    grad.addColorStop(0.58, `rgba(0,0,0,${(strength * 0.58).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, pr, cone.angleRad - cone.halfSpreadRad, cone.angleRad + cone.halfSpreadRad);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const renderMask = () => {
    if (!enabled || !veil.active) return;
    const cam = scene.cameras?.main;
    const rawView = cam?.worldView;
    if (!rawView || rawView.width <= 0 || rawView.height <= 0) return;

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

    veil.setPosition(view.x, view.y).setDisplaySize(view.width, view.height);

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, DM_W, DM_H);
    ctx.fillStyle = 'rgba(7, 6, 19, 0.50)';
    ctx.fillRect(0, 0, DM_W, DM_H);

    ctx.globalCompositeOperation = 'destination-out';
    const p = scene.player;
    if (p) {
      const f = p.facing || 'down';
      punchHole(view, p.x, p.y - 24, 305, 1.0);
      punchCone(view, p.x, p.y - 22, f, 430, 0.58, 0.92);
    }
    const interactables = scene.interactables || [];
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      if (it?.kind === 'rune' && it.alive) punchHole(view, it.x, it.y - 28, 210, 0.90);
    }
    const torches = scene.torches || [];
    for (let i = 0; i < torches.length; i++) {
      const tr = torches[i];
      punchHole(view, tr.flameX ?? tr.x, tr.flameY ?? tr.y, 185, 0.82);
    }
    const braziers = scene.braziers || [];
    for (let i = 0; i < braziers.length; i++) {
      const br = braziers[i];
      if (br?.lit) punchHole(view, br.x, br.y - 24, 360, 1.0);
    }
    canvasTex.refresh?.();
  };

  renderMask();

  return {
    veil,
    texKey,
    isBanished: () => banished,

    update() {
      renderMask();
    },

    onAllBraziersLit() {
      if (banished) return;
      banished = true;
      renderMask();
      if (scene.tweens && veil.active) {
        scene.tweens.add({
          targets: veil,
          alpha: 0.10,
          duration: 750,
          ease: 'Cubic.easeOut',
        });
      } else if (veil.active) {
        veil.setAlpha(0.10);
      }
      scene.floatText?.(
        scene.player?.x ?? worldW / 2,
        (scene.player?.y ?? worldH / 2) - 190,
        '✨ 圣火驱散了暗殿迷雾！ / ✨ Sacred flames banish the shadows!',
        '#ffe066',
      );
    },

    setEnabled(on) {
      enabled = !!on;
      if (veil.active) veil.setVisible(enabled);
      if (enabled) renderMask();
    },

    destroy() {
      if (veil.active) veil.destroy();
      if (scene.textures?.exists?.(texKey)) {
        scene.textures.remove(texKey);
      }
    },
  };
}
