import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOWN_NPC_SPECS,
  TOWN_DIALOGUES,
  COTTAGE_INSPECTABLES,
  VILLAGE_COTTAGES,
  npcFacingFromDelta,
  resolveTownNpcAnim,
  stepTownNpc,
} from '../src/data/cottageInteriors.js';
import { buildVillage, T } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { computeMinimapMarkers } from '../src/ui/Minimap.js';

test('VILLAGE_COTTAGES build valid 14x11 cottage interior maps with safe spawn-to-exit clearance', () => {
  for (const [key, cottage] of Object.entries(VILLAGE_COTTAGES)) {
    const def = cottage.buildMap();
    assert.equal(def.key, key);
    assert.equal(def.interiorStyle, 'cottage');
    assert.equal(def.w, 14);
    assert.equal(def.h, 11);
    assert.equal(def.grid.length, 11);
    assert.equal(def.grid[0].length, 14);

    // Spawn sits on walkable DFLOOR well clear of south exit portal rect (zero immediate re-trigger loop!)
    const sp = def.spawns.fromDoor;
    const stx = Math.floor(sp.x / 128);
    const sty = Math.floor(sp.y / 128);
    assert.equal(def.grid[sty][stx], T.DFLOOR, `${key} spawn must land on DFLOOR`);

    assert.equal(def.portals.length, 1);
    const exitPortal = def.portals[0];
    assert.equal(exitPortal.to, 'Village');
    assert.ok(
      exitPortal.rect.y - sp.y >= 95,
      `${key} exit portal (${exitPortal.rect.y}) must sit >=95px south of fromDoor spawn (${sp.y})`,
    );
    assert.ok(exitPortal.rect.y + exitPortal.rect.h <= def.h * 128, `${key} exit portal must stay in bounds`);

    // Every prop sits strictly within map bounds and references valid NPC / inspectable specs
    for (const p of def.props) {
      assert.ok(p.x >= 64 && p.x <= def.w * 128 - 64, `${key} prop ${p.type} x out of bounds`);
      assert.ok(p.y >= 64 && p.y <= def.h * 128 - 64, `${key} prop ${p.type} y out of bounds`);
      if (p.type === 'town_npc') {
        assert.ok(TOWN_NPC_SPECS[p.npcType], `${key} unknown npcType ${p.npcType}`);
        assert.ok(TOWN_DIALOGUES[p.dialogId], `${key} unknown dialogId ${p.dialogId}`);
      }
      if (p.inspectId) {
        assert.ok(COTTAGE_INSPECTABLES[p.inspectId], `${key} unknown inspectId ${p.inspectId}`);
      }
    }
    assert.ok(
      def.props.some((p) => p.type === 'interior_hearth' || p.type === 'forge_furnace' || p.type === 'sanctum_altar'),
      `${key} should include cozy hearth, roaring forge furnace, or royal sanctum altar`,
    );
    assert.ok(def.props.some((p) => p.type === 'interior_doormat'), `${key} should include welcome doormat`);
    assert.ok(def.props.some((p) => p.type === 'town_npc'), `${key} should include an animated town NPC`);
  }
  const smithy = VILLAGE_COTTAGES.VillageSmithy.buildMap();
  assert.equal(smithy.floorTexture, 'sf_tile_interior_stone');
  assert.ok(smithy.props.some((p) => p.type === 'forge_furnace'));
  assert.ok(smithy.props.some((p) => p.type === 'forge_anvil'));
  assert.ok(smithy.props.some((p) => p.type === 'weapon_rack'));
  assert.ok(smithy.props.some((p) => p.type === 'town_npc' && p.npcType === 'guard'));

  const shop = VILLAGE_COTTAGES.VillageShop.buildMap();
  assert.equal(shop.floorTexture, 'sf_tile_interior_wood');
  assert.ok(shop.props.some((p) => p.type === 'inn_stove'));
  assert.ok(shop.props.some((p) => p.type === 'potted_plant'));
  assert.ok(shop.props.some((p) => p.inspectId === 'shop_potion_counter'));
});

