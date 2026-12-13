// ============================================================
// PyQuest 3D Toy-Diorama Engine (Link's Awakening Switch Style)
// Drives all 11 chapters (22 maps) with full ARPG combat, bosses,
// runes, portals, NPCs, bilingual UI, Save v2, and test-seam parity.
// ============================================================
import * as THREE from 'three';
import { G, updateHud, healHearts, addShards, markRuneSolved, cp, meetsRequires } from '../core/state.js';
import { npcLinesFor } from '../core/phase.js';
import { CHAPTERS, getChapter } from '../data/chapters.js';
import { pickQuestion } from '../data/quizData.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import { HUD } from '../ui/HUD.js';
import { DialogueBox } from '../ui/DialogueBox.js';
import { QuizOverlay } from '../ui/QuizOverlay.js';
import { WorldMap } from '../ui/WorldMap.js';
import { showVictory, hideVictory } from '../ui/modal.js';
import { wipeTransition, transitionRunning, transitionPhase, currentTransitionId, cancelTransition } from '../ui/wipe.js';
import { t, L, localizeDoorLabel, localizeLockLines, localizeLockHint } from '../core/i18n.js';
import {
  pointAlongTrail, recordTrail, buildInitialSnakeTrail,
  SNAKE_SEG_COUNT, SNAKE_SEG_GAP, SNAKE_TRAIL_HEAD_OFFSET_Y,
} from '../core/trail.js';
import { getBiome } from './palette.js';
import { buildDioramaTerrain, WORLD_TILE } from './terrain3d.js';
import { VfxManager } from './vfx3d.js';
import {
  instantiateHero, animateHeroRig, createSwordSlash,
  createToyCottage, createToyTree, createToyElder, createToyTablet,
  createToyRune, createToyGate, createToyPortal,
  createToyBush, createToyShroom, createToyCrystal, createToyTorch, createToyHeart,
  createToySlime, createToySnakeHead, createToySnakeSegment,
} from './toyKit.js';

const PX = WORLD_TILE; // 128 px == 1.0 3D unit
const INTERACT_RUNE_RADIUS = 260;
const INTERACT_GATE_RADIUS = 340;
const PLAYER_SPEED = 460;
const PLAYER_HALF = 32; // collision half-extent in 2D px

const dist2D = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const angle2D = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

export class DioramaEngine {
  constructor(parentEl) {
    this.parentEl = parentEl;
    this.scenes = new Map();
    this.activeScene = null;
    this.tiltShift = true;
    this.keys = {};
    this._lastTs = 0;
    this._raf = 0;
    this._zoom = 1.0;

    // WebGL Renderer tuned for Switch Link's Awakening glossy miniature diorama
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(parentEl.clientWidth || 960, parentEl.clientHeight || 640, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;';
    parentEl.innerHTML = '';
    parentEl.appendChild(this.renderer.domElement);

    // Orthographic 3/4 Switch Link's Awakening camera
    this.camera = new THREE.OrthographicCamera(-9, 9, 6, -6, 0.5, 120);
    this._updateCameraProjection();

    // Subtle miniature tilt-shift blur overlay (toggleable with F)
    this._initTiltShiftOverlay();

    // Register all 11 chapters (22 scenes)
    for (const ch of CHAPTERS) {
      this.scenes.set(ch.fieldKey, new DioramaScene(this, ch.fieldKey, ch, false));
      this.scenes.set(ch.lairKey, new DioramaScene(this, ch.lairKey, ch, true));
    }

    // Global keyboard tracking
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.defaultPrevented || e.repeat) return;
      const s = this.activeScene;
      if (!s || s._paused) return;
      if (e.code === 'KeyE') s.tryInteract();
      else if (e.code === 'KeyJ' || e.code === 'Space') s.tryAttack();
      else if (e.code === 'KeyM') {
        const muted = sfx.toggleMute();
        s.hud?.hint(muted ? t('🔇 已静音（按 M 恢复）', '🔇 Muted (press M to restore)') : t('🔊 声音已开启', '🔊 Sound on'));
        setTimeout(() => { if (this.activeScene === s) s.hud?.hint(null); }, 1400);
      } else if (e.code === 'KeyF') {
        this.setTiltShift(!this.tiltShift);
        s.hud?.hint(this.tiltShift ? t('📷 微缩景深：开启（按 F 切换）', '📷 Tilt-Shift DoF: On (press F)') : t('📷 微缩景深：关闭（按 F 切换）', '📷 Tilt-Shift DoF: Off (press F)'));
        setTimeout(() => { if (this.activeScene === s) s.hud?.hint(null); }, 1400);
      }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });

    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(parentEl);
    this._startLoop();
  }

  _initTiltShiftOverlay() {
    const stage = document.getElementById('stage');
    if (!stage || document.getElementById('tilt-shift-layer')) return;
    const layer = document.createElement('div');
    layer.id = 'tilt-shift-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = '<div class="ts-band ts-top"></div><div class="ts-band ts-bot"></div>';
    stage.insertBefore(layer, document.getElementById('ui'));
  }

  setTiltShift(on) {
    this.tiltShift = !!on;
    const layer = document.getElementById('tilt-shift-layer');
    if (layer) layer.classList.toggle('off', !this.tiltShift);
  }

  resize() {
    const w = this.parentEl.clientWidth || 960;
    const h = this.parentEl.clientHeight || 640;
    this.renderer.setSize(w, h, false);
    this._updateCameraProjection();
  }

  _updateCameraProjection() {
    const w = this.parentEl.clientWidth || 960;
    const h = this.parentEl.clientHeight || 640;
    const aspect = w / Math.max(1, h);
    const halfH = 6.2 / this._zoom; // ~12.4 tiles vertical diorama view (cozy Switch scale!)
    this.camera.left = -halfH * aspect;
    this.camera.right = halfH * aspect;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  getScene(key) {
    return this.scenes.get(key) || null;
  }

  startScene(key, data = {}) {
    const next = this.scenes.get(key);
    if (!next) throw new Error(`Unknown 3D scene: ${key}`);
    if (this.activeScene) this.activeScene._shutdown();
    this.activeScene = next;
    next._boot(data);
  }

  _startLoop() {
    const tick = (ts) => {
      this._raf = requestAnimationFrame(tick);
      const dt = this._lastTs ? Math.min(0.05, (ts - this._lastTs) / 1000) : 0.016;
      this._lastTs = ts;
      const s = this.activeScene;
      if (s && s._active) {
        if (!s._paused) s._step(dt, ts);
        this.renderer.render(s.threeScene, this.camera);
      }
    };
    this._raf = requestAnimationFrame(tick);
  }
}

