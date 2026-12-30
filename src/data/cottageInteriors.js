// ============================================================
// Walkable Nova Village Cottage Interiors & 4-Frame Town NPCs (M17 · P2.3)
// - Pure ESM data module (zero Phaser / DOM dependency; safe in Node unit tests)
// - Keeps buildVillage() frozen baseline (w/h/grid/colliding/spawns/portals/qid)
//   100% untouched while enabling seamless indoor/outdoor exploration
// ============================================================
import { T } from './maps.js';

const px = (t) => t * 128;
const pc = (t) => t * 128 + 64;

export const TOWN_NPC_SPECS = Object.freeze({
  shopkeeper: Object.freeze({
    sheet: 'sf_npc_shopkeeper_4f',
    idleAnim: 'sf_shopkeeper_idle',
    talkAnim: 'sf_shopkeeper_talk',
    walkPrefix: 'sf_shopkeeper_walk',
  }),
  blacksmith: Object.freeze({
    sheet: 'sf_npc_blacksmith_4f',
    idleAnim: 'sf_blacksmith_idle',
    talkAnim: 'sf_blacksmith_talk',
    walkPrefix: 'sf_blacksmith_walk',
  }),
  villager: Object.freeze({
    sheet: 'sf_npc_villager_4f',
    idleAnim: 'sf_villager_idle',
    talkAnim: 'sf_villager_talk',
    walkPrefix: 'sf_villager_walk',
  }),
  guard: Object.freeze({
    sheet: 'sf_npc_guard_4f',
    idleAnim: 'sf_guard_idle',
    talkAnim: 'sf_guard_talk',
    walkPrefix: 'sf_guard_walk',
  }),
  elder: Object.freeze({
    sheet: 'sf_npc_elder_4f',
    idleAnim: 'sf_elder_idle',
    talkAnim: 'sf_elder_talk',
    walkPrefix: 'sf_elder_walk',
  }),
});

/** Dominant cardinal facing string from a displacement vector (dx, dy) */
export function npcFacingFromDelta(dx, dy, fallback = 'south') {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return fallback;
  if (Math.hypot(dx, dy) < 1e-3) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'east' : 'west';
  return dy >= 0 ? 'south' : 'north';
}

/** Resolve active animation key & horizontal flip for an animated/wandering Town NPC */
export function resolveTownNpcAnim(npc, { talking = false } = {}) {
  if (talking && npc?.talkAnim) {
    return { animKey: npc.talkAnim, flipX: false };
  }
  if (npc?.moving && npc?.walkPrefix) {
    if (npc.facing === 'north') return { animKey: `${npc.walkPrefix}_north`, flipX: false };
    if (npc.facing === 'south') return { animKey: `${npc.walkPrefix}_south`, flipX: false };
    return { animKey: `${npc.walkPrefix}_side`, flipX: npc.facing === 'west' };
  }
  return { animKey: npc?.idleAnim || null, flipX: false };
}

/**
 * Pure deterministic waypoint patrol step for wandering Town NPCs (P2.4).
 * - Pauses politely and faces the hero when approached or during dialogue.
 * - Walks smoothly across waypoints and returns { moved, animKey, flipX }.
 */
export function stepTownNpc(
  npc,
  { heroX, heroY, talking = false, dtSec = 0.016, canOccupy = null } = {},
) {
  if (!npc || !Array.isArray(npc.waypoints) || npc.waypoints.length < 2) {
    if (npc) npc.moving = false;
    return { moved: false, ...resolveTownNpcAnim(npc, { talking }) };
  }
  if (talking) {
    npc.moving = false;
    if (Number.isFinite(heroX) && Number.isFinite(heroY)) {
      npc.facing = npcFacingFromDelta(heroX - npc.x, heroY - npc.y, npc.facing || 'south');
    }
    return { moved: false, ...resolveTownNpcAnim(npc, { talking: true }) };
  }
  const politeRadius = npc.politeRadius ?? 148;
  if (
    Number.isFinite(heroX) &&
    Number.isFinite(heroY) &&
    Math.hypot(heroX - npc.x, heroY - npc.y) <= politeRadius
  ) {
    npc.moving = false;
    npc.facing = npcFacingFromDelta(heroX - npc.x, heroY - npc.y, npc.facing || 'south');
    return { moved: false, ...resolveTownNpcAnim(npc) };
  }

  const dt = Math.min(0.05, Math.max(0, dtSec));
  if ((npc.pauseTimer || 0) > 0) {
    npc.pauseTimer = Math.max(0, npc.pauseTimer - dt);
    npc.moving = false;
    return { moved: false, ...resolveTownNpcAnim(npc) };
  }

  const idx = (npc.waypointIdx ?? 1) % npc.waypoints.length;
  const wp = npc.waypoints[idx];
  const tx = Array.isArray(wp) ? wp[0] : wp.x;
  const ty = Array.isArray(wp) ? wp[1] : wp.y;
  const dx = tx - npc.x;
  const dy = ty - npc.y;
  const dist = Math.hypot(dx, dy);
  const stepLen = (npc.speed ?? 136) * dt;

  if (dist <= Math.max(4, stepLen)) {
    npc.x = tx;
    npc.y = ty;
    npc.waypointIdx = (idx + 1) % npc.waypoints.length;
    npc.pauseTimer = npc.pauseDuration ?? 1.15;
    npc.moving = false;
    return { moved: dist > 0.05, ...resolveTownNpcAnim(npc) };
  }

  if (stepLen <= 0) {
    npc.moving = false;
    return { moved: false, ...resolveTownNpcAnim(npc) };
  }

  const nx = npc.x + (dx / dist) * stepLen;
  const ny = npc.y + (dy / dist) * stepLen;
  if (typeof canOccupy === 'function' && !canOccupy(nx, ny)) {
    npc.waypointIdx = (idx + 1) % npc.waypoints.length;
    npc.pauseTimer = npc.pauseDuration ?? 1.15;
    npc.moving = false;
    return { moved: false, ...resolveTownNpcAnim(npc) };
  }

  npc.x = nx;
  npc.y = ny;
  npc.facing = npcFacingFromDelta(dx, dy, npc.facing || 'south');
  npc.moving = true;
  return { moved: true, ...resolveTownNpcAnim(npc) };
}

