// ============================================================
// 测试接缝（test seam）：window.__PYQUEST__ 的语义化实现
//
// 只暴露两类入口，不再直接暴露可写的全局状态 G：
//   只读查询 —— scene(key) / active() / state()
//     · state() 返回纯数据快照（Set → 数组、progress 深拷贝），
//       可安全跨 Playwright evaluate 序列化
//   语义动作 —— teleport / godmode / clearMinions / pinBoss /
//     slayBoss / gotoChapter / setShards / applyTestState
//     每个动作一个明确语义，脚本侧无法绕过它们直接改写进度。
//
// 正常游戏路径完全不经过本模块（仅 main.js 启动时挂载一次）；
// 场景 / 实体 / 数据层逻辑零改动。
// ============================================================
import { G, updateHud } from './state.js';
import { eachGroupMember } from './groupIter.js';
import { CHAPTERS, getChapter } from '../data/chapters.js';

/**
 * Decide whether mutating test-seam cheat helpers are unlocked (Option 1 policy):
 * - Always allowed on localhost / 127.0.0.1 / [::1] / *.localhost
 * - Allowed on public hosts ONLY when `?test=1` is present in the URL query string
 * - Allowed when `loc` is null/undefined (pure Node unit-test fallback)
 */
export function isTestSeamAllowed(loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc) return true;
  const hostname = String(loc.hostname || '').toLowerCase();
  if (
    hostname === 'localhost'
    || hostname === '127.0.0.1'
    || hostname === '[::1]'
    || hostname === '::1'
    || hostname.endsWith('.localhost')
  ) {
    return true;
  }
  try {
    const params = new URLSearchParams(String(loc.search || ''));
    if (params.get('test') === '1') return true;
  } catch { /* ignore malformed query */ }
  return false;
}

export function buildSeam(
  game,
  sceneKeys,
  phaserVersion = null,
  { location = typeof window !== 'undefined' ? window.location : null } = {},
) {
  const testMode = isTestSeamAllowed(location);
  const gate = (fn) => (...args) => (testMode ? fn(...args) : { blocked: true });

  // ---------- 只读查询（始终可用，供 Beta 诊断使用） ----------
  const scene = (key) => game.scene.getScene(key);
  const active = () => sceneKeys
    .map((k) => game.scene.getScene(k))
    .find((s) => s && !s.titlePreview && (s.scene.isActive() || s.scene.isPaused()));

  /** 全局状态快照（纯 JSON 数据，evaluate 返回值可序列化） */
  function state() {
    return {
      hearts: G.hearts,
      maxHearts: G.maxHearts,
      hardcore: !!G.hardcore,
      current: G.current,
      answered: [...G.answered],
      qAnswered: [...G.qAnswered],
      runeRolls: { ...G.runeRolls },
      progress: JSON.parse(JSON.stringify(G.progress)),
    };
  }

  // ---------- 语义动作（测试专用作弊指令） ----------

  /** 把玩家传送到当前场景指定坐标（清速度/复位物理体，防漂移） */
  function teleport(x, y) {
    const s = active();
    s.player.setPosition(x, y);
    s.player.body.reset(x, y);
  }

  /** 玩家免伤免击退（测试期间不受干扰） */
  function godmode() {
    active().player.invulUntil = 1e12;
  }

  /** 清空指定场景的小怪（保留 BOSS），保证答题环节确定性 */
  function clearMinions(sceneKey) {
    const s = scene(sceneKey);
    eachGroupMember(s.slimeGroup, (sl) => {
      if (sl && !sl.isBoss) { sl.dead = true; sl.destroy(); }
    });
  }

  /** 冻结 BOSS AI；给坐标则同时钉回原位（保证挥剑命中确定性） */
  function pinBoss(sceneKey, x, y) {
    const b = scene(sceneKey).boss;
    if (!b) return;
    b.setVelocity(0, 0);
    b.knockUntil = 1e12;
    if (typeof x === 'number' && typeof y === 'number') {
      b.setPosition(x, y);
      b.body.reset(x, y);
    }
  }

  /** 补刀击杀 BOSS：走 hurt → die → onBossDefeated 真实通关链路 */
  function slayBoss(sceneKey) {
    const b = scene(sceneKey).boss;
    if (!b) return;
    b.hp = 1;
    b.hurt(1, b.x, b.y + 224);
  }

  /** 跳章：把第 1..id-1 章标记为完整通关（含符文槽破解），落到第 id 章野外 */
  function gotoChapter(id) {
    const target = getChapter(id);
    for (const ch of CHAPTERS) {
      if (ch.id >= target.id) break;
      const p = G.progress[ch.id];
      p.shards = p.shardsNeeded;
      p.gateOpen = true;
      p.bossShielded = false;
      p.bossDefeated = true;
      p.done = true;
      // 该章全部符文槽标记为已破解（符文石变灰，不再可交互）
      for (const prop of [...ch.buildField(ch).props, ...ch.buildLair(ch).props]) {
        if (prop.type === 'rune') G.answered.add(prop.qid);
      }
    }
    G.current = target.id;
    active().scene.start(target.fieldKey, { spawn: 'fromPrev' });
  }

  /** 授予/扣减某章碎片计数（封印门测试用：不足 → 集齐两个状态） */
  function setShards(chapterId, n) {
    G.progress[chapterId].shards = n;
    updateHud();
  }

  /** 兼容旧脚本的低层进度注入（新脚本一律用上面的语义动作） */
  function applyTestState({ current, answered, progress } = {}) {
    if (typeof current === 'number') G.current = current;
    if (Array.isArray(answered)) {
      for (const id of answered) G.answered.add(id);
    }
    if (progress) {
      for (const [id, patch] of Object.entries(progress)) {
        Object.assign(G.progress[id], patch);
      }
    }
    updateHud();
  }

  return {
    phaserVersion,
    testMode,
    scene, active, state,
    teleport: gate(teleport),
    godmode: gate(godmode),
    clearMinions: gate(clearMinions),
    pinBoss: gate(pinBoss),
    slayBoss: gate(slayBoss),
    gotoChapter: gate(gotoChapter),
    setShards: gate(setShards),
    applyTestState: gate(applyTestState),
  };
}
