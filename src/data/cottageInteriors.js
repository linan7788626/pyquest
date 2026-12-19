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
  }),
  blacksmith: Object.freeze({
    sheet: 'sf_npc_blacksmith_4f',
    idleAnim: 'sf_blacksmith_idle',
    talkAnim: 'sf_blacksmith_talk',
  }),
  villager: Object.freeze({
    sheet: 'sf_npc_villager_4f',
    idleAnim: 'sf_villager_idle',
    talkAnim: 'sf_villager_talk',
  }),
});

export const TOWN_DIALOGUES = Object.freeze({
  village_greeter: Object.freeze({
    nameZh: '花篮村民小葵',
    nameEn: 'Villager Mei',
    linesZh: [
      '欢迎来到诺瓦村庄！沿着东侧石板路往前，蓝顶的「星象杂货与书屋」和橙顶的「铁砧锻冶小屋」都可以按 E 进门做客哦。',
      '小贴士：Python 列表下标从 0 开始，就像观星台里的第 0 号基准星一样！',
    ],
    linesEn: [
      'Welcome to Nova Village! Head east along the cobble lane — both the blue-roofed Astral General Store & Study and the orange-roofed Anvil & Hearth Cottage are open to visit with [E].',
      'Quick tip: Python list indexing starts at 0 — just like Star #0 in a calibration catalog!',
    ],
  }),
  shopkeeper_boli: Object.freeze({
    nameZh: '杂货店主波利',
    nameEn: 'Shopkeeper Boli',
    healsOneHeart: true,
    linesZh: [
      '欢迎光临星象杂货与书屋！旅途中按 B 键打开「Python 魔典」，不仅能随时检索已学咒语，还能在错题本里零扣血重练。',
      '书架上摆着几位学长留下的 Python 天文笔记，别忘了上前翻翻看！来杯热腾腾的星光花茶暖暖身子吧。',
    ],
    linesEn: [
      'Welcome to the Astral General Store & Study! Press [B] anytime to open your Python Spellbook — search learned spells or retry missed runes in Mistake Practice with zero HP loss.',
      'Our north bookshelves hold P4A astronomy notes left by senior scholars. Have a cup of warm starlight chamomile tea on the house!',
    ],
  }),
  shop_student: Object.freeze({
    nameZh: '研习生阿星',
    nameEn: 'Apprentice Lin',
    linesZh: [
      '我在整理今晚的 P4A 作业！读代码题时记得留意 //（整除）和 /（浮点除法）的区别。',
      '遇到 BOSS 破盾符文时，还可以切换「⚡ 实操代码」模式，在浏览器里直接运行真实的 Python！',
    ],
    linesEn: [
      'Reviewing tonight’s P4A exercises! When reading code runes, watch closely for // (floor division) vs / (float division).',
      'At any Boss shield rune, you can also toggle Live Code mode to run real Python right in your browser!',
    ],
  }),
  blacksmith_doran: Object.freeze({
    nameZh: '铁匠铁锤大叔',
    nameEn: 'Blacksmith Doran',
    linesZh: [
      '哈哈，年轻的观星剑士！记住三条剑术铁律：连挥第三剑（J×3）会劈出宽幅黄金终结技，额外 +1 伤害！',
      '看到敌人的飞石或星弹别慌——迎面挥剑就能反弹回去（⚡ 反弹！）；在 BOSS 巢穴里同时敲亮两根星光水晶柱，还能引发全屏双晶共鸣！',
    ],
    linesEn: [
      'Hah, welcome young stargazer! Remember three rules of blade craft: your 3rd consecutive slash (J×3) unleashes a wide golden finisher for +1 extra damage!',
      'Don’t fear enemy orbs or stones — slash them head-on to PARRY them right back! And in Boss Lairs, strike both Crystal Beacons to unleash Dual Crystal Resonance!',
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
      '「一路向东探索到第 4 章星图塔与第 8 章深空晕环，就能亲手用 NumPy 与 Astropy 破除星辰封印！」',
    ],
    linesEn: [
      '"Astronomical observations are stored in FITS files whose headers preserve exposure time, filter band, and WCS sky coordinates."',
      '"Journey onward to Ch. 4 Astropy Tower and Ch. 8 Dark Matter Core to break cosmic seals with NumPy and Astropy!"',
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
        w,
        h,
        grid: makeCottageGrid(w, h),
        colliding: [T.DWALL, T.VOID],
        ambient: 0x2a1d16,
        spawns: {
          fromDoor: { x: pc(7), y: pc(8.15) },
        },
        props: [
          { type: 'interior_hearth', x: pc(7), y: pc(1.55) },
          { type: 'interior_bookshelf', x: pc(3.2), y: pc(1.65), inspectId: 'shop_bookshelf_west' },
          { type: 'interior_bookshelf', x: pc(10.8), y: pc(1.65), inspectId: 'shop_bookshelf_east' },
          { type: 'interior_counter', x: pc(3.8), y: pc(4.8) },
          { type: 'town_npc', npcType: 'shopkeeper', dialogId: 'shopkeeper_boli', x: pc(3.8), y: pc(3.45) },
          { type: 'interior_table_set', x: pc(10.3), y: pc(5.4) },
          { type: 'town_npc', npcType: 'villager', dialogId: 'shop_student', x: pc(10.3), y: pc(4.05) },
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
    nameZh: '铁砧锻冶小屋',
    nameEn: 'Anvil & Hearth Cottage',
    subZh: '第一章 · 基础村 · 诺瓦村民居',
    subEn: 'Ch. 1 · Starter Village · Village Interior',
    defaultReturn: Object.freeze({ x: pc(27.5) + 74, y: pc(14.4) + 108 }),
    buildMap(returnPos = null) {
      const w = 14;
      const h = 11;
      const ret = returnPos || this.defaultReturn;
      return {
        key: this.key,
        name: this.nameZh,
        interiorStyle: 'cottage',
        w,
        h,
        grid: makeCottageGrid(w, h),
        colliding: [T.DWALL, T.VOID],
        ambient: 0x2a1d16,
        spawns: {
          fromDoor: { x: pc(7), y: pc(8.15) },
        },
        props: [
          { type: 'interior_hearth', x: pc(7), y: pc(1.55) },
          { type: 'interior_bookshelf', x: pc(3.2), y: pc(1.65), inspectId: 'smithy_bookshelf' },
          { type: 'interior_bed', x: pc(11.1), y: pc(2.55), inspectId: 'smithy_bed' },
          { type: 'interior_counter', x: pc(3.8), y: pc(5.0) },
          { type: 'town_npc', npcType: 'blacksmith', dialogId: 'blacksmith_doran', x: pc(3.8), y: pc(3.6) },
          { type: 'barrel', x: pc(1.85), y: pc(4.8) },
          { type: 'interior_table_set', x: pc(10.4), y: pc(6.3) },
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
});