// ============================================================
// DioramaScene: One Field or Lair scene (full UI & seam parity)
// ============================================================
class DioramaScene {
  constructor(engine, key, ch, isLair) {
    this.engine = engine;
    this.key = key;
    this.ch = ch;
    this.isLair = isLair;
    this._active = false;
    this._paused = false;
    this._sceneGen = 0;
    this._wipeId = 0;
    this._shutdownHandlers = [];
    this.sys = { settings: { key, status: 0 } };

    // Phaser-compatible scene control adapter (used by UI overlays & seam)
    this.scene = {
      key,
      settings: this.sys.settings,
      start: (nextKey, data) => this.engine.startScene(nextKey, data),
      restart: (data) => this.engine.startScene(this.key, data || { spawn: this.spawnKey }),
      pause: () => { this._paused = true; },
      resume: () => { this._paused = false; },
      isActive: () => this._active && !this._paused,
      isPaused: () => this._active && this._paused,
    };
    this.events = {
      once: (ev, fn) => { if (ev === 'shutdown') this._shutdownHandlers.push(fn); },
    };
  }

  _boot(data = {}) {
    this._sceneGen += 1;
    this._wipeId = 0;
    this._active = true;
    this._paused = false;
    this.sys.settings.status = 5;
    this.transitioning = false;
    this.settling = false;
    this._now = performance.now();
    this._shakeUntil = 0;
    this._shakeAmt = 0;
    this._floatEls = [];
    this._particles = [];
    this._hearts = [];
    this._trees = [];
    this._torches = [];
    this._portals3d = [];
    this._solidBoxes = [];
    this._disposables = [];

    this.spawnKey = data.spawn || (this.isLair ? 'fromField' : (this.ch.id === 1 ? 'start' : 'fromPrev'));
    const def = this.isLair ? this.ch.buildLair(this.ch) : this.ch.buildField(this.ch);
    if (this.isLair && cp(this.ch.id).done) def.boss = null;
    this.def = def;
    this.biome = getBiome(this.ch.id, this.isLair);
    G.current = this.ch.id;

    // ---------- Three.js Scene & Link's Awakening Lighting ----------
    const ts = new THREE.Scene();
    ts.background = new THREE.Color(this.biome.sky);
    this.threeScene = ts;
    this.vfx = new VfxManager(ts);
    this._nextDustAt = 0;

    // Soft layered daylight: Hemisphere + Warm Key Sun (with tracking shadow frustum) + Cool Rim Fill
    const hemi = new THREE.HemisphereLight(this.biome.hemiSky, this.biome.hemiGround, 1.05);
    ts.add(hemi);

    const sun = new THREE.DirectionalLight(this.biome.sun, this.biome.sunInt);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 48;
    const sd = 13.5;
    sun.shadow.camera.left = -sd;
    sun.shadow.camera.right = sd;
    sun.shadow.camera.top = sd;
    sun.shadow.camera.bottom = -sd;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    ts.add(sun);
    ts.add(sun.target);
    this.sun = sun;

    const rim = new THREE.DirectionalLight(0xc2e2ff, 0.42);
    rim.position.set(-10, 12, -12);
    ts.add(rim);

    // ---------- Terrain ----------
    const terrain = buildDioramaTerrain(def, this.biome);
    ts.add(terrain.group);
    this._waterMesh = terrain.waterMesh;
    this._disposables.push(...terrain.disposables);

    // ---------- Props ----------
    this.interactables = [];
    this.npc = null;
    this.gate = null;
    def.props.forEach((p, idx) => this._spawnProp(p, idx));

    // ---------- Player ----------
    const sp = def.spawns[this.spawnKey] || Object.values(def.spawns)[0];
    this._spawnPlayer(sp.x, sp.y);

    // ---------- Slimes & Boss ----------
    this.enemies = [];
    this.boss = null;
    (def.slimes || []).forEach((s) => this._spawnSlime(s.x, s.y, s.variant));
    if (def.boss) {
      this.boss = def.boss.type === 'snake'
        ? this._spawnBossSnake(def.boss.x, def.boss.y)
        : this._spawnBossSlime(def.boss.x, def.boss.y);
      this.enemies.push(this.boss);
    }

    // Phaser-compatible slimeGroup adapter for seam & regression tests
    this.slimeGroup = {
      children: {
        get entries() { return selfEnemies(); },
        iterate: (fn) => { [...this.enemies].forEach((e) => { if (!e.dead) fn(e); }); },
      },
    };
    const selfEnemies = () => this.enemies.filter((e) => !e.dead);

    // Snap camera immediately to player
    this._camTarget = new THREE.Vector3(this.player.x / PX, 0, this.player.y / PX);
    this._applyCamera(true);

    // ---------- Existing DOM UI Overlays (100% reused!) ----------
    this.hud = new HUD();
    this.hud.show();
    this.dialogue = new DialogueBox(this);
    this.quiz = new QuizOverlay(this);
    this.worldmap = new WorldMap(this);

    updateHud();
  }

  _shutdown() {
    if (this._wipeId && transitionPhase() === 'closing') cancelTransition(this._wipeId);
    this._wipeId = 0;
    this._active = false;
    this._paused = false;
    this.sys.settings.status = 0;
    const cbs = this._shutdownHandlers.splice(0);
    cbs.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
    this.hud?.destroy();
    this.dialogue?.destroy();
    this.quiz?.destroy();
    this.worldmap?.destroy();
    this._floatEls.forEach((el) => el.remove());
    this._floatEls = [];
    this.vfx?.dispose();
    this.vfx = null;
    for (const d of this._disposables) { try { d.dispose?.(); } catch { /* ignore */ } }
    this._disposables = [];
  }

