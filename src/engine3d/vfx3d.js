// ============================================================
// Soft-Fantasy Painterly VFX & Diorama Texture Manager (3D)
// Loads web-optimized textures from public/vfx/ via assetUrl()
// so both `/` and `/pyquest/` deployments resolve cleanly.
// ============================================================
import * as THREE from 'three';
import { assetUrl } from '../assets/urls.js';

const _loader = new THREE.TextureLoader();
const _texCache = new Map();

const PRELOAD_FILES = [
  'gold_sweep.png',
  'blue_sweep.png',
  'gold_ring.png',
  'dust_cloud.png',
  'smoke_small.png',
  'star_sparks.png',
  'ice_splash.png',
  'fire_burst.png',
  'ground_impact.png',
  'portal_vortex.png',
  'floor_diorama.jpg',
  'wall_face.jpg',
  'wall_cap.jpg',
  'floor_rug.png',
  'wall_banner.png',
];

/**
 * Load & cache a texture from `public/vfx/<name>`.
 * Textures are cached globally across scenes and must NOT be disposed per scene.
 */
export function getVfxTexture(name, { repeat = false, repeatX = 1, repeatY = 1 } = {}) {
  const key = repeat ? `${name}#${repeatX}x${repeatY}` : name;
  if (_texCache.has(key)) return _texCache.get(key);

  const tex = _loader.load(assetUrl(`vfx/${name}`));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  _texCache.set(key, tex);
  return tex;
}

/** Kick off texture preloading during boot so frame 1 has crisp VFX & surfaces. */
export function preloadVfxTextures() {
  for (const f of PRELOAD_FILES) getVfxTexture(f);
}

const PLANE_GEO = new THREE.PlaneGeometry(1, 1);

/**
 * Per-scene animated 3D VFX emitter (billboards + ground shockwaves).
 * Uses shared `PLANE_GEO` + cached textures; disposes only per-effect materials.
 */
export class VfxManager {
  constructor(threeScene) {
    this.scene = threeScene;
    this.items = [];
  }

