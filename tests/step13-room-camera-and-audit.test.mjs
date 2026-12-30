import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DUNGEON_ROOM_PAN_MS,
  computeChamberVeilRects,
  computeRoomCameraBounds,
  getDungeonChambers,
  resolveDungeonChamber,
} from '../src/core/dungeonCamera.js';
import { initAdventureCamera, updateAdventureCamera } from '../src/display/phaser4Fx.js';
import { decorateDioramaDungeon, shouldPlaceRoyalRug } from '../src/display/softVfx.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { T, buildField, buildLair } from '../src/data/maps.js';
import { buildMasterTrialDungeon } from '../src/data/dungeons.js';

const isWater = (v) => v === T.WATER || v === T.WATER2 || v === T.WATER3;

test('Step 13: resolveDungeonChamber maps all 5 rooms and honors doorway hysteresis', () => {
  const c4l = buildLair(CHAPTERS.find((c) => c.lairKey === 'C4L'));
  assert.equal(c4l.multiRoom, true);
  const layout = getDungeonChambers(c4l);
  assert.ok(layout?.rooms?.boss && layout.rooms.west && layout.rooms.center && layout.rooms.east && layout.rooms.entry);

  assert.equal(resolveDungeonChamber(16 * 128, 4 * 128, c4l).id, 'boss');
  assert.equal(resolveDungeonChamber(5 * 128, 14 * 128, c4l).id, 'west');
  assert.equal(resolveDungeonChamber(16 * 128, 14 * 128, c4l).id, 'center');
  assert.equal(resolveDungeonChamber(26 * 128, 14 * 128, c4l).id, 'east');
  assert.equal(resolveDungeonChamber(16 * 128, 22 * 128, c4l).id, 'entry');

  // Doorway hysteresis prevents ping-pong when standing 10px past a divider
  const cutY = layout.dividers.bossCutY;
  assert.equal(resolveDungeonChamber(16 * 128, cutY + 10, c4l, 'boss').id, 'boss');
  assert.equal(resolveDungeonChamber(16 * 128, cutY + 40, c4l, 'boss').id, 'center');

  // Non-multiRoom scenes return null cleanly
  const c11f = buildField(CHAPTERS.find((c) => c.fieldKey === 'C11F'));
  assert.equal(resolveDungeonChamber(1000, 1000, c11f), null);
});

test('Step 13: computeRoomCameraBounds and computeChamberVeilRects frame rooms without leaking', () => {
  const mt = buildMasterTrialDungeon(T);
  const { rooms } = getDungeonChambers(mt);

  // Entry chamber height (896) shorter than tall viewport (960) -> centered vertically
  const entryBounds = computeRoomCameraBounds(rooms.entry, 1391, 960);
  assert.equal(entryBounds.h, 960);
  assert.equal(entryBounds.y, Math.round(rooms.entry.y + (rooms.entry.h - 960) * 0.5));

  // Boss chamber larger than viewport -> clamps strictly to [0, 1280]
  const bossBounds = computeRoomCameraBounds(rooms.boss, 1391, 870);
  assert.equal(bossBounds.y, 0);
  assert.equal(bossBounds.h, 1280);

  // 4 veil rectangles never overlap the active center chamber interior or each other
  const veil = computeChamberVeilRects(rooms.center, mt.w * 128, mt.h * 128, 1024);
  assert.equal(veil.top.y + veil.top.h, rooms.center.y);
  assert.equal(veil.bottom.y, rooms.center.y + rooms.center.h);
  assert.equal(veil.left.x + veil.left.w, rooms.center.x);
  assert.equal(veil.right.x, rooms.center.x + rooms.center.w);
  assert.equal(veil.left.y, rooms.center.y);
  assert.equal(veil.left.h, rooms.center.h);
  assert.equal(veil.right.y, rooms.center.y);
  assert.equal(veil.right.h, rooms.center.h);
});