  // ---------- Prop Spawning ----------
  _spawnProp(p, idx) {
    const wx = p.x / PX;
    const wz = p.y / PX;
    const P = cp(this.ch.id);

    switch (p.type) {
      case 'house': {
        const mesh = createToyCottage(this.biome.roof);
        mesh.position.set(wx, 0, wz - 0.5);
        this.threeScene.add(mesh);
        this._solidBoxes.push({ x: p.x, y: p.y - 80, hw: 215, hh: 130 });
        break;
      }
      case 'tree': {
        const mesh = createToyTree(this.biome, idx);
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        this._trees.push({ x: p.x, y: p.y, mesh, alpha: 1 });
        this._solidBoxes.push({ x: p.x, y: p.y + 12, hw: 44, hh: 36 });
        break;
      }
      case 'bush': {
        const mesh = createToyBush(this.biome);
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        break;
      }
      case 'shroom': {
        const mesh = createToyShroom();
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        break;
      }
      case 'crystal': {
        const col = this.ch.id >= 9 ? 0x9b7bff : 0x4ae3d8;
        const mesh = createToyCrystal(col);
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        this._solidBoxes.push({ x: p.x, y: p.y, hw: 34, hh: 30 });
        break;
      }
      case 'torch': {
        const withLight = this._torches.length < 4; // cap dynamic point lights for 60fps
        const mesh = createToyTorch(withLight);
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        this._torches.push({ mesh, phase: idx * 1.7 });
        break;
      }
      case 'npc': {
        const isElder = p.id === 'elder';
        const mesh = isElder ? createToyElder() : createToyTablet();
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        this._solidBoxes.push({ x: p.x, y: p.y, hw: 48, hh: 40 });
        this.npc = {
          x: p.x, y: p.y, mesh, isElder,
          sprite: { texture: { key: isElder ? 'monk_idle' : 'tablet' } }, // compatibility metadata
        };
        break;
      }
      case 'rune': {
        const solved = G.answered.has(p.qid);
        const kind = p.bossRune ? 'boss' : p.healRune ? 'heal' : 'shard';
        const mesh = createToyRune(kind);
        mesh.position.set(wx, 0, wz);
        mesh.userData.setSolved(solved);
        this.threeScene.add(mesh);
        this._solidBoxes.push({ x: p.x, y: p.y, hw: 42, hh: 38 });
        this.interactables.push({
          kind: 'rune', x: p.x, y: p.y, qid: p.qid,
          bossRune: !!p.bossRune, healRune: !!p.healRune,
          alive: !solved, mesh,
        });
        break;
      }
      case 'gate': {
        const open = P.gateOpen;
        const mesh = createToyGate(open);
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        const box = { x: p.x, y: p.y, hw: 118, hh: 52, enabled: !open };
        this._solidBoxes.push(box);
        this.gate = { x: p.x, y: p.y, mesh, box };
        break;
      }
      case 'doorlink': {
        const unlocked = meetsRequires(p.requires);
        const mesh = createToyGate(unlocked);
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        const box = { x: p.x, y: p.y, hw: 118, hh: 52, enabled: !unlocked };
        this._solidBoxes.push(box);
        this.interactables.push({
          kind: 'doorlink', x: p.x, y: p.y, prop: p,
          locked: !unlocked, mesh, box,
        });
        break;
      }
      case 'door': {
        const mesh = createToyPortal(false);
        mesh.position.set(wx, 0, wz);
        this.threeScene.add(mesh);
        this._portals3d.push(mesh);
        break;
      }
      default: break;
    }
  }

  // ---------- Player ----------
  _spawnPlayer(x, y) {
    const hero = instantiateHero();
    hero.group.position.set(x / PX, 0, y / PX);
    const slash = createSwordSlash();
    hero.group.add(slash);
    this.threeScene.add(hero.group);

    const self = this;
    this.player = {
      x, y,
      vx: 0, vy: 0,
      facing: 'down',
      facingAngle: 0,
      dying: false,
      invulUntil: 0,
      attackCdUntil: 0,
      swingUntil: 0,
      hero,
      slash,
      body: {
        velocity: { x: 0, y: 0, length() { return Math.hypot(this.x, this.y); } },
        reset(nx, ny) { self.player.x = nx; self.player.y = ny; self.player.vx = 0; self.player.vy = 0; this.x = 0; this.y = 0; hero.group.position.set(nx / PX, 0, ny / PX); },
      },
      setPosition(nx, ny) { this.x = nx; this.y = ny; hero.group.position.set(nx / PX, 0, ny / PX); },
      setVelocity(vx, vy) { this.vx = vx; this.vy = vy; this.body.velocity.x = vx; this.body.velocity.y = vy; },
      takeDamage(amount, fromX, fromY) { self._damagePlayer(amount, fromX, fromY); },
      update(keysObj) { self._applyPlayerInput(keysObj); },
    };
  }

  _applyPlayerInput(keysObj) {
    const p = this.player;
    if (p.dying || transitionRunning() || this.settling) { p.setVelocity(0, 0); return; }
    let dx = 0, dy = 0;
    if (keysObj.left?.isDown || keysObj.a?.isDown) dx -= 1;
    if (keysObj.right?.isDown || keysObj.d?.isDown) dx += 1;
    if (keysObj.up?.isDown || keysObj.w?.isDown) dy -= 1;
    if (keysObj.down?.isDown || keysObj.s?.isDown) dy += 1;
    if (dx !== 0 && dy !== 0) { const k = Math.SQRT1_2; dx *= k; dy *= k; }
    p.setVelocity(dx * PLAYER_SPEED, dy * PLAYER_SPEED);
    if (dx !== 0 || dy !== 0) {
      if (Math.abs(dx) > Math.abs(dy)) p.facing = dx > 0 ? 'right' : 'left';
      else p.facing = dy > 0 ? 'down' : 'up';
      p.facingAngle = Math.atan2(dx, dy); // +Z = down, +X = right
    }
  }

  tryAttack() {
    const p = this.player;
    if (!p || p.dying || transitionRunning() || this.settling || this.quiz?.isOpen || this.dialogue?.isOpen || this.worldmap?.isOpen) return;
    const now = this._now;
    if (now < p.attackCdUntil) return;
    p.attackCdUntil = now + 320;
    p.swingUntil = now + 260;
    sfx.swing();

    // Show glowing painterly 3D sword slash arc in front of hero
    p.slash.visible = true;
    p.slash.rotation.z = -0.85;
    p.slash.scale.setScalar(0.85);
    p.slash.material.opacity = 0.98;
    this.vfx?.spawnDust(p.x / PX, 0.04, p.y / PX, 0.52);

    // Hit detection box in front of player (matching 2D Player.js reach ~190px)
    const dirX = Math.sin(p.facingAngle);
    const dirY = Math.cos(p.facingAngle);
    const hitX = p.x + dirX * 112;
    const hitY = p.y + dirY * 112;
    for (const e of [...this.enemies]) {
      if (e.dead) continue;
      const hitRad = e.isBoss ? 220 : 150;
      if (dist2D(hitX, hitY, e.x, e.y) <= hitRad) {
        e.hurt(1, p.x, p.y);
      }
    }
  }

  _damagePlayer(amount, fromX, fromY) {
    const p = this.player;
    const now = this._now;
    if (p.dying || transitionRunning() || this.settling || now < p.invulUntil) return;
    G.hearts -= amount;
    updateHud();
    sfx.hurt();
    this._shake(160, 0.16);
    p.invulUntil = now + 1000;
    // Knockback
    const ang = angle2D(fromX, fromY, p.x, p.y);
    this._moveEntity(p, Math.cos(ang) * 90, Math.sin(ang) * 90, PLAYER_HALF);
    if (G.hearts <= 0) this._killPlayer();
  }