  _addSprite({
    texName, x, y, z,
    color = 0xffffff,
    additive = false,
    startScale = 0.4, endScale = 1.2,
    startOpacity = 0.95,
    life = 0.45,
    vy = 0.6, vx = 0, vz = 0,
    rotSpeed = 0,
    initRot = 0,
    flatGround = false,
    tiltX = -0.68, // faces 48-deg Switch camera naturally when upright
  }) {
    const map = getVfxTexture(texName);
    const mat = new THREE.MeshBasicMaterial({
      map,
      color,
      transparent: true,
      opacity: startOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(PLANE_GEO, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startScale);
    if (flatGround) {
      mesh.rotation.set(-Math.PI / 2, 0, initRot);
    } else {
      // Billboard angled slightly back toward the 48-degree orthographic camera
      mesh.rotation.set(tiltX, 0, initRot);
    }
    mesh.renderOrder = additive ? 12 : 8;
    this.scene.add(mesh);
    this.items.push({
      mesh, mat,
      age: 0, life,
      startScale, endScale,
      startOpacity,
      vx, vy, vz,
      rotSpeed,
      flatGround,
    });
    return mesh;
  }

  /** Soft cream dust puff behind hero boots or slime hops */
  spawnDust(x, y, z, scale = 0.62) {
    const jx = (Math.random() - 0.5) * 0.16;
    const jz = (Math.random() - 0.5) * 0.16;
    this._addSprite({
      texName: 'dust_cloud.png',
      x: x + jx, y: y + 0.18, z: z + jz,
      color: 0xfff5e4,
      startScale: scale * 0.55,
      endScale: scale * 1.25,
      startOpacity: 0.78,
      life: 0.42,
      vy: 0.42,
      vx: jx * 0.8,
      vz: jz * 0.8,
      initRot: (Math.random() - 0.5) * 0.35,
    });
  }

  /** Sparkling hit / rune-solve / pickup flash */
  spawnHitSparks(x, y, z, color = 0xffffff, scale = 1.35) {
    this._addSprite({
      texName: 'star_sparks.png',
      x, y: y + 0.55, z: z + 0.45,
      color,
      additive: false,
      startScale: scale * 0.6,
      endScale: scale * 1.5,
      startOpacity: 1.0,
      life: 0.44,
      vy: 0.55,
      rotSpeed: 1.6,
      initRot: Math.random() * Math.PI,
    });
  }

  /** Painterly defeat puff when slimes pop */
  spawnSmokePoof(x, y, z, scale = 1.35) {
    this._addSprite({
      texName: 'smoke_small.png',
      x, y: y + 0.48, z: z + 0.35,
      color: 0xfff3de,
      startScale: scale * 0.6,
      endScale: scale * 1.45,
      startOpacity: 0.94,
      life: 0.54,
      vy: 0.68,
      initRot: (Math.random() - 0.5) * 0.25,
    });
    this.spawnHitSparks(x, y + 0.15, z, 0xffe49e, scale * 1.0);
  }

  /** Boss arcane rune shield shatter */
  spawnShieldShatter(x, y, z) {
    this._addSprite({
      texName: 'ice_splash.png',
      x, y: y + 0.65, z: z + 0.65,
      color: 0xe6f8ff,
      startScale: 0.95,
      endScale: 2.55,
      startOpacity: 0.98,
      life: 0.66,
      vy: 0.45,
    });
    this._addSprite({
      texName: 'gold_ring.png',
      x, y: 0.08, z,
      color: 0x74d4ff,
      additive: false,
      flatGround: true,
      startScale: 1.0,
      endScale: 2.9,
      startOpacity: 0.95,
      life: 0.58,
      vy: 0,
      rotSpeed: 2.4,
    });
    this.spawnHitSparks(x, y + 0.35, z + 0.2, 0x9fe6ff, 1.9);
  }

  /** Gate unlock, rune completion, or BossSnake lunge shockwave */
  spawnGroundImpact(x, y, z, color = 0xffe07a, scale = 1.65) {
    this._addSprite({
      texName: 'gold_ring.png',
      x, y: 0.06, z,
      color,
      additive: false,
      flatGround: true,
      startScale: scale * 0.45,
      endScale: scale * 1.55,
      startOpacity: 0.96,
      life: 0.52,
      vy: 0,
      rotSpeed: 2.2,
    });
    this._addSprite({
      texName: 'ground_impact.png',
      x, y: y + 0.62, z: z + 0.45,
      color,
      additive: false,
      startScale: scale * 0.6,
      endScale: scale * 1.4,
      startOpacity: 0.98,
      life: 0.48,
      vy: 0.35,
    });
  }

  /** Fiery burst on boss defeat or BossSnake segment shatter */
  spawnExplosion(x, y, z, scale = 1.9) {
    this._addSprite({
      texName: 'fire_burst.png',
      x, y: y + 0.70, z: z + 0.55,
      color: 0xfff4d6,
      startScale: scale * 0.55,
      endScale: scale * 1.5,
      startOpacity: 0.98,
      life: 0.62,
      vy: 0.55,
    });
    this.spawnGroundImpact(x, 0.06, z, 0xffbe55, scale * 0.95);
    this.spawnHitSparks(x, y + 0.45, z + 0.2, 0xffe484, scale * 1.05);
  }

  /** Glowing azure energy sweep for BossSnake lunges */
  spawnBlueSweep(x, y, z, yaw = 0, scale = 2.1) {
    this._addSprite({
      texName: 'blue_sweep.png',
      x, y: 0.36, z,
      color: 0xffffff,
      additive: false,
      flatGround: true,
      startScale: scale * 0.75,
      endScale: scale * 1.3,
      startOpacity: 0.96,
      life: 0.38,
      vy: 0,
      initRot: -yaw,
      rotSpeed: -4.2,
    });
  }

  /** Celebratory rising golden ring for rune solved / heal */
  spawnCelebrationRing(x, y, z, color = 0xffe066) {
    this._addSprite({
      texName: 'gold_ring.png',
      x, y: 0.14, z,
      color,
      additive: false,
      flatGround: true,
      startScale: 0.75,
      endScale: 2.0,
      startOpacity: 0.96,
      life: 0.65,
      vy: 1.4,
      rotSpeed: 3.4,
    });
    this.spawnHitSparks(x, y + 0.55, z, color, 1.5);
  }

  step(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      if (it.age >= it.life) {
        this.scene.remove(it.mesh);
        it.mat.dispose();
        this.items.splice(i, 1);
        continue;
      }
      const p = it.age / it.life;
      // Ease-out pop for scale, smooth tail fade for opacity
      const easeOut = 1 - (1 - p) * (1 - p);
      const sc = it.startScale + (it.endScale - it.startScale) * easeOut;
      it.mesh.scale.setScalar(sc);
      it.mat.opacity = it.startOpacity * (1 - p * p);
      it.mesh.position.x += it.vx * dt;
      it.mesh.position.y += it.vy * dt;
      it.mesh.position.z += it.vz * dt;
      if (it.rotSpeed) it.mesh.rotation.z += it.rotSpeed * dt;
    }
  }

  dispose() {
    for (const it of this.items) {
      this.scene.remove(it.mesh);
      it.mat.dispose();
    }
    this.items = [];
  }
}