export const TOWN_DIALOGUES = Object.freeze({
  village_greeter: Object.freeze({
    nameZh: '花篮村民小葵',
    nameEn: 'Villager Mei',
    linesZh: [
      '欢迎来到诺瓦村庄！沿着东侧石板路往前，蓝顶「杂货与书屋」、橙顶「铁砧锻冶工坊」，还有路南红瓦的旅店酒馆都可以按 E 进门做客哦。',
      '哇，快看村北宏伟的圣殿！小贴士：Python 列表下标从 0 开始，就像观星台里的第 0 号基准星一样太神奇啦！',
    ],
    linesEn: [
      'Welcome to Nova Village! Follow the east lane — the blue-roofed General Store, the orange-roofed Anvil & Forge Workshop, and the red-tiled village tavern south of the road are all open to visit with [E].',
      'Whoa, look north toward the grand sanctum! Quick tip: Python list indexing starts at 0 — just like Star #0 in an amazing calibration catalog!',
    ],
  }),
  shopkeeper_boli: Object.freeze({
    nameZh: '杂货店主波利',
    nameEn: 'Shopkeeper Boli',
    healsOneHeart: true,
    linesZh: [
      '星象杂货与书屋今日货架齐备！旅途中按 B 键打开「Python 魔典」，不仅能随时检索已学咒语，还能在错题本里零扣血重练。',
      '书架上摆着几位学长留下的 Python 天文笔记，别忘了上前翻翻看！欢迎光临，来杯热气腾腾的星光花茶暖暖身子吧。',
    ],
    linesEn: [
      'The Astral General Store & Study is stocked for your journey! Press [B] anytime to open your Python Spellbook — search learned spells or retry missed runes in Mistake Practice with zero HP loss.',
      'Our north bookshelves hold P4A astronomy notes left by senior scholars. Welcome — have a cup of warm starlight chamomile tea on the house!',
    ],
  }),
  shop_student: Object.freeze({
    nameZh: '研习生阿星',
    nameEn: 'Apprentice Lin',
    linesZh: [
      '我在整理今晚的 P4A 作业！读代码题时记得留意 //（整除）和 /（浮点除法）的区别。',
      '遇到 BOSS 破盾符文时，居然还能切换「⚡ 实操代码」模式，在浏览器里直接运行真实的 Python，太酷了！',
    ],
    linesEn: [
      'Reviewing tonight’s P4A exercises! When reading code runes, watch closely for // (floor division) vs / (float division).',
      'At any Boss shield rune, you can toggle Live Code mode to run real Python right in your browser — awesome!',
    ],
  }),
  blacksmith_doran: Object.freeze({
    nameZh: '铁匠铁锤大叔',
    nameEn: 'Blacksmith Doran',
    linesZh: [
      '哈哈，铁砧锻冶工坊炉火正旺！连挥第三剑（J×3）会劈出宽幅黄金终结技，额外 +1 伤害；出发前还可以到旁边的精锻星铁砧按 E 淬火！',
      '千锤百炼的锋利好剑配坚固圆盾正是我的得意杰作——迎面挥剑或按住 L / C 举盾都能反弹飞弹（🛡️ 盾反），在 BOSS 巢穴点亮双晶柱更能引发全屏共鸣！',
    ],
    linesEn: [
      'Hah, the forge hearth is blazing at the Anvil & Forge Workshop! Your 3rd consecutive slash (J×3) unleashes a wide golden finisher for +1 extra damage — press [E] at my Star-Iron Anvil to temper your edge!',
      'A tempered, razor-sharp blade and sturdy shield are my proud masterpiece — slash or hold [L]/[C] to PARRY enemy orbs right back, and strike both Crystal Beacons in Boss Lairs for Dual Crystal Resonance!',
    ],
  }),
  village_guard: Object.freeze({
    nameZh: '石门卫兵罗万',
    nameEn: 'Gate Guard Rowan',
    linesZh: [
      '敬礼，年轻的观星学者！北方石门通往「数据地牢」，集齐村里的 5 枚代码碎片就能开启石门。',
      '小心警戒！地牢侧厅藏着魔物、推箱机关和微裂暗墙——按住 L / C 举盾可格挡弹幕，在裂墙前按 E 就能安放奥术炸弹！',
    ],
    linesEn: [
      'Salute, young stargazer! The North Stone Gate leads into the Data Dungeon — gather all 5 village code shards to open the gate.',
      'Stay alert — danger and monsters lurk in the dungeon alcoves! Hold [L]/[C] to shield-parry orbs, and press [E] at cracked stone to plant an Arcane Bomb!',
    ],
  }),
  forge_guard: Object.freeze({
    nameZh: '巡锻卫兵铁卫',
    nameEn: 'Forge Warden Hal',
    linesZh: [
      '在敌人出招前 260 毫秒内按下 L / C 举盾，就能触发「🛡️ 完美格挡」，毫发无伤还能白赚 4 秒星光赋能！',
      '严阵以待、不可大意！如果想检验自己的极限操作，通关后不妨试试标题页或暂停菜单里的「★ 极限观星」与 7 连 BOSS 车轮战！',
    ],
    linesEn: [
      'Raise your shield with [L] or [C] within 260ms of impact to trigger a 🛡️ PERFECT GUARD — zero damage taken plus 4 seconds of Starlight Empowerment!',
      'On guard and stay vigilant! Ready to test your mastery? Try ★ Hardcore Mode or the 7-Stage Boss Rush from the Title Screen or Pause Menu!',
    ],
  }),
  innkeeper_lyra: Object.freeze({
    nameZh: '星光旅店掌柜莱拉',
    nameEn: 'Innkeeper Lyra',
    healsOneHeart: true,
    linesZh: [
      '诺瓦村旅店傍晚的烛台吊灯刚点亮，长桌上的热麦酒与炖菜正冒着香气呢。',
      '国科大的观星学者常来这里核对代码、讨论星等与光谱——欢迎光临，来杯热气腾腾的星光苹果饮歇口气吧？',
    ],
    linesEn: [
      'Evening candle chandeliers are lit here at the village tavern, and supper is simmering on the oak banquet tables.',
      'UCAS astronomy travelers gather here every evening to swap Python scripts and star-catalog tips — welcome! Care for a warm mug of Starlight Cider on the house?',
    ],
  }),
  inn_astronomer: Object.freeze({
    nameZh: '夜航观星客顾辰',
    nameEn: 'Stargazer Patron Chen',
    linesZh: [
      '嘘，听见壁炉噼啪作响了吗？写天文数据处理脚本时，我最喜欢先用小型模拟数组 assert 验证边界，再跑整夜的 FITS 巡天数据。',
      '对了，按 H 可以随时呼出快捷操作说明，按 B 可以翻看 Python 魔典复习错题！',
    ],
    linesEn: [
      'Nothing beats debugging astronomy scripts beside a warm hearth! I always assert edge cases on a tiny synthetic array before running on a full night of FITS survey frames.',
      'Pro tip for laptop play: press [H] anytime to inspect controls, or [B] to review missed runes inside your Python Spellbook!',
    ],
  }),
  sanctum_curate: Object.freeze({
    nameZh: '星辰司祭 · 艾琳',
    nameEn: 'Astral Curate Elowen',
    linesZh: [
      '欢迎踏入诺瓦村庄的「星辰圣殿」。花窗洒下的晨光见证了无数国科大观星学子的第一行 Python 咒语。',
      '殿东的星辰女神像可以随时为你保存旅途并赐福疗愈——想了解 11 周观星路线，还是极限观星试炼的秘密呢？',
    ],
    linesEn: [
      'Welcome to the Royal Astral Sanctum of Nova Village. Morning light through these stained-glass windows has blessed generations of UCAS Python stargazers.',
      'Pray at the Winged Astral Statue to save your journey and receive its blessing — or ask me about the 11-week astronomy roadmap and Hardcore trials.',
    ],
  }),
});