  _killPlayer() {
    const p = this.player;
    if (p.dying) return;
    p.dying = true;
    p.setVelocity(0, 0);
    sfx.die();
    const ch = this.ch;
    if (wipeTransition(() => {
      G.hearts = G.maxHearts;
      updateHud();
      this.scene.start(ch.fieldKey, { spawn: ch.id === 1 ? 'start' : 'fromPrev' });
    })) {
      this._wipeId = currentTransitionId();
    }
  }

  // ---------- Enemies & Bosses ----------
  _spawnSlime(x, y, variant = 'red') {
    const mesh = createToySlime(variant, false);
    mesh.position.set(x / PX, 0, y / PX);
    this.threeScene.add(mesh);
    const e = {
      x, y, vx: 0, vy: 0,
      hp: variant === 'crimson' ? 3 : 2, dead: false, isBoss: false, active: true,
      variant, mesh,
      chaseRange: 640, chaseSpeed: 210, wanderSpeed: 105,
      wanderUntil: 0, knockUntil: 0, hurtCdUntil: 0, hopPhase: Math.random() * 6,
      body: { reset(nx, ny) { e.x = nx; e.y = ny; e.vx = 0; e.vy = 0; mesh.position.set(nx / PX, 0, ny / PX); } },
      setPosition(nx, ny) { this.x = nx; this.y = ny; mesh.position.set(nx / PX, 0, ny / PX); },
      setVelocity(vx, vy) { this.vx = vx; this.vy = vy; },
      hurt: (dmg, fx, fy) => this._hurtEnemy(e, dmg, fx, fy),
      destroy: () => { e.dead = true; e.active = false; this.threeScene.remove(mesh); },
    };
    this.enemies.push(e);
    return e;
  }

  _spawnBossSlime(x, y) {
    const mesh = createToySlime('boss', true);
    mesh.position.set(x / PX, 0, y / PX);
    if (mesh.userData.shield) mesh.userData.shield.visible = !!cp(this.ch.id).bossShielded;
    this.threeScene.add(mesh);
    const e = {
      x, y, vx: 0, vy: 0,
      hp: 10, dead: false, isBoss: true, bossType: 'slime', active: true,
      mesh,
      chaseRange: 1200, chaseSpeed: 230, wanderSpeed: 120,
      wanderUntil: 0, knockUntil: 0, hurtCdUntil: 0, hopPhase: 0,
      nextSummonAt: this._now + 6500,
      body: { reset(nx, ny) { e.x = nx; e.y = ny; e.vx = 0; e.vy = 0; mesh.position.set(nx / PX, 0, ny / PX); } },
      setPosition(nx, ny) { this.x = nx; this.y = ny; mesh.position.set(nx / PX, 0, ny / PX); },
      setVelocity(vx, vy) { this.vx = vx; this.vy = vy; },
      hurt: (dmg, fx, fy) => this._hurtEnemy(e, dmg, fx, fy),
      destroy: () => { e.dead = true; e.active = false; this.threeScene.remove(mesh); },
    };
    return e;
  }

  _spawnBossSnake(x, y) {
    const mesh = createToySnakeHead();
    mesh.position.set(x / PX, 0, y / PX);
    if (mesh.userData.shield) mesh.userData.shield.visible = !!cp(this.ch.id).bossShielded;
    this.threeScene.add(mesh);

    const trail = buildInitialSnakeTrail(this.def, x, y);
    const segs = [];
    for (let i = 0; i < SNAKE_SEG_COUNT; i++) {
      const sm = createToySnakeSegment(i);
      const pt = pointAlongTrail(trail, (i + 1) * SNAKE_SEG_GAP);
      sm.position.set(pt.x / PX, 0, pt.y / PX);
      this.threeScene.add(sm);
      segs.push({ x: pt.x, y: pt.y, mesh: sm, active: true });
    }

    const e = {
      x, y, vx: 0, vy: 0,
      hp: 12, dead: false, isBoss: true, bossType: 'snake', active: true, lost: 0,
      mesh, trail, segs,
      chaseRange: 1280, chaseSpeed: 340, wanderSpeed: 160,
      wanderUntil: 0, knockUntil: 0, hurtCdUntil: 0,
      nextDartAt: this._now + 3200, teleUntil: 0, dartUntil: 0, dartAngle: 0,
      body: { reset(nx, ny) { e.x = nx; e.y = ny; e.vx = 0; e.vy = 0; mesh.position.set(nx / PX, 0, ny / PX); } },
      setPosition(nx, ny) { this.x = nx; this.y = ny; mesh.position.set(nx / PX, 0, ny / PX); },
      setVelocity(vx, vy) { this.vx = vx; this.vy = vy; },
      hurt: (dmg, fx, fy) => this._hurtEnemy(e, dmg, fx, fy),
      destroy: () => {
        e.dead = true; e.active = false;
        this.threeScene.remove(mesh);
        e.segs.forEach((s) => this.threeScene.remove(s.mesh));
        e.segs = [];
      },
    };
    return e;
  }

  _hurtEnemy(e, dmg, fx, fy) {
    if (e.dead) return;
    const now = this._now;
    if (e.isBoss && cp(this.ch.id).bossShielded) {
      if (now < e.hurtCdUntil) return;
      e.hurtCdUntil = now + 400;
      this.floatText(e.x, e.y - 110, t('符文护盾抵消了攻击！', 'Rune shield deflected the strike!'), '#9fb8ff');
      sfx.hitEnemy();
      const ang = angle2D(fx, fy, e.x, e.y);
      e.setVelocity(Math.cos(ang) * 420, Math.sin(ang) * 420);
      e.knockUntil = now + 160;
      return;
    }
    if (now < e.hurtCdUntil) return;
    e.hurtCdUntil = now + 220;
    const prevHp = e.hp;
    e.hp = Math.max(0, e.hp - dmg);
    sfx.hitEnemy();
    this._burst3D(e.x / PX, 0.45, e.y / PX, e.isBoss ? 0xffd257 : 0xff7b8a, 8);
    this.vfx?.spawnHitSparks(e.x / PX, 0.45, e.y / PX, e.isBoss ? 0xffe488 : 0xffffff, e.isBoss ? 1.45 : 1.05);
    this.vfx?.spawnDust(e.x / PX, 0.04, e.y / PX, 0.65);
    const ang = angle2D(fx, fy, e.x, e.y);
    e.setVelocity(Math.cos(ang) * 440, Math.sin(ang) * 440);
    e.knockUntil = now + 180;

    if (e.hp <= 0) {
      this._killEnemy(e);
      return;
    }
    if (e.bossType === 'snake' && e.hp < prevHp && e.hp % 2 === 0 && e.segs.length) {
      const tail = e.segs.pop();
      e.lost += 1;
      sfx.enemyDie();
      this._burst3D(tail.x / PX, 0.35, tail.y / PX, 0x8be878, 12);
      this.vfx?.spawnExplosion(tail.x / PX, 0.25, tail.y / PX, 1.35);
      this.threeScene.remove(tail.mesh);
      this.floatText(e.x, e.y - 120, t('巨蟒的尾巴断了一节！', 'A serpent segment snapped off!'), '#9dff9d');
    }
  }

