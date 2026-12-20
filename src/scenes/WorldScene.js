// ============================================================
// WorldScene：世界场景基类
// 负责：瓦片地图构建、道具生成、玩家/史莱姆、攻击判定、
//       交互系统（符文石/NPC/石门）、传送门、HUD 与 UI
// ============================================================
import Phaser from 'phaser';
import { eachGroupMember, groupMembers } from '../core/groupIter.js';
import { G, updateHud, healHearts, addShards, markRuneSolved, cp, meetsRequires } from '../core/state.js';
import { openSecretChest } from '../core/treasures.js';
import { unlockBounty } from '../core/bounties.js';
import {
  ACTION_BUFFER_MS,
  createActionBuffer,
  createHitstopClock,
  loadScreenShakeEnabled,
  pollStandardGamepad,
} from '../core/gameFeel.js';
import {
  isWithinShieldArc,
  stepPushCrate,
  loadDioramaFxEnabled,
  evaluateSpikeTrap,
  findNearestLiftableBarrel,
  computeThrownArc,
  BARREL_THROW_DURATION_MS,
  BARREL_SPLASH_RADIUS,
  BARREL_THROW_DMG,
} from '../core/dungeonPuzzles.js';
import {
  createDojoState,
  loadDojoState,
  saveDojoState,
  recordDojoAction,
  dojoStepToast,
  buildDojoSignLines,
} from '../core/trainingDojo.js';
import { Player } from '../entities/Player.js';
import { Slime } from '../entities/Slime.js';
import { BossSlime } from '../entities/BossSlime.js';
import { BossSnake } from '../entities/BossSnake.js';
import { BossCaster } from '../entities/BossCaster.js';
import { BossTitan } from '../entities/BossTitan.js';
import { BossMirror } from '../entities/BossMirror.js';
import { HUD } from '../ui/HUD.js';
import { DialogueBox } from '../ui/DialogueBox.js';
import { QuizOverlay } from '../ui/QuizOverlay.js';
import { WorldMap } from '../ui/WorldMap.js';
import { PauseMenu } from '../ui/PauseMenu.js';
import { Spellbook } from '../ui/Spellbook.js';
import { AreaBanner } from '../ui/AreaBanner.js';
import { Minimap } from '../ui/Minimap.js';
import { RuneCompass } from '../ui/RuneCompass.js';
import { BossBar } from '../ui/BossBar.js';
import { isConfirmOpen } from '../ui/confirmModal.js';
import { isTaConsoleOpen } from '../ui/TaConsole.js';
import { pickQuestion } from '../data/quizData.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import {
  wipeTransition, transitionRunning, transitionPhase, currentTransitionId, cancelTransition,
  projectWorldToScreenPct,
} from '../ui/wipe.js';
import { T } from '../data/maps.js';
import { TOWN_NPC_SPECS, TOWN_DIALOGUES, COTTAGE_INSPECTABLES, stepTownNpc } from '../data/cottageInteriors.js';
import { makeGroundTexture, makeIndoorForegroundTexture } from '../textures/ground.js';
import { renderCliffOverlay } from '../textures/nliCliffs.js';
import { NLI_GROUND_PROFILES } from '../textures/nliGroundProfiles.js';
import { t, L, getLang, localizeDoorLabel, localizeLockLines, localizeLockHint } from '../core/i18n.js';
import { initNliDisplay, fixedFxDepth, addVillageCastle, createDoorlinkImage, registerDoorOcclusion, framePoint, torchFlamePoint } from '../display/nliDisplay.js';
import {
  decorateDioramaDungeon, attachRuneAura, attachPortalVortex, attachTorchHalo,
  spawnGroundImpact, spawnHitSparks, spawnSmokePoof, spawnRunDust, spawnBreakableFlipbook, spawnPickupFlipbook,
} from '../display/softVfx.js';
import {
  attachSunbeams, spawnOutdoorLife, attachFloorLightPool, attachToySway,
  attachDioramaShadow, attachPlantedGrounding, attachLivingWater, WorldPromptBubble,
} from '../display/dioramaVfx.js';
import { DioramaLighting } from '../display/dioramaLighting.js';
import { hardcoreModifiers } from '../core/combat.js';
import {
  attachCameraPostFx, syncModalCameraBlur, pulseCameraImpact,
  initAdventureCamera, updateAdventureCamera, focusCameraMoment, addCameraTrauma,
  attachWaterCausticsShader, attachRuneGpuGlow, syncVisibleRuneGlows,
  attachChestGpuShine, retireObjectGpuFx, createDioramaPointLightRig,
} from '../display/phaser4Fx.js';
import {
  initReactiveFoliage, updateReactiveFoliage, reactFoliageToAttack, spawnPaintedLeafBurst,
} from '../display/worldReactivity.js';

// ---------- 交互判定半径（玩法冻结：数值即原字面量，勿改） ----------
/** 符文石可交互/提示半径（px，世界坐标距离） */
const INTERACT_RUNE_RADIUS = 260;
/** 封印石门可交互/提示半径（px；判定锚点为 gate.y + 140） */
const INTERACT_GATE_RADIUS = 340;

/**
 * 章节道具描述对象（src/data/chapters.js 的 buildField/buildLair `props` 数组元素）。
 * 由 WorldScene.spawnProp 消费；交互类道具会进一步转化为 Interactable 供 tryInteract 使用。
 *
 * @typedef {Object} PropDef
 * @property {string} type 道具种类：'tree'|'house'|'npc'|'rune'|'gate'|'torch'|'bush'|'crystal'|'shroom'|'door'|'doorlink'
 * @property {number} x 世界坐标 x（px）
 * @property {number} y 世界坐标 y（px，多数贴图以此为锚/基准深度）
 * @property {string} [id] 仅 type='npc'：'tablet'（引导石碑）|'elder'（长老）等
 * @property {string} [qid] 仅 type='rune'：题目槽位 id（pickQuestion / G.answered 用）
 * @property {boolean} [bossRune] 仅 type='rune'：答对后触发 breakBossShield（可选，缺省 false）
 * @property {boolean} [healRune] 仅 type='rune'：祝福符文，答对回 1 心不产碎片（可选，缺省 false）
 * @property {string[]} [requires] 仅 type='doorlink'：解锁前置（meetsRequires 判定，缺省视为已锁）
 * @property {string} [label] 仅 type='doorlink'：提示/对话中的门名称（缺省 '封印之门'）
 * @property {string[]} [lockLines] 仅 type='doorlink'： locked 时被检查的对话行（缺省内置文案）
 */

/**
 * spawnProp 生成的可交互对象（存入 this.interactables，由 tryInteract / updateInteractHint 消费）。
 *
 * @typedef {Object} Interactable
 * @property {'rune'|'doorlink'} kind 交互种类
 * @property {number} x 交互判定锚点 x
 * @property {number} y 交互判定锚点 y
 * @property {boolean} alive 是否仍可交互（符文已领悟 / 门已解锁后置 false 或改 locked）
 * @property {string} [qid] kind='rune'：题目槽位 id
 * @property {boolean} [bossRune] kind='rune'
 * @property {boolean} [healRune] kind='rune'
 * @property {boolean} [locked] kind='doorlink'：是否仍处封印状态
 * @property {PropDef} [prop] kind='doorlink'：原始道具描述（label/lockLines 回读用）
 * @property {Phaser.GameObjects.Image} [sprite] 主贴图（答对后 setTint 置灰用）
 * @property {Phaser.GameObjects.Rectangle} [body] kind='doorlink' 且 locked 时的阻挡碰撞体
 */

export class WorldScene extends Phaser.Scene {
  constructor(key) { super(key); }