test('TOWN_DIALOGUES and COTTAGE_INSPECTABLES have complete bilingual ZH/EN copy', () => {
  for (const [id, d] of Object.entries(TOWN_DIALOGUES)) {
    assert.ok(d.nameZh && d.nameEn, `dialogue ${id} needs bilingual names`);
    assert.ok(Array.isArray(d.linesZh) && d.linesZh.length >= 1, `dialogue ${id} needs ZH lines`);
    assert.ok(Array.isArray(d.linesEn) && d.linesEn.length >= 1, `dialogue ${id} needs EN lines`);
  }
  for (const [id, s] of Object.entries(COTTAGE_INSPECTABLES)) {
    assert.ok(s.nameZh && s.nameEn, `inspectable ${id} needs bilingual names`);
    assert.ok(Array.isArray(s.linesZh) && s.linesZh.length >= 1, `inspectable ${id} needs ZH lines`);
    assert.ok(Array.isArray(s.linesEn) && s.linesEn.length >= 1, `inspectable ${id} needs EN lines`);
  }
});

test('buildVillage wires three enterable cottages + outdoor villager without mutating frozen village portals/spawns', () => {
  const def = buildVillage(CHAPTERS[0]);
  const enterable = def.props.filter((p) => p.type === 'cottage' && p.enterTo);
  assert.deepEqual(enterable.map((c) => c.enterTo).sort(), ['VillageInn', 'VillageShop', 'VillageSmithy']);
  assert.ok(def.props.some((p) => p.type === 'town_npc' && p.npcType === 'villager'));
  assert.ok(def.props.some((p) => p.type === 'town_npc' && p.npcType === 'guard' && Array.isArray(p.waypoints) && p.waypoints.length >= 4));

  // Minimap marks enterable cottage doors as cyan portal markers
  const markers = computeMinimapMarkers({
    mapW: def.w,
    mapH: def.h,
    player: def.spawns.start,
    interactables: [
      { kind: 'cottage_door', x: 2472, y: 1981, alive: true },
    ],
    portals: [],
  });
  assert.ok(markers.some((m) => m.kind === 'portal'));
});

test('stepTownNpc & resolveTownNpcAnim handle 4-way waypoint patrol, polite pause, and dialogue lock', () => {
  assert.equal(npcFacingFromDelta(50, 10), 'east');
  assert.equal(npcFacingFromDelta(-50, 10), 'west');
  assert.equal(npcFacingFromDelta(5, 50), 'south');
  assert.equal(npcFacingFromDelta(5, -50), 'north');

  const npc = {
    x: 200,
    y: 200,
    facing: 'south',
    moving: false,
    idleAnim: 'sf_guard_idle',
    talkAnim: 'sf_guard_talk',
    walkPrefix: 'sf_guard_walk',
    waypoints: [[200, 200], [100, 200], [100, 300], [200, 300]],
    waypointIdx: 1,
    pauseTimer: 0,
    pauseDuration: 1.0,
    speed: 200,
    politeRadius: 120,
  };

  const rWest = stepTownNpc(npc, { heroX: 900, heroY: 900, dtSec: 0.05 });
  assert.equal(rWest.moved, true);
  assert.equal(npc.facing, 'west');
  assert.equal(rWest.animKey, 'sf_guard_walk_side');
  assert.equal(rWest.flipX, true);

  const rPolite = stepTownNpc(npc, { heroX: npc.x + 60, heroY: npc.y, dtSec: 0.05 });
  assert.equal(rPolite.moved, false);
  assert.equal(npc.moving, false);
  assert.equal(rPolite.animKey, 'sf_guard_idle');
  assert.equal(rPolite.flipX, false);

  const rTalk = stepTownNpc(npc, { heroX: npc.x - 40, heroY: npc.y, talking: true, dtSec: 0.05 });
  assert.equal(rTalk.moved, false);
  assert.equal(rTalk.animKey, 'sf_guard_talk');
  assert.equal(rTalk.flipX, false);

  assert.deepEqual(resolveTownNpcAnim({ ...npc, moving: true, facing: 'north' }), { animKey: 'sf_guard_walk_north', flipX: false });
  assert.deepEqual(resolveTownNpcAnim({ ...npc, moving: true, facing: 'south' }), { animKey: 'sf_guard_walk_south', flipX: false });
  assert.deepEqual(resolveTownNpcAnim({ ...npc, moving: true, facing: 'east' }), { animKey: 'sf_guard_walk_side', flipX: false });
});
