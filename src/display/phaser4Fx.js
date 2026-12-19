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

const WEBGL_TYPE = 2; // Phaser.WEBGL === 2 (verified in Phaser 4.3.0)
const BLEND_ADD = 1;  // Phaser.BlendModes.ADD === 1 (verified in Phaser 4.3.0)
const isWaterTile = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;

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

/** Restrained Link's Awakening diorama camera post-processing presets per scene/biome */
export function cameraPostFxPreset(def) {
  if (!def?.ambient) {
    return {
      bloomThreshold: 0.80,
      bloomRadius: 2.2,
      bloomAmount: 0.20,
      saturation: 0.08,
      vignetteRadius: 0.76,
      vignetteStrength: 0.13,
      vignetteColor: 0x1c140c,
      tiltShift: 0.72,
      warmth: 1.0,
      coolShadow: 0.85,
    };
  }
  const k = def.key || '';
  if (k === 'C5F' || k === 'C5L') {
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
    tiltShift: 0.58,
    warmth: 0.85,
    coolShadow: 0.85,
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
varying vec2 outTexCoord;

vec3 extractBright(vec3 c, float thresh) {
  return max(vec3(0.0), c - vec3(thresh)) / max(0.08, 1.0 - thresh);
}

void main () {
  vec4 base = texture2D(uMainSampler, outTexCoord);
  float edgeDof = max(
    smoothstep(0.125, 0.0, outTexCoord.y),
    smoothstep(0.875, 1.0, outTexCoord.y)
  ) * uTilt.x;
  vec2 stepUv = vec2(uBloom.y * 1.6 + edgeDof * 3.8) / uResolution;
  vec3 s1 = texture2D(uMainSampler, clamp(outTexCoord + vec2( stepUv.x,  stepUv.y), 0.0, 1.0)).rgb;
  vec3 s2 = texture2D(uMainSampler, clamp(outTexCoord + vec2(-stepUv.x,  stepUv.y), 0.0, 1.0)).rgb;
  vec3 s3 = texture2D(uMainSampler, clamp(outTexCoord + vec2( stepUv.x, -stepUv.y), 0.0, 1.0)).rgb;
  vec3 s4 = texture2D(uMainSampler, clamp(outTexCoord + vec2(-stepUv.x, -stepUv.y), 0.0, 1.0)).rgb;

  // 1. Miniature macro tilt-shift DOF at top & bottom borders (center 75% playfield stays 100% sharp)
  vec3 blurred = base.rgb * 0.28 + (s1 + s2 + s3 + s4) * 0.18;
  vec3 rgb = mix(base.rgb, blurred, edgeDof);

  // 2. Highlight bloom (reusing exact same 5 texture taps — 0 extra GPU reads)
  vec3 b0 = extractBright(base.rgb, uBloom.x);
  vec3 b1 = extractBright(s1, uBloom.x);
  vec3 b2 = extractBright(s2, uBloom.x);
  vec3 b3 = extractBright(s3, uBloom.x);
  vec3 b4 = extractBright(s4, uBloom.x);
  rgb += (b0 * 0.28 + (b1 + b2 + b3 + b4) * 0.18) * uBloom.z;

  // 3. Luminance-preserving saturation + warm-sunlight / cool-shadow diorama split-toning + porcelain sheen
  float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = mix(vec3(luma), rgb, 1.0 + uSaturation);
  float hiMask = smoothstep(0.42, 0.94, luma);
  float loMask = smoothstep(0.52, 0.04, luma);
  rgb += vec3(0.020, 0.012, -0.011) * (hiMask * uTilt.y);
  rgb += vec3(-0.010, -0.002, 0.016) * (loMask * uTilt.z);
  rgb = mix(rgb, smoothstep(0.0, 1.0, rgb), 0.04);

  // 4. Smooth circular vignette
  float d = length(outTexCoord - vec2(0.5, 0.5));
  float vig = smoothstep(uVignette.x * 0.48, uVignette.x * 1.12, d) * uVignette.y;
  rgb = mix(rgb, uVigColor, clamp(vig, 0.0, 1.0));

  gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), base.a);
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
    }
  }

  _cachedGradeClasses = { DioramaGradeController, FilterDioramaGrade };
  return _cachedGradeClasses;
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
    baseZoom: cam.zoom || 0.7,
    _impactTween: null,
    _bloomTween: null,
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

const WATER_CAUSTICS_FRAG = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform float uTime;
uniform vec2 uSize;
varying vec2 outTexCoord;

float causticLayer(vec2 uv, float t) {
  vec2 p = uv * 3.1;
  float a = sin(p.x * 1.7 + t * 0.9 + cos(p.y * 1.4 - t * 0.65));
  float b = cos(p.y * 1.9 - t * 0.8 + sin(p.x * 1.5 + t * 0.55));
  float ridge = 1.0 - abs(a + b) * 0.5;
  return pow(clamp(ridge, 0.0, 1.0), 4.0);
}

void main () {
  vec2 uv = outTexCoord * (uSize / 128.0);
  float c1 = causticLayer(uv, uTime);
  float c2 = causticLayer(uv * 1.28 + vec2(1.7, -0.9), -uTime * 0.82);
  float caustic = clamp((c1 * 0.65 + c2 * 0.55), 0.0, 1.0);

  float edgeX = smoothstep(0.0, 0.12, outTexCoord.x) * smoothstep(0.0, 0.12, 1.0 - outTexCoord.x);
  float edgeY = smoothstep(0.0, 0.14, outTexCoord.y) * smoothstep(0.0, 0.14, 1.0 - outTexCoord.y);
  float mask = edgeX * edgeY;

  float alpha = caustic * mask * 0.14;
  vec3 col = mix(vec3(0.42, 0.88, 0.98), vec3(0.95, 0.99, 0.86), caustic * 0.55);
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

/** Golden breathing Phaser 4 Glow on unopened secret treasure chests (frustum-culled, retired on open) */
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
  return { kind: 'glow', sprite, glow, tween, _inView: true };
}

/** Cleanly retire an object's GPU filters so solved runes / opened chests cost 0 GPU passes */
export function retireObjectGpuFx(handle) {
  if (!handle) return;
  const sp = handle.sprite;
  if (handle.tween) {
    try { handle.tween.stop?.(); } catch {}
    handle.tween = null;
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
    if (sprite._p4RimGlow) sprite.setRenderFilters?.(false);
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

/** Configure Phaser 4 tabletop comfort deadzone + initial diorama follow headroom */
export function initAdventureCamera(scene) {
  const cam = scene?.cameras?.main;
  if (!cam) return null;
  cam.setDeadzone?.(116, 80);
  // Phaser 4 Camera.js subtracts followOffset from target position => offset = (-dx, -dy)
  cam.setFollowOffset?.(0, 18);
  scene._advCam = { dx: 0, dy: -18, impX: 0, impY: 0, impBorn: 0, impUntil: 0 };
  return scene._advCam;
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
  let poiX = null;
  let poiY = null;
  let poiWeight = 0;

  // Priority 1: Live Boss within arena engagement radius (820 world px)
  const boss = scene.boss;
  if (boss?.active && !boss.dead) {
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
  cam.setFollowOffset(-adv.dx, -adv.dy);
}