  create() {
    // 场景重启（死亡重生/传送回来）会复用实例，必须重置瞬态标记与代次
    this._sceneGen = (this._sceneGen || 0) + 1;
    this._wipeId = 0;
    this.transitioning = false;
    this.settling = false;
    this.actionBuffer = createActionBuffer(ACTION_BUFFER_MS);
    this._hitstopClock = createHitstopClock();
    this._hitstopRealTimer = null;
    this._hitstopActive = false;
    this._gpMask = 0;

    const def = this.mapDef;
    this.def = def;
    initNliDisplay(this);
    const P = cp(this.ch.id); // 本章进度
    G.current = this.ch.id;   // 跟踪玩家所在章节（HUD / 碎片计数用）

    // ---------- Ground (NLI terrain canvas) + 2.5D foreground occlusion + dynamic lighting ----------
    const groundKey = makeGroundTexture(this, def);
    this.add.image(0, 0, groundKey).setOrigin(0, 0).setDepth(-10);
    decorateDioramaDungeon(this, def);
    const indoorFgKey = makeIndoorForegroundTexture(this, def);
    this.indoorWallFg = indoorFgKey
      ? this.add.image(0, 0, indoorFgKey).setOrigin(0, 0).setDepth(def.h * 128 + 2)
      : null;
    this.dioramaLighting = new DioramaLighting(this, def);
    this.pointLightRig = createDioramaPointLightRig(this, {
      depth: def.h * 128 + 14,
      intensityScale: def.ambient ? 1.0 : 0.58,
    });
    this.treeProps = [];
    this.mentorScholar = null;
    this.townNpcs = [];
    this._activeTownNpc = null;

    this.physics.world.setBounds(0, 0, def.w * 128, def.h * 128);
    this.solids = this.physics.add.staticGroup();
    this.torches = [];

    // 碰撞瓦片 → 不可见静态矩形（替代 Tilemap 碰撞层）
    this.tileBodies = [];
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (!def.colliding.includes(def.grid[y][x])) continue;
        const r = this.add.rectangle(x * 128 + 64, y * 128 + 64, 128, 128).setVisible(false);
        this.physics.add.existing(r, true);
        this.tileBodies.push(r);
      }
    }

    this.decorateWater(def);
    this.waterCaustics = attachWaterCausticsShader(this, def);

    // ---------- 玩家 ----------
    const spawn = this.spawnPointOverride || def.spawns[this.spawnKey] || Object.values(def.spawns)[0];
    this.player = new Player(this, spawn.x, spawn.y);
    if (this.spawnFacing) this.player.facing = this.spawnFacing;
    this.physics.add.collider(this.player, this.tileBodies);
    this.physics.add.collider(this.player, this.solids);

    // ---------- 道具 ----------
    this.interactables = [];
    this.breakables = [];
    this.crystalSwitches = [];
    this.pushCrates = [];
    this.pressurePlates = [];
    this.spikeTraps = [];
    this.thrownBarrels = [];
    this.trainingDummy = null;
    this.npc = null;
    this.gate = null;
    this.dojoState = (this.ch?.id === 1 && !def.ambient) ? loadDojoState() : null;
    this._pendingDojoFx = null;
    def.props.forEach((p) => this.spawnProp(p));
    this.reactiveTufts = initReactiveFoliage(this, def);

    // ---------- 史莱姆 ----------
    this.slimeGroup = this.physics.add.group();
    (def.slimes || []).forEach((s) => this.slimeGroup.add(new Slime(this, s.x, s.y, s.variant)));
    this.physics.add.collider(this.slimeGroup, this.tileBodies);
    this.physics.add.collider(this.slimeGroup, this.solids);
    this.physics.add.collider(this.slimeGroup, this.slimeGroup);
    this.physics.add.overlap(this.player, this.slimeGroup, (pl, s) => {
      if (!s.dead) pl.takeDamage(1, s.x, s.y);
    });
    if (def.boss) {
      const BossMap = {
        snake: BossSnake,
        caster: BossCaster,
        titan: BossTitan,
        mirror: BossMirror,
        slime: BossSlime,
      };
      const BossCtor = BossMap[def.boss.type] || BossSlime;
      this.boss = new BossCtor(this, def.boss.x, def.boss.y);
      this.slimeGroup.add(this.boss);
      this.physics.add.collider(this.player, this.boss);
    }

    // ---------- 敌方投射物（Goblin 石子 / BossCaster 弹幕） ----------
    this.enemyProjectiles = [];

    // ---------- 崖面 overlay（Task 4，仅 native profile；其余场景不挂载） ----------
    // 必须在所有实体创建完成后挂载（见上方 create 流程）。depth = def.h*128+1 高于一切
    // 实体（实体 depth ≤ y < def.h*128），低于 fixedFxDepth 的反馈/粒子层 —— 整层压顶
    // 即正确遮挡语义：水格不可行走 ⇒ 崖前实体必在崖北侧，由压顶层遮挡；玩法/碰撞零改动。
    this.cliffOverlay = null;
    if (NLI_GROUND_PROFILES[def.key]?.native) {
      const { key: cliffKey } = renderCliffOverlay(this, def);
      this.cliffOverlay = this.add.image(0, 0, cliffKey).setOrigin(0, 0).setDepth(def.h * 128 + 1);
    }

    // ---------- 攻击判定 ----------
    // Player.tryAttack 计算攻击矩形后调用 applyAttack（见下）

    // ---------- 相机 ----------
    const cam = this.cameras.main;
    cam.setBounds(0, 0, def.w * 128, def.h * 128);
    cam.setZoom(0.7); // 相机 0.7x（视野 2743×1829，元素缩小至 70%；世界逻辑尺寸不变）
    cam.startFollow(this.player, true, 0.12, 0.12);
    if (def.ambient) cam.setBackgroundColor(def.ambient);
    this.phaser4CameraFx = attachCameraPostFx(this, def, Phaser);
    initAdventureCamera(this);
    syncVisibleRuneGlows(this);

    // ---------- UI ----------
    this.hud = new HUD();
    this.hud.show();
    this.dialogue = new DialogueBox(this);
    this.quiz = new QuizOverlay(this);
    this.worldmap = new WorldMap(this);
    this.pauseMenu = new PauseMenu(this);
    this.spellbook = new Spellbook(this);
    this.areaBanner = new AreaBanner(this);
    this.minimap = new Minimap(this);
    this.compass = new RuneCompass(this);
    this.bossBar = new BossBar(this);
    this.worldPrompt = new WorldPromptBubble(this);

    // Link's Awakening tilt-shift lens mood + low-HP pulse (cleaned up on shutdown)
    this._lensEl = document.getElementById('diorama-lens');
    this._syncLens = () => {
      if (!this._lensEl) return;
      this._lensEl.classList.toggle('mood-outdoor', !def.ambient);
      this._lensEl.classList.toggle('mood-indoor', !!def.ambient);
      this._lensEl.classList.toggle('low-hp', G.hearts <= 1);
    };
    this._syncLens();
    this.applyDioramaFxPref(loadDioramaFxEnabled());
    document.addEventListener('pyquest:hud', this._syncLens);
    this.events.on('pause', () => {
      this.actionBuffer?.clear();
      this.worldPrompt?.hide();
      syncModalCameraBlur(this, !!(this.pauseMenu?.isOpen || this.spellbook?.isOpen || this.worldmap?.isOpen));
    });
    this.events.on('resume', () => {
      syncModalCameraBlur(this, false);
      if (!this.dialogue?.isOpen && this._activeTownNpc) {
        const prev = this._activeTownNpc;
        this._activeTownNpc = null;
        if (prev.sprite?.active && this.anims?.exists(prev.idleAnim)) prev.sprite.play(prev.idleAnim, true);
      }
    });
    this.hud.bindActions({
      onToggleAudio: () => {
        const muted = sfx.toggleMute();
        this.hud.hint(muted ? t('🔇 已静音（按 M 恢复）', '🔇 Muted (press M to restore)') : t('🔊 声音已开启', '🔊 Sound on'));
        this.time.delayedCall(1400, () => this.hud.hint(null));
      },
      onOpenBook: () => this.spellbook.toggle(),
      onOpenMap: () => this.worldmap.toggle(),
      onOpenPause: () => this.pauseMenu.toggle(),
    });
    // 场景关闭时移除 DOM 监听，防止场景重启后监听器泄漏；若本场景发起的转场仍在关闭阶段则取消
    this.events.once('shutdown', () => {
      if (this._hitstopRealTimer) {
        clearTimeout(this._hitstopRealTimer);
        this._hitstopRealTimer = null;
      }
      if (this._hitstopActive) {
        this._hitstopActive = false;
        this._hitstopClock?.reset();
        this.physics?.world?.resume?.();
      }
      this.actionBuffer?.clear();
      if (this._wipeId && transitionPhase() === 'closing') cancelTransition(this._wipeId);
      this._wipeId = 0;
      this.hud && this.hud.destroy();
      this.dialogue && this.dialogue.destroy();
      this.quiz && this.quiz.destroy();
      this.worldmap && this.worldmap.destroy();
      this.pauseMenu && this.pauseMenu.destroy();
      this.spellbook && this.spellbook.destroy();
      this.areaBanner && this.areaBanner.destroy();
      this.minimap && this.minimap.destroy();
      this.compass && this.compass.destroy();
      this.bossBar && this.bossBar.destroy();
      this.worldPrompt && this.worldPrompt.destroy();
      this.dioramaLighting && this.dioramaLighting.destroy();
      this.dioramaLighting = null;
      this.pointLightRig && this.pointLightRig.destroy();
      this.pointLightRig = null;
      this.phaser4CameraFx = null;
      this.waterCaustics = [];
      this.reactiveTufts = [];
      this.treeProps = [];
      this.mentorScholar = null;
      this.townNpcs = [];
      this._activeTownNpc = null;
      this.pushCrates = [];
      this.pressurePlates = [];
      this.spikeTraps = [];
      for (const tb of (this.thrownBarrels || [])) {
        if (tb.sprite?.active) tb.sprite.destroy();
        if (tb.shadow?.active) tb.shadow.destroy();
      }
      this.thrownBarrels = [];
      if (this._syncLens) {
        document.removeEventListener('pyquest:hud', this._syncLens);
        this._syncLens = null;
      }
      if (this._lensEl) {
        this._lensEl.classList.remove('mood-outdoor', 'mood-indoor', 'low-hp');
      }
      this._clearProjectiles();
    });

    // ---------- 传送门 ----------
    (def.portals || []).forEach((p) => {
      const zone = this.add.zone(p.rect.x + p.rect.w / 2, p.rect.y + p.rect.h / 2, p.rect.w, p.rect.h);
      this.physics.add.existing(zone, true);
      this.physics.add.overlap(this.player, zone, () => this.usePortal(p));
    });

    // ---------- 输入 ----------
    this.keys = this.input.keyboard.addKeys({
      up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
      w: 'W', a: 'A', s: 'S', d: 'D', e: 'E', f: 'F', j: 'J', m: 'M', l: 'L', c: 'C',
    });
    const modalBlocked = () => (
      this.quiz?.isOpen || this.dialogue?.isOpen || this.worldmap?.isOpen ||
      this.pauseMenu?.isOpen || this.spellbook?.isOpen || isConfirmOpen() || isTaConsoleOpen()
    );
    const nowPerf = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const bufferOrRun = (action, runFn) => {
      if (modalBlocked() || this.settling || transitionRunning()) return;
      if (!this._hitstopActive && runFn()) return;
      this.actionBuffer?.press(action, nowPerf());
    };
    this.input.keyboard.on('keydown-E', () => this.tryInteract());
    this.input.keyboard.on('keydown-F', () => bufferOrRun('lift', () => this.tryLiftOrThrow()));
    this.input.keyboard.on('keydown-J', () => bufferOrRun('attack', () => this.player.tryAttack()));
    this.input.keyboard.on('keydown-SPACE', () => bufferOrRun('attack', () => this.player.tryAttack()));
    this.input.keyboard.on('keydown-SHIFT', () => bufferOrRun('dash', () => this.player.tryDash()));
    this.input.keyboard.on('keydown-K', () => bufferOrRun('dash', () => this.player.tryDash()));
    this.input.keyboard.on('keydown-Q', () => bufferOrRun('skill', () => this.player.trySkill()));
    this.input.keyboard.on('keydown-M', () => {
      if (modalBlocked()) return;
      const muted = sfx.toggleMute();
      this.hud.hint(muted ? t('🔇 已静音（按 M 恢复）', '🔇 Muted (press M to restore)') : t('🔊 声音已开启', '🔊 Sound on'));
      this.time.delayedCall(1400, () => this.hud.hint(null));
    });

    updateHud();
    this.startAmbient();
    this.onSceneCreated && this.onSceneCreated();
  }

  /** 水面瓦片列表（环境粒子用）。岸沫画在地面画布上，不再叠 foam 精灵。 */
  decorateWater(def) {
    const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;
    const waterTiles = [];
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (isWater(def.grid[y][x])) waterTiles.push({ x, y });
      }
    }
    this.waterTiles = waterTiles;
  }

  /** 环境氛围粒子：村庄花粉/水波光/云影，地牢火把飞灰 */
  startAmbient() {
    const def = this.def;
    this.time.addEvent({ delay: 640, loop: true, callback: () => this.spawnAmbient() });

    if (!def.ambient) {
      attachSunbeams(this, def);
      attachLivingWater(this, def);
      // Village/Forest: soft multiplicative cloud & canopy dapple shadows drifting over turf & actors
      const cloudKey = this.textures?.exists('fx_cloud_dapple') ? 'fx_cloud_dapple' : 'cloud1';
      for (let i = 0; i < 3; i++) {
        const c = this.add.image(
          Phaser.Math.Between(400, def.w * 128 - 400),
          Phaser.Math.Between(400, def.h * 128 - 400),
          cloudKey,
        )
          .setTint(0x3f5e3d)
          .setBlendMode(Phaser.BlendModes.MULTIPLY)
          .setAlpha(0.10)
          .setDepth(fixedFxDepth(this, 1380))
          .setDisplaySize(1240, 620);
        this.tweens.add({
          targets: c,
          x: c.x + Phaser.Math.Between(-1000, 1000),
          y: c.y + Phaser.Math.Between(-560, 560),
          duration: Phaser.Math.Between(26000, 42000),
          yoyo: true, repeat: -1, ease: 'sine.inout',
        });
      }
    }
  }

  spawnAmbient() {
    const def = this.def;
    const view = this.cameras.main.worldView;
    const layout = this.ch?.theme?.layout || 'crossroad';
    const sparkKey = this.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle';
    const fireKey = this.textures?.exists('vfx_fire_burst') ? 'vfx_fire_burst' : 'particle';
    if (def.ambient) {
      // Biome-specific indoor atmosphere: painted Forge embers / Sanctum starlight / Dungeon torch sparks
      if (layout === 'forge') {
        const p = this.add.image(
          view.x + Phaser.Math.Between(60, view.width - 60),
          view.y + view.height - Phaser.Math.Between(20, 180),
          fireKey,
        ).setTint(Math.random() < 0.5 ? 0xff7b36 : 0xffd257).setAlpha(0.86).setDisplaySize(28, 28).setDepth(fixedFxDepth(this, 1200));
        this.tweens.add({ targets: p, y: p.y - 260, x: p.x + Phaser.Math.Between(-50, 50), angle: 90, alpha: 0, duration: 1350, onComplete: () => p.destroy() });
        return;
      }
      if (layout === 'sanctum' && Math.random() < 0.55) {
        const p = this.add.image(
          view.x + Phaser.Math.Between(80, view.width - 80),
          view.y + Phaser.Math.Between(80, view.height - 80),
          sparkKey,
        ).setTint(Math.random() < 0.5 ? 0x8fa8ff : 0x70f0ff).setAlpha(0.74).setDisplaySize(32, 32).setDepth(fixedFxDepth(this, 1200));
        this.tweens.add({ targets: p, y: p.y - 120, x: p.x + Phaser.Math.Between(-40, 40), angle: 65, alpha: 0, duration: 1900, onComplete: () => p.destroy() });
        return;
      }
      if (!this.torches.length) return;
      const tr = Phaser.Utils.Array.GetRandom(this.torches);
      const p = this.add.image(tr.flameX + Phaser.Math.Between(-16, 16), tr.flameY, fireKey)
        .setTint(0xffc052).setAlpha(0.82).setDisplaySize(24, 24).setDepth(fixedFxDepth(this, 1200));
      this.tweens.add({ targets: p, y: p.y - 128, x: p.x + Phaser.Math.Between(-32, 32), angle: 70, alpha: 0, duration: 950, onComplete: () => p.destroy() });
      return;
    }
    // Outdoor: painted water glints + butterflies / blossom petals / sunlit motes
    if (this.waterTiles?.length && Math.random() < 0.35) {
      const w = Phaser.Utils.Array.GetRandom(this.waterTiles);
      const p = this.add.image(w.x * 128 + Phaser.Math.Between(22, 106), w.y * 128 + Phaser.Math.Between(22, 106), sparkKey)
        .setTint(0xeafcff).setAlpha(0.88).setDisplaySize(28, 28).setDepth(-5);
      this.tweens.add({ targets: p, y: p.y - 14, angle: 40, alpha: 0, scaleX: p.scaleX * 0.4, scaleY: p.scaleY * 0.4, duration: 640, onComplete: () => p.destroy() });
      return;
    }
    if (Math.random() < 0.72) {
      spawnOutdoorLife(this, view, layout);
      return;
    }
    const outdoorTint = layout === 'observatory'
      ? (Math.random() < 0.5 ? 0x9ceeff : 0xd6b8ff)
      : layout === 'sanctum' ? 0xffe699 : 0xfff0a8;
    const p = this.add.image(view.x + Phaser.Math.Between(80, view.width - 80), view.y + Phaser.Math.Between(80, view.height - 80), sparkKey)
      .setTint(outdoorTint).setAlpha(0.76).setDisplaySize(28, 28).setDepth(fixedFxDepth(this, 1200));
    this.tweens.add({ targets: p, x: p.x + 56, y: p.y - 84, angle: 55, alpha: 0, duration: 2400, onComplete: () => p.destroy() });
  }

  // ---------- 道具生成 ----------
  spawnProp(p) {
    switch (p.type) {
      case 'tree': {
        // Biome-matched high-res Soft-Fantasy diorama trees (fallback to frozen TS tree1..4)
        const chId = this.ch?.id || 1;
        const hasPalm = this.textures?.exists('sf_palm_tree');
        const sfTrees = ([9, 11].includes(chId) && hasPalm)
          ? ['sf_palm_tree', 'sf_tree_canopy']
          : [4, 7].includes(chId)
            ? ['sf_tree_snow', 'sf_tree_canopy']
            : [3, 6].includes(chId)
              ? ['sf_tree_autumn', 'sf_tree_large']
              : ['sf_tree_canopy', 'sf_tree_large'];
        const useSf = this.textures?.exists(sfTrees[0]);
        const isBorder = p.x < 192 || p.x > this.def.w * 128 - 192 || p.y < 192 || p.y > this.def.h * 128 - 192;
        if (useSf) {
          const tex = sfTrees[Math.abs(Math.round(p.x / 128) * 7 + Math.round(p.y / 128) * 13) % sfTrees.length];
          const isLarge = tex === 'sf_tree_large';
          const w = isLarge ? 276 : 256;
          const h = isLarge ? 286 : 256;
          const t = this.add.image(p.x, p.y + h * 0.30, tex).setOrigin(0.5, 0.92).setDisplaySize(w, h);
          this.solids.add(t);
          t.body.setSize(104, 60).setOffset((w - 104) / 2, h - 72);
          t.setDepth(p.y + 4);
          attachDioramaShadow(this, p.x, p.y + h * 0.24, w * 0.72, 74, { depth: p.y - 1.5, indoor: !!this.def?.ambient });
          if (!isBorder) {
            attachPlantedGrounding(this, p.x, p.y + h * 0.26, 62, { depth: p.y + 4.4, def: this.def, size: 42 });
            this.nliOccluders?.push({ image: t, footY: p.y + h * 0.22, faded: false });
            this.treeProps?.push({ sprite: t, x: p.x, y: p.y + h * 0.16, tex, rustleCd: 0 });
          }
        } else {
          const variants = [
            ['tree1', 256, 256], ['tree2', 256, 256], ['tree3', 256, 192], ['tree4', 256, 192],
          ];
          const [tex, w, h] = variants[Phaser.Math.Between(0, 3)];
          const t = this.add.image(p.x, p.y + h * 0.32, tex, 0).setOrigin(0.5, 0.92).setDisplaySize(w, h);
          this.solids.add(t);
          t.body.setSize(104, 60).setOffset((w - 104) / 2, h - 72);
          t.setDepth(p.y + 4);
          attachDioramaShadow(this, p.x, p.y + h * 0.24, w * 0.68, 70, { depth: p.y - 1.5, indoor: !!this.def?.ambient });
        }
        break;
      }
      case 'house': {
        // Monastery (192×320, ×2 → 384×640 display)
        const h = this.add.image(p.x, p.y + 100, 'castle').setOrigin(0.5, 1).setScale(2);
        this.solids.add(h);
        h.body.setSize(160, 180).setOffset(16, 140); // 纹素坐标（底部主体，×scale 生效）
        h.setDepth(p.y);
        addVillageCastle(this, p, h);
        break;
      }
      case 'npc': {
        if (p.id === 'tablet') {
          // Guidance tablet -> indoor travertine Scholar Lectern (zero ferns!) or outdoor Royal Banner Spire
          const isIndoor = !!this.def?.ambient;
          const useLectern = isIndoor && this.textures?.exists('sf_scholar_lectern');
          const useBanner = !isIndoor && this.textures?.exists('sf_banner_tower');
          const e = useLectern
            ? this.add.image(p.x, p.y + 22, 'sf_scholar_lectern').setOrigin(0.5, 0.92).setDisplaySize(138, 180)
            : useBanner
              ? this.add.image(p.x, p.y + 24, 'sf_banner_tower').setOrigin(0.5, 0.94).setDisplaySize(148, 228)
              : this.add.image(p.x, p.y + 24, 'tower').setOrigin(0.5, 0.94).setScale(2);
          e.setDepth(p.y);
          attachDioramaShadow(this, p.x, p.y + 22, 136, 56, { depth: p.y - 1, indoor: isIndoor });
          attachPlantedGrounding(this, p.x, p.y + 20, 62, { depth: p.y + 0.4, def: this.def, size: 42 });
          const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
          const aura = this.add.image(p.x, p.y - 102, glowKey)
            .setTint(0x3ddad7).setAlpha(0.20).setDisplaySize(260, 260).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.5);
          this.tweens.add({ targets: aura, alpha: 0.32, scaleX: aura.scaleX * 1.14, scaleY: aura.scaleY * 1.14, duration: 1000, yoyo: true, repeat: -1, ease: 'sine.inout' });
          const wispKey = this.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle';
          const wispA = this.add.image(p.x - 86, p.y - 154, wispKey)
            .setTint(0xffe066).setAlpha(0.84).setDisplaySize(48, 48).setDepth(p.y + 4);
          const wispB = this.add.image(p.x + 86, p.y - 120, wispKey)
            .setTint(0x7af2ff).setAlpha(0.80).setDisplaySize(44, 44).setDepth(p.y + 4);
          this.tweens.add({ targets: wispA, x: p.x + 86, y: p.y - 105, angle: 120, duration: 2400, yoyo: true, repeat: -1, ease: 'sine.inout' });
          this.tweens.add({ targets: wispB, x: p.x - 86, y: p.y - 170, angle: -120, duration: 2600, yoyo: true, repeat: -1, ease: 'sine.inout' });
          // Companion animated 4-frame Astral Scholar beside the field tablet (Village monk_idle stays 100% untouched!)
          if (this.textures?.exists('sf_npc_elder_4f') && this.anims?.exists('sf_elder_idle')) {
            const sch = this.add.sprite(p.x + 108, p.y + 38, 'sf_npc_elder_4f')
              .setOrigin(0.5, 136 / 192).setScale(1.82).setDepth(p.y + 8);
            sch.play('sf_elder_idle');
            attachDioramaShadow(this, p.x + 108, p.y + 42, 110, 50, { depth: p.y + 6.5, indoor: isIndoor });
            this.mentorScholar = sch;
          }
          this.npc = { x: p.x, y: p.y, id: p.id, sprite: e };
          this.pointLightRig?.addLight({ id: 'npc:tablet', x: p.x, y: p.y - 72, preset: 'shrine' });
        } else {
          // Elder: NLI NPC Elder (preserve monk_idle texture key contract; add gentle breathing & diorama shadow)
          const e = this.add.sprite(p.x, p.y + 72, 'monk_idle').setOrigin(0.5, 136 / 192).setScale(2);
          e.play('ts_monk_idle');
          e.setDepth(p.y);
          attachToySway(this, e, { amp: 0.018, dur: 2200 });
          attachDioramaShadow(this, p.x, p.y + 76, 120, 56, { depth: p.y - 1, indoor: !!this.def?.ambient });
          this.npc = { x: p.x, y: p.y, id: p.id, sprite: e };
        }
        break;
      }
      case 'rune': {
        // Prominent Link's Awakening Rune Shrine: enlarged outdoor mossy monolith / indoor travertine pedestal
        const isIndoor = !!this.def?.ambient;
        const runeKey = isIndoor
          ? (this.textures?.exists('sf_rune_indoor') ? 'sf_rune_indoor' : 'tower')
          : (this.textures?.exists('sf_rune_outdoor') ? 'sf_rune_outdoor' : 'tower');
        const runeW = isIndoor ? (p.bossRune ? 192 : 176) : (p.bossRune ? 198 : 184);
        const runeH = isIndoor ? (p.bossRune ? 248 : 228) : (p.bossRune ? 264 : 246);
        const s = runeKey === 'tower'
          ? this.add.image(p.x, p.y + 16, 'tower').setOrigin(0.5, 0.94)
          : this.add.image(p.x, p.y + 22, runeKey).setOrigin(0.5, 0.92).setDisplaySize(runeW, runeH);
        s.setDepth(p.y);
        attachDioramaShadow(this, p.x, p.y + 18, isIndoor ? 158 : 172, isIndoor ? 66 : 72, { depth: p.y - 1, indoor: isIndoor });
        attachPlantedGrounding(this, p.x, p.y + 18, 72, { depth: p.y + 0.3, def: this.def, size: 46 });
        const it = {
          kind: 'rune', x: p.x, y: p.y, qid: p.qid,
          bossRune: !!p.bossRune, healRune: !!p.healRune, sprite: s, alive: true,
        };
        if (G.answered.has(p.qid)) {
          it.alive = false;
          s.setTint(0x928ca0); // 已破解：柔和石色
        } else {
          // 软绘魔法光环、地面光池与浮空星芒（答对后随符文破解清除）
          it.auraHandles = attachRuneAura(this, p.x, p.y, {
            bossRune: !!p.bossRune, healRune: !!p.healRune, depth: p.y,
          });
          it.gpuFx = attachRuneGpuGlow(this, s, {
            bossRune: !!p.bossRune, healRune: !!p.healRune,
          });
          this.pointLightRig?.addLight({
            id: `rune:${p.qid}`,
            x: p.x,
            y: p.y - 54,
            preset: p.bossRune ? 'rune_boss' : p.healRune ? 'rune_heal' : 'rune_gold',
          });
          this.tweens.add({
            targets: s, scaleX: s.scaleX * 1.015, scaleY: s.scaleY * 0.985,
            duration: 1600, yoyo: true, repeat: -1, ease: 'sine.inout',
          });
        }
        this.interactables.push(it);
        break;
      }
      case 'gate': {
        const isOpen = !!cp(this.ch.id).gateOpen;
        const useSfGate = this.textures?.exists('sf_stone_gate');
        if (useSfGate) {
          const gx = p.x;
          const gy = p.y + 8;
          const gateSize = 384;
          attachDioramaShadow(this, p.x, p.y + 184, 368, 76, { depth: p.y - 1.5, indoor: !!this.def?.ambient });
          if (this.textures?.exists('sf_gate_recess')) {
            this.add.image(gx, gy, 'sf_gate_recess').setDisplaySize(gateSize, gateSize).setDepth(p.y + 14);
          }
          const g = this.add.image(gx, gy, 'sf_stone_gate').setDisplaySize(gateSize, gateSize);
          g.setDepth(p.y + 16);
          let barrierSprite = null;
          const hasMatchedDoor = this.textures?.exists('sf_gate_door');
          const doorLeafKey = hasMatchedDoor
            ? 'sf_gate_door'
            : (this.textures?.exists('sf_door_boss')
              ? 'sf_door_boss'
              : (this.textures?.exists('sf_door_closed') ? 'sf_door_closed' : null));
          if (!isOpen && doorLeafKey) {
            barrierSprite = hasMatchedDoor
              ? this.add.image(gx, gy, doorLeafKey).setDisplaySize(gateSize, gateSize).setDepth(p.y + 15)
              : this.add.image(p.x, p.y + 52, doorLeafKey).setDisplaySize(180, 220).setDepth(p.y + 15);
          }
          if (isOpen) {
            attachPortalVortex(this, p.x, p.y + 154, p.y + 14.3);
          }
          this.gate = { x: p.x, y: p.y, sprite: g, barrierSprite, useSfGate: true };
          if (!isOpen) {
            this.solids.add(g);
            g.body.setSize(360, 320).setOffset(12, 32);
          }
        } else {
          const g = this.add.image(p.x, p.y, isOpen ? 'gate_open' : 'gate_closed').setDisplaySize(384, 384);
          g.setDepth(p.y + 16);
          this.gate = { x: p.x, y: p.y, sprite: g, barrierSprite: null, useSfGate: false };
          if (!isOpen) {
            this.solids.add(g);
            g.body.setSize(360, 340).setOffset(12, 20);
          }
        }
        if (isOpen) {
          this.pointLightRig?.addLight({ id: 'gate:open', x: p.x, y: p.y + 36, preset: 'shrine' });
        }
        break;
      }
      case 'torch': {
        const useSfTorch = this.textures?.exists('sf_wall_torch');
        const t = useSfTorch
          ? this.add.image(p.x, p.y + 72, 'sf_wall_torch').setOrigin(0.5, 0.88).setDisplaySize(86, 196)
          : this.add.image(p.x, p.y + 80, 'torch_0').setOrigin(0.5, 0.9).setDisplaySize(112, 224);
        t.setDepth(p.y - 6);
        const flame = useSfTorch ? { x: p.x, y: p.y - 78 } : torchFlamePoint(this, t);
        this.torches.push({ x: p.x, y: p.y, flameX: flame.x, flameY: flame.y });
        if (!useSfTorch) {
          const fire = this.add.sprite(p.x, p.y - 60, 'fire').setDisplaySize(144, 144).setDepth(p.y - 5);
          fire.play('ts_fire');
        }
        attachTorchHalo(this, flame.x, flame.y, p.y - 5.5);
        this.pointLightRig?.addLight({ x: flame.x, y: flame.y, preset: 'torch' });
        attachFloorLightPool(this, p.x, p.y + 44, { tint: 0xffc66e, size: 300, alpha: 0.28 });
        const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const glow = this.add.image(flame.x, flame.y, glowKey)
          .setDisplaySize(220, 220).setAlpha(0.22).setTint(0xffb84d).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 7);
        this.tweens.add({ targets: glow, alpha: 0.34, scaleX: glow.scaleX * 1.14, scaleY: glow.scaleY * 1.14, duration: 520, yoyo: true, repeat: -1 });
        break;
      }
      case 'bush': {
        const useSfBush = this.textures?.exists('sf_moss_bush');
        const tex = useSfBush ? 'sf_moss_bush' : `bush${Phaser.Math.Between(1, 4)}`;
        const bush = useSfBush
          ? this.add.image(p.x, p.y + 54, tex).setOrigin(0.5, 0.90).setDisplaySize(108, 80).setDepth(p.y - 0.5)
          : this.add.image(p.x, p.y + 64, tex, 0).setOrigin(0.5, 0.92).setDisplaySize(128, 128).setDepth(p.y - 0.5);
        attachDioramaShadow(this, p.x, p.y + 52, 98, 42, { depth: p.y - 1.2, indoor: !!this.def?.ambient });
        attachToySway(this, bush, { amp: 0.032, dur: 2200 });
        this.breakables.push({ kind: 'bush', sprite: bush, x: p.x, y: p.y + 24, broken: false });
        break;
      }
      case 'crystal': {
        const useSfCrystal = this.textures?.exists('sf_crystal_cluster');
        if (useSfCrystal) {
          const k = this.def?.key || '';
          const crysTint = (k === 'C5F' || k === 'C5L') ? 0xffb48a
            : (k === 'Cave' || k === 'C6F' || k === 'C6L') ? 0x92ffe6
              : (k === 'C8F' || k === 'C8L') ? 0xa6bcff
                : k === 'C11L' ? 0xffe7a0 : 0xffffff;
          const c = this.add.image(p.x, p.y + 14, 'sf_crystal_cluster').setOrigin(0.5, 0.90).setDisplaySize(156, 134);
          if (crysTint !== 0xffffff) c.setTint(crysTint);
          c.setDepth(p.y);
          this.solids.add(c);
          c.body.setSize(112, 62).setOffset((156 - 112) / 2, 134 - 72);
          attachDioramaShadow(this, p.x, p.y + 14, 144, 56, { depth: p.y - 1, indoor: !!this.def?.ambient });
          const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
          const glow = this.add.image(p.x, p.y - 36, glowKey)
            .setDisplaySize(196, 176).setAlpha(0.22).setTint(crysTint === 0xffffff ? 0x57d9d0 : crysTint)
            .setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.6);
          this.tweens.add({ targets: glow, alpha: 0.34, scaleX: glow.scaleX * 1.12, scaleY: glow.scaleY * 1.12, duration: 1100, yoyo: true, repeat: -1, ease: 'sine.inout' });
          this.pointLightRig?.addLight({
            x: p.x,
            y: p.y - 30,
            preset: (k === 'C5F' || k === 'C5L') ? 'crystal_warm' : 'crystal_blue',
            color: crysTint === 0xffffff ? undefined : crysTint,
          });
        } else {
          const c = this.add.image(p.x, p.y, 'crystal').setOrigin(0.5, 0.95).setDisplaySize(176, 198);
          c.setDepth(p.y);
          this.solids.add(c);
          c.body.setSize(120, 68).setOffset(28, 116);
          const foot = framePoint(c, 20, 37);
          this.add.image(foot.x, foot.y + 4, 'ts_shadow').setDisplaySize(160, 80).setAlpha(0.45).setDepth(p.y - 1);
          const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
          const glow = this.add.image(p.x, p.y - 68, glowKey)
            .setDisplaySize(210, 210).setAlpha(0.20).setTint(0x57d9d0).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.6);
          this.tweens.add({ targets: glow, alpha: 0.32, scaleX: glow.scaleX * 1.12, scaleY: glow.scaleY * 1.12, duration: 1100, yoyo: true, repeat: -1, ease: 'sine.inout' });
        }
        break;
      }
      case 'shroom': {
        const isIndoor = !!this.def?.ambient;
        const k = this.def?.key || '';
        const hasGlowShroom = this.textures?.exists('sf_forest_glow_shrooms');
        if (hasGlowShroom && (['Cave', 'C6F', 'C6L', 'Forest', 'SciField'].includes(k))) {
          const s = this.add.image(p.x, p.y + 8, 'sf_forest_glow_shrooms')
            .setOrigin(0.5, 0.90).setDisplaySize(96, 96).setDepth(p.y - 0.4);
          attachDioramaShadow(this, p.x, p.y + 10, 84, 34, { depth: p.y - 0.8, indoor: isIndoor });
          attachToySway(this, s, { amp: 0.036, dur: 1950 });
          if (isIndoor) attachFloorLightPool(this, p.x, p.y + 4, { tint: 0x74f5e8, size: 170, alpha: 0.22 });
          this.pointLightRig?.addLight({ x: p.x, y: p.y - 12, preset: 'mushroom_glow' });
        } else if (isIndoor && this.textures?.exists('sf_crystal_cluster')) {
          const s = this.add.image(p.x, p.y + 8, 'sf_crystal_cluster')
            .setOrigin(0.5, 0.90).setDisplaySize(78, 66).setTint(0x8af7e4).setDepth(p.y - 0.4);
          this.tweens.add({ targets: s, alpha: 0.78, duration: 1300, yoyo: true, repeat: -1, ease: 'sine.inout' });
          attachToySway(this, s, { amp: 0.036, dur: 1900 });
          this.pointLightRig?.addLight({ x: p.x, y: p.y - 12, preset: 'mushroom_glow' });
        } else {
          const flowerKeys = ['sf_flower_pink', 'sf_flower_yellow', 'sf_flower_white'].filter((k2) => this.textures?.exists(k2));
          const key = flowerKeys.length
            ? flowerKeys[Math.abs(Math.round(p.x / 64) * 5 + Math.round(p.y / 64) * 11) % flowerKeys.length]
            : 'shroom';
          const sz = key === 'shroom' ? 112 : 78;
          const s = this.add.image(p.x, p.y, key).setOrigin(0.5, 0.9).setDisplaySize(sz, sz).setDepth(p.y - 0.4);
          attachToySway(this, s, { amp: 0.04, dur: 1900 });
        }
        break;
      }
      case 'door': {
        const isIndoor = !!this.def?.ambient;
        if (isIndoor && this.textures?.exists('sf_stairs_down')) {
          const d = this.add.image(p.x, p.y - 18, 'sf_stairs_down').setOrigin(0.5, 0.5).setDisplaySize(168, 168);
          d.setDepth(-6.5);
          attachPortalVortex(this, p.x, p.y - 10, -6);
        } else if (this.textures?.exists('portal_blue_gold')) {
          const d = this.add.image(p.x, p.y + 38, 'portal_blue_gold').setOrigin(0.5, 0.92).setDisplaySize(268, 268);
          d.setDepth(p.y - 1);
          attachDioramaShadow(this, p.x, p.y + 36, 212, 58, { depth: p.y - 1.5, indoor: isIndoor });
          this.nliOccluders?.push({ image: d, footY: d.y, faded: false });
          attachPortalVortex(this, p.x, p.y - 8, p.y - 1);
        } else {
          const d = this.add.image(p.x, p.y + 48, 'portal_door').setOrigin(0.5, 1).setDisplaySize(300, 300);
          d.setDepth(p.y - 1);
          registerDoorOcclusion(this, d);
          attachPortalVortex(this, p.x, p.y, p.y - 1);
        }
        this.pointLightRig?.addLight({ x: p.x, y: p.y - 10, preset: 'portal' });
        break;
      }
      case 'doorlink': {
        // 带封印状态的传送门：巢穴入口使用 100% 透视匹配的正面石门+铁栅双门板，解锁后向上收起并点亮传送漩涡
        const locked = !meetsRequires(p.requires);
        const d = createDoorlinkImage(this, p);
        const gateLayout = d.getData?.('frontalGateLayout') || null;
        const it = { kind: 'doorlink', x: p.x, y: p.y, locked, prop: p, sprite: d, sealSprite: null, alive: true };
        if (locked) {
          if (gateLayout && this.textures?.exists('sf_gate_door')) {
            it.sealSprite = this.add.image(gateLayout.x, gateLayout.y, 'sf_gate_door')
              .setOrigin(0.5, 0.92)
              .setDisplaySize(gateLayout.size, gateLayout.size)
              .setDepth(gateLayout.baseDepth + 1);
          } else {
            d.setTint(0xb8b2c8);
            const sealKey = p.unlockOnShards
              ? (this.textures?.exists('sf_door_boss') ? 'sf_door_boss' : null)
              : (this.textures?.exists('sf_door_locked') ? 'sf_door_locked' : null);
            if (sealKey && !(this.def.key === 'Village' && p.x === 4288 && p.y === 1344)) {
              it.sealSprite = this.add.image(p.x, p.y - 72, sealKey)
                .setOrigin(0.5, 0.5).setDisplaySize(116, 146).setDepth(p.y + 5);
            }
          }
          const body = this.add.rectangle(p.x, p.y - 80, 220, 160).setVisible(false);
          this.physics.add.existing(body, true);
          this.tileBodies.push(body);
          it.body = body;
        } else {
          if (gateLayout) {
            attachPortalVortex(this, gateLayout.x, gateLayout.y - Math.round(gateLayout.size * 0.24) + 82, gateLayout.baseDepth + 0.4);
          } else {
            attachPortalVortex(this, p.x, p.y, p.y - 1);
          }
          this.pointLightRig?.addLight({ id: `doorlink:${p.x}:${p.y}`, x: p.x, y: p.y - 12, preset: 'portal' });
        }
        this.interactables.push(it);
        break;
      }
      case 'lantern': {
        const key = this.textures?.exists('sf_prop_lantern') ? 'sf_prop_lantern' : 'torch_0';
        const l = this.add.image(p.x, p.y + 40, key).setOrigin(0.5, 0.92).setDisplaySize(116, 132);
        l.setDepth(p.y);
        attachDioramaShadow(this, p.x, p.y + 40, 96, 42, { depth: p.y - 1, indoor: !!this.def?.ambient });
        this.dioramaLighting?.registerLantern(p.x, p.y, 0xffe299);
        this.pointLightRig?.addLight({ x: p.x, y: p.y - 36, preset: 'lantern' });
        if (this.def?.ambient) attachFloorLightPool(this, p.x, p.y + 26, { tint: 0xffe299, size: 240, alpha: 0.24 });
        const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const glow = this.add.image(p.x, p.y - 44, glowKey)
          .setDisplaySize(210, 210).setAlpha(0.24).setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.5);
        this.tweens.add({ targets: glow, alpha: 0.36, scaleX: glow.scaleX * 1.14, scaleY: glow.scaleY * 1.14, duration: 860, yoyo: true, repeat: -1, ease: 'sine.inout' });
        break;
      }
      case 'banner_red': {
        if (!this.textures?.exists('sf_prop_banner_red')) break;
        this.add.image(p.x, p.y + 20, 'sf_prop_banner_red').setOrigin(0.5, 0.85).setDisplaySize(116, 128).setDepth(p.y - 4);
        break;
      }
      case 'barrel': {
        if (!this.textures?.exists('sf_prop_barrel')) break;
        const b = this.add.image(p.x, p.y + 22, 'sf_prop_barrel').setOrigin(0.5, 0.88).setDisplaySize(102, 108);
        b.setDepth(p.y);
        this.solids.add(b);
        b.body.setSize(68, 42).setOffset(17, 56);
        const shadows = attachDioramaShadow(this, p.x, p.y + 22, 96, 42, { depth: p.y - 1, indoor: !!this.def?.ambient });
        this.breakables.push({ kind: 'barrel', sprite: b, shadows, x: p.x, y: p.y, broken: false });
        break;
      }
      case 'pillar': {
        const key = this.textures?.exists('sf_prop_pillar') ? 'sf_prop_pillar' : 'crystal';
        const col = this.add.image(p.x, p.y + 28, key).setOrigin(0.5, 0.92).setDisplaySize(134, 154);
        col.setDepth(p.y);
        this.solids.add(col);
        col.body.setSize(82, 54).setOffset(26, 88);
        attachDioramaShadow(this, p.x, p.y + 28, 126, 54, { depth: p.y - 1, indoor: !!this.def?.ambient });
        break;
      }
      case 'crystal_switch': {
        const key = this.textures?.exists('sf_prop_crystal_switch') ? 'sf_prop_crystal_switch' : 'crystal';
        const sw = this.add.image(p.x, p.y + 18, key).setOrigin(0.5, 0.9).setDisplaySize(108, 108);
        sw.setDepth(p.y - 0.2);
        attachDioramaShadow(this, p.x, p.y + 18, 98, 42, { depth: p.y - 1, indoor: !!this.def?.ambient });
        this.tweens.add({ targets: sw, alpha: 0.78, duration: 1100, yoyo: true, repeat: -1, ease: 'sine.inout' });
        const lightId = `cswitch:${this.crystalSwitches.length}`;
        this.pointLightRig?.addLight({ id: lightId, x: p.x, y: p.y - 20, preset: 'crystal_blue' });
        this.crystalSwitches.push({ sprite: sw, x: p.x, y: p.y, cdUntil: 0, activatedAt: 0, lightId });
        break;
      }
      case 'chest': {
        const opened = !!G.chestsOpened?.has(p.id);
        const useSf = this.textures?.exists('sf_chest_closed') && this.textures?.exists('sf_chest_open');
        const key = useSf
          ? (opened ? 'sf_chest_open' : 'sf_chest_closed')
          : (opened ? 'chest_open' : 'chest_closed');
        const c = this.add.image(p.x, p.y + 18, key).setOrigin(0.5, 0.9).setDisplaySize(132, 118);
        c.setDepth(p.y);
        this.solids.add(c);
        c.body.setSize(96, 56).setOffset(18, 54);
        attachDioramaShadow(this, p.x, p.y + 22, 138, 62, { depth: p.y - 1, indoor: !!this.def?.ambient });
        let glow = null;
        let swayTween = null;
        let gpuFx = null;
        const baseScaleX = c.scaleX;
        const baseScaleY = c.scaleY;
        if (!opened) {
          const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
          glow = this.add.image(p.x, p.y - 36, glowKey)
            .setDisplaySize(190, 190).setAlpha(0.28).setTint(0xffd257).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.4);
          this.tweens.add({ targets: glow, alpha: 0.46, scaleX: glow.scaleX * 1.18, scaleY: glow.scaleY * 1.18, duration: 920, yoyo: true, repeat: -1, ease: 'sine.inout' });
          swayTween = attachToySway(this, c, { amp: 0.036, dur: 1750 });
          gpuFx = attachChestGpuShine(this, c);
          this.pointLightRig?.addLight({ id: `chest:${p.id}`, x: p.x, y: p.y - 22, preset: 'shrine', radius: 175 });
        }
        this.interactables.push({ kind: 'chest', id: p.id, x: p.x, y: p.y, alive: !opened, sprite: c, glow, swayTween, gpuFx, baseScaleX, baseScaleY });
        break;
      }
      case 'training_sign': {
        const key = this.textures?.exists('sf_sign_wood') ? 'sf_sign_wood' : 'training_sign';
        const sign = this.add.image(p.x, p.y + 18, key).setOrigin(0.5, 0.92).setDisplaySize(120, 136);
        sign.setDepth(p.y);
        this.solids.add(sign);
        sign.body.setSize(68, 40).setOffset(26, 88);
        attachDioramaShadow(this, p.x, p.y + 22, 118, 52, { depth: p.y - 1, indoor: !!this.def?.ambient });
        attachPlantedGrounding(this, p.x, p.y + 20, 44, { depth: p.y + 0.4, def: this.def, size: 36 });
        attachToySway(this, sign, { amp: 0.020, dur: 2400 });
        this.interactables.push({ kind: 'signpost', x: p.x, y: p.y, sprite: sign, alive: true });
        break;
      }
      case 'training_dummy': {
        const key = this.textures?.exists('sf_training_dummy') ? 'sf_training_dummy' : 'training_dummy';
        const d = this.add.image(p.x, p.y + 20, key).setOrigin(0.5, 0.92).setDisplaySize(142, 170);
        d.setDepth(p.y);
        this.solids.add(d);
        d.body.setSize(76, 46).setOffset(33, 116);
        attachDioramaShadow(this, p.x, p.y + 24, 136, 60, { depth: p.y - 1, indoor: !!this.def?.ambient });
        this.trainingDummy = {
          sprite: d,
          x: p.x,
          y: p.y,
          baseScaleX: d.scaleX,
          baseScaleY: d.scaleY,
          wobbleTween: null,
          hits: 0,
        };
        break;
      }
      case 'cottage': {
        const tex = p.variant === 'blue' ? 'sf_house_blue' : p.variant === 'orange' ? 'sf_house_orange' : 'sf_cottage';
        if (!this.textures?.exists(tex)) break;
        const w = 360, h = 330;
        const c = this.add.image(p.x, p.y + 36, tex).setOrigin(0.5, 0.92).setDisplaySize(w, h);
        c.setDepth(p.y + 20);
        this.solids.add(c);
        c.body.setSize(244, 128).setOffset((w - 244) / 2, h - 144);
        attachDioramaShadow(this, p.x, p.y + 26, 340, 108, { depth: p.y - 1.5, indoor: false });
        attachPlantedGrounding(this, p.x, p.y + 26, 152, { depth: p.y + 20.5, def: this.def, size: 54 });
        this.nliOccluders?.push({ image: c, footY: p.y + 20, faded: false });
        if (p.enterTo) {
          const doorX = p.x + (p.doorOffsetX ?? (p.variant === 'blue' ? -88 : p.variant === 'orange' ? 74 : 0));
          const doorY = p.y + 48;
          if (this.textures?.exists('sf_interior_doormat')) {
            this.add.image(doorX, doorY, 'sf_interior_doormat')
              .setOrigin(0.5, 0.5).setDisplaySize(82, 50).setDepth(p.y - 0.8);
          }
          this.pointLightRig?.addLight({ x: doorX, y: p.y + 18, preset: 'lantern', radius: 148, intensity: 0.14 });
          this.interactables.push({
            kind: 'cottage_door',
            x: doorX,
            y: doorY,
            to: p.enterTo,
            returnX: doorX,
            returnY: p.y + 108,
            labelZh: p.doorLabelZh || '村民小屋',
            labelEn: p.doorLabelEn || 'Village Cottage',
            alive: true,
          });
        }
        break;
      }
      case 'market_stall': {
        if (!this.textures?.exists('sf_market_stall')) break;
        const w = 276, h = 258;
        const m = this.add.image(p.x, p.y + 28, 'sf_market_stall').setOrigin(0.5, 0.92).setDisplaySize(w, h);
        m.setDepth(p.y + 12);
        this.solids.add(m);
        m.body.setSize(192, 92).setOffset((w - 192) / 2, h - 108);
        attachDioramaShadow(this, p.x, p.y + 22, 250, 84, { depth: p.y - 1.5, indoor: false });
        attachPlantedGrounding(this, p.x, p.y + 22, 118, { depth: p.y + 12.5, def: this.def, size: 46 });
        this.nliOccluders?.push({ image: m, footY: p.y + 12, faded: false });
        break;
      }
      case 'well': {
        if (!this.textures?.exists('sf_well')) break;
        const w = 164, h = 184;
        const well = this.add.image(p.x, p.y + 20, 'sf_well').setOrigin(0.5, 0.92).setDisplaySize(w, h);
        well.setDepth(p.y + 6);
        this.solids.add(well);
        well.body.setSize(108, 60).setOffset((w - 108) / 2, h - 74);
        attachDioramaShadow(this, p.x, p.y + 18, 156, 62, { depth: p.y - 1.5, indoor: false });
        attachPlantedGrounding(this, p.x, p.y + 18, 64, { depth: p.y + 6.5, def: this.def, size: 40 });
        break;
      }
      case 'bench': {
        if (!this.textures?.exists('sf_bench')) break;
        const w = 160, h = 132;
        const b = this.add.image(p.x, p.y + 16, 'sf_bench').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        b.setDepth(p.y + 2);
        this.solids.add(b);
        b.body.setSize(118, 46).setOffset((w - 118) / 2, h - 60);
        attachDioramaShadow(this, p.x, p.y + 16, 152, 54, { depth: p.y - 1.5, indoor: false });
        break;
      }
      case 'fence': {
        if (!this.textures?.exists('sf_fence')) break;
        const w = 186, h = 76;
        const f = this.add.image(p.x, p.y + 10, 'sf_fence').setOrigin(0.5, 0.88).setDisplaySize(w, h);
        f.setDepth(p.y);
        this.solids.add(f);
        f.body.setSize(160, 34).setOffset((w - 160) / 2, h - 42);
        attachDioramaShadow(this, p.x, p.y + 12, 174, 38, { depth: p.y - 1.5, indoor: false });
        break;
      }
      case 'flowers_crates': {
        if (!this.textures?.exists('sf_flowers_crates')) break;
        const w = 152, h = 132;
        const fc = this.add.image(p.x, p.y + 16, 'sf_flowers_crates').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        fc.setDepth(p.y + 2);
        this.solids.add(fc);
        fc.body.setSize(108, 52).setOffset((w - 108) / 2, h - 66);
        attachDioramaShadow(this, p.x, p.y + 16, 146, 56, { depth: p.y - 1.5, indoor: false });
        break;
      }
      case 'rock_cluster': {
        if (!this.textures?.exists('sf_stone_cluster')) break;
        const w = 148, h = 126;
        const r = this.add.image(p.x, p.y + 16, 'sf_stone_cluster').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        r.setDepth(p.y);
        this.solids.add(r);
        r.body.setSize(106, 54).setOffset((w - 106) / 2, h - 66);
        attachDioramaShadow(this, p.x, p.y + 16, 142, 58, { depth: p.y - 1.5, indoor: false });
        break;
      }
      case 'stump': {
        if (!this.textures?.exists('sf_stump')) break;
        const w = 128, h = 144;
        const st = this.add.image(p.x, p.y + 16, 'sf_stump').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        st.setDepth(p.y);
        this.solids.add(st);
        st.body.setSize(88, 50).setOffset((w - 88) / 2, h - 64);
        attachDioramaShadow(this, p.x, p.y + 16, 122, 54, { depth: p.y - 1.5, indoor: false });
        break;
      }
      case 'ruins': {
        if (!this.textures?.exists('sf_ruins')) break;
        const w = 216, h = 178;
        const ru = this.add.image(p.x, p.y + 20, 'sf_ruins').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        ru.setDepth(p.y + 4);
        this.solids.add(ru);
        ru.body.setSize(166, 70).setOffset((w - 166) / 2, h - 84);
        attachDioramaShadow(this, p.x, p.y + 20, 206, 72, { depth: p.y - 1.5, indoor: false });
        attachPlantedGrounding(this, p.x, p.y + 18, 92, { depth: p.y + 4.5, def: this.def, size: 46 });
        break;
      }
      case 'cliff_plateau': {
        if (!this.textures?.exists('sf_autotile_cliff')) break;
        const w = p.w || 310;
        const h = p.h || 256;
        const cl = this.add.image(p.x, p.y + 26, 'sf_autotile_cliff').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        cl.setDepth(p.y + 10);
        this.solids.add(cl);
        cl.body.setSize(Math.round(w * 0.84), Math.round(h * 0.68)).setOffset(Math.round(w * 0.08), Math.round(h * 0.24));
        attachDioramaShadow(this, p.x, p.y + 26, Math.round(w * 0.98), 86, { depth: p.y - 2, indoor: false });
        attachPlantedGrounding(this, p.x, p.y + 24, Math.round(w * 0.44), { depth: p.y + 10.6, def: this.def, size: 52 });
        if (p.stairs && this.textures?.exists('sf_cliff_stairs')) {
          this.add.image(p.x, p.y + 22, 'sf_cliff_stairs')
            .setOrigin(0.5, 0.90)
            .setDisplaySize(128, 122)
            .setDepth(p.y + 10.4);
        }
        break;
      }
      case 'wood_bridge': {
        if (!this.textures?.exists('sf_wood_bridge')) break;
        const w = p.w || 224;
        const h = p.h || 116;
        const br = this.add.image(p.x, p.y, 'sf_wood_bridge').setOrigin(0.5, 0.5).setDisplaySize(w, h);
        br.setDepth(-4.2);
        this.add.image(p.x + 4, p.y + 24, 'ts_shadow')
          .setDisplaySize(w * 0.94, 48).setTint(0x0b2c3d).setAlpha(0.32).setDepth(-4.6);
        break;
      }
      case 'forest_hollow_log': {
        if (!this.textures?.exists('sf_forest_hollow_log')) break;
        const w = 212, h = 178;
        const log = this.add.image(p.x, p.y + 20, 'sf_forest_hollow_log').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        log.setDepth(p.y);
        this.solids.add(log);
        log.body.setSize(156, 62).setOffset((w - 156) / 2, h - 76);
        attachDioramaShadow(this, p.x, p.y + 20, 198, 68, { depth: p.y - 1.2, indoor: !!this.def?.ambient });
        attachPlantedGrounding(this, p.x, p.y + 20, 88, { depth: p.y + 0.5, def: this.def, size: 46 });
        break;
      }
      case 'forest_shrine': {
        if (!this.textures?.exists('sf_forest_shrine')) break;
        const w = 166, h = 216;
        const sh = this.add.image(p.x, p.y + 24, 'sf_forest_shrine').setOrigin(0.5, 0.92).setDisplaySize(w, h);
        sh.setDepth(p.y + 4);
        this.solids.add(sh);
        sh.body.setSize(102, 56).setOffset((w - 102) / 2, h - 70);
        attachDioramaShadow(this, p.x, p.y + 22, 152, 60, { depth: p.y - 1.2, indoor: !!this.def?.ambient });
        attachPlantedGrounding(this, p.x, p.y + 22, 64, { depth: p.y + 4.4, def: this.def, size: 44 });
        this.nliOccluders?.push({ image: sh, footY: p.y + 20, faded: false });
        this.dioramaLighting?.registerLantern(p.x, p.y - 44, 0xffd27a);
        this.pointLightRig?.addLight({ x: p.x, y: p.y - 48, preset: 'shrine' });
        const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const aura = this.add.image(p.x, p.y - 54, glowKey)
          .setDisplaySize(190, 190).setAlpha(0.24).setTint(0xffcf6e).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y + 4.8);
        this.tweens.add({ targets: aura, alpha: 0.36, scaleX: aura.scaleX * 1.12, scaleY: aura.scaleY * 1.12, duration: 960, yoyo: true, repeat: -1, ease: 'sine.inout' });
        break;
      }
      case 'mountain_cave_arch': {
        if (!this.textures?.exists('sf_mountain_cave_arch')) break;
        const w = 248, h = 192;
        const arch = this.add.image(p.x, p.y + 22, 'sf_mountain_cave_arch').setOrigin(0.5, 0.92).setDisplaySize(w, h);
        arch.setDepth(p.y + 6);
        this.solids.add(arch);
        arch.body.setSize(188, 72).setOffset((w - 188) / 2, h - 84);
        attachDioramaShadow(this, p.x, p.y + 22, 232, 74, { depth: p.y - 1.2, indoor: !!this.def?.ambient });
        attachPlantedGrounding(this, p.x, p.y + 22, 98, { depth: p.y + 6.4, def: this.def, size: 46 });
        this.nliOccluders?.push({ image: arch, footY: p.y + 20, faded: false });
        this.pointLightRig?.addLight({ x: p.x - 42, y: p.y - 54, preset: 'lantern' });
        const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const glow = this.add.image(p.x - 42, p.y - 58, glowKey)
          .setDisplaySize(170, 170).setAlpha(0.22).setTint(0xffc96b).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y + 6.8);
        this.tweens.add({ targets: glow, alpha: 0.34, duration: 880, yoyo: true, repeat: -1, ease: 'sine.inout' });
        break;
      }
      case 'mountain_minecart': {
        if (!this.textures?.exists('sf_mountain_minecart')) break;
        const w = 178, h = 158;
        const cart = this.add.image(p.x, p.y + 18, 'sf_mountain_minecart').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        cart.setDepth(p.y);
        this.solids.add(cart);
        cart.body.setSize(124, 58).setOffset((w - 124) / 2, h - 70);
        attachDioramaShadow(this, p.x, p.y + 18, 166, 62, { depth: p.y - 1.2, indoor: !!this.def?.ambient });
        this.pointLightRig?.addLight({ x: p.x, y: p.y - 36, preset: 'crystal_blue' });
        const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const aura = this.add.image(p.x, p.y - 42, glowKey)
          .setDisplaySize(175, 160).setAlpha(0.22).setTint(0x7ae8ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y + 0.6);
        this.tweens.add({ targets: aura, alpha: 0.34, duration: 1120, yoyo: true, repeat: -1, ease: 'sine.inout' });
        break;
      }
      case 'beach_driftwood': {
        if (!this.textures?.exists('sf_beach_driftwood')) break;
        const w = 172, h = 134;
        const dw = this.add.image(p.x, p.y + 16, 'sf_beach_driftwood').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        dw.setDepth(p.y);
        this.solids.add(dw);
        dw.body.setSize(124, 52).setOffset((w - 124) / 2, h - 62);
        attachDioramaShadow(this, p.x, p.y + 16, 160, 56, { depth: p.y - 1.2, indoor: !!this.def?.ambient });
        break;
      }
      case 'interior_hearth': {
        if (!this.textures?.exists('sf_interior_hearth')) break;
        const w = 212, h = 226;
        const hrt = this.add.image(p.x, p.y + 32, 'sf_interior_hearth').setOrigin(0.5, 0.92).setDisplaySize(w, h);
        hrt.setDepth(p.y + 4);
        this.solids.add(hrt);
        hrt.body.setSize(160, 74).setOffset((w - 160) / 2, h - 86);
        attachDioramaShadow(this, p.x, p.y + 30, 206, 68, { depth: p.y - 1.2, indoor: true });
        this.torches.push({ x: p.x, y: p.y, flameX: p.x, flameY: p.y - 38 });
        this.dioramaLighting?.registerLantern(p.x, p.y + 18, 0xffb866);
        attachFloorLightPool(this, p.x, p.y + 62, { tint: 0xffba66, size: 360, alpha: 0.30 });
        this.pointLightRig?.addLight({ x: p.x, y: p.y - 24, preset: 'torch', radius: 268, intensity: 0.24 });
        break;
      }
      case 'interior_bookshelf': {
        if (!this.textures?.exists('sf_interior_bookshelf')) break;
        const w = 148, h = 212;
        const bk = this.add.image(p.x, p.y + 26, 'sf_interior_bookshelf').setOrigin(0.5, 0.92).setDisplaySize(w, h);
        bk.setDepth(p.y + 2);
        this.solids.add(bk);
        bk.body.setSize(124, 58).setOffset((w - 124) / 2, h - 70);
        attachDioramaShadow(this, p.x, p.y + 26, 146, 52, { depth: p.y - 1.2, indoor: true });
        if (p.inspectId) {
          this.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 24, sprite: bk, alive: true });
        }
        break;
      }
      case 'interior_counter': {
        if (!this.textures?.exists('sf_interior_counter')) break;
        const w = 232, h = 132;
        const cnt = this.add.image(p.x, p.y + 18, 'sf_interior_counter').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        cnt.setDepth(p.y + 2);
        this.solids.add(cnt);
        cnt.body.setSize(206, 62).setOffset((w - 206) / 2, h - 72);
        attachDioramaShadow(this, p.x, p.y + 18, 224, 58, { depth: p.y - 1.2, indoor: true });
        this.pointLightRig?.addLight({ x: p.x - 56, y: p.y - 24, preset: 'crystal_blue', radius: 136, intensity: 0.11 });
        if (this.textures?.exists('sf_item_potion')) {
          this.add.image(p.x + 68, p.y - 42, 'sf_item_potion')
            .setOrigin(0.5, 0.9)
            .setDisplaySize(46, 56)
            .setDepth(p.y + 4);
        }
        if (p.inspectId) {
          this.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x + 76, y: p.y + 18, sprite: cnt, alive: true });
        }
        break;
      }
      case 'interior_bed': {
        if (!this.textures?.exists('sf_interior_bed')) break;
        const w = 142, h = 212;
        const bed = this.add.image(p.x, p.y + 24, 'sf_interior_bed').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        bed.setDepth(p.y + 2);
        this.solids.add(bed);
        bed.body.setSize(118, 136).setOffset((w - 118) / 2, h - 150);
        attachDioramaShadow(this, p.x, p.y + 26, 148, 72, { depth: p.y - 1.2, indoor: true });
        if (p.inspectId) {
          this.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 18, sprite: bed, alive: true });
        }
        break;
      }
      case 'interior_table_set': {
        if (!this.textures?.exists('sf_interior_table_set')) break;
        const w = 184, h = 134;
        const tbl = this.add.image(p.x, p.y + 16, 'sf_interior_table_set').setOrigin(0.5, 0.88).setDisplaySize(w, h);
        tbl.setDepth(p.y + 2);
        this.solids.add(tbl);
        tbl.body.setSize(146, 66).setOffset((w - 146) / 2, h - 78);
        attachDioramaShadow(this, p.x, p.y + 16, 178, 60, { depth: p.y - 1.2, indoor: true });
        break;
      }
      case 'interior_doormat': {
        if (this.textures?.exists('sf_interior_doormat')) {
          this.add.image(p.x, p.y, 'sf_interior_doormat')
            .setOrigin(0.5, 0.5).setDisplaySize(148, 92).setDepth(-7.4);
        }
        if (p.to) {
          this.interactables.push({
            kind: 'cottage_exit',
            x: p.x,
            y: p.y,
            to: p.to,
            spawnX: p.spawnX,
            spawnY: p.spawnY,
            alive: true,
          });
        }
        break;
      }
      case 'forge_furnace': {
        if (!this.textures?.exists('sf_forge_furnace')) break;
        const w = 236, h = 210;
        const fn = this.add.image(p.x, p.y + 30, 'sf_forge_furnace').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        fn.setDepth(p.y + 4);
        this.solids.add(fn);
        fn.body.setSize(184, 78).setOffset((w - 184) / 2, h - 92);
        attachDioramaShadow(this, p.x, p.y + 28, 224, 72, { depth: p.y - 1.2, indoor: true });
        this.torches.push({ x: p.x, y: p.y, flameX: p.x, flameY: p.y - 26 });
        this.dioramaLighting?.registerLantern(p.x, p.y + 18, 0xff9a42);
        attachFloorLightPool(this, p.x, p.y + 66, { tint: 0xff9e44, size: 390, alpha: 0.34 });
        this.pointLightRig?.addLight({ x: p.x, y: p.y - 18, preset: 'torch', color: 0xff9438, radius: 290, intensity: 0.27 });
        break;
      }
      case 'forge_anvil': {
        if (!this.textures?.exists('sf_forge_anvil')) break;
        const w = 136, h = 156;
        const av = this.add.image(p.x, p.y + 20, 'sf_forge_anvil').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        av.setDepth(p.y + 2);
        this.solids.add(av);
        av.body.setSize(102, 58).setOffset((w - 102) / 2, h - 70);
        attachDioramaShadow(this, p.x, p.y + 20, 132, 56, { depth: p.y - 1.2, indoor: true });
        this.pointLightRig?.addLight({ x: p.x + 14, y: p.y - 46, preset: 'torch', color: 0xff8c36, radius: 138, intensity: 0.14 });
        if (p.inspectId) {
          this.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 18, sprite: av, alive: true });
        }
        break;
      }
      case 'weapon_rack': {
        if (!this.textures?.exists('sf_weapon_rack')) break;
        const w = 154, h = 160;
        const wr = this.add.image(p.x, p.y + 22, 'sf_weapon_rack').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        wr.setDepth(p.y + 2);
        this.solids.add(wr);
        wr.body.setSize(124, 58).setOffset((w - 124) / 2, h - 70);
        attachDioramaShadow(this, p.x, p.y + 22, 148, 56, { depth: p.y - 1.2, indoor: true });
        if (p.inspectId) {
          this.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 18, sprite: wr, alive: true });
        }
        break;
      }
      case 'inn_stove': {
        if (!this.textures?.exists('sf_inn_stove')) break;
        const w = 148, h = 172;
        const st = this.add.image(p.x, p.y + 24, 'sf_inn_stove').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        st.setDepth(p.y + 3);
        this.solids.add(st);
        st.body.setSize(118, 64).setOffset((w - 118) / 2, h - 76);
        attachDioramaShadow(this, p.x, p.y + 24, 144, 58, { depth: p.y - 1.2, indoor: true });
        this.torches.push({ x: p.x, y: p.y, flameX: p.x + 12, flameY: p.y - 38 });
        this.dioramaLighting?.registerLantern(p.x, p.y + 14, 0xffb25c);
        attachFloorLightPool(this, p.x, p.y + 52, { tint: 0xffb25c, size: 240, alpha: 0.22 });
        this.pointLightRig?.addLight({ x: p.x, y: p.y - 10, preset: 'torch', radius: 210, intensity: 0.18 });
        if (p.inspectId) {
          this.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 20, sprite: st, alive: true });
        }
        break;
      }
      case 'potted_plant': {
        if (!this.textures?.exists('sf_potted_plant')) break;
        const w = 104, h = 120;
        const pl = this.add.image(p.x, p.y + 16, 'sf_potted_plant').setOrigin(0.5, 0.90).setDisplaySize(w, h);
        pl.setDepth(p.y + 2);
        this.solids.add(pl);
        pl.body.setSize(74, 44).setOffset((w - 74) / 2, h - 54);
        attachDioramaShadow(this, p.x, p.y + 16, 98, 44, { depth: p.y - 1.2, indoor: !!this.def?.ambient });
        attachToySway(this, pl, { amp: 0.018, dur: 2600 });
        break;
      }
      case 'town_npc': {
        const spec = TOWN_NPC_SPECS[p.npcType || 'villager'] || TOWN_NPC_SPECS.villager;
        if (!this.textures?.exists(spec.sheet)) break;
        const sp = this.add.sprite(p.x, p.y + 42, spec.sheet)
          .setOrigin(0.5, 136 / 192).setScale(1.86).setDepth(p.y + 1);
        if (this.anims?.exists(spec.idleAnim)) sp.play(spec.idleAnim);
        attachToySway(this, sp, { amp: 0.014, dur: 2300 });
        const shadows = attachDioramaShadow(this, p.x, p.y + 46, 108, 48, { depth: p.y - 0.8, indoor: !!this.def?.ambient });
        const entry = {
          kind: 'town_npc',
          npcType: p.npcType || 'villager',
          dialogId: p.dialogId || 'village_greeter',
          x: p.x,
          y: p.y,
          sprite: sp,
          shadows,
          idleAnim: spec.idleAnim,
          talkAnim: spec.talkAnim,
          walkPrefix: spec.walkPrefix || null,
          waypoints: Array.isArray(p.waypoints) ? p.waypoints.map(([wx, wy]) => [wx, wy]) : null,
          waypointIdx: 1,
          pauseTimer: p.initialPause ?? 0,
          pauseDuration: p.pauseDuration ?? 1.15,
          speed: p.speed ?? 136,
          politeRadius: p.politeRadius ?? 148,
          facing: p.facing || 'south',
          moving: false,
          alive: true,
        };
        this.townNpcs.push(entry);
        this.interactables.push(entry);
        break;
      }
      case 'pressure_plate': {
        const key = this.textures?.exists('sf_pressure_plate') ? 'sf_pressure_plate' : 'crystal';
        const pl = this.add.image(p.x, p.y, key)
          .setOrigin(0.5, 0.5).setDisplaySize(108, 92).setDepth(-6.8);
        this.pressurePlates.push({
          id: p.id || `plate_${this.pressurePlates.length}`,
          x: p.x,
          y: p.y,
          sprite: pl,
          pressed: false,
        });
        break;
      }
      case 'push_crate': {
        if (!this.textures?.exists('sf_crate_push')) break;
        const sprite = this.add.image(p.x, p.y + 22, 'sf_crate_push')
          .setOrigin(0.5, 0.88).setDisplaySize(116, 122).setDepth(p.y);
        const shadow = this.textures?.exists('ts_shadow')
          ? this.add.image(p.x, p.y + 24, 'ts_shadow')
            .setDisplaySize(114, 48).setTint(0x140d1e).setAlpha(0.46).setDepth(p.y - 1)
          : null;
        // Dedicated unscaled static hitbox prevents updateFromGameObject() from overwriting displaySize
        const hitbox = this.add.rectangle(p.x, p.y, 84, 58).setVisible(false);
        this.solids.add(hitbox);
        this.pushCrates.push({
          id: p.id || `crate_${this.pushCrates.length}`,
          x: p.x,
          y: p.y,
          minX: p.minX,
          maxX: p.maxX,
          minY: p.minY,
          maxY: p.maxY,
          sprite,
          shadow,
          hitbox,
          locked: false,
          nextDustAt: 0,
        });
        break;
      }
      case 'cracked_wall': {
        if (!this.textures?.exists('sf_wall_cracked')) break;
        const cw = this.add.image(p.x, p.y, 'sf_wall_cracked')
          .setOrigin(0.5, 0.5).setDisplaySize(124, 104).setAlpha(0.94).setDepth(-6.6);
        const glowKey = this.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const glint = this.add.image(p.x, p.y + 4, glowKey)
          .setDisplaySize(124, 104).setAlpha(0.14).setTint(0xffd27a)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(-6.5);
        this.tweens.add({
          targets: glint, alpha: 0.26, duration: 1200, yoyo: true, repeat: -1, ease: 'sine.inout',
        });
        this.interactables.push({
          kind: 'cracked_wall',
          id: p.id || `crack_${this.interactables.length}`,
          x: p.x,
          y: p.y,
          sprite: cw,
          glint,
          alive: true,
          planting: false,
        });
        break;
      }
      case 'floor_spikes': {
        if (!this.textures?.exists('sf_floor_spikes')) break;
        const sp = this.add.image(p.x, p.y, 'sf_floor_spikes')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(108, 108)
          .setDepth(-6.7);
        this.spikeTraps.push({
          id: p.id || `spikes_${this.spikeTraps.length}`,
          x: p.x,
          y: p.y,
          phaseOffsetMs: p.phaseOffsetMs || 0,
          sprite: sp,
          baseScaleX: sp.scaleX,
          baseScaleY: sp.scaleY,
          phase: '',
        });
        break;
      }
      default: break;
    }
  }

  // ---------- 交互 ----------
  tryInteract() {
    if (transitionRunning() || this.settling || this.quiz.isOpen || this.dialogue.isOpen || this.pauseMenu?.isOpen || this.worldmap?.isOpen || isConfirmOpen() || isTaConsoleOpen() || this.player.dying) return;
    const px = this.player.x, py = this.player.y;
    const dist = (x, y) => Phaser.Math.Distance.Between(px, py, x, y);

    if (this.npc && dist(this.npc.x, this.npc.y) < 300) {
      this.talkToElder();
      return;
    }
    for (const it of this.interactables) {
      if (it.kind === 'chest' && it.alive && dist(it.x, it.y) < 240) {
        this.openChest(it);
        return;
      }
      if (it.kind === 'cracked_wall' && it.alive && !it.planting && dist(it.x, it.y + 42) < 210) {
        this.plantBombOnCrackedWall(it);
        return;
      }
      if (it.kind === 'signpost' && dist(it.x, it.y) < 210) {
        this.dialogue.say({
          name: t('🎯 诺瓦村演武木牌', '🎯 Village Training Post'),
          lines: buildDojoSignLines(this.dojoState || createDojoState(), getLang()),
        });
        return;
      }
      if (it.kind === 'cottage_door' && it.alive && dist(it.x, it.y) < 155) {
        sfx.doorStep?.();
        this.usePortal({ to: it.to, spawn: 'fromDoor', returnX: it.returnX, returnY: it.returnY });
        return;
      }
      if (it.kind === 'cottage_exit' && it.alive && dist(it.x, it.y) < 150) {
        sfx.doorStep?.();
        this.usePortal({ to: it.to, spawn: 'start', spawnX: it.spawnX, spawnY: it.spawnY, facing: 'down' });
        return;
      }
      if (it.kind === 'town_npc' && it.alive && dist(it.x, it.y) < 240) {
        const dlg = TOWN_DIALOGUES[it.dialogId];
        if (!dlg) return;
        this._activeTownNpc = it;
        if (it.sprite?.active) {
          it.sprite.setFlipX(false);
          if (this.anims?.exists(it.talkAnim)) it.sprite.play(it.talkAnim, true);
        }
        const isEn = getLang() === 'en';
        this.dialogue.say({
          name: isEn ? dlg.nameEn : dlg.nameZh,
          lines: isEn ? dlg.linesEn : dlg.linesZh,
        });
        if (dlg.healsOneHeart && G.hearts < G.maxHearts && !hardcoreModifiers(G.hardcore).healRunesSealed) {
          healHearts(1);
          sfx.heal();
          this.floatText(it.x, it.y - 170, t('+1 ❤ 星光花茶', '+1 ❤ Starlight Tea'), '#ff8aa0');
        }
        return;
      }
      if (it.kind === 'inspectable' && it.alive && dist(it.x, it.y) < 215) {
        const spec = COTTAGE_INSPECTABLES[it.inspectId];
        if (!spec) return;
        const isEn = getLang() === 'en';
        const hcSealed = !!(spec.restFullHeal || spec.healsTwoHearts) && hardcoreModifiers(G.hardcore).healRunesSealed;
        this.dialogue.say({
          name: isEn ? spec.nameEn : spec.nameZh,
          lines: hcSealed
            ? (isEn ? spec.hardcoreLinesEn : spec.hardcoreLinesZh)
            : (isEn ? spec.linesEn : spec.linesZh),
        });
        if (spec.restFullHeal && !hcSealed && G.hearts < G.maxHearts) {
          healHearts(G.maxHearts);
          sfx.heal();
          this.floatText(it.x, it.y - 160, t('💖 炉火小憩 · 生命全满！', '💖 Rested by the Hearth · HP Restored!'), '#ff9ec0');
        }
        if (spec.healsTwoHearts && this.player) {
          if (hcSealed) {
            this.player.empowerUntil = Math.max(this.player.empowerUntil || 0, this.time.now + 6000);
            sfx.potionDrink?.();
            spawnHitSparks(this, it.x, it.y - 40, { tint: 0xff7a9e, size: 200, duration: 380 });
            this.floatText(it.x, it.y - 155, t('🧪 星芒红药 · 疾风赋能！', '🧪 Ruby Potion · Starlight Surge!'), '#ffd257');
          } else if (G.hearts < G.maxHearts) {
            healHearts(2);
            sfx.potionDrink?.();
            spawnPickupFlipbook(this, it.x, it.y - 40, { tint: 0xff8ab0, size: 190 });
            this.floatText(it.x, it.y - 155, t('🧪 红药水 +2 ❤', '🧪 Ruby Potion +2 ❤'), '#ff7a9e');
          }
        }
        if (spec.grantsEmpower && this.player) {
          this.player.empowerUntil = Math.max(this.player.empowerUntil || 0, this.time.now + 12000);
          sfx.shieldBlock?.();
          spawnHitSparks(this, it.x, it.y - 36, { tint: 0xffb84d, size: 220, duration: 420 });
          this.floatText(it.x, it.y - 155, t('⚒️ 星铁淬火！攻击+1（12秒）', '⚒️ Starforged Blade! +1 DMG (12s)'), '#ffd257');
        }
        return;
      }
      if (it.kind === 'rune' && dist(it.x, it.y) < INTERACT_RUNE_RADIUS) {
        if (!it.alive) { this.floatText(it.x, it.y - 300, t('咒语已领悟 ✓', 'Spell learned ✓'), '#3ddad7'); return; }
        this.openRuneQuiz(it);
        return;
      }
      if (it.kind === 'doorlink' && it.locked && dist(it.x, it.y) < 280) {
        this.onDoorLocked(it);
        return;
      }
    }
    if (this.gate && !cp(this.ch.id).gateOpen && dist(this.gate.x, this.gate.y + 140) < INTERACT_GATE_RADIUS) {
      this.tryOpenGate();
      return;
    }
    if (this.player?.carryingProp) {
      this.throwCarriedBarrel();
      return;
    }
    const nearBarrel = findNearestLiftableBarrel(this.breakables, px, py);
    if (nearBarrel) {
      this.liftBarrel(nearBarrel);
    }
  }

  openChest(it) {
    if (!it?.alive) return;
    const chest = openSecretChest(G, it.id);
    if (!chest) return;
    it.alive = false;
    if (it.swayTween) { it.swayTween.stop(); it.swayTween = null; }
    if (it.gpuFx) { retireObjectGpuFx(it.gpuFx); it.gpuFx = null; }
    this.pointLightRig?.removeLight(`chest:${it.id}`);
    if (it.sprite?.active) {
      const openKey = this.textures?.exists('sf_chest_open') ? 'sf_chest_open' : 'chest_open';
      it.sprite.setTexture(openKey);
      it.sprite.setDisplaySize(132, 118);
    }
    if (it.glow?.active) { it.glow.destroy(); it.glow = null; }
    sfx.chestOpen();
    spawnGroundImpact(this, it.x, it.y + 12, { tint: 0xffd257, size: 320 });
    spawnPickupFlipbook(this, it.x, it.y - 42, { tint: 0xfff0a8, size: 220 });
    spawnHitSparks(this, it.x, it.y - 36, { tint: 0xfff0a8, size: 280, duration: 580 });
    this.shakeCamera('medium', 150, 0.003);
    const label = chest.reward === 'heart'
      ? t('💖 获得心之容器！最大生命 +1', '💖 Heart Container! Max HP +1')
      : t(`🧥 解锁披风：${chest.nameZh}！`, `🧥 Cloak Unlocked: ${chest.nameEn}!`);
    this.floatText(it.x, it.y - 160, label, '#ffe066');
    this.triggerHeroHoist(chest.reward === 'heart' ? 'sf_hud_heart_full' : 'sf_quest_key');
    unlockBounty(G, 'treasure_hunter');
    updateHud();
    saveGame();
  }

  /** Toggle Diorama tilt-shift WebGL grading & CSS lens overlay live without touching save v2 */
  applyDioramaFxPref(enabled = loadDioramaFxEnabled()) {
    const on = !!enabled;
    this.phaser4CameraFx?.setEnabled?.(on);
    if (this._lensEl) this._lensEl.style.display = on ? '' : 'none';
  }

  /** Plant an Arcane Bomb (sf_item_bomb) on a dungeon cracked wall -> 4f explosion & hidden niche */
  plantBombOnCrackedWall(it) {
    if (!it?.alive || it.planting) return;
    it.planting = true;
    const bombKey = this.textures?.exists('sf_item_bomb') ? 'sf_item_bomb' : 'particle';
    const bomb = this.add.image(it.x, it.y + 38, bombKey)
      .setOrigin(0.5, 0.85)
      .setDisplaySize(84, 96)
      .setDepth(it.y + 45);
    sfx.talk();
    spawnHitSparks(this, it.x + 12, it.y - 26, { tint: 0xffd257, size: 120, duration: 360 });
    this.tweens?.add({
      targets: bomb,
      scaleX: bomb.scaleX * 1.18,
      scaleY: bomb.scaleY * 0.88,
      duration: 140,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
    });
    this.time?.delayedCall(440, () => {
      if (!this.sys?.isActive()) return;
      if (bomb?.active) bomb.destroy();
      if (it.glint?.active) { it.glint.destroy(); it.glint = null; }
      it.alive = false;
      it.planting = false;
      sfx.bombBlast?.();
      if (this.anims?.exists('sf_fx_bomb_explosion') && this.textures?.exists('sf_vfx_bomb_explosion')) {
        const exp = this.add.sprite(it.x, it.y + 18, 'sf_vfx_bomb_explosion')
          .setDisplaySize(250, 250)
          .setDepth(fixedFxDepth(this, 1920));
        exp.play('sf_fx_bomb_explosion');
        exp.once('animationcomplete', () => exp.destroy());
      }
      spawnGroundImpact(this, it.x, it.y + 44, { tint: 0xffb84d, size: 320 });
      spawnHitSparks(this, it.x, it.y + 16, { tint: 0xffe066, size: 260, duration: 520 });
      this.shakeCamera('medium', 210, 0.0045);
      pulseCameraImpact(this, { zoomBump: 0.015, bloomBump: 0.18, durationMs: 160 });
      if (it.sprite?.active) {
        it.sprite.setTint(0x22192e).setAlpha(0.95);
      }
      this.pointLightRig?.addLight({
        id: `niche:${it.id}`,
        x: it.x,
        y: it.y + 12,
        preset: 'shrine',
        radius: 155,
        intensity: 0.18,
      });
      if (this.player) {
        this.player.empowerUntil = Math.max(this.player.empowerUntil || 0, this.time.now + 8000);
      }
      if (!hardcoreModifiers(G.hardcore).healRunesSealed) {
        this.spawnHeartDrop(it.x, it.y + 84);
      }
      this.floatText(
        it.x,
        it.y - 84,
        t('💣 暗格炸开！发现秘藏祝福！', '💣 Secret Niche Blasted! Hidden Blessing!'),
        '#ffe066',
      );
    });
  }

  /** Step pushable dungeon crates and snap/trigger floor pressure plates */
  _updatePushCrates(delta) {
    if (!this.pushCrates?.length || !this.player || this.player.dying || this.settling || transitionRunning()) return;
    const p = this.player;
    if (p.shielding) return;
    const now = this.time?.now || 0;
    const dtSec = (delta || 16) / 1000;
    const def = this.def;
    const canOccupy = (nx, ny) => {
      const pts = [
        [nx - 40, ny - 26], [nx + 40, ny - 26],
        [nx - 40, ny + 26], [nx + 40, ny + 26],
      ];
      for (const [cx, cy] of pts) {
        const tx = Math.floor(cx / 128);
        const ty = Math.floor(cy / 128);
        const tile = def?.grid?.[ty]?.[tx];
        if (tile === undefined || def.colliding.includes(tile)) return false;
      }
      return true;
    };

    for (const crate of this.pushCrates) {
      if (crate.locked) continue;
      const res = stepPushCrate(crate, {
        playerX: p.x,
        playerY: p.y,
        intentX: p.moveIntentX || 0,
        intentY: p.moveIntentY || 0,
        dtSec,
        plates: this.pressurePlates || [],
        canOccupy,
      });
      if (!res.moved) continue;
      crate.x = res.x;
      crate.y = res.y;
      crate.sprite?.setPosition(res.x, res.y + 22).setDepth(res.y);
      crate.shadow?.setPosition(res.x, res.y + 24).setDepth(res.y - 1);
      if (crate.hitbox) {
        crate.hitbox.setPosition(res.x, res.y);
        crate.hitbox.body?.updateFromGameObject();
      }
      p.pushingUntil = now + 130;
      if (now > (crate.nextDustAt || 0)) {
        crate.nextDustAt = now + 220;
        spawnRunDust(this, res.x, res.y + 22, res.y - 0.6, 126);
        sfx.pushScrape?.();
      }
      if (res.snappedPlate) {
        const pl = res.snappedPlate;
        crate.locked = true;
        pl.pressed = true;
        if (pl.sprite?.active && this.textures?.exists('sf_pressure_plate_pressed')) {
          pl.sprite.setTexture('sf_pressure_plate_pressed').setDisplaySize(108, 92);
        }
        this.pointLightRig?.addLight({
          id: `plate:${pl.id}`,
          x: pl.x,
          y: pl.y - 8,
          preset: 'crystal_blue',
          radius: 190,
          intensity: 0.24,
        });
        p.empowerUntil = Math.max(p.empowerUntil || 0, now + 8000);
        if (!hardcoreModifiers(G.hardcore).healRunesSealed) {
          this.spawnHeartDrop(pl.x, pl.y + 82);
        }
        sfx.resonance();
        spawnGroundImpact(this, pl.x, pl.y, { tint: 0x80f0ff, size: 280 });
        spawnHitSparks(this, pl.x, pl.y - 24, { tint: 0xffe066, size: 230, duration: 460 });
        this.floatText(
          pl.x,
          pl.y - 120,
          t('⚙️ 机关触发！星光赋能！', '⚙️ Plate Activated! Starlight Empowered!'),
          '#8cf5ff',
        );
        if (unlockBounty(G, 'crystal_spark')) saveGame();
      }
    }
  }

  openRuneQuiz(it) {
    if (it.healRune && hardcoreModifiers(G.hardcore).healRunesSealed) {
      sfx.wrong();
      this.floatText(it.x, it.y - 260, t('★ 极限观星：祝福符文已封印', '★ Hardcore: Heal runes sealed'), '#ff8a9d');
      return;
    }
    const q = pickQuestion(it.qid); // 同难度题池随机抽题（答对前固定不变）
    saveGame(); // 抽中的题目绑定到这块符文石，立即存档
    this.quiz.open(q, {
      bossRune: !!it.bossRune,
      chapterId: this.ch.id,
      onCorrect: () => {
        markRuneSolved(it.qid, q.id); // 槽位破解 + 题目记为已用
        it.alive = false;
        it.sprite.setTint(0x928ca0); // 符文石柔和置灰表示已领悟
        if (it.auraHandles) { it.auraHandles.forEach((o) => o.destroy()); it.auraHandles = null; }
        if (it.gpuFx) { retireObjectGpuFx(it.gpuFx); it.gpuFx = null; }
        this.pointLightRig?.removeLight(`rune:${it.qid}`);
        sfx.pickup();
        if (it.bossRune) {
          this.breakBossShield();
        } else if (it.healRune) {
          // 祝福符文：不产碎片，答对回复 1 颗心
          healHearts(1);
          sfx.heal();
          this.floatText(it.x, it.y - 300, t('+1 ❤ 符文祝福', '+1 ❤ Rune blessing'), '#ff8aa0');
          this.spawnShardFx(it.x, it.y - 88, 0xff8aa0);
        } else {
          addShards(1, this.ch.id);
          this.floatText(it.x, it.y - 300, t(`+1 ${this.ch.shardLabel}`, `+1 ${L(this.ch).shardLabel}`), '#ffd257');
          this.spawnShardFx(it.x, it.y - 88);
          const prog = cp(this.ch.id);
          if (prog.shards === prog.shardsNeeded) {
            this.triggerHeroHoist('sf_quest_key');
            this.floatText(this.player.x, this.player.y - 210, t('🗝️ 集齐星钥碎片！封印可开启！', '🗝️ Astral Key Complete! Seal Ready!'), '#ffe066');
          }
        }
      },
    });
  }

  spawnShardFx(x, y, tint = 0xffd257) {
    spawnGroundImpact(this, x, y + 60, { tint, size: 260 });
    spawnPickupFlipbook(this, x, y - 16, { tint, size: 205 });
    spawnHitSparks(this, x, y - 20, { tint, size: 240, duration: 520 });
    const sparkKey = this.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle';
    for (let i = 0; i < 8; i++) {
      const p = this.add.image(x, y, sparkKey).setTint(tint).setDepth(fixedFxDepth(this, 1900));
      if (sparkKey === 'particle') p.setScale(10);
      else p.setDisplaySize(38, 38).setAngle(Phaser.Math.Between(-30, 30));
      this.tweens.add({
        targets: p,
        x: x + Phaser.Math.Between(-280, 280),
        y: y - Phaser.Math.Between(80, 400),
        angle: p.angle + Phaser.Math.Between(-90, 90),
        alpha: 0, duration: 650,
        onComplete: () => p.destroy(),
      });
    }
  }

  tryOpenGate() {
    const P = cp(this.ch.id);
    if (P.shards >= P.shardsNeeded) {
      P.gateOpen = true;
      sfx.openGate();
      if (this.gate.useSfGate) {
        if (this.gate.barrierSprite?.active) {
          const b = this.gate.barrierSprite;
          this.gate.barrierSprite = null;
          this.tweens.add({ targets: b, alpha: 0, y: b.y - 38, duration: 380, ease: 'Cubic.easeOut', onComplete: () => b.destroy() });
        }
        attachPortalVortex(this, this.gate.x, this.gate.y + 154, this.gate.y + 14.3);
      } else {
        this.gate.sprite.setTexture('gate_open');
      }
      if (this.gate.sprite.body) this.gate.sprite.body.enable = false;
      this.pointLightRig?.addLight({ id: 'gate:open', x: this.gate.x, y: this.gate.y + 36, preset: 'shrine' });
      updateHud();
      this.shakeCamera('medium', 240, 0.004);
      focusCameraMoment(this, this.gate.x, this.gate.y, { weight: 0.30, durationMs: 760, zoomBump: 0.015, bloomBump: 0.14 });
      spawnGroundImpact(this, this.gate.x, this.gate.y + 40, { tint: 0xffe066, size: 360 });
      spawnHitSparks(this, this.gate.x, this.gate.y - 20, { tint: 0xffe066, size: 260, duration: 540 });
      this.floatText(this.gate.x, this.gate.y + 180, t('轰隆—— 石门打开了！', 'Rumble — the stone gate opens!'), '#ffd257');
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

  usePortal(p) {
    if (transitionRunning() || this.settling || this.transitioning || this.player.dying) return;
    // 封印中的传送门：提示但不传送
    if (!meetsRequires(p.requires)) {
      const now = this.time.now;
      if (now < (p._lockCd || 0)) return;
      p._lockCd = now + 1500;
      sfx.hitEnemy();
      this.floatText(this.player.x, this.player.y - 160, localizeLockHint(p) || t('被魔法封印着……', 'Sealed by magic…'), '#9fb8ff');
      return;
    }
    this.transitioning = true;
    this.actionBuffer?.clear();
    if (this.player.carryingProp?.sprite?.active) this.player.carryingProp.sprite.destroy();
    this.player.carryingProp = null;
    this.player.setVelocity(0, 0);
    // 传送期间免疫伤害，避免死亡与传送竞态
    // Damage is gated by the shared transition lock.
    // 塞尔达式圆形揭示转场（按场景代次隔离旧回调，异常时走统一取消清理）
    const gen = this._sceneGen;
    const clearFlag = () => { if (this._sceneGen === gen) this.transitioning = false; };
    const closeOrigin = projectWorldToScreenPct(this.player.x, this.player.y - 36, this.cameras?.main?.worldView);
    if (wipeTransition(() => this.scene.start(p.to, {
      spawn: p.spawn,
      spawnX: p.spawnX,
      spawnY: p.spawnY,
      returnX: p.returnX,
      returnY: p.returnY,
      facing: p.facing,
    }), {
      originX: closeOrigin.x,
      originY: closeOrigin.y,
      getOpenOrigin: () => {
        const active = this.game?.scene?.getScenes?.(true)?.[0];
        return active?.player
          ? projectWorldToScreenPct(active.player.x, active.player.y - 36, active.cameras?.main?.worldView)
          : null;
      },
      onFinish: clearFlag,
      onCancel: clearFlag,
    })) {
      this._wipeId = currentTransitionId();
    } else {
      this.transitioning = false;
    }
  }

  // ---------- 通用工具 ----------
  floatText(x, y, text, color = '#ffffff') {
    const t = this.add.text(x, y, text, {
      fontFamily: '"ZCOOL KuaiLe","PingFang SC",sans-serif',
      fontSize: '68px', color,
      stroke: '#4a3b32', strokeThickness: 16,
    }).setOrigin(0.5).setDepth(fixedFxDepth(this, 2000));
    this.tweens.add({ targets: t, y: y - 220, alpha: 0, duration: 1100, onComplete: () => t.destroy() });
  }

  spawnHeartDrop(x, y) {
    // 先以旧15×13尺寸建立静态拾取体，再独立放大显示；禁止refreshBody随浮动刷新。
    const key = this.textures?.exists('sf_hud_heart_full') ? 'sf_hud_heart_full' : 'heart_full';
    const h = this.add.image(x, y, key).setDisplaySize(15, 13);
    this.physics.add.existing(h, true);
    h.setDisplaySize(94, 94).setDepth(fixedFxDepth(this, 1500));
    this.tweens.add({ targets: h, y: h.y - 30, duration: 520, yoyo: true, repeat: -1 });
    this.physics.add.overlap(this.player, h, () => {
      if (G.hearts >= G.maxHearts) {
        // overlap 每帧触发，满血提示加冷却（约 1.2 秒一条），避免刷屏
        const now = this.time.now;
        if (now < (h._fullCd || 0)) return;
        h._fullCd = now + 1200;
        this.floatText(h.x, h.y - 100, t('生命已满', 'HP Full'), '#9fb8ff');
        return;
      }
      healHearts(1);
      sfx.heal();
      spawnPickupFlipbook(this, h.x, h.y - 20, { tint: 0xff9ec0, size: 170 });
      spawnHitSparks(this, h.x, h.y - 24, { tint: 0xff8ab0, size: 190, duration: 420 });
      h.destroy();
    });
  }

  /** Brewed Ruby Healing Potion (+2 ❤ in Standard; 5s Starlight Surge in Hardcore) */
  spawnPotionDrop(x, y) {
    const key = this.textures?.exists('sf_item_potion')
      ? 'sf_item_potion'
      : (this.textures?.exists('sf_hud_heart_full') ? 'sf_hud_heart_full' : 'heart_full');
    const pot = this.add.image(x, y, key).setDisplaySize(15, 13);
    this.physics.add.existing(pot, true);
    pot.setDisplaySize(84, 96).setDepth(fixedFxDepth(this, 1510));
    this.tweens?.add({ targets: pot, y: pot.y - 26, duration: 540, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.physics.add.overlap(this.player, pot, () => {
      if (!pot.active) return;
      if (hardcoreModifiers(G.hardcore).healRunesSealed) {
        if (this.player) {
          this.player.empowerUntil = Math.max(this.player.empowerUntil || 0, this.time.now + 5000);
        }
        sfx.potionDrink?.();
        spawnPickupFlipbook(this, pot.x, pot.y - 20, { tint: 0xffe066, size: 185 });
        spawnHitSparks(this, pot.x, pot.y - 20, { tint: 0xff8ab0, size: 195, duration: 420 });
        this.floatText(pot.x, pot.y - 110, t('🧪 星芒红药 · 疾风赋能！', '🧪 Ruby Potion · Starlight Surge!'), '#ffd257');
        pot.destroy();
        return;
      }
      if (G.hearts >= G.maxHearts) {
        const now = this.time.now;
        if (now < (pot._fullCd || 0)) return;
        pot._fullCd = now + 1200;
        this.floatText(pot.x, pot.y - 100, t('生命已满', 'HP Full'), '#9fb8ff');
        return;
      }
      healHearts(2);
      sfx.potionDrink?.();
      spawnPickupFlipbook(this, pot.x, pot.y - 20, { tint: 0xff8ab0, size: 195 });
      spawnHitSparks(this, pot.x, pot.y - 24, { tint: 0xff7a9e, size: 210, duration: 440 });
      this.floatText(pot.x, pot.y - 110, t('🧪 红药水 +2 ❤', '🧪 Ruby Potion +2 ❤'), '#ff7a9e');
      pot.destroy();
    });
  }

  /** Non-blocking celebratory overhead treasure / quest-key hoist (cancelled immediately by movement) */
  triggerHeroHoist(texKey = 'sf_quest_key', tint = null) {
    const p = this.player;
    if (!p || p.dying) return;
    const now = this.time?.now || 0;
    p.celebrateUntil = now + 650;
    if (!p.carryingProp && p.use4Dir && this.anims?.exists('sf_hero_lift_south')) {
      p.anims.play('sf_hero_lift_south', true);
    }
    const key = this.textures?.exists(texKey) ? texKey : 'particle';
    const icon = this.add.image(p.x, p.y - 186, key)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(86, 92)
      .setDepth(fixedFxDepth(this, 1960));
    if (tint) icon.setTint(tint);
    spawnPickupFlipbook(this, p.x, p.y - 186, { tint: tint || 0xffe066, size: 190 });
    this.tweens?.add({
      targets: icon,
      y: p.y - 232,
      alpha: 0,
      duration: 680,
      ease: 'Cubic.easeOut',
      onComplete: () => { if (icon.active) icon.destroy(); },
    });
  }

  /** F key: lift nearest unbroken barrel overhead OR hurl currently carried barrel */
  tryLiftOrThrow() {
    if (transitionRunning() || this.settling || this.player?.dying) return false;
    if (this.player.carryingProp) {
      this.throwCarriedBarrel();
      return true;
    }
    const b = findNearestLiftableBarrel(this.breakables, this.player.x, this.player.y);
    if (b) {
      this.liftBarrel(b);
      return true;
    }
    return false;
  }

  liftBarrel(b) {
    if (!b || b.broken || !this.player || this.player.carryingProp) return;
    b.broken = true;
    if (b.sprite?.body) b.sprite.body.enable = false;
    if (this.solids && b.sprite) this.solids.remove(b.sprite, true, true);
    else if (b.sprite?.active) b.sprite.destroy();
    if (b.shadows) {
      b.shadows.forEach((sh) => sh?.destroy?.());
      b.shadows = null;
    }
    const p = this.player;
    p.shielding = false;
    p.celebrateUntil = 0;
    const carried = this.add.image(p.x, p.y - 186, 'sf_prop_barrel')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(96, 100)
      .setDepth(p.y + 3);
    p.carryingProp = { kind: 'barrel', sprite: carried };
    sfx.liftBarrel?.();
    spawnRunDust(this, b.x, b.y + 12, b.y - 0.5, 118);
    if (p.use4Dir && this.anims?.exists(`sf_hero_lift_${p._dirSuffix()}`)) {
      p.anims.play(`sf_hero_lift_${p._dirSuffix()}`, true);
    }
  }

  throwCarriedBarrel() {
    const p = this.player;
    if (!p?.carryingProp) return;
    const carried = p.carryingProp.sprite;
    p.carryingProp = null;
    const now = this.time?.now || 0;
    p.attackAnimUntil = now + 180;
    p.attackCdUntil = now + 240;
    sfx.throwBarrel?.();
    const shadow = this.textures?.exists('ts_shadow')
      ? this.add.image(p.x, p.y + 8, 'ts_shadow')
        .setDisplaySize(86, 36).setTint(0x1f160e).setAlpha(0.36).setDepth(p.y - 0.5)
      : null;
    this.thrownBarrels.push({
      sprite: carried,
      shadow,
      startX: p.x,
      startY: p.y,
      facing: p.facing || 'down',
      bornAt: now,
      durationMs: BARREL_THROW_DURATION_MS,
    });
  }

  _detonateThrownBarrel(tb, gx, gy) {
    if (tb.sprite?.active) tb.sprite.destroy();
    if (tb.shadow?.active) tb.shadow.destroy();
    sfx.hitEnemy();
    spawnBreakableFlipbook(this, gx, gy - 12, 'barrel');
    spawnSmokePoof(this, gx, gy - 10, 195);
    spawnGroundImpact(this, gx, gy, { tint: 0xe6a95c, size: 270 });
    spawnHitSparks(this, gx, gy - 20, { tint: 0xffe066, size: 230, duration: 420 });
    spawnPaintedLeafBurst(this, gx, gy - 12, { count: 6, key: 'sf_petal_mote', tint: 0xc88a4b, spread: 145 });

    let hitEnemy = false;
    eachGroupMember(this.slimeGroup, (s) => {
      if (!s || !s.active || s.dead) return;
      if (Phaser.Math.Distance.Between(gx, gy, s.x, s.y) <= BARREL_SPLASH_RADIUS) {
        if (s === this.boss) {
          const shielded = this.ch && cp(this.ch.id).bossShielded;
          if (!shielded) {
            s.hurt(BARREL_THROW_DMG, gx, gy, { comboStep: 3 });
            hitEnemy = true;
          }
        } else {
          s.hurt(BARREL_THROW_DMG, gx, gy, { comboStep: 3 });
          hitEnemy = true;
        }
      }
    });
    if (this.trainingDummy?.sprite?.active) {
      if (Phaser.Math.Distance.Between(gx, gy, this.trainingDummy.x, this.trainingDummy.y) <= BARREL_SPLASH_RADIUS) {
        this._hitTrainingDummy(BARREL_THROW_DMG, { comboStep: 3 });
        hitEnemy = true;
      }
    }
    for (const it of (this.interactables || [])) {
      if (it.kind === 'cracked_wall' && it.alive && !it.planting) {
        if (Phaser.Math.Distance.Between(gx, gy, it.x, it.y + 32) <= 140) {
          this.plantBombOnCrackedWall?.(it);
        }
      }
    }
    const now = this.time?.now || 0;
    for (const sw of (this.crystalSwitches || [])) {
      if (!sw.sprite?.active || now < sw.cdUntil) continue;
      if (Phaser.Math.Distance.Between(gx, gy, sw.x, sw.y) <= 136) {
        this.applyAttack(new Phaser.Geom.Rectangle(sw.x - 60, sw.y - 60, 120, 120), 1);
      }
    }
    for (const b of (this.breakables || [])) {
      if (b.broken || !b.sprite?.active) continue;
      if (Phaser.Math.Distance.Between(gx, gy, b.x, b.y) <= 120) {
        this._shatterBreakable(b);
      }
    }
    if (hitEnemy) {
      this.hitstop(42);
      this.shakeCamera('medium', 110, 0.0036);
      pulseCameraImpact(this, { zoomBump: 0.012, bloomBump: 0.14, durationMs: 130 });
    } else {
      this.shakeCamera('small', 70, 0.002);
    }
    const injured = G.hearts < G.maxHearts;
    if (hitEnemy || Math.random() < (injured ? 0.35 : 0.15)) {
      this.spawnPotionDrop(gx, gy);
    }
    G.bushSlashCount = (G.bushSlashCount || 0) + 1;
    if (G.bushSlashCount >= 5 && unlockBounty(G, 'bush_harvester')) saveGame();
  }

  _updateThrownBarrels(delta) {
    if (!this.thrownBarrels?.length) return;
    const now = this.time?.now || 0;
    const dt = Math.min(0.05, (delta || 16) / 1000);
    const def = this.def;
    for (let i = this.thrownBarrels.length - 1; i >= 0; i--) {
      const tb = this.thrownBarrels[i];
      if (!tb.sprite?.active || this.settling) {
        if (tb.sprite?.active) tb.sprite.destroy();
        if (tb.shadow?.active) tb.shadow.destroy();
        this.thrownBarrels.splice(i, 1);
        continue;
      }
      const progress = (now - tb.bornAt) / tb.durationMs;
      const arc = computeThrownArc(tb.startX, tb.startY, tb.facing, progress);
      tb.sprite.setPosition(arc.drawX, arc.drawY).setDepth(arc.groundY + 12);
      tb.sprite.angle += (tb.facing === 'left' ? -1 : 1) * 520 * dt;
      tb.shadow?.setPosition(arc.groundX, arc.groundY + 8).setDepth(arc.groundY - 0.5);

      const tx = Math.floor(arc.groundX / 128);
      const ty = Math.floor(arc.groundY / 128);
      const tile = def?.grid?.[ty]?.[tx];
      const hitWall = tile === undefined || def.colliding.includes(tile);
      let hitFoe = false;
      if (!hitWall && progress > 0.12) {
        eachGroupMember(this.slimeGroup, (s) => {
          if (hitFoe || !s || !s.active || s.dead) return;
          if (Phaser.Math.Distance.Between(arc.groundX, arc.groundY, s.x, s.y) < 92) hitFoe = true;
        });
        if (!hitFoe && this.trainingDummy?.sprite?.active) {
          if (Phaser.Math.Distance.Between(arc.groundX, arc.groundY, this.trainingDummy.x, this.trainingDummy.y) < 92) {
            hitFoe = true;
          }
        }
      }
      if (hitWall || hitFoe || progress >= 1) {
        this.thrownBarrels.splice(i, 1);
        this._detonateThrownBarrel(tb, arc.groundX, arc.groundY);
      }
    }
  }

  /** Rhythmic 3-phase dungeon floor spike traps (retracted -> glint telegraph -> extended) */
  _updateSpikeTraps(now) {
    if (!this.spikeTraps?.length) return;
    const p = this.player;
    for (const tr of this.spikeTraps) {
      if (!tr.sprite?.active) continue;
      const st = evaluateSpikeTrap(now, tr.phaseOffsetMs);
      if (st.phase !== tr.phase) {
        const prev = tr.phase;
        tr.phase = st.phase;
        if (st.phase === 'retracted') {
          tr.sprite.setScale(tr.baseScaleX * 0.88, tr.baseScaleY * 0.88).setAlpha(0.42).setTint(0x564e68);
        } else if (st.phase === 'telegraph') {
          tr.sprite.setScale(tr.baseScaleX * 0.95, tr.baseScaleY * 0.95).setAlpha(0.78).setTint(0xffcf70);
        } else {
          tr.sprite.clearTint().setScale(tr.baseScaleX, tr.baseScaleY).setAlpha(1);
          if (prev && p && Phaser.Math.Distance.Between(p.x, p.y, tr.x, tr.y) < 900) {
            sfx.spikeSnap?.();
            spawnHitSparks(this, tr.x, tr.y - 6, { tint: 0xe6f2ff, size: 110, duration: 180 });
          }
        }
      }
      if (st.lethal && !this.settling && !transitionRunning() && p && !p.dying) {
        if (Phaser.Math.Distance.Between(p.x, p.y, tr.x, tr.y) < 54) {
          p.takeDamage(1, tr.x, tr.y);
        }
      }
    }
  }

  spawnSlime(x, y, variant = 'red') {
    this.slimeGroup.add(new Slime(this, x, y, variant));
  }

  /** 生成可闪避的敌方投射物（Goblin 石子 sf_proj_rock / BossCaster 弹幕 sf_proj_orb） */
  spawnEnemyProjectile(x, y, angle, { speed = 540, tint = 0xb78fff, radius = 24, lifeMs = 2000, waveAmp = 0, kind = 'orb' } = {}) {
    if (!this.enemyProjectiles || this.settling) return;
    const isRock = kind === 'rock';
    const texKey = isRock
      ? (this.textures?.exists('sf_proj_rock') ? 'sf_proj_rock' : (this.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle'))
      : (this.textures?.exists('sf_proj_orb') ? 'sf_proj_orb' : (this.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle'));
    const orb = this.add.image(x, y, texKey)
      .setDisplaySize(radius * (isRock ? 2.7 : 3.2), radius * (isRock ? 2.7 : 3.2))
      .setDepth(fixedFxDepth(this, 1820));
    if (!isRock || texKey !== 'sf_proj_rock') orb.setTint(tint);
    this.enemyProjectiles.push({
      sprite: orb,
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      px: -Math.sin(angle),
      py: Math.cos(angle),
      waveAmp,
      radius,
      bornAt: this.time.now,
      expiresAt: this.time.now + lifeMs,
    });
  }

  _clearProjectiles() {
    for (const pr of (this.enemyProjectiles || [])) {
      if (pr.sprite?.active) pr.sprite.destroy();
    }
    this.enemyProjectiles = [];
  }

  _updateProjectiles(delta) {
    if (!this.enemyProjectiles?.length) return;
    const now = this.time.now;
    const dt = Math.min(0.05, (delta || 16) / 1000);
    const p = this.player;
    const def = this.def;
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const pr = this.enemyProjectiles[i];
      if (!pr.sprite?.active || now >= pr.expiresAt || this.settling) {
        if (pr.sprite?.active) pr.sprite.destroy();
        this.enemyProjectiles.splice(i, 1);
        continue;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      const age = (now - pr.bornAt) / 1000;
      const wave = pr.waveAmp ? Math.sin(age * 9) * pr.waveAmp : 0;
      const wx = pr.x + pr.px * wave;
      const wy = pr.y + pr.py * wave;
      pr.sprite.setPosition(wx, wy);
      pr.sprite.angle += 240 * dt;

      // Wall / solid tile collision stops projectiles cleanly (pillars & walls provide cover!)
      const tx = Math.floor(wx / 128);
      const ty = Math.floor(wy / 128);
      const tile = def.grid[ty]?.[tx];
      const hitWall = tile === undefined || def.colliding.includes(tile);
      const hitPillar = !hitWall && groupMembers(this.solids).some((s) => (
        s.active && s.body && Phaser.Geom.Rectangle.Contains(
          new Phaser.Geom.Rectangle(s.body.x, s.body.y, s.body.width, s.body.height), wx, wy,
        )
      ));
      if (hitWall || hitPillar) {
        spawnHitSparks(this, wx, wy, { tint: pr.sprite.tintTopLeft || 0xffffff, size: 110, duration: 220 });
        pr.sprite.destroy();
        this.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (pr.reflected) {
        // Reflected golden orb damages enemies & unshielded bosses!
        let hitTarget = null;
        eachGroupMember(this.slimeGroup, (s) => {
          if (hitTarget || !s || !s.active || s.dead) return;
          if (Phaser.Math.Distance.Between(wx, wy, s.x, s.y - 40) < pr.radius + 76) hitTarget = s;
        });
        if (hitTarget) {
          hitTarget.hurt(2, wx, wy);
          spawnHitSparks(this, wx, wy, { tint: 0xffe066, size: 190, duration: 320 });
          pr.sprite.destroy();
          this.enemyProjectiles.splice(i, 1);
        }
      } else if (p && !p.dying && Phaser.Math.Distance.Between(wx, wy, p.x, p.y - 36) < pr.radius + 46) {
        if (p.shielding && isWithinShieldArc(p.facing, p.x, p.y - 24, wx, wy)) {
          pr.reflected = true;
          pr.vx = -pr.vx * 1.45;
          pr.vy = -pr.vy * 1.45;
          pr.waveAmp = 0;
          pr.expiresAt = now + 2200;
          pr.sprite.setTint(0x8cf5ff).setScale(pr.sprite.scaleX * 1.25);
          sfx.shieldBlock?.();
          spawnHitSparks(this, wx, wy, { tint: 0x8cf5ff, size: 220, duration: 340 });
          this.hitstop(38);
          this.floatText(wx, wy - 70, t('🛡️ 盾反！', '🛡️ SHIELD PARRY!'), '#8cf5ff');
          if (unlockBounty(G, 'orb_parry')) saveGame();
          continue;
        }
        p.takeDamage(1, wx, wy);
        pr.sprite.destroy();
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  /** 简洁伤害浮字（战斗反馈） */
  floatDamage(x, y, dmg) {
    const label = this.add.text(x + Phaser.Math.Between(-22, 22), y, `-${dmg}`, {
      fontFamily: '"JetBrains Mono",Consolas,monospace',
      fontSize: dmg >= 2 ? '68px' : '56px',
      fontStyle: 'bold',
      color: dmg >= 2 ? '#ffd257' : '#fff7e0',
      stroke: '#3a1f16',
      strokeThickness: 12,
    }).setOrigin(0.5).setDepth(fixedFxDepth(this, 2050));
    this.tweens.add({
      targets: label, y: y - 130, alpha: 0, duration: 540, ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  /** Trauma-driven + comfort-guarded camera shake (`small` | `medium` | `large`) */
  shakeCamera(tier = 'small', durationMs = 80, intensity = 0.0024) {
    if (!loadScreenShakeEnabled()) return;
    addCameraTrauma(this, tier);
    this.cameras?.main?.shake?.(durationMs, intensity);
  }

  /** Comfort-guarded camera flash */
  flashCamera(durationMs = 200, r = 255, g = 232, b = 150) {
    if (!loadScreenShakeEnabled()) return;
    this.cameras?.main?.flash?.(durationMs, r, g, b);
  }

  /** 短暂打击顿帧（hitstop，约 45ms）：真实时钟合并重叠命中，避免提前解除或残留卡死 */
  hitstop(ms = 45) {
    if (this.settling || transitionRunning()) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const res = this._hitstopClock ? this._hitstopClock.trigger(ms, nowPerf) : { remainingMs: ms };
    const waitMs = Math.max(16, Math.round(res.remainingMs || ms));
    if (!this._hitstopActive) {
      this._hitstopActive = true;
      this.physics?.world?.pause?.();
    }
    if (this._hitstopRealTimer) clearTimeout(this._hitstopRealTimer);
    const gen = this._sceneGen;
    this._hitstopRealTimer = setTimeout(() => {
      this._hitstopRealTimer = null;
      if (this._sceneGen !== gen) return;
      this._hitstopActive = false;
      this._hitstopClock?.reset();
      if (this.sys?.isActive?.()) this.physics?.world?.resume?.();
    }, waitMs);
  }

  /** 破坏草丛/木桶（经典塞尔达手感：挥剑割草/破桶并有概率掉落红心） */
  _shatterBreakable(b) {
    b.broken = true;
    sfx.hitEnemy();
    spawnBreakableFlipbook(this, b.x, b.y - 16, b.kind);
    spawnSmokePoof(this, b.x, b.y - 12, b.kind === 'barrel' ? 185 : 150);
    if (b.kind === 'bush') {
      spawnPaintedLeafBurst(this, b.x, b.y - 16, { count: 6, key: 'sf_leaf_mote', spread: 135 });
    } else {
      spawnPaintedLeafBurst(this, b.x, b.y - 16, { count: 5, key: 'sf_petal_mote', tint: 0xc88a4b, spread: 130 });
    }
    if (b.sprite?.body) b.sprite.body.enable = false;
    if (b.kind === 'barrel' && this.solids && b.sprite) this.solids.remove(b.sprite, true, true);
    else if (b.sprite?.active) b.sprite.destroy();
    if (b.shadows) {
      b.shadows.forEach((sh) => sh?.destroy?.());
      b.shadows = null;
    }

    const injured = G.hearts < G.maxHearts;
    const dropChance = injured ? (b.kind === 'barrel' ? 0.45 : 0.30) : (b.kind === 'barrel' ? 0.14 : 0.06);
    if (Math.random() < dropChance) this.spawnHeartDrop(b.x, b.y);
    G.bushSlashCount = (G.bushSlashCount || 0) + 1;
    if (G.bushSlashCount >= 5 && unlockBounty(G, 'bush_harvester')) saveGame();
  }

  /** 挥剑命中判定：攻击矩形检测敌人、可破坏草丛/木桶，以及反弹敌方弹幕 */
  applyAttack(rect, dmg = 1, hitSet = null, opts = {}) {
    let landed = false;
    let parried = false;
    eachGroupMember(this.slimeGroup, (s) => {
      if (!s || !s.active || s.dead) return;
      if (hitSet && hitSet.has(s)) return;
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, s.getBounds())) {
        if (hitSet) hitSet.add(s);
        const before = s.hp;
        s.hurt(dmg, this.player.x, this.player.y, opts);
        if (s.dead || s.hp < before) landed = true;
      }
    });
    // Classic Zelda sword parry: deflect enemy projectiles right back at them!
    for (const pr of (this.enemyProjectiles || [])) {
      if (pr.reflected || !pr.sprite?.active) continue;
      if (Phaser.Geom.Rectangle.Contains(rect, pr.sprite.x, pr.sprite.y)) {
        pr.reflected = true;
        pr.vx = -pr.vx * 1.45;
        pr.vy = -pr.vy * 1.45;
        pr.waveAmp = 0;
        pr.expiresAt = this.time.now + 2200;
        pr.sprite.setTint(0xffe066).setScale(pr.sprite.scaleX * 1.25);
        sfx.shieldBreak();
        spawnHitSparks(this, pr.sprite.x, pr.sprite.y, { tint: 0xffe066, size: 220, duration: 340 });
        this.floatText(pr.sprite.x, pr.sprite.y - 70, t('⚡ 反弹！', '⚡ PARRY!'), '#ffe066');
        if (unlockBounty(G, 'orb_parry')) saveGame();
        parried = true;
      }
    }
    // Interactive Zelda Crystal Beacons: slashing activates 8s Starlight Empowerment (+1 DMG, 1.22x speed)
    // Activating 2 switches in the same lair triggers Dual Crystal Resonance!
    const now = this.time?.now ?? 0;
    let activatedSwitch = null;
    for (const sw of (this.crystalSwitches || [])) {
      if (!sw.sprite?.active || now < sw.cdUntil) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, sw.sprite.getBounds())) {
        sw.cdUntil = now + 14000;
        sw.activatedAt = now;
        activatedSwitch = sw;
        sw.sprite.setTint(0xffe066);
        this.pointLightRig?.setLightColor(sw.lightId, 0xffe066);
        this.time.delayedCall(14000, () => {
          if (sw.sprite?.active) sw.sprite.clearTint();
          this.pointLightRig?.setLightColor(sw.lightId, 0x5be6ff);
        });
        if (this.player) this.player.empowerUntil = now + 8000;
        sfx.pickup();
        spawnGroundImpact(this, sw.x, sw.y, { tint: 0xffe066, size: 280 });
        spawnHitSparks(this, sw.x, sw.y - 40, { tint: 0x80f0ff, size: 240, duration: 480 });
        this.floatText(sw.x, sw.y - 120, t('✨ 星光赋能！攻击+1（8秒）', '✨ Starlight Empowered! +1 DMG (8s)'), '#ffe066');
        if (unlockBounty(G, 'crystal_spark')) saveGame();
      }
    }
    if (activatedSwitch && now > (this._resonanceCdUntil || 0)) {
      const lit = (this.crystalSwitches || []).filter((sw) => sw.activatedAt && now - sw.activatedAt < 9000);
      if (lit.length >= 2) {
        this._resonanceCdUntil = now + 14000;
        sfx.resonance();
        this.flashCamera(220, 255, 232, 150);
        this.shakeCamera('large', 260, 0.005);
        pulseCameraImpact(this, { zoomBump: 0.016, bloomBump: 0.20, durationMs: 170 });
        for (const sw of lit.slice(0, 2)) {
          spawnGroundImpact(this, sw.x, sw.y, { tint: 0x80f0ff, size: 380 });
        }
        // Starlight resonance wave damages minions (2 dmg) and unshielded non-pinned bosses (1 dmg)
        eachGroupMember(this.slimeGroup, (s) => {
          if (!s || !s.active || s.dead) return;
          if (s === this.boss) {
            const shielded = this.ch && cp(this.ch.id).bossShielded;
            if (!shielded && (s.knockUntil || 0) < 1e9) s.hurt(1, activatedSwitch.x, activatedSwitch.y);
          } else {
            s.hurt(2, activatedSwitch.x, activatedSwitch.y);
          }
        });
        this.floatText(this.player.x, this.player.y - 210, t('⚡ 双晶共鸣！全屏星光冲击！', '⚡ Dual Crystal Resonance!'), '#8cf5ff');
      }
    }
    // Sword slash can also open unopened treasure chests, and Step-3 Finisher blasts cracked walls
    for (const it of (this.interactables || [])) {
      if (it.kind === 'chest' && it.alive && it.sprite?.active) {
        if (Phaser.Geom.Intersects.RectangleToRectangle(rect, it.sprite.getBounds())) {
          this.openChest(it);
        }
      } else if (it.kind === 'cracked_wall' && it.alive && !it.planting && opts.comboStep === 3) {
        const box = new Phaser.Geom.Rectangle(it.x - 70, it.y - 40, 140, 140);
        if (Phaser.Geom.Intersects.RectangleToRectangle(rect, box)) {
          this.plantBombOnCrackedWall?.(it);
        }
      }
    }
    // Slashable bushes & barrels
    for (const b of (this.breakables || [])) {
      if (b.broken || !b.sprite?.active) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, b.sprite.getBounds())) {
        this._shatterBreakable(b);
      }
    }
    // Reactive meadow tufts & nearby tree canopies (optional-chained for invariant mockWorld safety!)
    if (this.reactiveTufts?.length || this.treeProps?.length) {
      reactFoliageToAttack(this, rect);
    }
    // Village Training Dummy (optional hands-on 3-hit combo target; safe under mock scenes)
    if (this.trainingDummy?.sprite?.active && (!hitSet || !hitSet.has(this.trainingDummy))) {
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, this.trainingDummy.sprite.getBounds())) {
        if (hitSet) hitSet.add(this.trainingDummy);
        this._hitTrainingDummy(dmg, opts);
        landed = true;
      }
    }
    if (landed || parried) {
      this.hitstop(45);
      this.shakeCamera(parried ? 'medium' : 'small', 70, parried ? 0.004 : 0.0024);
      if (parried || (opts.comboStep === 3 && landed)) {
        pulseCameraImpact(this, { zoomBump: parried ? 0.014 : 0.011, bloomBump: 0.14, durationMs: 135 });
      }
    }
  }

  /** 供纯 JS 模块（如 skills.js）无 Phaser 依赖地触发矩形攻击 */
  applyAttackBox(x, y, w, h, dmg = 1, hitSet = null) {
    this.applyAttack(new Phaser.Geom.Rectangle(x, y, w, h), dmg, hitSet);
  }

  /** 演武木桩受击反馈（不扣血、不致死、弹性摇摆 + 三连斩教学检测） */
  _hitTrainingDummy(dmg = 1, opts = {}) {
    const d = this.trainingDummy;
    if (!d?.sprite?.active) return;
    const step = opts.comboStep || this.player?.comboStep || 1;
    d.hits += 1;
    sfx.hitEnemy();
    spawnHitSparks(this, d.x, d.y - 54, {
      tint: step === 3 ? 0xffe066 : 0xf3c66f,
      size: step === 3 ? 250 : 175,
      duration: 360,
    });
    if (step === 3) {
      spawnGroundImpact(this, d.x, d.y + 10, { tint: 0xffe066, size: 250 });
    }
    if (this.tweens) {
      if (d.wobbleTween) { d.wobbleTween.stop(); d.wobbleTween = null; }
      const dirSign = (this.player?.x ?? d.x) <= d.x ? 1 : -1;
      d.wobbleTween = this.tweens.add({
        targets: d.sprite,
        scaleX: { from: d.baseScaleX, to: d.baseScaleX * (step === 3 ? 1.2 : 1.12) },
        scaleY: { from: d.baseScaleY, to: d.baseScaleY * (step === 3 ? 0.86 : 0.92) },
        angle: { from: 0, to: dirSign * (step === 3 ? 12 : 7) },
        duration: 72,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          d.wobbleTween = null;
          if (d.sprite?.active) {
            d.sprite.setScale(d.baseScaleX, d.baseScaleY);
            d.sprite.setAngle(0);
          }
        },
      });
    }
    this.floatDamage(d.x, d.y - 98, dmg);
    if (step === 3) {
      this.floatText(d.x, d.y - 155, t('✨ 黄金三连斩！', '✨ 3-Hit Finisher!'), '#ffe066');
      this.notifyDojoAction('combo3', d.x, d.y);
    }
  }

  /** 记录诺瓦村新手演武进度（仅第 1 章室外生效；可选引导不阻塞探索） */
  notifyDojoAction(action, fxX = this.player?.x, fxY = this.player?.y, { deferFx = false } = {}) {
    if (!this.dojoState) return;
    const res = recordDojoAction(this.dojoState, action);
    if (!res.changed) return;
    saveDojoState(this.dojoState);
    const payload = { action, ...res, fxX: fxX ?? this.player?.x ?? 0, fxY: fxY ?? this.player?.y ?? 0 };
    if (deferFx) {
      this._pendingDojoFx = payload;
      return;
    }
    this._playDojoFx(payload);
  }

  flushPendingDojoFx() {
    if (!this._pendingDojoFx) return;
    const payload = this._pendingDojoFx;
    this._pendingDojoFx = null;
    this._playDojoFx({
      ...payload,
      fxX: this.player?.x ?? payload.fxX,
      fxY: this.player?.y ?? payload.fxY,
    });
  }

  _playDojoFx({ action, doneCount, justFinishedAll, fxX, fxY }) {
    if (justFinishedAll) {
      sfx.pickup();
      spawnGroundImpact(this, fxX, fxY + 10, { tint: 0xffd257, size: 320 });
      spawnHitSparks(this, fxX, fxY - 40, { tint: 0xfff0a8, size: 280, duration: 580 });
      if (G.hearts < G.maxHearts) {
        healHearts(1);
        sfx.heal();
      }
      this.floatText(
        fxX,
        fxY - 190,
        t('🎯 新手武艺圆满！向北方石门出发吧！', '🎯 Village Dojo Complete! Ready for adventure!'),
        '#ffe066',
      );
      return;
    }
    this.floatText(fxX, fxY - 175, dojoStepToast(action, doneCount, getLang()), '#8cf5ff');
  }

  // ---------- 每帧 ----------
  update(_time, delta) {
    const modalOpen = !!(this.quiz?.isOpen || this.dialogue?.isOpen || this.pauseMenu?.isOpen || this.spellbook?.isOpen || this.worldmap?.isOpen);
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Optional HTML5 Gamepad polling (no-op when no controller is connected)
    const gp = pollStandardGamepad(typeof navigator !== 'undefined' ? navigator : null, this._gpMask || 0);
    this._gpMask = gp.mask;
    if (this.player) {
      this.player.gamepadInput = { moveX: gp.moveX, moveY: gp.moveY, shield: gp.held.shield };
    }
    if (gp.connected && !modalOpen && !this.settling && !transitionRunning()) {
      if (gp.justPressed.pause) this.pauseMenu?.toggle();
      else {
        if (gp.justPressed.interact) this.tryInteract();
        if (gp.justPressed.dash) this.actionBuffer?.press('dash', nowPerf);
        if (gp.justPressed.attack) this.actionBuffer?.press('attack', nowPerf);
        if (gp.justPressed.skill) this.actionBuffer?.press('skill', nowPerf);
        if (gp.justPressed.lift) this.actionBuffer?.press('lift', nowPerf);
      }
    }
    // Drain 115ms buffered actions in fixed priority order (dash > skill > attack > lift)
    if (!modalOpen && !this._hitstopActive && !this.settling && !transitionRunning() && this.actionBuffer?.size()) {
      if (this.actionBuffer.consumeIf('dash', nowPerf, () => this.player?.canDash?.())) {
        this.player.tryDash();
      } else if (this.actionBuffer.consumeIf('skill', nowPerf, () => this.player?.canSkill?.())) {
        this.player.trySkill();
      } else if (this.actionBuffer.consumeIf('attack', nowPerf, () => this.player?.canAttack?.())) {
        this.player.tryAttack();
      } else if (this.actionBuffer.consumeIf('lift', nowPerf, () => !this.player?.dying)) {
        this.tryLiftOrThrow();
      }
    }
    this.player.update(this.keys);
    this._updatePushCrates(delta);
    this._updateThrownBarrels(delta);
    eachGroupMember(this.slimeGroup, (s) => { if (s && s.update && s.active) s.update(); });
    this._updateProjectiles(delta);
    const now = this.time?.now || 0;
    this._updateSpikeTraps(now);
    if (this.reactiveTufts?.length) updateReactiveFoliage(this, this.reactiveTufts, now);
    if (this.dioramaLighting?.enabled) this.dioramaLighting.update(now);
    this.pointLightRig?.update(now * 0.001, this.cameras?.main?.worldView);
    updateAdventureCamera(this, delta, { modalOpen });
    syncVisibleRuneGlows(this);
    syncModalCameraBlur(this, !!(this.pauseMenu?.isOpen || this.spellbook?.isOpen || this.worldmap?.isOpen));
    if (this.mentorScholar?.active) {
      const want = this.dialogue?.isOpen ? 'sf_elder_talk' : 'sf_elder_idle';
      if (this.anims?.exists(want) && this.mentorScholar.anims?.currentAnim?.key !== want) {
        this.mentorScholar.play(want, true);
      }
    }
    if (!this.dialogue?.isOpen) this._activeTownNpc = null;
    this._updateTownNpcs(delta);
    this.updateInteractHint();
    this.compass && this.compass.update();
    this.minimap && this.minimap.update();
  }

  _updateTownNpcs(delta) {
    if (!this.townNpcs?.length) return;
    const dtSec = (delta || 16) / 1000;
    const def = this.def;
    const heroX = this.player?.x;
    const heroY = this.player?.y;
    const canOccupy = (nx, ny) => {
      const tx = Math.floor(nx / 128);
      const ty = Math.floor((ny + 28) / 128);
      const tile = def?.grid?.[ty]?.[tx];
      return tile !== undefined && !def.colliding.includes(tile);
    };
    for (const npc of this.townNpcs) {
      if (!npc.sprite?.active) continue;
      const talking = !!(this.dialogue?.isOpen && this._activeTownNpc === npc);
      const res = stepTownNpc(npc, { heroX, heroY, talking, dtSec, canOccupy });
      if (res.moved) {
        npc.sprite.setPosition(npc.x, npc.y + 42).setDepth(npc.y + 1);
        const sh = npc.shadows || [];
        if (sh.length >= 2) {
          sh[0]?.setPosition(npc.x + 15, npc.y + 54);
          sh[1]?.setPosition(npc.x, npc.y + 46).setDepth(npc.y - 0.8);
        } else if (sh.length === 1) {
          sh[0]?.setPosition(npc.x, npc.y + 46).setDepth(npc.y - 0.8);
        }
      }
      npc.sprite.setFlipX(!!res.flipX);
      if (res.animKey && this.anims?.exists(res.animKey) && npc.sprite.anims?.currentAnim?.key !== res.animKey) {
        npc.sprite.play(res.animKey, true);
      }
    }
  }

  updateInteractHint() {
    const px = this.player.x, py = this.player.y;
    const dist = (x, y) => Phaser.Math.Distance.Between(px, py, x, y);
    let hint = null;
    let promptTarget = null;

    if (this.npc && dist(this.npc.x, this.npc.y) < 300) {
      hint = this.npc.id === 'elder' ? t('按 <kbd>E</kbd> 与长老对话', 'Press <kbd>E</kbd> to talk to the Elder') : t('按 <kbd>E</kbd> 阅读石碑', 'Press <kbd>E</kbd> to read the tablet');
      promptTarget = { x: this.npc.x, y: this.npc.y - 235, label: 'E', key: `npc:${this.npc.id}` };
    } else {
      for (const it of this.interactables) {
        if (it.kind === 'chest' && it.alive && dist(it.x, it.y) < 240) {
          hint = t('按 <kbd>E</kbd> 开启隐藏宝箱', 'Press <kbd>E</kbd> to open treasure chest');
          promptTarget = { x: it.x, y: it.y - 135, label: 'E', key: `chest:${it.id}` };
          break;
        }
        if (it.kind === 'cracked_wall' && it.alive && !it.planting && dist(it.x, it.y + 42) < 210) {
          hint = t('按 <kbd>E</kbd> 安放奥术炸弹', 'Press <kbd>E</kbd> to plant Arcane Bomb');
          promptTarget = { x: it.x, y: it.y - 72, label: 'E', key: `crack:${it.id}` };
          break;
        }
        if (it.kind === 'signpost' && dist(it.x, it.y) < 210) {
          hint = t('按 <kbd>E</kbd> 查看新手演武木牌', 'Press <kbd>E</kbd> to read Training Post');
          promptTarget = { x: it.x, y: it.y - 145, label: 'E', key: 'signpost:dojo' };
          break;
        }
        if (it.kind === 'cottage_door' && it.alive && dist(it.x, it.y) < 155) {
          hint = t(`按 <kbd>E</kbd> 进入${it.labelZh}`, `Press <kbd>E</kbd> to enter ${it.labelEn}`);
          promptTarget = { x: it.x, y: it.y - 125, label: 'E', key: `cottage:${it.to}` };
          break;
        }
        if (it.kind === 'cottage_exit' && it.alive && dist(it.x, it.y) < 150) {
          hint = t('按 <kbd>E</kbd> 离开小屋', 'Press <kbd>E</kbd> to step outside');
          promptTarget = { x: it.x, y: it.y - 96, label: 'E', key: 'cottage:exit' };
          break;
        }
        if (it.kind === 'town_npc' && it.alive && dist(it.x, it.y) < 240) {
          const dlg = TOWN_DIALOGUES[it.dialogId];
          const label = dlg ? t(dlg.nameZh, dlg.nameEn) : t('村民', 'Villager');
          hint = t(`按 <kbd>E</kbd> 与${label}对话`, `Press <kbd>E</kbd> to talk to ${label}`);
          promptTarget = { x: it.x, y: it.y - 155, label: 'E', key: `town:${it.dialogId}` };
          break;
        }
        if (it.kind === 'inspectable' && it.alive && dist(it.x, it.y) < 215) {
          const spec = COTTAGE_INSPECTABLES[it.inspectId];
          const label = spec ? t(spec.nameZh, spec.nameEn) : t('物品', 'Object');
          hint = spec?.restFullHeal
            ? t(`按 <kbd>E</kbd> 在${label}小憩`, `Press <kbd>E</kbd> to rest on ${label}`)
            : spec?.grantsEmpower
              ? t(`按 <kbd>E</kbd> 在${label}淬炼剑刃`, `Press <kbd>E</kbd> to temper blade at ${label}`)
              : spec?.healsTwoHearts
                ? t(`按 <kbd>E</kbd> 品尝${label}`, `Press <kbd>E</kbd> to sample ${label}`)
                : t(`按 <kbd>E</kbd> 翻阅${label}`, `Press <kbd>E</kbd> to inspect ${label}`);
          promptTarget = { x: it.x, y: it.y - 140, label: 'E', key: `inspect:${it.inspectId}` };
          break;
        }
        if (it.kind === 'rune' && dist(it.x, it.y) < INTERACT_RUNE_RADIUS) {
          hint = it.alive ? t('按 <kbd>E</kbd> 解读符文石', 'Press <kbd>E</kbd> to read the rune stone') : null;
          if (it.alive) promptTarget = { x: it.x, y: it.y - 268, label: 'E', key: `rune:${it.qid}` };
          break;
        }
        if (it.kind === 'doorlink' && it.locked && dist(it.x, it.y) < 280) {
          hint = t(`按 <kbd>E</kbd> 检查${localizeDoorLabel(it.prop, this.ch) || '封印之门'}`, `Press <kbd>E</kbd> to inspect the ${localizeDoorLabel(it.prop, this.ch) || 'Sealed Gate'}`);
          promptTarget = { x: it.x, y: it.y - 230, label: 'E', key: `door:${it.x}` };
          break;
        }
      }
    }
    if (!hint && this.gate && !cp(this.ch.id).gateOpen && dist(this.gate.x, this.gate.y + 140) < INTERACT_GATE_RADIUS) {
      hint = t('按 <kbd>E</kbd> 检查石门', 'Press <kbd>E</kbd> to inspect the stone gate');
      promptTarget = { x: this.gate.x, y: this.gate.y - 140, label: 'E', key: 'gate' };
    }
    if (!hint && this.player?.carryingProp) {
      hint = t('按 <kbd>F</kbd> / <kbd>J</kbd> 投掷木桶', 'Press <kbd>F</kbd> / <kbd>J</kbd> to hurl barrel');
    } else if (!hint) {
      const barrel = findNearestLiftableBarrel(this.breakables, px, py);
      if (barrel) {
        hint = t('按 <kbd>F</kbd> 举起木桶', 'Press <kbd>F</kbd> to lift barrel');
        promptTarget = {
          x: barrel.x,
          y: barrel.y - 96,
          label: 'F',
          key: `barrel:${Math.round(barrel.x)}_${Math.round(barrel.y)}`,
        };
      }
    }
    this.hud.hint(hint);
    if (this.worldPrompt) {
      const blocked = this.quiz?.isOpen || this.dialogue?.isOpen || this.pauseMenu?.isOpen || this.worldmap?.isOpen || this.spellbook?.isOpen || isTaConsoleOpen() || this.settling || this.transitioning;
      if (promptTarget && !blocked) this.worldPrompt.show(promptTarget.x, promptTarget.y, promptTarget.label, promptTarget.key);
      else this.worldPrompt.hide();
    }
  }

  // ---------- 子类可覆写的钩子 ----------
  talkToElder() {}
  breakBossShield() {}
  onBossDefeated() {}
  onSceneCreated() {}
  /** 封印之门被检查时触发（如：函数之森里集齐碎片即可当场解锁） */
  onDoorLocked(it) {
    this.dialogue.say({
      name: localizeDoorLabel(it.prop, this.ch) || t('封印之门', 'Sealed Gate'),
      lines: localizeLockLines(it.prop, this.ch) || [t('一道魔法封印挡住了去路……', 'A magical seal blocks the way…')],
    });
  }
}
