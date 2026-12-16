// ============================================================
// BossRushScene: 5-Stage Post-Game Boss Rush Gauntlet
// - Fight all 5 Boss archetypes back-to-back with unshielded combat
// - Live speedrun timer (MM:SS.d), +2 ❤ heal between stages,
//   2 Crystal Beacons for Starlight Empowerment & Dual Resonance
// - Snapshots & restores campaign state so save v2 is NEVER touched
// ============================================================
import { G, updateHud, healHearts } from '../core/state.js';
import { setSaveSuspended } from '../core/save.js';
import {
  BOSS_RUSH_STAGES,
  formatRushTime,
  computeBossRushRank,
  loadBossRushBest,
  saveBossRushRecord,
} from '../core/bossRush.js';
import { T } from '../data/maps.js';
import { WorldScene } from './WorldScene.js';
import { BossSlime } from '../entities/BossSlime.js';
import { BossSnake } from '../entities/BossSnake.js';
import { BossCaster } from '../entities/BossCaster.js';
import { BossTitan } from '../entities/BossTitan.js';
import { BossMirror } from '../entities/BossMirror.js';
import { sfx } from '../audio/sfx.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';
import { emitBossHp } from '../ui/BossBar.js';
import { spawnGroundImpact, spawnHitSparks } from '../display/softVfx.js';

const BOSS_CTOR = {
  slime: BossSlime,
  snake: BossSnake,
  caster: BossCaster,
  titan: BossTitan,
  mirror: BossMirror,
};

const pc = (n) => n * 128 + 64;

function buildBossRushArena(stage) {
  const w = 24;
  const h = 18;
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => T.DFLOOR));
  for (let x = 0; x < w; x++) { grid[0][x] = T.DWALL; grid[h - 1][x] = T.DWALL; }
  for (let y = 0; y < h; y++) { grid[y][0] = T.DWALL; grid[y][w - 1] = T.DWALL; }

  const torches = [
    [3, 2], [w - 4, 2], [3, h - 3], [w - 4, h - 3], [Math.floor(w / 2), 2],
  ].map(([tx, ty]) => ({ type: 'torch', x: pc(tx), y: pc(ty) + 32 }));

  return {
    key: 'BossRush',
    name: '星辰斗技场',
    w,
    h,
    grid,
    colliding: [T.DWALL, T.VOID],
    ambient: 0x201736,
    spawns: { start: { x: pc(12), y: pc(13.5) } },
    props: [
      ...torches,
      { type: 'lantern', x: pc(5), y: pc(4) },
      { type: 'lantern', x: pc(w - 6), y: pc(4) },
      { type: 'lantern', x: pc(5), y: pc(h - 4) },
      { type: 'lantern', x: pc(w - 6), y: pc(h - 4) },
      { type: 'pillar', x: pc(6), y: pc(9) },
      { type: 'pillar', x: pc(w - 7), y: pc(9) },
      { type: 'crystal_switch', x: pc(5), y: pc(13) },
      { type: 'crystal_switch', x: pc(w - 6), y: pc(13) },
    ],
    slimes: [],
    boss: { type: stage.type, x: pc(12), y: pc(5.2) },
    portals: [],
  };
}

export default class BossRushScene extends WorldScene {
  constructor() {
    super('BossRush');
    this.isBossRush = true;
    this.isLair = true;
  }

  init(data) {
    this.spawnKey = 'start';
    this.returnScene = data?.returnScene || null;
    this.returnSpawn = data?.returnSpawn || 'start';
  }

