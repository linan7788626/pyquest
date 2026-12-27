// ============================================================
// Hand-Built Multi-Room Zelda Dungeon Layouts (Step 10B)
// Replaces the generic 3-bands-in-a-row `buildLair` template with
// true 5-to-6 room architectural Zelda dungeons featuring:
//   - Distinct Entry, West Wing, East Wing, Central Hall, Key Vault & Boss Arena
//   - Signature Dungeon Item Chests ("ITEM GET!" moments: Bow, Boomerang, Feather, Boots)
//   - Small Key Chests + Locked Dungeon Key Doors guarding the Boss Antechamber
//   - Custom biome Boss Arenas (Forge, Moss Waterfall, Gravity Citadel, Eclipse Sanctum)
// ============================================================

const px = (n) => n * 128;
const pc = (n) => n * 128 + 64;

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeRoomGrid(w, h, T) {
  const g = Array.from({ length: h }, () => Array.from({ length: w }, () => T.DFLOOR));
  for (let x = 0; x < w; x++) { g[0][x] = T.DWALL; g[h - 1][x] = T.DWALL; }
  for (let y = 0; y < h; y++) { g[y][0] = T.DWALL; g[y][w - 1] = T.DWALL; }
  return g;
}

function hWall(grid, y, x0, x1, openings = [], T) {
  const openSet = new Set(openings);
  for (let x = x0; x <= x1; x++) {
    if (!openSet.has(x) && grid[y]?.[x] !== undefined) grid[y][x] = T.DWALL;
  }
}

function vWall(grid, x, y0, y1, openings = [], T) {
  const openSet = new Set(openings);
  for (let y = y0; y <= y1; y++) {
    if (!openSet.has(y) && grid[y]?.[x] !== undefined) grid[y][x] = T.DWALL;
  }
}

function carveVoidRect(grid, x0, y0, rw, rh, T) {
  for (let y = y0; y < y0 + rh; y++) {
    for (let x = x0; x < x0 + rw; x++) {
      if (grid[y]?.[x] !== undefined) grid[y][x] = T.VOID;
    }
  }
}

/** Signature gear chest per chapter (unlocked inside each multi-room dungeon!). */
export const CHAPTER_DUNGEON_GEAR = Object.freeze({
  2: 'bow',
  3: 'boomerang',
  4: 'feather',
  5: 'boots',
});

/**
 * Build a hand-crafted 5-to-6 room multi-chamber Zelda dungeon for Ch. 3+ chapters.
 * Rooms layout (32×26 tiles):
 *   Row 1..8:   [ BOSS ARENA — custom biome geometry & pillars ]
 *   Row 9:      Masonry Boss Wall with Locked Key Door at center [midX, midX+1]
 *   Row 10..18: [ WEST WING (Item/Puzzle) | CENTRAL HALL (Boss Rune) | EAST WING (Small Key Vault) ]
 *   Row 19:     Entry partition; each chapter connects a different set of wings.
 *   Row 20..24: [ ENTRY VESTIBULE — torches, heal rune, exit portal ]
 */