test('Step 13: initAdventureCamera + updateAdventureCamera pans smoothly across doorways and gates boss POI', () => {
  const c4l = buildLair(CHAPTERS.find((c) => c.lairKey === 'C4L'));
  let lastBounds = null;
  let lastOffset = null;
  const veilRects = [];
  const makeRectStub = () => {
    const r = { x: 0, y: 0, w: 0, h: 0, visible: true };
    const api = {
      setOrigin() { return api; },
      setDepth() { return api; },
      setVisible(v) { r.visible = v; return api; },
      setPosition(x, y) { r.x = x; r.y = y; return api; },
      setSize(w, h) { r.w = w; r.h = h; return api; },
      destroy() {},
      _r: r,
    };
    veilRects.push(r);
    return api;
  };
  const scene = {
    def: c4l,
    time: { now: 0 },
    player: { active: true, x: 16 * 128, y: 1250, speed: 1120, body: { velocity: { x: 0, y: 0 } } },
    boss: { active: true, dead: false, x: 16 * 128, y: 4 * 128 },
    add: { rectangle: makeRectStub },
    events: { once() {} },
    cameras: {
      main: {
        width: 1280,
        height: 800,
        zoom: 0.92,
        setDeadzone() {},
        setFollowOffset(x, y) { lastOffset = { x, y }; },
        setBounds(x, y, w, h) { lastBounds = { x, y, w, h }; },
        centerOn() {},
      },
    },
  };

  initAdventureCamera(scene);
  assert.equal(scene._advCam.roomId, 'center');
  assert.equal(veilRects.length, 4, 'Multi-room dungeon mounts 4 exterior veil rectangles');
  assert.equal(lastBounds.y, 9 * 128);

  // Walk smoothly north through the Boss Key Door (small step < 480px -> smooth pan!)
  scene.player.y = 1160;
  updateAdventureCamera(scene, 16.6);
  assert.equal(scene._advCam.roomId, 'boss');
  assert.ok(scene._advCam.roomPan, 'Normal doorway crossing starts smooth pan');

  // Advance halfway (~140ms over 9 frames at 60fps) -> bounds interpolating between center (1152) and boss (0)
  for (let i = 0; i < 9; i++) updateAdventureCamera(scene, 16.6);
  assert.ok(lastBounds.y > 0 && lastBounds.y < 9 * 128, `Mid-pan bounds.y=${lastBounds.y} should be between 0 and 1152`);

  // Finish remaining frames -> locked strictly to boss arena [0..1280]
  for (let i = 0; i < 12; i++) updateAdventureCamera(scene, 16.6);
  assert.equal(scene._advCam.roomPan, null);
  assert.equal(lastBounds.y, 0);
  assert.equal(lastBounds.h, 1280);
  assert.ok(lastOffset, 'Camera follow offset still updates cleanly');
});

test('Step 13 Audit Fix: C11F arena_portal sits on dry land clear of water pond', () => {
  const ch7 = CHAPTERS.find((c) => c.fieldKey === 'C11F');
  const c11f = buildField(ch7);
  const portal = c11f.props.find((p) => p.type === 'arena_portal');
  assert.ok(portal, 'C11F must expose arena_portal');
  const tx = Math.floor(portal.x / 128);
  const ty = Math.floor(portal.y / 128);
  assert.equal(isWater(c11f.grid[ty]?.[tx]), false, `arena_portal at (${tx},${ty}) must not sit in water`);
});

test('Step 13 Audit Fix: royal diorama_rug is restricted to Sanctum / Shrine / Cottage interiors', () => {
  const makeStubScene = () => {
    const placed = [];
    const stub = () => ({
      setDisplaySize() { return this; },
      setTint() { return this; },
      setAlpha() { return this; },
      setDepth() { return this; },
      setTintMode() { return this; },
    });
    return {
      placed,
      textures: { exists: () => true },
      add: { image: (_x, _y, key) => { placed.push(key); return stub(); } },
    };
  };

  for (const key of ['C4L', 'C6L', 'C8L']) {
    const def = buildLair(CHAPTERS.find((c) => c.lairKey === key));
    assert.equal(shouldPlaceRoyalRug(def), false, `${key} should showcase its bespoke biome floor`);
    const sc = makeStubScene();
    decorateDioramaDungeon(sc, def);
    assert.equal(sc.placed.includes('diorama_rug'), false, `${key} must not stamp blue royal rug`);
  }

  for (const def of [buildLair(CHAPTERS.find((c) => c.lairKey === 'C11L')), buildMasterTrialDungeon(T)]) {
    assert.equal(shouldPlaceRoyalRug(def), true, `${def.key} keeps the Royal Sanctum carpet`);
    const sc = makeStubScene();
    decorateDioramaDungeon(sc, def);
    assert.equal(sc.placed.includes('diorama_rug'), true, `${def.key} stamps diorama_rug`);
  }
});

test('Step 13 Audit Fix: #fps-comfort-toast docks top-right clear of #hero-callout', () => {
  const css = fs.readFileSync(new URL('../src/styles/main.css', import.meta.url), 'utf8');
  const m = css.match(/#fps-comfort-toast\s*\{([^}]+)\}/);
  assert.ok(m, '#fps-comfort-toast CSS block must exist');
  assert.match(m[1], /top:\s*108px/);
  assert.match(m[1], /right:\s*14px/);
  assert.doesNotMatch(m[1], /left:\s*12px;\s*bottom:\s*12px/);
});