  create() {
    // Snapshot campaign state & suspend campaign saves so Boss Rush is 100% non-destructive
    this._campaignSnap = {
      current: G.current,
      hearts: G.hearts,
      maxHearts: G.maxHearts,
      progress: JSON.parse(JSON.stringify(G.progress)),
    };
    setSaveSuspended(true);

    // Grant full HP (at least 6 hearts) and ensure Ch.6 scipy Starfall Nova is available (or Ch.9+ if already unlocked)
    G.maxHearts = Math.max(G.maxHearts || 6, 6);
    G.hearts = G.maxHearts;
    if (G.progress[5]) G.progress[5].done = true;
    if (G.progress[11]) {
      G.progress[11].bossShielded = false;
      G.progress[11].bossDefeated = false;
      G.progress[11].done = false;
    }

    this.stageIdx = 0;
    this.rushDamage = 0;
    this.rushElapsedMs = 0;
    this.rushEnded = false;
    this._stageTimers = [];

    const s0 = BOSS_RUSH_STAGES[0];
    this.ch = {
      id: 11,
      week: 11,
      isBossRush: true,
      fieldKey: 'BossRush',
      lairKey: 'BossRush',
      title: 'BOSS 车轮战',
      fieldName: '星辰斗技场',
      lairName: '星辰斗技场',
      bossName: s0.nameZh,
      bossNameZh: s0.nameZh,
      bossNameEn: s0.nameEn,
      shardsNeeded: 3,
      shardLabel: '星徽',
      theme: { layout: 'sanctum', lairAmbient: 0x201736 },
    };
    this.mapDef = buildBossRushArena(s0);

    super.create();

    this.rushHudEl = document.getElementById('bossrush-hud');
    this.rushModalEl = document.getElementById('bossrush-backdrop');
    this.shardWrapEl = document.getElementById('shard-count');
    this.objWrapEl = document.getElementById('objective');
    if (this.shardWrapEl) this.shardWrapEl.style.display = 'none';
    if (this.objWrapEl) this.objWrapEl.style.display = 'none';
    if (this.rushHudEl) this.rushHudEl.classList.add('show');
    this._renderRushHud();

    bgm.setTrack('boss');
    emitBossHp();
    this.floatText(this.player.x, this.player.y - 190, t(`⚔️ ${s0.subZh}：${s0.nameZh}`, `⚔️ ${s0.subEn}: ${s0.nameEn}`), '#ffe066');

    this.events.once('shutdown', () => {
      this._stageTimers.forEach((id) => clearTimeout(id));
      this._stageTimers = [];
      if (this.rushHudEl) this.rushHudEl.classList.remove('show');
      if (this.rushModalEl) this.rushModalEl.classList.remove('show');
      if (this.shardWrapEl) this.shardWrapEl.style.display = '';
      if (this.objWrapEl) this.objWrapEl.style.display = '';
      this._restoreCampaign();
    });
  }

  _restoreCampaign() {
    if (!this._campaignSnap) return;
    const snap = this._campaignSnap;
    this._campaignSnap = null;
    G.current = snap.current;
    G.maxHearts = snap.maxHearts;
    G.hearts = Math.min(snap.hearts, snap.maxHearts);
    G.progress = snap.progress;
    setSaveSuspended(false);
    updateHud();
  }

  _renderRushHud() {
    if (!this.rushHudEl) return;
    const stage = BOSS_RUSH_STAGES[this.stageIdx] || BOSS_RUSH_STAGES[0];
    this.rushHudEl.textContent = t(
      `⚔️ 第 ${stage.stage} / ${BOSS_RUSH_STAGES.length} 关 · ⏱ ${formatRushTime(this.rushElapsedMs)}`,
      `⚔️ Stage ${stage.stage} / ${BOSS_RUSH_STAGES.length} · ⏱ ${formatRushTime(this.rushElapsedMs)}`,
    );
  }

  update(time, delta) {
    super.update(time, delta);
    if (!this.rushEnded && !this.settling && !this.pauseMenu?.isOpen) {
      this.rushElapsedMs += Math.min(delta || 16, 100);
      this._renderRushHud();
    }
  }

  onPlayerDamaged(amount) {
    this.rushDamage += amount;
  }

  onPlayerDeath() {
    if (this.rushEnded) return;
    this.rushEnded = true;
    this.settling = true;
    this._clearProjectiles();
    this.scene.pause();
    this._showRushResult({ cleared: false });
  }

  onBossDefeated() {
    if (this.rushEnded) return;
    this._clearProjectiles();
    // Clear leftover minions between gauntlet rounds
    this.slimeGroup?.children?.iterate((s) => {
      if (s && s.active && !s.isBoss && !s.dead) {
        s.dead = true;
        if (s.shadow) s.shadow.destroy();
        if (s.hpBar) s.hpBar.destroy();
        s.destroy();
      }
    });

    if (this.stageIdx + 1 < BOSS_RUSH_STAGES.length) {
      this.stageIdx += 1;
      const next = BOSS_RUSH_STAGES[this.stageIdx];
      healHearts(2);
      sfx.heal();
      spawnGroundImpact(this, this.player.x, this.player.y, { tint: 0xffd257, size: 320 });
      this.floatText(
        this.player.x,
        this.player.y - 180,
        t(`✨ 突破！回复 +2 ❤ · 下一战：${next.nameZh}`, `✨ Cleared! +2 ❤ · Next: ${next.nameEn}`),
        '#ffe066',
      );
      this._renderRushHud();
      const timer = setTimeout(() => {
        if (!this.sys?.isActive() || this.rushEnded) return;
        this._spawnStageBoss(next);
      }, 1350);
      this._stageTimers.push(timer);
      return;
    }

    // All 5 stages cleared!
    this.rushEnded = true;
    this.settling = true;
    this.player.setVelocity(0, 0);
    spawnGroundImpact(this, this.player.x, this.player.y, { tint: 0xffd257, size: 540 });
    bgm.setTrack('title');
    this.scene.pause();
    const rank = computeBossRushRank(this.rushElapsedMs, this.rushDamage);
    const { record, isNewBest } = saveBossRushRecord({ elapsedMs: this.rushElapsedMs, rank });
    const timer = setTimeout(() => this._showRushResult({ cleared: true, rank, record, isNewBest }), 900);
    this._stageTimers.push(timer);
  }