export function buildMultiRoomDungeon(ch, T) {
  const th = ch.theme || {};
  const w = 32;
  const h = 26;
  const midX = Math.floor(w / 2); // 16
  const westDivX = 10;
  const eastDivX = 21;
  const bossWallY = 9;
  const entryWallY = 19;
  const layout = th.layout || 'observatory';
  const rand = lcg((th.seed || 1000 + ch.id * 97) + 41);

  const grid = makeRoomGrid(w, h, T);

  // 1. Boss Chamber Partition (y = 9) — single 2-tile central archway [midX-1, midX]
  hWall(grid, bossWallY, 1, w - 2, [midX - 1, midX], T);

  // Wing routes vary while preserving the camera's partition coordinates.
  const route = {
    3: { entrances: [5, 16, 27], west: [15], east: [15], tint: 0x8cd8ff },
    4: { entrances: [5], west: [13], east: [17], tint: 0xff9a53 },
    5: { entrances: [27], west: [17], east: [12], tint: 0x69ffd7 },
    6: { entrances: [5, 27], west: [12, 17], east: [12, 17], tint: 0xb29bff },
    7: { entrances: [16], west: [13, 17], east: [13, 17], tint: 0xffdc89 },
  }[ch.id];
  const openings = centers => centers.flatMap(c => [c - 1, c]);
  hWall(grid, entryWallY, 1, w - 2, openings(route.entrances), T);
  vWall(grid, westDivX, bossWallY + 1, entryWallY - 1, openings(route.west), T);
  vWall(grid, eastDivX, bossWallY + 1, entryWallY - 1, openings(route.east), T);

  // 4. Custom Biome Chasms (strictly away from spawns, doorways, chests, and boss arena!)
  // 2×2 abyssal chasm flanks in the West & East wings for Bow / Feather / Boomerang puzzles
  carveVoidRect(grid, 2, 11, 2, 2, T);
  carveVoidRect(grid, w - 4, 11, 2, 2, T);
  if (ch.id >= 6 || ch.lairKey === 'C8L' || ch.lairKey === 'C11L') {
    // Cosmic Boss Arena corner chasms (frames the arena & powers Phaser 4 AstronomyBackdrop!)
    carveVoidRect(grid, 2, 2, 2, 2, T);
    carveVoidRect(grid, w - 4, 2, 2, 2, T);
  }

  const isCapstoneSanctum = ch.lairKey === 'C11L' || !!ch.final;
  const pillarType = isCapstoneSanctum ? 'sanctum_pillar' : 'pillar';
  const props = [];

  // Torches illuminating all 6 rooms (cleanly clear of corner chasms!)
  const torchCoords = [
    [6, 2], [w - 7, 2], [midX - 4, 2], [midX + 3, 2],
    [7, 10], [w - 8, 10], [midX - 3, 10], [midX + 2, 10],
    [3, 21], [w - 4, 21], [midX - 4, 21], [midX + 3, 21],
  ];
  for (const [tx, ty] of torchCoords) {
    if (grid[ty]?.[tx] === T.DFLOOR) {
      props.push({ type: 'torch', x: pc(tx), y: pc(ty) + 32 });
    }
  }

  // Custom Biome Boss Arena Architecture (Row 1..8)
  if (layout === 'forge') {
    props.push(
      { type: 'banner_red', x: pc(midX - 6), y: pc(1) + 42 },
      { type: 'banner_red', x: pc(midX + 5), y: pc(1) + 42 },
      { type: 'pillar', x: pc(6), y: pc(5) },
      { type: 'pillar', x: pc(w - 7), y: pc(5) },
      { type: 'crystal_switch', x: pc(8), y: pc(7) },
      { type: 'crystal_switch', x: pc(w - 9), y: pc(7) },
    );
  } else if (layout === 'observatory') {
    props.push(
      { type: 'lantern', x: pc(5), y: pc(4) },
      { type: 'lantern', x: pc(w - 6), y: pc(4) },
      { type: 'crystal_switch', x: pc(7), y: pc(7) },
      { type: 'crystal_switch', x: pc(w - 8), y: pc(7) },
    );
  } else {
    props.push(
      { type: pillarType, x: pc(6), y: pc(5) },
      { type: pillarType, x: pc(w - 7), y: pc(5) },
      { type: 'lantern', x: pc(9), y: pc(7) },
      { type: 'lantern', x: pc(w - 10), y: pc(7) },
      { type: 'crystal_switch', x: pc(6), y: pc(7.5) },
      { type: 'crystal_switch', x: pc(w - 7), y: pc(7.5) },
    );
    if (isCapstoneSanctum) {
      props.push(
        { type: 'sanctum_window', x: pc(midX - 5), y: px(1.02) },
        { type: 'sanctum_window', x: pc(midX + 4), y: px(1.02) },
        { type: 'sanctum_altar', x: pc(midX - 0.5), y: px(1.55), solid: false },
        { type: 'sanctum_pillar', x: pc(12), y: pc(12) },
        { type: 'sanctum_pillar', x: pc(19), y: pc(12) },
      );
    }
  }
  if (isCapstoneSanctum || ch.id >= 6) {
    props.push(
      { type: 'banner_blue', x: pc(midX - 5), y: px(1.45) },
      { type: 'banner_blue', x: pc(midX + 4), y: px(1.45) },
    );
  }

  // Room 2 (West Wing, x=1..9, y=10..18): Signature Dungeon Gear Chest OR Relic Vault + Puzzle Gadget
  const gearItemId = CHAPTER_DUNGEON_GEAR[ch.id] || null;
  if (gearItemId) {
    props.push({
      type: 'gear_chest',
      id: `gear_${ch.lairKey}_${gearItemId}`,
      itemId: gearItemId,
      x: pc(6),
      y: pc(12),
    });
  } else {
    props.push({ type: 'crystal', x: pc(6), y: pc(12) });
  }
  props.push(
    { type: 'floor_spikes', id: `spikes_${ch.lairKey}_w`, x: pc(5), y: pc(16), phaseOffsetMs: 0 },
    { type: 'cracked_floor', id: `cracked_${ch.lairKey}_w`, x: pc(7), y: pc(16) },
    { type: 'brazier', id: `brazier_${ch.lairKey}_w`, x: pc(3), y: pc(16) },
  );

  // Room 3 (East Wing, x=22..30, y=10..18): Small Key Chest + Push-Crate Pressure Plate + Timed Switch
  props.push(
    {
      type: 'small_key_chest',
      id: `keychest_${ch.lairKey}`,
      dungeonKey: ch.lairKey,
      x: pc(26),
      y: pc(12),
    },
    { type: 'pressure_plate', id: `plate_c${ch.id}`, x: pc(28), y: pc(16) },
    {
      type: 'push_crate',
      variant: (ch.id >= 4 && layout !== 'forge') ? 'statue' : 'crate',
      id: `crate_c${ch.id}`,
      x: pc(25),
      y: pc(16),
      minX: pc(23),
      maxX: pc(29),
      minY: pc(14),
      maxY: pc(17.5),
    },
    { type: 'brazier', id: `brazier_${ch.lairKey}_e`, x: pc(28), y: pc(15) },
    { type: 'timed_switch', id: `tswitch_c${ch.id}`, x: pc(24), y: pc(14) },
  );

  // Room 4 (Central Antechamber, x=11..20, y=10..18): Boss Shield Rune + Locked Key Door at y=9!
  props.push(
    {
      type: 'key_door',
      id: `keydoor_${ch.lairKey}`,
      dungeonKey: ch.lairKey,
      x: pc(midX - 0.5),
      y: pc(bossWallY) + 12,
    },
    { type: 'rune', x: pc(midX - 0.5), y: pc(12), qid: `c${ch.id}boss`, bossRune: true },
    { type: 'floor_spikes', id: `spikes_${ch.lairKey}_c`, x: pc(midX - 3), y: pc(15), phaseOffsetMs: 1400 },
    { type: 'cracked_floor', id: `cracked_${ch.lairKey}_c`, x: pc(midX + 2), y: pc(15) },
  );

  // Room 1 (Entry Vestibule, y=20..24): Heal Runes + Cracked Secret Wall + Supply Barrels + Exit Door
  const healSpots = [[6, 22], [w - 7, 22], [19, 17]];
  const healCount = th.lairHealRunes ?? 3;
  for (let i = 0; i < healCount; i++) {
    const [tx, ty] = healSpots[i % healSpots.length];
    props.push({ type: 'rune', x: pc(tx), y: pc(ty), qid: `c${ch.id}l${i + 1}`, healRune: true });
  }
  props.push(
    { type: 'cracked_wall', id: `crack_c${ch.id}`, x: pc(9), y: Math.round((entryWallY + 0.68) * 128) },
    { type: 'barrel', x: pc(8), y: pc(22) },
    { type: 'barrel', x: pc(w - 9), y: pc(22) },
    { type: 'clay_pot', x: pc(12), y: pc(22) },
    { type: 'clay_pot', x: pc(w - 13), y: pc(22) },
    { type: 'door', x: pc(midX - 0.5), y: px(h - 1.6) },
  );

  // Sparse deliberate crystal accents in safe corners (no clutter!)
  const crystalSpots = [[12, 11], [19, 11], [2, 22], [w - 3, 22]];
  for (const [tx, ty] of crystalSpots) {
    if (rand() < 0.85 && grid[ty]?.[tx] === T.DFLOOR) {
      props.push({ type: 'crystal', x: pc(tx), y: pc(ty) });
    }
  }

  // Diverse Enemy Squads across the wings (each archetype invites a distinct Zelda item!)
  const lairVariant = th.lairVariant || th.slimeVariant || 'skeleton';
  const slimes = [
    { x: pc(6), y: pc(15), variant: 'skeleton' },        // West Wing: Armored Front -> Boomerang / Flank
    { x: pc(25), y: pc(13.5), variant: lairVariant },    // East Wing Key Guard
    { x: pc(midX - 3), y: pc(13.5), variant: 'bat' },    // Central Hall Flier -> Astral Bow
    { x: pc(midX + 2), y: pc(16.5), variant: ch.id >= 4 ? 'mage' : 'goblin' }, // Projectile Caster -> Shield Parry
  ];
  if (ch.id >= 5) {
    slimes.push({ x: pc(27), y: pc(15), variant: 'mimic' });
  }

  return {
    key: ch.lairKey,
    name: ch.lairName,
    multiRoom: true,
    thresholdTint: route.tint,
    thresholds: [
      [px(midX), pc(bossWallY)],
      ...route.entrances.map(x => [px(x), pc(entryWallY)]),
      ...route.west.map(y => [pc(westDivX), px(y)]),
      ...route.east.map(y => [pc(eastDivX), px(y)]),
    ],
    roomCount: 6,
    ...(isCapstoneSanctum ? {
      floorTexture: 'sf_tile_sanctum_marble',
      wallFaceTexture: 'sf_tile_sanctum_wall_face',
    } : {}),
    w,
    h,
    grid,
    colliding: [T.DWALL, T.VOID],
    ambient: th.lairAmbient ?? 0x1c1730,
    spawns: {
      fromField: { x: pc(midX - 0.5), y: px(h - 3.2) },
    },
    props,
    slimes,
    boss: { type: ch.boss, x: pc(midX - 0.5), y: pc(4.5) },
    portals: [
      { rect: { x: pc(midX - 0.5) - 112, y: px(h) - 220, w: 224, h: 220 }, to: ch.fieldKey, spawn: 'fromLair', label: ch.fieldName },
    ],
  };
}