  _killEnemy(e) {
    e.dead = true;
    e.active = false;
    this._burst3D(e.x / PX, 0.45, e.y / PX, e.isBoss ? 0xffd257 : 0xff6b88, e.isBoss ? 26 : 12);
    if (e.isBoss) {
      sfx.bossDie();
      this._shake(360, 0.30);
      this.vfx?.spawnExplosion(e.x / PX, 0.35, e.y / PX, 2.3);
      this.vfx?.spawnExplosion(e.x / PX - 0.6, 0.4, e.y / PX + 0.4, 1.6);
      this.vfx?.spawnExplosion(e.x / PX + 0.6, 0.4, e.y / PX - 0.3, 1.6);
      e.destroy();
      this.onBossDefeated();
    } else {
      sfx.enemyDie();
      const hx = e.x, hy = e.y;
      this.vfx?.spawnSmokePoof(hx / PX, 0.15, hy / PX, 1.25);
      e.destroy();
      if (Math.random() < 0.45) this._spawnHeartDrop(hx, hy);
    }
  }

  _spawnHeartDrop(x, y) {
    const mesh = createToyHeart();
    mesh.position.set(x / PX, 0, y / PX);
    this.threeScene.add(mesh);
    this._hearts.push({ x, y, mesh, phase: 0, fullCd: 0 });
  }

  // ---------- Interactions (NPC / Rune / Sealed Gate) ----------
  tryInteract() {
    if (transitionRunning() || this.settling || this.quiz?.isOpen || this.dialogue?.isOpen || this.worldmap?.isOpen || this.player?.dying) return;
    const p = this.player;

    if (this.npc && dist2D(p.x, p.y, this.npc.x, this.npc.y) < 280) {
      this.dialogue.say({ name: L(this.ch).npcName, lines: npcLinesFor(L(this.ch), G) });
      return;
    }

    let nearest = null, bestD = Infinity;
    for (const it of this.interactables) {
      if (it.kind === 'rune' && !it.alive) continue;
      if (it.kind === 'doorlink' && !it.locked) continue;
      const d = dist2D(p.x, p.y, it.x, it.y);
      const maxD = it.kind === 'doorlink' ? INTERACT_GATE_RADIUS : INTERACT_RUNE_RADIUS;
      if (d < maxD && d < bestD) { bestD = d; nearest = it; }
    }
    if (nearest) {
      if (nearest.kind === 'rune') this._openRune(nearest);
      else if (nearest.kind === 'doorlink') this._checkDoorlink(nearest);
      return;
    }

    if (this.gate && !cp(this.ch.id).gateOpen && dist2D(p.x, p.y, this.gate.x, this.gate.y + 140) < INTERACT_GATE_RADIUS) {
      this._checkGate();
    }
  }

  _openRune(it) {
    const q = pickQuestion(it.qid);
    if (!q) return;
    this.quiz.open(q, {
      onCorrect: () => {
        markRuneSolved(it.qid, q.id);
        it.alive = false;
        it.mesh.userData.setSolved(true);
        this._burst3D(it.x / PX, 0.85, it.y / PX, it.bossRune ? 0xff5a8a : it.healRune ? 0x4ae39e : 0xffd257, 16);
        this.vfx?.spawnCelebrationRing(it.x / PX, 0.1, it.y / PX, it.bossRune ? 0xff7aa8 : it.healRune ? 0x5effb8 : 0xffe066);
        if (it.bossRune) {
          this.breakBossShield();
        } else if (it.healRune) {
          healHearts(2);
          this.floatText(it.x, it.y - 100, t('💚 生命恢复！', '💚 Hearts restored!'), '#7cffb2');
        } else {
          addShards(1, this.ch.id);
          this.floatText(it.x, it.y - 100, t(`✦ 获得${this.ch.shardLabel}！`, `✦ Got ${L(this.ch).shardLabel}!`), '#ffd257');
        }
        saveGame();
      },
    });
  }

  _checkGate() {
    const P = cp(this.ch.id);
    if (P.shards >= P.shardsNeeded) {
      P.gateOpen = true;
      sfx.openGate();
      this.gate.mesh.userData.setOpen(true);
      this.gate.box.enabled = false;
      updateHud();
      this._shake(260, 0.22);
      this._burst3D(this.gate.x / PX, 0.9, this.gate.y / PX, 0xffd257, 18);
      this.vfx?.spawnGroundImpact(this.gate.x / PX, 0.1, this.gate.y / PX, 0xffe066, 2.2);
      this.floatText(this.gate.x, this.gate.y + 160, t('轰隆—— 石门打开了！', 'Rumble — the stone gate opens!'), '#ffd257');
    } else {
      const P2 = L(this.ch);
      this.dialogue.say({
        name: t('石门', 'Stone Gate'),
        lines: [
          t(`石门上刻着一行小字：「以 ${P.shardsNeeded} 枚${this.ch.shardLabel}作为钥匙」。`, `A line is carved on the gate: "Offer ${P.shardsNeeded} ${P2.shardLabel} as the key."`),
          t(`（当前碎片 ${P.shards} / ${P.shardsNeeded}，去找野外的符文石答题吧）`, `(You hold ${P.shards} / ${P.shardsNeeded} shards — go answer the rune stones in the field)`),
        ],
      });
    }
  }

  _checkDoorlink(it) {
    const P = cp(this.ch.id);
    if (it.prop.unlockOnShards && P.shards >= P.shardsNeeded) {
      P.gateOpen = true;
      updateHud();
      sfx.openGate();
      it.locked = false;
      it.mesh.userData.setOpen(true);
      it.box.enabled = false;
      this._shake(260, 0.22);
      this._burst3D(it.x / PX, 0.9, it.y / PX, 0x3ddad7, 18);
      this.vfx?.spawnGroundImpact(it.x / PX, 0.1, it.y / PX, 0x52f0e8, 2.0);
      this.floatText(it.x, it.y + 160, t('封印瓦解了！', 'The seal breaks!'), '#3ddad7');
    } else {
      this.dialogue.say({
        name: localizeDoorLabel(it.prop, this.ch) || t('封印之门', 'Sealed Gate'),
        lines: localizeLockLines(it.prop, this.ch) || it.prop.lockLines,
      });
    }
  }

