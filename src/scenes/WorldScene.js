// ============================================================
// WorldScene：世界场景基类
// 负责：瓦片地图构建、道具生成、玩家/史莱姆、攻击判定、
//       交互系统（符文石/NPC/石门）、传送门、HUD 与 UI
// ============================================================
import Phaser from 'phaser';
import { eachGroupMember } from '../core/groupIter.js';
import { G, updateHud, healHearts, addShards, addCoins, markRuneSolved, cp, meetsRequires } from '../core/state.js';
import { getRelicModifiers } from '../core/relics.js';
import { unlockBounty } from '../core/bounties.js';
import {
  ACTION_BUFFER_MS,
  createActionBuffer,
  createHitstopClock,
  loadScreenShakeEnabled,
  pollStandardGamepad,
} from '../core/gameFeel.js';
import { loadDioramaFxEnabled } from '../core/dungeonPuzzles.js';
import { loadPerfTierPref, resolvePerfSettings } from '../core/performanceTier.js';
import { loadDeferredAnimSheets, createAnimSheetAnims } from '../assets/animSheets.js';
import {
  stepWorldPushCrates,
  tryWorldLiftOrThrow,
  liftWorldBarrel,
  throwWorldBarrel,
  detonateWorldBarrel,
  stepWorldThrownBarrels,
  stepWorldSpikeTraps,
  spawnWorldProjectile,
  clearWorldProjectiles,
  stepWorldProjectiles,
  igniteWorldBrazier,
  spawnWorldHeroArrow,
  stepWorldHeroArrows,
  stepWorldCliffLedges,
  spawnWorldBoomerang,
  stepWorldBoomerang,
  triggerTimedSwitch,
  stepWorldDungeonGadgets,
} from './worldHazards.js';
import { stepTownNpc } from '../data/cottageInteriors.js';
import { spawnWorldProp } from './worldProps.js';
import {
  tryWorldInteract,
  openWorldChest,
  collectWorldHeartPiece,
  plantWorldBombOnCrackedWall,
  stepWorldTownNpcs,
  updateWorldInteractHint,
  spawnWorldHeartDrop,
  spawnWorldPotionDrop,
  spawnWorldSapphirePotionDrop,
  spawnWorldCoinDrop,
  stepWorldPickupMagnet,
  stepContextualActionRibbons,
  triggerWorldHeroHoist,
  shatterWorldBreakable,
} from './worldInteractions.js';
import {
  loadDojoState,
  saveDojoState,
  recordDojoAction,
  dojoStepToast,
} from '../core/trainingDojo.js';
import { Player } from '../entities/Player.js';
import { Slime } from '../entities/Slime.js';
import { BossSlime } from '../entities/BossSlime.js';
import { pollTouchControls } from '../ui/TouchControls.js';
import { BossSnake } from '../entities/BossSnake.js';
import { BossCaster } from '../entities/BossCaster.js';
import { BossTitan } from '../entities/BossTitan.js';
import { BossMirror } from '../entities/BossMirror.js';
import { BossMossGuardian } from '../entities/BossMossGuardian.js';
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
import { bgm } from '../audio/bgm.js';
import { foley, resolveSceneAmbience } from '../audio/foley.js';
import {
  wipeTransition, transitionRunning, transitionPhase, currentTransitionId, cancelTransition,
  projectWorldToScreenPct,
} from '../ui/wipe.js';
import { T } from '../data/maps.js';
import { makeGroundTexture, makeIndoorForegroundTexture } from '../textures/ground.js';
import { renderCliffOverlay } from '../textures/nliCliffs.js';
import { mountOutdoorElevation } from '../textures/elevationTiers.js';
import { NLI_GROUND_PROFILES } from '../textures/nliGroundProfiles.js';
import { t, L, getLang, localizeDoorLabel, localizeLockLines, localizeLockHint } from '../core/i18n.js';
import { initNliDisplay, fixedFxDepth } from '../display/nliDisplay.js';
import {
  decorateDioramaDungeon, attachPortalVortex,
  spawnGroundImpact, spawnHitSparks, spawnSmokePoof, spawnBreakableFlipbook, spawnPickupFlipbook,
} from '../display/softVfx.js';
import {
  attachSunbeams, spawnOutdoorLife, attachLivingWater, WorldPromptBubble,
} from '../display/dioramaVfx.js';
import { DioramaLighting } from '../display/dioramaLighting.js';
import { hardcoreModifiers } from '../core/combat.js';
import {
  attachCameraPostFx, syncModalCameraBlur, pulseCameraImpact,
  initAdventureCamera, updateAdventureCamera, focusCameraMoment, addCameraTrauma,
  attachWaterCausticsShader, attachAstronomyBackdrop, attachForegroundParallax, syncVisibleRuneGlows,
  retireObjectGpuFx, createDioramaPointLightRig, attachChamberDarknessMask,
  loadTimeOfDayPref, resolveOutdoorTimeOfDay, TIME_OF_DAY_PRESETS, resolveSceneCameraZoom,
} from '../display/phaser4Fx.js';
import { attachBiomeWeather } from '../display/dioramaWeather.js';
import {
  initReactiveFoliage, updateReactiveFoliage, reactFoliageToAttack, spawnPaintedLeafBurst,
} from '../display/worldReactivity.js';
import { createInputModeTracker } from '../core/laptopUx.js';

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

  preload() {
    if (this.scene?.key && this.scene.key !== 'Village') loadDeferredAnimSheets(this);
  }

  create() {
    createAnimSheetAnims(this);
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
    this.astronomyBackdrop = attachAstronomyBackdrop(this, def);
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
    this.mentorScholarPatrol = null;
    this.townNpcs = [];
    this._activeTownNpc = null;
    this.braziers = [];
    this.heroArrows = [];
    this.heroBoomerang = null;
    this.crackedFloors = [];
    this.timedSwitches = [];
    this.worldPickups = [];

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
    mountOutdoorElevation(this, def);
    this.reactiveTufts = initReactiveFoliage(this, def);

    // ---------- 史莱姆 ----------
    this.slimeGroup = this.physics.add.group();
    (def.slimes || []).forEach((s) => this.slimeGroup.add(new Slime(this, s.x, s.y, s.variant)));
    this.physics.add.collider(this.slimeGroup, this.tileBodies);
    this.physics.add.collider(this.slimeGroup, this.solids);
    this.physics.add.collider(this.slimeGroup, this.slimeGroup);
    this.physics.add.overlap(this.player, this.slimeGroup, (pl, s) => {
      if (!s.dead && (s.isBoss || !pl.clearsFloorHazards?.())) pl.takeDamage(1, s.x, s.y);
    });
    if (def.boss) {
      const BossMap = {
        snake: BossSnake,
        caster: BossCaster,
        titan: BossTitan,
        dragon: BossTitan,
        mirror: BossMirror,
        moss_guardian: BossMossGuardian,
        crimson_knight: BossSlime,
        slime: BossSlime,
      };
      const BossCtor = BossMap[def.boss.type] || BossSlime;
      this.boss = new BossCtor(this, def.boss.x, def.boss.y, { variant: def.boss.type });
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
    cam.setZoom(resolveSceneCameraZoom({ isCottageInterior: !!this.isCottageInterior, isLair: !!this.isLair, isBossRush: !!this.isBossRush }));
    cam.startFollow(this.player, true, 0.12, 0.12);
    if (def.ambient) cam.setBackgroundColor(def.ambient);
    this.phaser4CameraFx = attachCameraPostFx(this, def, Phaser);
    this.foregroundParallax = attachForegroundParallax(this, def);
    this.biomeWeather = attachBiomeWeather(this, def);
    this.darknessMask = attachChamberDarknessMask(this, def, Phaser);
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
    foley.setAmbience(resolveSceneAmbience({ key: def.key || this.scene.key, isLair: !!this.isLair, isBossRush: !!this.isBossRush, isCottageInterior: !!this.isCottageInterior, chId: this.ch?.id || 1 }));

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
    this.applyTimeOfDayPref(loadTimeOfDayPref());
    this.applyPerformanceTier(loadPerfTierPref(), { autoDetectedLow: !!window?.__PYQUEST_AUTO_LOW_PERF__ });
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
      this.astronomyBackdrop && this.astronomyBackdrop.destroy();
      this.astronomyBackdrop = null;
      this.foregroundParallax && this.foregroundParallax.destroy();
      this.foregroundParallax = null;
      this.biomeWeather && this.biomeWeather.destroy();
      this.biomeWeather = null;
      if (this._toastTimer) { clearTimeout(this._toastTimer); this._toastTimer = null; }
      if (typeof document !== 'undefined') document.getElementById('hud-toast')?.classList.remove('show');
      this.darknessMask && this.darknessMask.destroy();
      this.darknessMask = null;
      this.pointLightRig && this.pointLightRig.destroy();
      this.pointLightRig = null;
      this.phaser4CameraFx = null;
      this.waterCaustics = [];
      this.reactiveTufts = [];
      this.treeProps = [];
      this.mentorScholar = null;
      this.mentorScholarPatrol = null;
      this.townNpcs = [];
      this._activeTownNpc = null;
      this.braziers = [];
      this.pushCrates = [];
      this.pressurePlates = [];
      this.spikeTraps = [];
      this.crackedFloors = [];
      this.timedSwitches = [];
      this.cliffLedges = [];
      this._activeLedgeHop = null;
      this._ledgeHoldMs = 0;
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
    this.inputMode = createInputModeTracker('keyboard');
    this.keys = this.input.keyboard.addKeys({
      up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
      w: 'W', a: 'A', s: 'S', d: 'D', e: 'E', f: 'F', j: 'J', space: 'SPACE', m: 'M', l: 'L', c: 'C',
    });
    this.input.keyboard.on('keydown', () => this.inputMode?.recordKeyboard());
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
    this.input.keyboard.on('keydown-U', () => bufferOrRun('jump', () => this.player.tryJump()));
    this.input.keyboard.on('keydown-Z', () => bufferOrRun('jump', () => this.player.tryJump()));
    this.input.keyboard.on('keydown-I', () => bufferOrRun('bow', () => this.player.tryBow()));
    this.input.keyboard.on('keydown-X', () => bufferOrRun('bow', () => this.player.tryBow()));
    this.input.keyboard.on('keydown-O', () => bufferOrRun('boomerang', () => this.player.tryBoomerang()));
    this.input.keyboard.on('keydown-V', () => bufferOrRun('boomerang', () => this.player.tryBoomerang()));
    this.input.keyboard.on('keydown-Q', () => bufferOrRun('skill', () => this.player.trySkill()));
    this.input.keyboard.on('keydown-H', () => {
      if (modalBlocked() || this.settling || transitionRunning()) return;
      this.pauseMenu?.toggle();
    });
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
    spawnWorldProp(this, p);
  }

  // ---------- 交互 ----------
  tryInteract() {
    tryWorldInteract(this);
  }

  openChest(it) {
    openWorldChest(this, it);
  }

  collectHeartPiece(it) {
    return collectWorldHeartPiece(this, it);
  }

  /** Toggle Diorama tilt-shift WebGL grading & CSS lens overlay live without touching save v2 */
  applyDioramaFxPref(enabled = loadDioramaFxEnabled()) {
    const perf = resolvePerfSettings(loadPerfTierPref(), { autoDetectedLow: !!window?.__PYQUEST_AUTO_LOW_PERF__ });
    const on = !!enabled && !perf.lowPower;
    this.phaser4CameraFx?.setEnabled?.(on);
    this.astronomyBackdrop?.setEnabled?.(on);
    this.foregroundParallax?.setEnabled?.(on);
    this.biomeWeather?.setEnabled?.(on && perf.enableWeather);
    this.darknessMask?.setEnabled?.(on);
    if (this._lensEl) {
      this._lensEl.style.display = on ? '' : 'none';
      // Disable CSS tilt-shift double-blur whenever native WebGL FilterDioramaGrade is active (<= 3 layers!)
      this._lensEl.classList.toggle('webgl-grade-active', Boolean(on && this.phaser4CameraFx?.isEnabled?.()));
    }
  }

  /** Apply Low-Power / High Performance Tier live (Phase 0.5) */
  applyPerformanceTier(tier = loadPerfTierPref(), { autoDetectedLow = !!window?.__PYQUEST_AUTO_LOW_PERF__ } = {}) {
    const perf = resolvePerfSettings(tier, { autoDetectedLow });
    this._perfSettings = perf;
    this.pointLightRig?.setIntensityMultiplier?.(perf.enablePointLights ? 1 : 0);
    if (this.pointLightRig?.layer) this.pointLightRig.layer.setVisible?.(perf.enablePointLights);
    const outOn = !perf.lowPower;
    if (this.player?._p4Outline) this.player._p4Outline.setActive?.(outOn);
    eachGroupMember(this.slimeGroup, (s) => { if (s?._p4Outline) s._p4Outline.setActive?.(outOn); });
    this.applyDioramaFxPref(loadDioramaFxEnabled());
    if (typeof this.game?.loop?.setFPSLimit === 'function') this.game.loop.setFPSLimit(perf.fpsLimit);
    return perf;
  }

  /** Apply Time-of-Day atmosphere (day / golden / twilight) on outdoor dioramas live (Pass 55 / M75) */
  applyTimeOfDayPref(mode = loadTimeOfDayPref()) {
    if (this.def?.ambient) return null;
    const tod = resolveOutdoorTimeOfDay(this.def?.key, mode);
    this.phaser4CameraFx?.setTimeOfDay?.(tod);
    const tp = TIME_OF_DAY_PRESETS[tod] || TIME_OF_DAY_PRESETS.day;
    this.pointLightRig?.setIntensityMultiplier?.(tp.lightScale);
    return tod;
  }

  /** Plant an Arcane Bomb (sf_item_bomb) on a dungeon cracked wall -> 4f explosion & hidden niche */
  plantBombOnCrackedWall(it) {
    plantWorldBombOnCrackedWall(this, it);
  }

  /** Step pushable dungeon crates and snap/trigger floor pressure plates */
  _updatePushCrates(delta) {
    stepWorldPushCrates(this, delta);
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
      slotId: it.qid,
      onCorrect: ({ qid } = {}) => {
        const solvedId = qid || q.id;
        markRuneSolved(it.qid, solvedId); // 槽位破解 + 题目记为已用
        if (G.firstTrySolved?.has?.(solvedId)) addCoins(2);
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
  /** Quiet HUD status line (Rule 7: zero washed-out world-space text inside the game camera) */
  floatText(_x, _y, text, color = '#fff7df') {
    if (!text || typeof document === 'undefined') return;
    const el = document.getElementById('hud-toast');
    if (!el) return;
    el.textContent = String(text);
    el.style.color = color || '#fff7df';
    el.classList.add('show');
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { this._toastTimer = null; el.classList.remove('show'); }, 1650);
  }

  spawnHeartDrop(x, y) { spawnWorldHeartDrop(this, x, y); }
  spawnPotionDrop(x, y) { spawnWorldPotionDrop(this, x, y); }
  spawnSapphirePotionDrop(x, y) { spawnWorldSapphirePotionDrop(this, x, y); }
  spawnCoinDrop(x, y, amount = 1) { spawnWorldCoinDrop(this, x, y, amount); }

  /** Non-blocking celebratory overhead treasure / quest-key hoist */
  triggerHeroHoist(texKey = 'sf_quest_key', tint = null) {
    triggerWorldHeroHoist(this, texKey, tint);
  }

  /** F key: lift nearest unbroken barrel overhead OR hurl currently carried barrel */
  tryLiftOrThrow() {
    return tryWorldLiftOrThrow(this);
  }

  liftBarrel(b) {
    liftWorldBarrel(this, b);
  }

  throwCarriedBarrel() {
    throwWorldBarrel(this);
  }

  _detonateThrownBarrel(tb, gx, gy) {
    detonateWorldBarrel(this, tb, gx, gy);
  }

  _updateThrownBarrels(delta) {
    stepWorldThrownBarrels(this, delta);
  }

  /** Rhythmic 3-phase dungeon floor spike traps (retracted -> glint telegraph -> extended) */
  _updateSpikeTraps(now) {
    stepWorldSpikeTraps(this, now);
  }

  spawnSlime(x, y, variant = 'red') {
    this.slimeGroup.add(new Slime(this, x, y, variant));
  }

  /** 生成可闪避的敌方投射物（Goblin 石子 sf_proj_rock / BossCaster 弹幕 sf_proj_orb） */
  spawnEnemyProjectile(x, y, angle, opts) {
    spawnWorldProjectile(this, x, y, angle, opts);
  }

  /** 星辰弓箭矢（可越过深渊点燃火盆或远程击敌） */
  spawnHeroArrow(x, y, facing, empowered = false) {
    spawnWorldHeroArrow(this, x, y, facing, empowered);
  }

  /** 疾风回旋镖（眩晕敌人、跨渊切开关、卷回宝物） */
  spawnHeroBoomerang(x, y, facing) {
    spawnWorldBoomerang(this, x, y, facing);
  }

  _clearProjectiles() {
    clearWorldProjectiles(this);
  }

  _updateProjectiles(delta) {
    stepWorldProjectiles(this, delta);
  }

  /** Rule 6: No floating damage numbers — hits read cleanly via flash, hitstop, recoil & SFX */
  floatDamage() {}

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

  /** 破坏草丛/木桶/陶罐 */
  _shatterBreakable(b) {
    shatterWorldBreakable(this, b);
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
      } else if (s.tryHitTailWeakpointRect?.(rect, dmg, this.player.x, this.player.y, opts)) {
        if (hitSet) hitSet.add(s);
        landed = true;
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
        if (this.player) {
          const bonus = getRelicModifiers(G).empowerBonusMs || 0;
          this.player.empowerUntil = Math.max(this.player.empowerUntil || 0, now + 8000 + bonus);
        }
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
        this.spawnSapphirePotionDrop?.(activatedSwitch.x, activatedSwitch.y + 84);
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
    // Sword slash or Python Q-skill ignites unlit Dungeon Braziers & flips Timed Switches
    for (const br of (this.braziers || [])) {
      if (br.lit || !br.sprite?.active) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, br.sprite.getBounds())) {
        igniteWorldBrazier(this, br);
      }
    }
    for (const ts of (this.timedSwitches || [])) {
      if (ts.completed || !ts.sprite?.active) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, ts.sprite.getBounds())) {
        triggerTimedSwitch(this, ts);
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
      this.hitstop(parried || opts.comboStep === 3 ? 115 : 68);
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
    // Optional HTML5 Gamepad + auto-detecting Touch Virtual Gamepad polling
    const gp = pollStandardGamepad(typeof navigator !== 'undefined' ? navigator : null, this._gpMask || 0);
    this._gpMask = gp.mask;
    if (gp.connected && (Math.hypot(gp.moveX, gp.moveY) > 0.25 || gp.mask !== 0)) {
      this.inputMode?.recordGamepad(true);
    }
    const tc = pollTouchControls({ hasActiveWorld: true, modalOpen: !!(modalOpen || this.settling || transitionRunning()) });
    if (this.player) {
      this.player.gamepadInput = {
        moveX: tc.moveX || gp.moveX,
        moveY: tc.moveY || gp.moveY,
        shield: !!(gp.held.shield || tc.held.shield),
        attack: !!tc.held.attack,
        dash: !!tc.held.dash,
      };
    }
    if ((gp.connected || tc.active) && !modalOpen && !this.settling && !transitionRunning()) {
      if (gp.justPressed.pause || tc.justPressed.pause) this.pauseMenu?.toggle();
      else {
        if (gp.justPressed.interact || tc.justPressed.interact) this.tryInteract();
        if (gp.justPressed.dash || tc.justPressed.dash) this.actionBuffer?.press('dash', nowPerf);
        if (tc.justPressed.jump) this.actionBuffer?.press('jump', nowPerf);
        if (gp.justPressed.attack || tc.justPressed.attack) this.actionBuffer?.press('attack', nowPerf);
        if (tc.justPressed.bow) this.actionBuffer?.press('bow', nowPerf);
        if (tc.justPressed.boomerang) this.actionBuffer?.press('boomerang', nowPerf);
        if (gp.justPressed.skill || tc.justPressed.skill) this.actionBuffer?.press('skill', nowPerf);
        if (gp.justPressed.lift) this.actionBuffer?.press('lift', nowPerf);
      }
    }
    // Drain 115ms buffered actions in fixed priority order (dash > jump > skill > attack > bow > lift)
    if (!modalOpen && !this._hitstopActive && !this.settling && !transitionRunning() && this.actionBuffer?.size()) {
      if (this.actionBuffer.consumeIf('dash', nowPerf, () => this.player?.canDash?.())) {
        this.player.tryDash();
      } else if (this.actionBuffer.consumeIf('jump', nowPerf, () => this.player?.canJump?.())) {
        this.player.tryJump();
      } else if (this.actionBuffer.consumeIf('skill', nowPerf, () => this.player?.canSkill?.())) {
        this.player.trySkill();
      } else if (this.actionBuffer.consumeIf('attack', nowPerf, () => this.player?.canAttack?.())) {
        this.player.tryAttack();
      } else if (this.actionBuffer.consumeIf('bow', nowPerf, () => this.player?.canBow?.())) {
        this.player.tryBow();
      } else if (this.actionBuffer.consumeIf('boomerang', nowPerf, () => this.player?.canBoomerang?.())) {
        this.player.tryBoomerang();
      } else if (this.actionBuffer.consumeIf('lift', nowPerf, () => !this.player?.dying)) {
        this.tryLiftOrThrow();
      }
    }
    this.player.update(this.keys);
    stepWorldCliffLedges(this, delta);
    this._updatePushCrates(delta);
    this._updateThrownBarrels(delta);
    let enemyEngaged = false;
    eachGroupMember(this.slimeGroup, (s) => {
      if (s && s.update && s.active) {
        s.update();
        if (!s.dead && !s.isBoss && this.player && !this.player.dying) {
          const d = Math.hypot(s.x - this.player.x, s.y - this.player.y);
          if (d < (s.chaseRange || 840) * 0.92) enemyEngaged = true;
        }
      }
    });
    bgm.setCombatActive?.(enemyEngaged && !modalOpen, Date.now());
    this._updateProjectiles(delta);
    stepWorldPickupMagnet(this, delta);
    stepWorldHeroArrows(this, delta);
    stepWorldBoomerang(this, delta);
    const now = this.time?.now || 0;
    this._updateSpikeTraps(now);
    stepWorldDungeonGadgets(this, delta, now);
    stepContextualActionRibbons(this, now);
    if (this.reactiveTufts?.length) updateReactiveFoliage(this, this.reactiveTufts, now);
    if (this.dioramaLighting?.enabled) this.dioramaLighting.update(now);
    this.astronomyBackdrop?.update?.((delta || 16) * 0.001);
    this.biomeWeather?.update?.((delta || 16) * 0.001);
    this.darknessMask?.update?.();
    this.pointLightRig?.update(now * 0.001, this.cameras?.main?.worldView);
    updateAdventureCamera(this, delta, { modalOpen });
    syncVisibleRuneGlows(this);
    syncModalCameraBlur(this, !!(this.pauseMenu?.isOpen || this.spellbook?.isOpen || this.worldmap?.isOpen));
    if (this.mentorScholarPatrol?.sprite?.active) {
      const m = this.mentorScholarPatrol;
      const talking = !!this.dialogue?.isOpen;
      const res = stepTownNpc(m, {
        heroX: this.player?.x,
        heroY: this.player?.y,
        talking,
        dtSec: (delta || 16) / 1000,
      });
      if (res.moved) {
        m.sprite.setPosition(m.x, m.y + 42).setDepth(m.y + 8);
        if (m.shadows?.contact?.active) m.shadows.contact.setPosition(m.x, m.y + 46).setDepth(m.y + 6.5);
        if (m.shadows?.sun?.active) m.shadows.sun.setPosition(m.x + 16, m.y + 52).setDepth(m.y + 6.2);
      }
      m.sprite.setFlipX(!!res.flipX);
      if (res.animKey && this.anims?.exists(res.animKey) && m.sprite.anims?.currentAnim?.key !== res.animKey) {
        m.sprite.play(res.animKey, true);
      }
    } else if (this.mentorScholar?.active) {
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
    stepWorldTownNpcs(this, delta);
  }

  updateInteractHint() {
    updateWorldInteractHint(this);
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