/**
 * Post-Game "Master Trial" Gauntlet Dungeon (Step 11):
 * Hand-built 6-room Royal Sanctum combining EVERY Zelda dungeon item
 * (Bow chasm switches, Boomerang timed switch, Roc's Feather spike leap,
 * Pegasus Boots crumbling-floor dash, Small Key Vault + Locked Master Door)
 * and the hardest W8–W11 quiz pool guarding Apex Eclipse Arch-Mirror Sovereign (32 HP)!
 */
export function buildMasterTrialDungeon(T) {
  const w = 32;
  const h = 26;
  const midX = 16;
  const westDivX = 10;
  const eastDivX = 21;
  const bossWallY = 9;
  const entryWallY = 19;
  const grid = makeRoomGrid(w, h, T);

  hWall(grid, bossWallY, 1, w - 2, [midX - 1, midX], T);
  hWall(grid, entryWallY, 1, w - 2, [4, 5, midX - 1, midX, w - 6, w - 5], T);
  vWall(grid, westDivX, bossWallY + 1, entryWallY - 1, [14, 15], T);
  vWall(grid, eastDivX, bossWallY + 1, entryWallY - 1, [14, 15], T);

  // Twin chasm lanes for Astral Bow & Gale Boomerang puzzles + Cosmic Arena corners
  carveVoidRect(grid, 2, 11, 2, 2, T);
  carveVoidRect(grid, w - 4, 11, 2, 2, T);
  carveVoidRect(grid, 2, 2, 2, 2, T);
  carveVoidRect(grid, w - 4, 2, 2, 2, T);

  const props = [];
  const torchCoords = [
    [6, 2], [w - 7, 2], [midX - 4, 2], [midX + 3, 2],
    [7, 10], [w - 8, 10], [midX - 3, 10], [midX + 2, 10],
    [3, 21], [w - 4, 21], [midX - 4, 21], [midX + 3, 21],
  ];
  for (const [tx, ty] of torchCoords) {
    props.push({ type: 'torch', x: pc(tx), y: pc(ty) + 32 });
  }

  // Grand Boss Arena Architecture (Row 1..8)
  props.push(
    { type: 'sanctum_window', x: pc(midX - 5), y: px(1.02) },
    { type: 'sanctum_window', x: pc(midX + 4), y: px(1.02) },
    { type: 'sanctum_altar', x: pc(midX - 0.5), y: px(1.55), solid: false },
    { type: 'sanctum_pillar', x: pc(6), y: pc(5) },
    { type: 'sanctum_pillar', x: pc(w - 7), y: pc(5) },
    { type: 'crystal_switch', x: pc(7), y: pc(7.5) },
    { type: 'crystal_switch', x: pc(w - 8), y: pc(7.5) },
    { type: 'banner_blue', x: pc(midX - 5), y: px(1.45) },
    { type: 'banner_blue', x: pc(midX + 4), y: px(1.45) },
  );

  // West Wing (Bow + Boomerang + Push-Statue Trial)
  props.push(
    { type: 'crystal_switch', x: pc(5), y: pc(12) },
    { type: 'timed_switch', id: 'mt_tswitch_w', x: pc(7), y: pc(12) },
    { type: 'pressure_plate', id: 'mt_plate_w', x: pc(3), y: pc(16) },
    { type: 'push_crate', variant: 'statue', id: 'mt_statue_w', x: pc(6), y: pc(16), minX: pc(2.5), maxX: pc(8.5), minY: pc(14), maxY: pc(17.5) },
    { type: 'brazier', id: 'mt_brazier_w', x: pc(8), y: pc(17) },
  );

  // East Wing (Roc's Feather Spike Leap + Pegasus Boots Cracked-Floor Gauntlet -> Master Key Chest!)
  props.push(
    { type: 'small_key_chest', id: 'keychest_MasterTrial', dungeonKey: 'MasterTrial', x: pc(26), y: pc(11.5) },
    { type: 'floor_spikes', id: 'mt_spikes_e1', x: pc(24), y: pc(14), phaseOffsetMs: 0 },
    { type: 'floor_spikes', id: 'mt_spikes_e2', x: pc(27), y: pc(14), phaseOffsetMs: 900 },
    { type: 'cracked_floor', id: 'mt_cracked_e1', x: pc(25), y: pc(16) },
    { type: 'cracked_floor', id: 'mt_cracked_e2', x: pc(26), y: pc(16) },
    { type: 'brazier', id: 'mt_brazier_e', x: pc(28), y: pc(17) },
  );

  // Central Crucible (Hardest W8-W11 Master Shield Rune + Locked Master Door)
  props.push(
    { type: 'key_door', id: 'keydoor_MasterTrial', dungeonKey: 'MasterTrial', x: pc(midX - 0.5), y: pc(bossWallY) + 12 },
    { type: 'rune', x: pc(midX - 0.5), y: pc(12), qid: 'c7boss', bossRune: true, masterTrialRune: true },
    { type: 'sanctum_pillar', x: pc(12), y: pc(12) },
    { type: 'sanctum_pillar', x: pc(19), y: pc(12) },
    { type: 'floor_spikes', id: 'mt_spikes_c1', x: pc(midX - 3), y: pc(16), phaseOffsetMs: 600 },
    { type: 'cracked_floor', id: 'mt_cracked_c1', x: pc(midX + 2), y: pc(16) },
  );

  // Entry Vestibule (2 Optional Master Challenge Runes + Supplies)
  props.push(
    { type: 'rune', x: pc(6), y: pc(22), qid: 'c7l1', healRune: true, masterTrialRune: true },
    { type: 'rune', x: pc(w - 7), y: pc(22), qid: 'c6boss', healRune: true, masterTrialRune: true },
    { type: 'barrel', x: pc(9), y: pc(22) },
    { type: 'barrel', x: pc(w - 10), y: pc(22) },
  );

  // Full Kit Enemy Roster (Skeleton + Bat + Boar + Mage + Mimic!)
  const slimes = [
    { x: pc(6), y: pc(14.5), variant: 'skeleton' },
    { x: pc(24), y: pc(12.5), variant: 'boar' },
    { x: pc(midX - 3), y: pc(13.5), variant: 'bat' },
    { x: pc(midX + 2), y: pc(14.5), variant: 'mage' },
    { x: pc(28), y: pc(15.5), variant: 'mimic' },
  ];

  return {
    key: 'MasterTrial',
    name: '大师试炼殿',
    multiRoom: true,
    roomCount: 6,
    isMasterTrial: true,
    floorTexture: 'sf_tile_sanctum_marble',
    wallFaceTexture: 'sf_tile_sanctum_wall_face',
    w,
    h,
    grid,
    colliding: [T.DWALL, T.VOID],
    ambient: 0x070914,
    spawns: {
      start: { x: pc(midX - 0.5), y: px(h - 3.2) },
    },
    props,
    slimes,
    boss: { type: 'mirror', x: pc(midX - 0.5), y: pc(4.5) },
    portals: [],
  };
}