  breakBossShield() {
    const P = cp(this.ch.id);
    P.bossShielded = false;
    updateHud();
    if (!this.boss || this.boss.dead) return;
    sfx.shieldBreak();
    if (this.boss.mesh.userData.shield) this.boss.mesh.userData.shield.visible = false;
    this._shake(320, 0.28);
    this._burst3D(this.boss.x / PX, 0.65, this.boss.y / PX, 0x6da8ff, 22);
    this.vfx?.spawnShieldShatter(this.boss.x / PX, 0.35, this.boss.y / PX);
    this.floatText(this.boss.x, this.boss.y - 60, t('护盾破碎了！', 'Shield shattered!'), '#ff9db3');
  }

  onBossDefeated() {
    this.settling = true;
    this.player.setVelocity(0, 0);
    this.scene.pause();
    const P = cp(this.ch.id);
    P.bossDefeated = true;
    P.done = true;
    updateHud();
    const next = getChapter(this.ch.id + 1);
    const hasNext = !!next && next.id > this.ch.id;
    const victoryTimer = setTimeout(() => showVictory(this.ch, {
      hasNext,
      onNext: () => this.scene.start(
        hasNext ? next.fieldKey : CHAPTERS[0].fieldKey,
        { spawn: hasNext ? 'fromPrev' : 'start' },
      ),
    }), 1100);
    this.events.once('shutdown', () => { clearTimeout(victoryTimer); hideVictory(); });
  }

  usePortal(p) {
    if (transitionRunning() || this.settling || this.transitioning || this.player.dying) return;
    if (!meetsRequires(p.requires)) {
      if (this._now < (p._lockCd || 0)) return;
      p._lockCd = this._now + 1500;
      sfx.hitEnemy();
      this.floatText(this.player.x, this.player.y - 160, localizeLockHint(p) || t('被魔法封印着……', 'Sealed by magic…'), '#9fb8ff');
      return;
    }
    this.transitioning = true;
    this.player.setVelocity(0, 0);
    const gen = this._sceneGen;
    const clearFlag = () => { if (this._sceneGen === gen) this.transitioning = false; };
    if (wipeTransition(() => this.scene.start(p.to, { spawn: p.spawn }), {
      onFinish: clearFlag,
      onCancel: clearFlag,
    })) {
      this._wipeId = currentTransitionId();
    } else {
      this.transitioning = false;
    }
  }

