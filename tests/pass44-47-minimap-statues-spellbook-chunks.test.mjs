import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveMinimapCellColor, computeMinimapMarkers } from '../src/ui/Minimap.js';
import {
  buildWorldMapExplorerStats,
  buildWorldMapChapterDossier,
  WORLD_MAP_ILLUSTRATIONS,
  KOHOLINT_CHAPTER_META,
} from '../src/ui/WorldMap.js';
import { resolveHeroGearTier } from '../src/core/relics.js';
import { OWL_STATUE_INSCRIPTIONS, getOwlStatueLines, findNearestOwlStatue } from '../src/core/astronomyCodex.js';
import { T, buildField, buildLair } from '../src/data/maps.js';
import { VILLAGE_COTTAGES } from '../src/data/cottageInteriors.js';
import { getChapter } from '../src/data/chapters.js';

test('Pass 44 (M64): resolveMinimapCellColor mirrors all 7 biome palettes cleanly', () => {
  // 1. Alpine Frost Snowcap + Mountain Slate on C4F
  const c4f = buildField(getChapter(4));
  const c4Colors = new Set();
  for (let y = 0; y < c4f.h; y++) {
    for (let x = 0; x < c4f.w; x++) c4Colors.add(resolveMinimapCellColor(c4f, x, y));
  }
  assert.ok(c4Colors.has('#eaf4ff'), 'C4F minimap must render glacier-white Alpine Snowcaps');
  assert.ok(c4Colors.has('#78899c'), 'C4F minimap must render cool Mountain Slate outcrops');

  // 2. Coastal golden sand cove on C11F (Ch. 7 Finale)
  const c11f = buildField(getChapter(7));
  const c11fColors = new Set();
  for (let y = 0; y < c11f.h; y++) {
    for (let x = 0; x < c11f.w; x++) c11fColors.add(resolveMinimapCellColor(c11f, x, y));
  }
  assert.ok(c11fColors.has('#dfc78e'), 'C11F minimap must render warm golden beach sand');

  // 3. Astral Obsidian ritual nave on C8L (Ch. 6)
  const c8l = buildLair(getChapter(6));
  const c8lColors = new Set();
  for (let y = 0; y < c8l.h; y++) {
    for (let x = 0; x < c8l.w; x++) c8lColors.add(resolveMinimapCellColor(c8l, x, y));
  }
  assert.ok(c8lColors.has('#282546'), 'C8L minimap must render deep Astral Obsidian ritual floor');
  assert.ok(c8lColors.has('#14101d'), 'C8L minimap must preserve dark VOID chasm color');

  // 4. Royal Sanctum Marble on VillageSanctum & BossRush
  const sanctum = VILLAGE_COTTAGES.VillageSanctum.buildMap({ x: 100, y: 100 });
  const sanColors = new Set();
  for (let y = 0; y < sanctum.h; y++) {
    for (let x = 0; x < sanctum.w; x++) sanColors.add(resolveMinimapCellColor(sanctum, x, y));
  }
  assert.ok(sanColors.has('#e8dec6'), 'VillageSanctum minimap must render warm ivory marble nave');

  // 5. Cottage wood & hearthstone on VillageInn
  const inn = VILLAGE_COTTAGES.VillageInn.buildMap({ x: 100, y: 100 });
  const innColors = new Set();
  for (let y = 0; y < inn.h; y++) {
    for (let x = 0; x < inn.w; x++) innColors.add(resolveMinimapCellColor(inn, x, y));
  }
  assert.ok(innColors.has('#9c7147'), 'VillageInn minimap must render honey-oak wood floor');
  assert.ok(innColors.has('#9e7e67'), 'VillageInn minimap must render hearthstone transition bay');

  // 6. Forge basalt on C4L (Ch. 4 Obsidian Forge)
  const c4l = buildLair(getChapter(4));
  assert.equal(resolveMinimapCellColor(c4l, 0, 0), '#3a2124');
  assert.equal(resolveMinimapCellColor(c4l, 2, 2), '#6e4e47');
});

test('Pass 44 (M64): computeMinimapMarkers emits crackedWall & arenaPortal additively', () => {
  const markers = computeMinimapMarkers({
    mapW: 20,
    mapH: 15,
    player: { x: 1280, y: 960 },
    interactables: [
      { kind: 'cracked_wall', alive: true, x: 512, y: 256 },
      { kind: 'cracked_wall', alive: false, x: 640, y: 256 },
      { kind: 'arena_portal', alive: true, x: 2048, y: 1024 },
      { kind: 'chest', alive: true, x: 1024, y: 512 },
    ],
  });
  assert.equal(markers.filter((m) => m.kind === 'crackedWall').length, 1);
  assert.equal(markers.filter((m) => m.kind === 'arenaPortal').length, 1);
  assert.equal(markers.filter((m) => m.kind === 'chest').length, 1);
  assert.equal(markers.filter((m) => m.kind === 'player').length, 1);
});

test('Pass 44 (M64): buildWorldMapExplorerStats tracks 5 secret chests & 2 relics per chapter', () => {
  const empty = buildWorldMapExplorerStats({ chestsOpened: new Set(), relics: new Set() });
  assert.equal(empty.chestsTotal, 5);
  assert.equal(empty.chestsFound, 0);
  assert.equal(empty.relicsTotal, 2);
  assert.equal(empty.relicsFound, 0);
  assert.equal(empty.chestStatusForChapter(1).hasChest, false);
  assert.equal(empty.chestStatusForChapter(2).hasChest, true);
  assert.equal(empty.chestStatusForChapter(2).opened, false);

  const mid = buildWorldMapExplorerStats({
    chestsOpened: new Set(['chest_ch2', 'chest_ch6']),
    relics: new Set(['solar_amulet']),
  });
  assert.equal(mid.chestsFound, 2);
  assert.equal(mid.relicsFound, 1);
  assert.equal(mid.chestStatusForChapter(2).opened, true);
  assert.equal(mid.chestStatusForChapter(4).opened, false);
});