export const COTTAGE_INSPECTABLES = Object.freeze({
  shop_bookshelf_west: Object.freeze({
    nameZh: '《Python 星表切片手札》',
    nameEn: 'Tome of Python Star-Catalog Slicing',
    linesZh: [
      '「切片 stars[start:stop] 遵循左闭右开 [start, stop) 原则，因此 stars[1:4] 只取下标 1、2、3 三颗星。」',
      '「步长为负的 stars[::-1] 可以一行逆序整张星表，非常实用！」',
    ],
    linesEn: [
      '"Slicing stars[start:stop] is half-open [start, stop): stars[1:4] selects indices 1, 2, and 3."',
      '"A negative stride stars[::-1] reverses the entire star catalog in a single clean expression!"',
    ],
  }),
  shop_bookshelf_east: Object.freeze({
    nameZh: '《Astropy 与 FITS 观星指南》',
    nameEn: 'Astropy & FITS Stargazer’s Almanac',
    linesZh: [
      '「天文观测图像常以 FITS 格式存储，头文件 Header 记录曝光时间、波段与天球坐标 WCS。」',
      '「一路向东探索到第 4 章星图雪岭与第 6 章深空晕环，就能亲手用 NumPy 与 Astropy 破除星辰封印！」',
    ],
    linesEn: [
      '"Astronomical observations are stored in FITS files whose headers preserve exposure time, filter band, and WCS sky coordinates."',
      '"Journey onward to Ch. 4 Star Chart Ridge and Ch. 6 Dark Matter Core to break cosmic seals with NumPy and Astropy!"',
    ],
  }),
  smithy_bookshelf: Object.freeze({
    nameZh: '《向量化锻造秘录》',
    nameEn: 'Codex of Vectorized Forging',
    linesZh: [
      '「与其用 Python for 循环逐颗遍历百万恒星，不如用 NumPy 数组广播一次完成整片星海的矢量化计算！」',
      '「第 5 章加速熔炉里的迟缓巨魔，最怕的就是向量化与 numba @jit。」',
    ],
    linesEn: [
      '"Rather than looping over a million stars one by one in Python, broadcast a NumPy array to transform the whole sky in a single vectorized pass!"',
      '"The Lag Golem in Ch. 5 Acceleration Forge dreads NumPy vectorization and numba @jit."',
    ],
  }),
  smithy_bed: Object.freeze({
    nameZh: '暖炉拼布木床',
    nameEn: 'Hearthside Patchwork Bed',
    restFullHeal: true,
    linesZh: [
      '炉火噼啪作响，蓬松的拼布棉被散发着淡淡的松木香气……',
      '小憩片刻，感觉整个人都元气满满了！',
    ],
    linesEn: [
      'The cobblestone hearth crackles softly beside the warm patchwork quilt…',
      'After a short rest by the fire, your strength feels completely renewed!',
    ],
    hardcoreLinesZh: [
      '暖炉旁的拼布床看起来很舒适，但「★ 极限观星」模式下的旅人不贪安眠——继续迎接试炼吧！',
    ],
    hardcoreLinesEn: [
      'The quilt looks inviting, but ★ Hardcore Astronomers rest only after the trial is won — press onward!',
    ],
  }),
  smithy_anvil: Object.freeze({
    nameZh: '精锻星铁砧',
    nameEn: 'Starforged Anvil',
    grantsEmpower: true,
    linesZh: [
      '铁砧上卧着一块赤红发亮的星铁锭，铁锤大叔替你的长剑迅速淬上一层星光锋芒！',
      '（剑刃已获得 12 秒星光赋能：近战伤害 +1、移速提升 22%！）',
    ],
    linesEn: [
      'A glowing star-iron ingot rests on the iron-hooped anvil — Doran swiftly tempers a gleaming starlight edge onto your blade!',
      '(Your blade is Starlight Empowered for 12s: +1 melee DMG and +22% movement speed!)',
    ],
  }),
  smithy_weapon_rack: Object.freeze({
    nameZh: '橡木兵刃盾架',
    nameEn: 'Oak Broadsword & Buckler Rack',
    linesZh: [
      '「盾术铭文：按住 L 或 C 举起星纹圆盾，260ms 内迎击触发完美格挡；面对弹幕时举盾可将其直接盾反！」',
      '「地牢中遇到发微光的裂墙，上前按 E 安放奥术炸弹，或用三连斩终结技震碎暗格。」',
    ],
    linesEn: [
      '"Shield Inscription: Hold [L] or [C] to brace your star-crest buckler. Time it within 260ms for a Perfect Guard, or deflect incoming orbs right back!"',
      '"In dungeons, press [E] at fissured masonry to plant an Arcane Bomb — or shatter it with your 3-hit golden finisher."',
    ],
  }),
  shop_stove: Object.freeze({
    nameZh: '红砖铜锅浓汤炉',
    nameEn: 'Brick & Copper Soup Stove',
    linesZh: [
      '铜锅里咕嘟咕嘟炖着香气扑鼻的南瓜星芒浓汤，炉膛暖光映得整间书屋格外惬意。',
      '（锅盖旁压着一张纸条：「写完一行 Python 断言，喝口热汤再继续调试！」）',
    ],
    linesEn: [
      'A copper pot of golden pumpkin-starlight soup simmers gently atop the brick stove, filling the study with cozy warmth.',
      '(A note tucked beside the ladle reads: "Write one Python assert, sip some soup, then debug with a clear mind!")',
    ],
  }),
  shop_potion_counter: Object.freeze({
    nameZh: '星芒红药水柜台',
    nameEn: 'Astral Ruby Potion Counter',
    healsTwoHearts: true,
    linesZh: [
      '柜台右角摆着一瓶刚酿好的「星芒红药水」，可瞬间恢复 2 颗心！',
      '波利附赠贴士：靠近木桶按 F 键可高举并投掷砸晕敌人，击中敌人或裂墙还有机会爆出红药水哦。',
    ],
    linesEn: [
      'A freshly brewed Astral Ruby Potion gleams at the counter corner — restoring 2 full hearts in a single sip!',
      'Boli’s tip: Press [F] near any wooden barrel to hoist and hurl it for heavy splash damage and bonus Ruby Potion drops.',
    ],
    hardcoreLinesZh: [
      '「★ 极限观星」模式下红药水会化作星光疾风赋能——按下 F 举起地牢木桶砸向敌人吧！',
    ],
    hardcoreLinesEn: [
      'In ★ Hardcore Mode, Ruby Potions channel into Starlight Speed Surges instead of healing — press [F] to hurl dungeon barrels!',
    ],
  }),
  inn_bar_counter: Object.freeze({
    nameZh: '星光苹果饮吧台',
    nameEn: 'Starlight Cider Bar',
    healsTwoHearts: true,
    linesZh: [
      '橡木吧台的铜龙头刚斟出一杯温热的「星光苹果饮」，淡淡肉桂香瞬间驱散了旅途疲惫！',
      '（恢复 2 颗心；极限观星模式下化为 6 秒星光疾风赋能！）',
    ],
    linesEn: [
      'The brass tap pours a frothy mug of spiced Starlight Cider — cozy warmth washes away the chill of the dungeon!',
      '(Restores 2 hearts; grants a 6s Starlight Surge in ★ Hardcore Mode!)',
    ],
    hardcoreLinesZh: [
      '「★ 极限观星」模式下，温热星光苹果饮化作 6 秒疾风星芒赋能——今晚星海属于勇者！',
    ],
    hardcoreLinesEn: [
      'In ★ Hardcore Mode, spiced Starlight Cider ignites a 6s Starlight Surge — conquer the night sky!',
    ],
  }),
  inn_supper_table: Object.freeze({
    nameZh: '观星者晚宴长桌',
    nameEn: 'Stargazers’ Supper Table',
    linesZh: [
      '长桌上摆着烤鸡、浓汤、现烤酸面包与摇曳的黄铜烛台，餐垫旁压着一张《P4A 观测日志》：',
      '「记得在 NumPy 中用 np.isnan(flux) 过滤坏像素，再做中值测光与信噪比计算！」',
    ],
    linesEn: [
      'Roast supper, hearty stew, fresh bread, and a glowing brass candle line the timber banquet table beside a P4A observing log:',
      '"Always filter bad pixels with np.isnan(flux) in NumPy before computing median photometry or SNR!"',
    ],
  }),
  inn_cider_casks: Object.freeze({
    nameZh: '橡木星酿桶架',
    nameEn: 'Oak Cider Cask Rack',
    linesZh: [
      '两只铁箍橡木桶贴着年份铭牌：「2026 怀柔晴夜特酿 · 视宁度 1.2 角秒」。',
      '桶架旁刻着小字：「好的视宁度（FWHM 越小）意味着星点越锐利、信噪比越高！」',
    ],
    linesEn: [
      'Two iron-hooped oak casks bear brass plaques: "2026 Huairou Clear-Sky Reserve · 1.2" Seeing."',
      'A note carved on the cradle reads: "Smaller seeing FWHM means sharper star PSFs and higher SNR!"',
    ],
  }),
  inn_star_atlas: Object.freeze({
    nameZh: '《深空巡天星图集》',
    nameEn: 'Deep-Sky Survey Star Atlas',
    linesZh: [
      '「第 5 章傅里叶光谱与第 6 章暗物质旋转曲线，都源于对星系观测数据的周期与速度场建模。」',
      '「走到第 7 章『灵思验证』时，别忘了像科学家一样用自动化测试辨别真伪输出！」',
    ],
    linesEn: [
      '"Ch. 5 Fourier Spectra and Ch. 6 Dark Matter Rotation Curves both come alive through periodograms and galaxy velocity modeling."',
      '"When you reach Ch. 7 Vibe Coding & Verification, verify AI-generated code with real assertions just like a scientist!"',
    ],
  }),
  sanctum_altar_lore: Object.freeze({
    nameZh: '星辉大理石圣坛',
    nameEn: 'Gilded Astral Marble Altar',
    linesZh: [
      '圣坛上嵌着一枚金色星象浑仪，底座铭刻着 P4A@UCAS 观星誓言：',
      '「先写对，再写快；标明物理单位，用断言验证每一条推论，让星光与代码同样澄澈。」',
    ],
    linesEn: [
      'A gilded armillary sphere crowns the ivory marble altar, engraved with the P4A@UCAS Stargazer’s Oath:',
      '"Make it right, then make it fast; track every physical unit, test every claim with assertions, and keep your code as clear as starlight."',
    ],
  }),
  sanctum_goddess_statue: Object.freeze({
    nameZh: '星辰女神像',
    nameEn: 'Winged Astral Statue',
    sanctumBlessing: true,
    linesZh: [
      '温柔的金色星辉自羽翼间洒落，你的旅途记录已铭刻于星海存档之中，生命力完全恢复！',
    ],
    linesEn: [
      'Warm starlight pours from the sculpted wings — your progress is safely saved and your hearts are fully restored!',
    ],
    hardcoreLinesZh: [
      '羽翼轻颤，你的极限观星进度已安全保存！星辰赐福为你注入 12 秒星光赋能（攻击 +1，移速 +22%）！',
    ],
    hardcoreLinesEn: [
      'The sculpted wings gleam — your ★ Hardcore journey is safely saved, and a 12s Starlight Blessing (+1 DMG, +22% speed) empowers you!',
    ],
  }),
  smithy_astral_armor: Object.freeze({
    nameZh: '玄铁星甲展示架',
    nameEn: 'Dark Astral Armor Stand',
    linesZh: [
      '铁匠多兰亲手锻造的深空星铁胸甲，内衬刻着防御式编程格言：',
      '「在天文管线入口写上 assert flux.ndim == 1，就像穿上星甲一样挡住静默维度错位！」',
    ],
    linesEn: [
      'Blacksmith Doran’s hand-forged Dark Astral Cuirass carries a defensive-coding motto inside the breastplate:',
      '"Guarding pipeline inputs with assert flux.ndim == 1 shields your code from silent shape bugs just like tempered armor!"',
    ],
  }),
  sanctum_paladin_armor: Object.freeze({
    nameZh: '白银星辉圣铠',
    nameEn: 'Silver Starlight Plate',
    linesZh: [
      '圣殿珍藏的仪典白银圣铠，胸徽铭刻着整洁架构信条：',
      '「把纯数学计算与 I/O 读写解耦，让核心天文算法像纯函数般经得起每一次单元测试！」',
    ],
    linesEn: [
      'The Sanctum’s ceremonial Silver Starlight Plate bears a clean-architecture inscription:',
      '"Keep pure astrophysics math separate from file I/O so every core function stays crisp and effortlessly unit-testable!"',
    ],
  }),
});