  // ---------- Collision ----------
  _isBlocked(nx, ny, half) {
    const def = this.def;
    const maxW = def.w * PX, maxH = def.h * PX;
    if (nx - half < 0 || nx + half > maxW || ny - half < 0 || ny + half > maxH) return true;
    const minTx = Math.max(0, Math.floor((nx - half) / PX));
    const maxTx = Math.min(def.w - 1, Math.floor((nx + half) / PX));
    const minTy = Math.max(0, Math.floor((ny - half) / PX));
    const maxTy = Math.min(def.h - 1, Math.floor((ny + half) / PX));
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (def.colliding.includes(def.grid[ty]?.[tx])) return true;
      }
    }
    for (const b of this._solidBoxes) {
      if (b.enabled === false) continue;
      if (Math.abs(nx - b.x) < half + b.hw && Math.abs(ny - b.y) < half + b.hh) return true;
    }
    return false;
  }

  _moveEntity(ent, dx, dy, half) {
    if (dx !== 0 && !this._isBlocked(ent.x + dx, ent.y, half)) ent.x += dx;
    if (dy !== 0 && !this._isBlocked(ent.x, ent.y + dy, half)) ent.y += dy;
  }

  // ---------- Main Frame Step ----------
  _step(dt, ts) {
    this._now = ts;
    const k = this.engine.keys;
    const p = this.player;

    // 1. Player movement & Blender IK hero gait
    if (!this.quiz?.isOpen && !this.dialogue?.isOpen && !this.worldmap?.isOpen) {
      this._applyPlayerInput({
        left: { isDown: !!k.ArrowLeft }, right: { isDown: !!k.ArrowRight },
        up: { isDown: !!k.ArrowUp }, down: { isDown: !!k.ArrowDown },
        a: { isDown: !!k.KeyA }, d: { isDown: !!k.KeyD },
        w: { isDown: !!k.KeyW }, s: { isDown: !!k.KeyS },
      });
    } else {
      p.setVelocity(0, 0);
    }

    const oldX = p.x, oldY = p.y;
    this._moveEntity(p, p.vx * dt, p.vy * dt, PLAYER_HALF);
    const travelUnits = dist2D(oldX, oldY, p.x, p.y) / PX;
    p.hero.group.position.set(p.x / PX, 0, p.y / PX);

    // Smoothly turn hero toward facing direction
    const curY = p.hero.group.rotation.y;
    let diff = ((p.facingAngle - curY + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    p.hero.group.rotation.y = curY + diff * (1 - Math.exp(-22 * dt));

    const swingRem = Math.max(0, (p.swingUntil - ts) / 1000);
    animateHeroRig(p.hero.rig, travelUnits, dt, swingRem);
    if (travelUnits > 0.014 && ts >= this._nextDustAt) {
      this._nextDustAt = ts + 190;
      const backX = -Math.sin(p.facingAngle) * 0.26;
      const backZ = -Math.cos(p.facingAngle) * 0.26;
      this.vfx?.spawnDust(p.x / PX + backX, 0.02, p.y / PX + backZ, 0.56);
    }
    if (p.slash.visible && ts >= p.swingUntil) p.slash.visible = false;
    else if (p.slash.visible) {
      const prog = 1 - swingRem / 0.26;
      p.slash.rotation.z = -0.85 + prog * 1.9;
      p.slash.material.opacity = prog < 0.45 ? 0.98 : Math.max(0, 0.98 * (1 - (prog - 0.45) / 0.55));
      p.slash.scale.setScalar(0.92 + prog * 0.34);
    }

    // Invulnerability blink feedback
    const blinking = ts < p.invulUntil && p.invulUntil < 1e11;
    p.hero.model.visible = !blinking || Math.floor(ts / 75) % 2 === 0;

    // 2. Check portals
    for (const portal of this.def.portals || []) {
      const r = portal.rect;
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        this.usePortal(portal);
        break;
      }
    }

    // 3. Update enemies & bosses
    this._stepEnemies(dt, ts);

    // 4. Heart pickups
    for (let i = this._hearts.length - 1; i >= 0; i--) {
      const h = this._hearts[i];
      h.phase += dt * 4.2;
      h.mesh.position.y = Math.sin(h.phase) * 0.12;
      h.mesh.rotation.y += dt * 2.1;
      if (dist2D(p.x, p.y, h.x, h.y) < 110) {
        if (G.hearts >= G.maxHearts) {
          if (ts >= h.fullCd) {
            h.fullCd = ts + 1200;
            this.floatText(h.x, h.y - 90, t('生命已满', 'Hearts full'), '#9fb8ff');
          }
        } else {
          healHearts(2);
          sfx.heal();
          this._burst3D(h.x / PX, 0.35, h.y / PX, 0xff5a8a, 10);
          this.vfx?.spawnHitSparks(h.x / PX, 0.35, h.y / PX, 0xff8ab0, 1.15);
          this.threeScene.remove(h.mesh);
          this._hearts.splice(i, 1);
        }
      }
    }

    // 5. Ambient diorama animations (floating runes, spinning portals, flickering torches, water glint)
    for (const it of this.interactables) {
      if (it.kind === 'rune' && it.alive) {
        const c = it.mesh.userData.crystal;
        c.rotation.y += dt * 1.4;
        c.position.y = 0.96 + Math.sin(ts * 0.003 + it.x) * 0.08;
        const a = it.mesh.userData.aura;
        a.rotation.z += dt * 0.95;
        const sc = 0.96 + Math.sin(ts * 0.004 + it.y) * 0.09;
        a.scale.setScalar(sc);
        const sp = it.mesh.userData.sparkle;
        if (sp) {
          sp.rotation.z -= dt * 0.6;
          sp.position.y = 1.02 + Math.sin(ts * 0.003 + it.x) * 0.08;
          sp.material.opacity = 0.42 + 0.25 * Math.sin(ts * 0.006 + it.x);
        }
      }
    }
    for (const pm of this._portals3d) {
      pm.userData.swirl.rotation.z += dt * 1.6;
      if (pm.userData.core) pm.userData.core.rotation.z -= dt * 2.1;
      if (pm.userData.halo) pm.userData.halo.rotation.z += dt * 0.9;
    }
    for (const tObj of this._torches) {
      const fl = tObj.mesh.userData.flame;
      const pulse = 1 + Math.sin(ts * 0.015 + tObj.phase) * 0.14;
      fl.scale.set(0.14 * pulse, 0.34 * pulse, 0.14 * pulse);
      if (tObj.mesh.userData.flameGlow) {
        tObj.mesh.userData.flameGlow.scale.setScalar(0.92 + Math.sin(ts * 0.017 + tObj.phase) * 0.14);
        tObj.mesh.userData.flameGlow.material.opacity = 0.62 + Math.sin(ts * 0.02 + tObj.phase) * 0.16;
      }
      if (tObj.mesh.userData.light) tObj.mesh.userData.light.intensity = 2.0 + Math.sin(ts * 0.018 + tObj.phase) * 0.35;
    }
    if (this._waterMesh) {
      this._waterMesh.position.y = -0.34 + Math.sin(ts * 0.0018) * 0.018;
      const wt = this._waterMesh.userData.waterTex;
      if (wt) { wt.offset.x = (ts * 0.00004) % 1; wt.offset.y = (ts * 0.000025) % 1; }
    }

    // 6. Tree canopy occlusion fade (hero stays clearly visible behind trees!)
    for (const tr of this._trees) {
      const behind = p.y < tr.y && p.y > tr.y - 290 && Math.abs(p.x - tr.x) < 165;
      const targetA = behind ? 0.36 : 1.0;
      tr.alpha += (targetA - tr.alpha) * Math.min(1, dt * 10);
      for (const m of tr.mesh.userData.canopyMats) m.opacity = tr.alpha;
    }

    // 7. 3D particle bursts & painterly VFX manager
    this.vfx?.step(dt);
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const pt = this._particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.threeScene.remove(pt.mesh); this._particles.splice(i, 1); continue; }
      pt.vy -= 5.8 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.size * (pt.life / pt.maxLife)));
    }

    // 8. Proximity interact hint
    this._updateInteractHint();

    // 9. Smooth camera follow & shadow-frustum tracking
    this._applyCamera(false, dt);
  }

  _stepEnemies(dt, ts) {
    const p = this.player;
    for (const e of [...this.enemies]) {
      if (e.dead) continue;
      const d = dist2D(e.x, e.y, p.x, p.y);
      const shielded = e.isBoss && cp(this.ch.id).bossShielded;

      if (ts < e.knockUntil) {
        // knocked back or pinned
      } else if (shielded) {
        if (ts > e.wanderUntil) {
          e.wanderUntil = ts + 1200 + Math.random() * 1000;
          const a = Math.random() * Math.PI * 2;
          e.setVelocity(Math.cos(a) * 60, Math.sin(a) * 60);
        }
      } else if (e.bossType === 'snake') {
        if (ts < e.teleUntil) {
          e.setVelocity(0, 0);
        } else if (ts < e.dartUntil) {
          e.setVelocity(Math.cos(e.dartAngle) * 1100, Math.sin(e.dartAngle) * 1100);
        } else if (!p.dying && d < e.chaseRange) {
          const spd = e.chaseSpeed + e.lost * 36;
          const a = angle2D(e.x, e.y, p.x, p.y) + Math.sin(ts / 240) * 0.45;
          e.setVelocity(Math.cos(a) * spd, Math.sin(a) * spd);
          if (d < 980 && ts > e.nextDartAt) {
            e.nextDartAt = ts + 3600;
            e.teleUntil = ts + 420;
            e.dartUntil = ts + 920;
            e.dartAngle = angle2D(e.x, e.y, p.x, p.y);
            this.vfx?.spawnGroundImpact(e.x / PX, 0.06, e.y / PX, 0x74d4ff, 1.6);
            this.vfx?.spawnBlueSweep(e.x / PX, 0.25, e.y / PX, e.dartAngle, 2.2);
            sfx.swing();
          }
        } else if (ts > e.wanderUntil) {
          e.wanderUntil = ts + 900 + Math.random() * 900;
          const a = Math.random() * Math.PI * 2;
          e.setVelocity(Math.cos(a) * e.wanderSpeed, Math.sin(a) * e.wanderSpeed);
        }
      } else {
        // Regular Slime & BossSlime
        if (!p.dying && d < e.chaseRange) {
          const a = angle2D(e.x, e.y, p.x, p.y);
          e.setVelocity(Math.cos(a) * e.chaseSpeed, Math.sin(a) * e.chaseSpeed);
          if (e.bossType === 'slime' && ts > e.nextSummonAt && this.enemies.filter((m) => !m.dead && !m.isBoss).length < 4) {
            e.nextSummonAt = ts + 7500;
            this._spawnSlime(e.x + (Math.random() - 0.5) * 240, e.y + 140, 'crimson');
          }
        } else if (ts > e.wanderUntil) {
          e.wanderUntil = ts + 1000 + Math.random() * 1400;
          const a = Math.random() * Math.PI * 2;
          e.setVelocity(Math.cos(a) * e.wanderSpeed, Math.sin(a) * e.wanderSpeed);
        }
      }

      const half = e.isBoss ? 56 : 36;
      this._moveEntity(e, e.vx * dt, e.vy * dt, half);
      e.mesh.position.set(e.x / PX, 0, e.y / PX);
      if (Math.hypot(e.vx, e.vy) > 10) e.mesh.rotation.y = Math.atan2(e.vx, e.vy);

      // Slime bouncy squash-and-stretch
      if (e.mesh.userData.body) {
        e.hopPhase += dt * (Math.hypot(e.vx, e.vy) > 30 ? 7.5 : 3.2);
        const bounce = Math.abs(Math.sin(e.hopPhase));
        e.mesh.userData.body.position.y = bounce * 0.14;
        e.mesh.userData.body.scale.set(1 + (1 - bounce) * 0.1, 0.92 + bounce * 0.14, 1 + (1 - bounce) * 0.1);
      }
      if (e.mesh.userData.shield?.visible) {
        e.mesh.userData.shield.rotation.y += dt * 1.4;
      }

      // BossSnake trail update & segment contact
      if (e.bossType === 'snake') {
        recordTrail(e.trail, { x: e.x, y: e.y + SNAKE_TRAIL_HEAD_OFFSET_Y }, SNAKE_SEG_GAP * 8);
        e.segs.forEach((seg, idx) => {
          const pt = pointAlongTrail(e.trail, (idx + 1) * SNAKE_SEG_GAP);
          if (pt) {
            seg.x = pt.x; seg.y = pt.y;
            seg.mesh.position.set(pt.x / PX, 0, pt.y / PX);
          }
          if (!p.dying && dist2D(seg.x, seg.y, p.x, p.y) < 160) p.takeDamage(1, seg.x, seg.y);
        });
      }

      // Direct contact damage
      const hitDist = e.isBoss ? 120 : 88;
      if (!p.dying && dist2D(e.x, e.y, p.x, p.y) < hitDist) {
        p.takeDamage(1, e.x, e.y);
      }
    }
  }

  _updateInteractHint() {
    if (this.quiz?.isOpen || this.dialogue?.isOpen || this.worldmap?.isOpen) return;
    const p = this.player;
    if (this.npc && dist2D(p.x, p.y, this.npc.x, this.npc.y) < 280) {
      this.hud.hint(t(`按 E 与${L(this.ch).npcName}对话`, `Press E to talk to ${L(this.ch).npcName}`));
      return;
    }
    for (const it of this.interactables) {
      if (it.kind === 'rune' && it.alive && dist2D(p.x, p.y, it.x, it.y) < INTERACT_RUNE_RADIUS) {
        this.hud.hint(it.bossRune
          ? t('按 E 破解 BOSS 符文护盾', 'Press E to break the Boss Rune Shield')
          : it.healRune
            ? t('按 E 解读祝福符文（回血）', 'Press E to read Blessing Rune (Heal)')
            : t(`按 E 解读符文石（获得${this.ch.shardLabel}）`, `Press E to read Rune Stone (${L(this.ch).shardLabel})`));
        return;
      }
      if (it.kind === 'doorlink' && it.locked && dist2D(p.x, p.y, it.x, it.y) < INTERACT_GATE_RADIUS) {
        this.hud.hint(t(`按 E 检查${localizeDoorLabel(it.prop, this.ch) || '封印之门'}`, `Press E to inspect ${localizeDoorLabel(it.prop, this.ch) || 'Sealed Gate'}`));
        return;
      }
    }
    if (this.gate && !cp(this.ch.id).gateOpen && dist2D(p.x, p.y, this.gate.x, this.gate.y + 140) < INTERACT_GATE_RADIUS) {
      this.hud.hint(t('按 E 检查封印石门', 'Press E to inspect the Sealed Gate'));
      return;
    }
    this.hud.hint(null);
  }

  _applyCamera(snap, dt = 0.016) {
    const p = this.player;
    const tx = Math.max(6.5, Math.min(this.def.w - 6.5, p.x / PX));
    const tz = Math.max(5.0, Math.min(this.def.h - 5.8, p.y / PX));
    if (snap) this._camTarget.set(tx, 0, tz);
    else {
      const k = 1 - Math.exp(-9 * dt);
      this._camTarget.x += (tx - this._camTarget.x) * k;
      this._camTarget.z += (tz - this._camTarget.z) * k;
    }
    let sx = 0, sz = 0;
    if (this._now < this._shakeUntil) {
      sx = (Math.random() - 0.5) * this._shakeAmt;
      sz = (Math.random() - 0.5) * this._shakeAmt;
    }
    // 48° downward pitch, zero yaw — straight horizontal/vertical roads like Link's Awakening Switch!
    const dist = 18;
    const pitch = (48 * Math.PI) / 180;
    const cx = this._camTarget.x + sx;
    const cz = this._camTarget.z + sz;
    this.engine.camera.position.set(cx, dist * Math.sin(pitch), cz + dist * Math.cos(pitch));
    this.engine.camera.lookAt(cx, 0, cz);

    // Move shadow-casting directional sun along with camera so shadows stay sharp everywhere
    this.sun.position.set(cx + 10, 18, cz + 8);
    this.sun.target.position.set(cx, 0, cz);
    this.sun.target.updateMatrixWorld();
  }

  _shake(ms, amt) {
    this._shakeUntil = Math.max(this._shakeUntil, this._now + ms);
    this._shakeAmt = Math.max(this._shakeAmt, amt);
  }

  _burst3D(x, y, z, color, count = 10) {
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = new THREE.MeshBasicMaterial({ color });
    this._disposables.push(geo, mat);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      this.threeScene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.4;
      const maxLife = 0.42 + Math.random() * 0.25;
      this._particles.push({
        mesh, vx: Math.cos(a) * spd, vy: 2.2 + Math.random() * 2.2, vz: Math.sin(a) * spd,
        life: maxLife, maxLife, size: 0.9 + Math.random() * 0.5,
      });
    }
  }

  floatText(x, y, text, color = '#ffffff') {
    const ui = document.getElementById('ui');
    if (!ui) return;
    const v = new THREE.Vector3(x / PX, 1.35, y / PX).project(this.engine.camera);
    const leftPct = Math.max(12, Math.min(88, (v.x * 0.5 + 0.5) * 100));
    const topPct = Math.max(14, Math.min(82, (-v.y * 0.5 + 0.5) * 100));
    const el = document.createElement('div');
    el.className = 'float-3d';
    el.textContent = text;
    el.style.cssText = `left:${leftPct}%;top:${topPct}%;color:${color};`;
    ui.appendChild(el);
    this._floatEls.push(el);
    setTimeout(() => {
      el.remove();
      const idx = this._floatEls.indexOf(el);
      if (idx >= 0) this._floatEls.splice(idx, 1);
    }, 1150);
  }
}