  _spawnStageBoss(stage) {
    this.ch.bossName = stage.nameZh;
    this.ch.bossNameZh = stage.nameZh;
    this.ch.bossNameEn = stage.nameEn;
    const BossCtor = BOSS_CTOR[stage.type] || BossSlime;
    const bx = pc(12);
    const by = pc(5.2);
    this.boss = new BossCtor(this, bx, by);
    this.slimeGroup.add(this.boss);
    this.physics.add.collider(this.player, this.boss);
    spawnHitSparks(this, bx, by - 40, { tint: 0xff8ab0, size: 320, duration: 500 });
    sfx.shieldBreak();
    emitBossHp();
    this.floatText(bx, by - 140, t(`⚔️ ${stage.subZh}：${stage.nameZh}`, `⚔️ ${stage.subEn}: ${stage.nameEn}`), '#ff9db3');
  }

  _showRushResult({ cleared, rank = null, record = null, isNewBest = false }) {
    const backdrop = this.rushModalEl;
    if (!backdrop) return;
    const titleEl = document.getElementById('br-title');
    const subEl = document.getElementById('br-sub');
    const statsEl = document.getElementById('br-stats');
    const retryBtn = document.getElementById('br-retry');
    const exitBtn = document.getElementById('br-exit');
    const best = record || loadBossRushBest();

    if (titleEl) {
      titleEl.textContent = cleared
        ? t('🏆 5 连 BOSS 车轮战制霸！', '🏆 5-Stage Boss Rush Cleared!')
        : t(`⚔️ 止步第 ${this.stageIdx + 1} / 5 关`, `⚔️ Defeated on Stage ${this.stageIdx + 1} / 5`);
    }
    if (subEl) {
      subEl.textContent = cleared
        ? (isNewBest
          ? t('🎉 刷新个人最快纪录！你的星辰操作已臻化境。', '🎉 New Personal Best! Stellar mastery across all 5 bosses.')
          : t('五位星辰首领尽数败北，挑战更快的 S+ 速通吧！', 'All five bosses vanquished — push for an even faster S+ run!'))
        : t('善用 Shift 冲刺无敌帧、Q 技能爆发与双晶共鸣再战！', 'Use Shift dash i-frames, Q skills, and Dual Crystal Resonance to triumph!');
    }
    if (statsEl) {
      const rankChip = rank
        ? `<div class="br-stat"><b>${rank}</b><span>${t('速通评级', 'Rank')}</span></div>`
        : `<div class="br-stat"><b>${this.stageIdx + 1}/5</b><span>${t('到达关卡', 'Stage')}</span></div>`;
      const bestLine = best
        ? `<div class="br-stat"><b>${formatRushTime(best.bestMs)} (${best.bestRank})</b><span>${t('最佳纪录', 'Personal Best')}</span></div>`
        : '';
      statsEl.innerHTML =
        `<div class="br-stat"><b>${formatRushTime(this.rushElapsedMs)}</b><span>${t('本次用时', 'Run Time')}</span></div>` +
        `<div class="br-stat"><b>${this.rushDamage}</b><span>${t('受伤次数', 'Hits Taken')}</span></div>` +
        rankChip +
        bestLine;
    }
    if (retryBtn) {
      retryBtn.textContent = t('↻ 再次挑战', '↻ Retry Gauntlet');
      retryBtn.onclick = () => {
        backdrop.classList.remove('show');
        this.scene.restart({ returnScene: this.returnScene, returnSpawn: this.returnSpawn });
      };
    }
    if (exitBtn) {
      exitBtn.textContent = this.returnScene
        ? t('返回冒险', 'Return to Adventure')
        : t('返回标题', 'Return to Title');
      exitBtn.onclick = () => {
        backdrop.classList.remove('show');
        if (this.returnScene) {
          const target = this.returnScene;
          const sp = this.returnSpawn;
          this.scene.start(target, { spawn: sp });
        } else {
          location.reload();
        }
      };
    }
    backdrop.classList.add('show');
  }
}