function makeCottageGrid(w = 14, h = 11) {
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => T.DFLOOR));
  for (let x = 0; x < w; x++) {
    grid[0][x] = T.DWALL;
    grid[h - 1][x] = T.DWALL;
  }
  for (let y = 0; y < h; y++) {
    grid[y][0] = T.DWALL;
    grid[y][w - 1] = T.DWALL;
  }
  return grid;
}

export const VILLAGE_COTTAGES = Object.freeze({
  VillageShop: Object.freeze({
    key: 'VillageShop',
    nameZh: '星象杂货与书屋',
    nameEn: 'Astral General Store & Study',
    subZh: '第一章 · 基础村 · 诺瓦村民居',
    subEn: 'Ch. 1 · Starter Village · Village Interior',
    defaultReturn: Object.freeze({ x: pc(19.5) - 88, y: pc(14.6) + 108 }),
    buildMap(returnPos = null) {
      const w = 14;
      const h = 11;
      const ret = returnPos || this.defaultReturn;
      return {
        key: this.key,
        name: this.nameZh,
        interiorStyle: 'cottage',
        floorTexture: 'sf_tile_interior_wood',
        w,
        h,
        grid: makeCottageGrid(w, h),
        colliding: [T.DWALL, T.VOID],
        ambient: 0x2a1d16,
        spawns: {
          fromDoor: { x: pc(7), y: pc(8.15) },
        },
        props: [
          { type: 'interior_bookshelf', x: pc(2.8), y: pc(1.65), inspectId: 'shop_bookshelf_west' },
          { type: 'banner_blue', x: pc(4.3), y: px(1.42) },
          { type: 'interior_hearth', x: pc(5.8), y: pc(1.55) },
          { type: 'inn_stove', x: pc(8.7), y: pc(1.68), inspectId: 'shop_stove' },
          { type: 'interior_bookshelf', x: pc(11.3), y: pc(1.65), inspectId: 'shop_bookshelf_east' },
          {
            type: 'town_npc',
            npcType: 'shopkeeper',
            dialogId: 'shopkeeper_boli',
            x: pc(3.8),
            y: pc(3.45),
            waypoints: [[pc(3.8), pc(3.45)], [pc(6.2), pc(3.45)], [pc(6.2), pc(2.85)]],
            speed: 96,
            pauseDuration: 1.6,
          },
          { type: 'interior_counter', x: pc(3.8), y: pc(4.8), inspectId: 'shop_potion_counter' },
          { type: 'coin_pile', variant: 'stack', x: pc(3.15), y: pc(4.42) },
          { type: 'interior_table_set', x: pc(10.3), y: pc(5.4) },
          { type: 'potted_plant', x: pc(11.8), y: pc(5.8) },
          {
            type: 'town_npc',
            npcType: 'villager',
            dialogId: 'shop_student',
            x: pc(10.3),
            y: pc(4.05),
            waypoints: [[pc(10.3), pc(4.05)], [pc(8.2), pc(4.05)]],
            speed: 112,
            pauseDuration: 1.5,
          },
          { type: 'lantern', x: pc(1.8), y: pc(8.2) },
          { type: 'lantern', x: pc(12.2), y: pc(8.2) },
          { type: 'interior_doormat', x: pc(7), y: px(9.45), to: 'Village', spawnX: ret.x, spawnY: ret.y },
        ],
        slimes: [],
        portals: [
          {
            rect: { x: pc(7) - 76, y: px(9.60), w: 152, h: 52 },
            to: 'Village',
            spawn: 'start',
            spawnX: ret.x,
            spawnY: ret.y,
            facing: 'down',
            label: '诺瓦村庄',
          },
        ],
      };
    },
  }),
  VillageSmithy: Object.freeze({
    key: 'VillageSmithy',
    nameZh: '铁砧锻冶工坊',
    nameEn: 'Anvil & Forge Workshop',
    subZh: '第一章 · 基础村 · 诺瓦村锻冶工坊',
    subEn: 'Ch. 1 · Starter Village · Blacksmith Forge',
    defaultReturn: Object.freeze({ x: pc(27.5) + 74, y: pc(14.4) + 108 }),
    buildMap(returnPos = null) {
      const w = 14;
      const h = 11;
      const ret = returnPos || this.defaultReturn;
      return {
        key: this.key,
        name: this.nameZh,
        interiorStyle: 'cottage',
        floorTexture: 'sf_tile_interior_stone',
        w,
        h,
        grid: makeCottageGrid(w, h),
        colliding: [T.DWALL, T.VOID],
        ambient: 0x2a1b14,
        spawns: {
          fromDoor: { x: pc(7), y: pc(8.15) },
        },
        props: [
          { type: 'interior_bookshelf', x: pc(2.8), y: pc(1.65), inspectId: 'smithy_bookshelf' },
          { type: 'forge_furnace', x: pc(6.6), y: pc(1.62) },
          { type: 'weapon_rack', x: pc(9.7), y: pc(1.72), inspectId: 'smithy_weapon_rack' },
          { type: 'interior_bed', x: pc(11.6), y: pc(2.7), inspectId: 'smithy_bed' },
          { type: 'armor_stand', variant: 'dark', x: pc(11.5), y: pc(4.55), inspectId: 'smithy_astral_armor' },
          { type: 'forge_anvil', x: pc(4.2), y: pc(4.65), inspectId: 'smithy_anvil' },
          { type: 'coin_pile', variant: 'stack', x: pc(2.8), y: pc(4.75) },
          {
            type: 'town_npc',
            npcType: 'blacksmith',
            dialogId: 'blacksmith_doran',
            x: pc(4.2),
            y: pc(3.25),
            waypoints: [[pc(4.2), pc(3.25)], [pc(6.6), pc(3.1)], [pc(8.3), pc(3.25)]],
            speed: 102,
            pauseDuration: 1.5,
          },
          { type: 'barrel', x: pc(1.85), y: pc(4.8) },
          { type: 'potted_plant', x: pc(11.8), y: pc(6.3) },
          {
            type: 'town_npc',
            npcType: 'guard',
            dialogId: 'forge_guard',
            x: pc(5.2),
            y: pc(6.55),
            waypoints: [
              [pc(5.2), pc(6.55)],
              [pc(9.4), pc(6.55)],
              [pc(9.4), pc(5.45)],
              [pc(5.2), pc(5.45)],
            ],
            speed: 128,
            pauseDuration: 1.1,
          },
          { type: 'lantern', x: pc(1.8), y: pc(8.2) },
          { type: 'lantern', x: pc(12.2), y: pc(8.2) },
          { type: 'interior_doormat', x: pc(7), y: px(9.45), to: 'Village', spawnX: ret.x, spawnY: ret.y },
        ],
        slimes: [],
        portals: [
          {
            rect: { x: pc(7) - 76, y: px(9.60), w: 152, h: 52 },
            to: 'Village',
            spawn: 'start',
            spawnX: ret.x,
            spawnY: ret.y,
            facing: 'down',
            label: '诺瓦村庄',
          },
        ],
      };
    },
  }),
  VillageInn: Object.freeze({
    key: 'VillageInn',
    nameZh: '星光旅店',
    nameEn: 'Starlight Tavern & Inn',
    subZh: '第一章 · 基础村 · 观星旅人夜话',
    subEn: 'Ch. 1 · Starter Village · Stargazers’ Evening Hearth',
    defaultReturn: Object.freeze({ x: pc(30.5) - 56, y: pc(20.5) + 108 }),
    buildMap(returnPos = null) {
      const w = 14;
      const h = 11;
      const ret = returnPos || this.defaultReturn;
      return {
        key: this.key,
        name: this.nameZh,
        interiorStyle: 'cottage',
        moodPreset: 'evening',
        floorTexture: 'sf_tile_interior_wood',
        w,
        h,
        grid: makeCottageGrid(w, h),
        colliding: [T.DWALL, T.VOID],
        ambient: 0x24152e,
        spawns: {
          fromDoor: { x: pc(7), y: pc(8.15) },
        },
        props: [
          { type: 'inn_cask_rack', x: pc(2.4), y: pc(1.75), inspectId: 'inn_cider_casks' },
          { type: 'interior_hearth', x: pc(6.8), y: pc(1.55) },
          { type: 'lamp_wall', x: pc(4.7), y: px(1.55) },
          { type: 'lamp_wall', x: pc(9.1), y: px(1.55) },
          { type: 'interior_bookshelf', x: pc(11.3), y: pc(1.65), inspectId: 'inn_star_atlas' },
          { type: 'inn_bar', x: pc(3.7), y: pc(4.55), inspectId: 'inn_bar_counter' },
          {
            type: 'town_npc',
            npcType: 'shopkeeper',
            dialogId: 'innkeeper_lyra',
            x: pc(3.5),
            y: pc(3.25),
            waypoints: [[pc(3.5), pc(3.25)], [pc(5.6), pc(3.25)], [pc(5.6), pc(2.9)]],
            speed: 98,
            pauseDuration: 1.5,
          },
          { type: 'inn_banquet_table', x: pc(10.0), y: pc(4.5), inspectId: 'inn_supper_table' },
          { type: 'inn_banquet_table', x: pc(10.0), y: pc(7.1), inspectId: 'inn_supper_table' },
          {
            type: 'town_npc',
            npcType: 'villager',
            dialogId: 'inn_astronomer',
            x: pc(7.5),
            y: pc(5.65),
            waypoints: [[pc(7.5), pc(5.65)], [pc(7.5), pc(4.15)], [pc(6.4), pc(5.65)]],
            speed: 108,
            pauseDuration: 1.6,
          },
          { type: 'inn_chandelier', x: pc(4.6), y: pc(5.3) },
          { type: 'inn_chandelier', x: pc(9.6), y: pc(5.3) },
          { type: 'potted_plant', x: pc(1.8), y: pc(7.8) },
          { type: 'lantern', x: pc(12.2), y: pc(8.2) },
          { type: 'interior_doormat', x: pc(7), y: px(9.45), to: 'Village', spawnX: ret.x, spawnY: ret.y },
        ],
        slimes: [],
        portals: [
          {
            rect: { x: pc(7) - 76, y: px(9.60), w: 152, h: 52 },
            to: 'Village',
            spawn: 'start',
            spawnX: ret.x,
            spawnY: ret.y,
            facing: 'down',
            label: '诺瓦村庄',
          },
        ],
      };
    },
  }),
  VillageSanctum: Object.freeze({
    key: 'VillageSanctum',
    nameZh: '星辰圣殿',
    nameEn: 'Royal Astral Sanctum',
    subZh: '第一章 · 基础村 · 观星祈愿圣所',
    subEn: 'Ch. 1 · Starter Village · Royal Shrine & Blessing Hall',
    defaultReturn: Object.freeze({ x: px(8), y: px(10.5) + 164 }),
    buildMap(returnPos = null) {
      const w = 14;
      const h = 11;
      const ret = returnPos || this.defaultReturn;
      return {
        key: this.key,
        name: this.nameZh,
        interiorStyle: 'cottage',
        floorTexture: 'sf_tile_sanctum_marble',
        wallFaceTexture: 'sf_tile_sanctum_wall_face',
        wallCapTexture: 'diorama_wall_cap',
        w,
        h,
        grid: makeCottageGrid(w, h),
        colliding: [T.DWALL, T.VOID],
        ambient: 0x2a2433,
        spawns: {
          fromDoor: { x: pc(7), y: pc(8.15) },
        },
        props: [
          { type: 'sanctum_window', x: pc(3.2), y: px(1.02) },
          { type: 'banner_blue', x: pc(4.9), y: px(1.38) },
          { type: 'banner_blue', x: pc(9.1), y: px(1.38) },
          { type: 'sanctum_window', x: pc(10.8), y: px(1.02) },
          { type: 'sanctum_altar', x: pc(7.0), y: px(2.55), inspectId: 'sanctum_altar_lore' },
          { type: 'armor_stand', variant: 'white', x: pc(3.5), y: px(3.25), inspectId: 'sanctum_paladin_armor' },
          { type: 'sanctum_statue', x: pc(10.5), y: px(3.25), inspectId: 'sanctum_goddess_statue' },
          { type: 'sanctum_pillar', x: pc(2.4), y: px(3.85) },
          { type: 'sanctum_pillar', x: pc(11.6), y: px(3.85) },
          { type: 'sanctum_pillar', x: pc(2.4), y: px(7.15) },
          { type: 'sanctum_pillar', x: pc(11.6), y: px(7.15) },
          {
            type: 'town_npc',
            npcType: 'elder',
            dialogId: 'sanctum_curate',
            x: pc(4.6),
            y: pc(5.35),
            waypoints: [[pc(4.6), pc(5.35)], [pc(7.2), pc(5.35)], [pc(7.2), pc(6.65)], [pc(4.6), pc(6.65)]],
            speed: 96,
            pauseDuration: 1.6,
          },
          { type: 'potted_plant', x: pc(1.8), y: pc(8.2) },
          { type: 'potted_plant', x: pc(12.2), y: pc(8.2) },
          { type: 'interior_doormat', x: pc(7), y: px(9.45), to: 'Village', spawnX: ret.x, spawnY: ret.y },
        ],
        slimes: [],
        portals: [
          {
            rect: { x: pc(7) - 76, y: px(9.60), w: 152, h: 52 },
            to: 'Village',
            spawn: 'start',
            spawnX: ret.x,
            spawnY: ret.y,
            facing: 'down',
            label: '诺瓦村庄',
          },
        ],
      };
    },
  }),
});