test('Pass 45 (M65): resolveHeroGearTier recognizes live G.chestsOpened & Owl-Knight Statues provide bilingual wisdom', () => {
  // Live runtime G stores opened chests in `chestsOpened` (not `chests`)
  const tierWithOpened = resolveHeroGearTier({
    current: 2,
    progress: {},
    relics: new Set(),
    chestsOpened: new Set(['chest_ch2']),
  });
  assert.equal(tierWithOpened.shieldTier, 2);
  assert.equal(tierWithOpened.shieldIcon, 'sf_ui_icon_shield_2.png');

  // Owl-Knight Statue bilingual inscriptions (zero CJK leakage in EN)
  for (const chId of [3, 4, 5, 6, 7, 99]) {
    const zh = getOwlStatueLines(chId, 'zh');
    const en = getOwlStatueLines(chId, 'en');
    assert.equal(zh.length, 2, `Ch.${chId} ZH owl statue should have 2 lines`);
    assert.equal(en.length, 2, `Ch.${chId} EN owl statue should have 2 lines`);
    for (const line of en) {
      assert.ok(!/[\u4e00-\u9fff]/.test(line), `Ch.${chId} EN owl statue leaked CJK: ${line}`);
    }
  }
  assert.match(getOwlStatueLines(5, 'en')[0], /Moss Guardian/);
  assert.match(getOwlStatueLines(6, 'en')[0], /Gravity Dragon/);
  assert.match(getOwlStatueLines(7, 'en')[0], /Mirror Sovereign/);
  assert.deepEqual(getOwlStatueLines(99, 'en'), OWL_STATUE_INSCRIPTIONS.default.en);

  // Pure nearest statue lookup ignores plain crates and out-of-range statues
  const crates = [
    { id: 'c1', variant: 'crate', x: 100, y: 100 },
    { id: 's_far', variant: 'statue', x: 500, y: 100 },
    { id: 's_near', variant: 'statue', x: 180, y: 120 },
  ];
  assert.equal(findNearestOwlStatue(crates, 100, 100)?.id, 's_near');
  assert.equal(findNearestOwlStatue(crates, 1000, 1000), null);
});

test('Pass 48 (M68): Koholint WorldMap keeps exact 7 map_* entries, >= 18 bounded illustrations, and rich bilingual Chapter Dossiers', () => {
  assert.ok(WORLD_MAP_ILLUSTRATIONS.length >= 18, `Expected >= 18 diorama illustrations, got ${WORLD_MAP_ILLUSTRATIONS.length}`);
  const mapStarCount = WORLD_MAP_ILLUSTRATIONS.filter(([key]) => /^map_/.test(key)).length;
  assert.equal(mapStarCount, 7, 'Must preserve exact 7 /nli-preview/map_* entries for check-nli-v02 parity');
  assert.ok(WORLD_MAP_ILLUSTRATIONS.some(([key]) => key === 'castle_medium'), 'Must preserve castle_medium');
  for (const [key, x, y, w, h] of WORLD_MAP_ILLUSTRATIONS) {
    assert.ok(x >= 18 && y >= 12 && x + w <= 982 && y + h <= 588, `Illustration ${key} out of 1000x600 safe bounds`);
  }

  for (let id = 1; id <= 7; id++) {
    assert.ok(KOHOLINT_CHAPTER_META[id], `Missing KOHOLINT_CHAPTER_META[${id}]`);
  }

  const state = {
    current: 4,
    progress: {
      1: { shards: 5, shardsNeeded: 5, gateOpen: true, bossShielded: false, done: true },
      2: { shards: 5, shardsNeeded: 5, gateOpen: true, bossShielded: false, done: true },
      3: { shards: 5, shardsNeeded: 5, gateOpen: true, bossShielded: false, done: true },
      4: { shards: 2, shardsNeeded: 3, gateOpen: false, bossShielded: true, done: false },
    },
    qAnswered: new Set(['v1', 'v2']),
    firstTrySolved: new Set(['v1']),
    mistakes: {},
    chapterStats: { 1: { bestRank: 'S' } },
    chestsOpened: new Set(['chest_ch2']),
    relics: new Set(['solar_amulet']),
  };

  const d1 = buildWorldMapChapterDossier(1, state, { lang: 'zh' });
  assert.equal(d1.gridCoord, 'B5');
  assert.equal(d1.bestRank, 'S');
  assert.equal(d1.hasSunRelic, true);
  assert.equal(d1.hasMoonRelic, false);
  assert.ok(d1.facilities.includes('星光旅店'));

  const d4En = buildWorldMapChapterDossier(4, state, { lang: 'en' });
  assert.equal(d4En.gridCoord, 'E3');
  assert.equal(d4En.here, true);
  assert.equal(d4En.chest.hasChest, true);
  assert.equal(d4En.chest.opened, false);
  assert.ok(d4En.liveCodeTitle.length > 0);
  assert.ok(!/[\u4e00-\u9fff]/.test(`${d4En.title} ${d4En.biome} ${d4En.facilities} ${d4En.bossName}`));

  const d7Locked = buildWorldMapChapterDossier(7, state, { lang: 'zh' });
  assert.equal(d7Locked.gridCoord, 'B2');
  assert.equal(d7Locked.unlocked, false);
  assert.ok(d7Locked.facilities.includes('车轮战'));
});
