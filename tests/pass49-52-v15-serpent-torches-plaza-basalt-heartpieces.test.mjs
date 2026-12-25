import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { ANIM_SHEETS, ANIM_IMAGES } from '../src/assets/animSheets.js';
import { evaluateSerpentTailHit } from '../src/core/combat.js';
import {
  isVolcanicBasaltSuperCell,
  shouldPlaceCobblePlaza,
} from '../src/textures/softTerrain.js';
import { resolveMinimapCellColor, computeMinimapMarkers } from '../src/ui/Minimap.js';
import {
  HEART_PIECES,
  VALID_HEART_PIECE_IDS,
  heartPieceForChapter,
  collectHeartPiece,
  getHeartPieceStatus,
} from '../src/core/heartPieces.js';
import { VALID_RELIC_IDS } from '../src/core/relics.js';
import { isValidSavePayload } from '../src/core/save.js';
import { buildWorldMapExplorerStats, buildWorldMapChapterDossier } from '../src/ui/WorldMap.js';
import { buildVillage, buildField, buildLair } from '../src/data/maps.js';
import { getChapter } from '../src/data/chapters.js';

const ROOT = resolve(import.meta.dirname, '..');

test('Pass 49 (M69): all 11 soft-fantasy-arpg-assets v1.5.0 WebPs exist, are registered, and keep public/anim/ < 12 MB', () => {
  const sheetExpectations = [
    ['sf_boss_serpent_head', 'boss_serpent_head_4f.webp'],
    ['sf_boss_serpent_seg', 'boss_serpent_seg_4f.webp'],
    ['sf_wall_torch_lit_4f', 'sf_wall_torch_lit_4f.webp'],
  ];
  for (const [key, file] of sheetExpectations) {
    assert.ok(ANIM_SHEETS[key], `Missing ANIM_SHEETS.${key}`);
    assert.ok(existsSync(resolve(ROOT, 'public/anim', file)), `Missing public/anim/${file}`);
  }

  const imageExpectations = [
    ['sf_tile_cobble_plaza', 'sf_tile_cobble_plaza.webp'],
    ['sf_tile_volcanic_basalt', 'sf_tile_volcanic_basalt.webp'],
    ['sf_wang_grass_cobble', 'sf_wang_grass_cobble.webp'],
    ['sf_wang_floor_basalt', 'sf_wang_floor_basalt.webp'],
    ['sf_item_heart_container', 'sf_item_heart_container.webp'],
    ['sf_item_heart_piece', 'sf_item_heart_piece.webp'],
    ['sf_item_pegasus_boots', 'sf_item_pegasus_boots.webp'],
    ['sf_item_rocs_feather', 'sf_item_rocs_feather.webp'],
  ];
  for (const [key, file] of imageExpectations) {
    assert.ok(ANIM_IMAGES[key], `Missing ANIM_IMAGES.${key}`);
    assert.ok(existsSync(resolve(ROOT, 'public/anim', file)), `Missing public/anim/${file}`);
  }

  const animDir = resolve(ROOT, 'public/anim');
  const totalBytes = readdirSync(animDir)
    .filter((f) => /\.(webp|png|jpe?g)$/i.test(f))
    .reduce((sum, f) => sum + statSync(resolve(animDir, f)).size, 0);
  assert.ok(totalBytes < 12 * 1024 * 1024, `public/anim/ exceeded 12 MB cap: ${totalBytes}`);
});

test('Pass 50 (M70): evaluateSerpentTailHit awards +1 Moldorm Tail Core Crit on rect and point hits', () => {
  const hitRect = evaluateSerpentTailHit({
    tailX: 500, tailY: 400, tailRadius: 74,
    rect: { x: 460, y: 360, width: 90, height: 90 },
    baseDmg: 1,
  });
  assert.equal(hitRect.hit, true);
  assert.equal(hitRect.critDmg, 2);

  const missRect = evaluateSerpentTailHit({
    tailX: 500, tailY: 400, tailRadius: 74,
    rect: { x: 100, y: 100, width: 80, height: 80 },
    baseDmg: 2,
  });
  assert.equal(missRect.hit, false);
  assert.equal(missRect.critDmg, 3);

  const hitArrow = evaluateSerpentTailHit({
    tailX: 500, tailY: 400, tailRadius: 74,
    point: { x: 560, y: 400, r: 26 },
    baseDmg: 1,
  });
  assert.equal(hitArrow.hit, true);
  assert.equal(hitArrow.critDmg, 2);
});

test('Pass 51 (M71): Volcanic Basalt C4L/C5L super-cells and Cobblestone Plaza predicates preserve invariants & minimap parity', () => {
  const c4l = buildLair(getChapter(4));
  const sw = Math.ceil(c4l.w / 2);
  const sh = Math.ceil(c4l.h / 2);
  // Outer perimeter (2,2) -> sx=1 stays travertine (#6e4e47) while molten core is volcanic basalt (#4a241e)
  assert.equal(isVolcanicBasaltSuperCell('C4L', sw, sh, 1, 1), false);
  assert.equal(isVolcanicBasaltSuperCell('C4L', sw, sh, Math.floor(sw / 2), Math.floor(sh / 2)), true);
  assert.equal(isVolcanicBasaltSuperCell('C5L', sw, sh, Math.floor(sw / 2), Math.floor(sh / 2)), true);
  assert.equal(isVolcanicBasaltSuperCell('Dungeon', sw, sh, 3, 3), false);

  assert.equal(resolveMinimapCellColor(c4l, 0, 0), '#3a2124');
  assert.equal(resolveMinimapCellColor(c4l, 2, 2), '#6e4e47');
  assert.equal(resolveMinimapCellColor(c4l, Math.floor(c4l.w / 2), Math.floor(c4l.h / 2)), '#4a241e');

  // Outdoor cobblestone plazas appear around Village well/market and SciField shrine without touching paths/water
  const village = buildVillage(getChapter(1));
  let villagePlazas = 0;
  for (let y = 0; y < village.h; y++) {
    for (let x = 0; x < village.w; x++) {
      if (shouldPlaceCobblePlaza(village, x, y)) {
        villagePlazas++;
        assert.notEqual(village.grid[y][x], 2, 'Cobble plaza must not overwrite T.PATH');
      }
    }
  }
  assert.ok(villagePlazas >= 6, `Expected Village civic cobblestone plazas, got ${villagePlazas}`);

  const scifield = buildField(getChapter(3));
  let sciPlazas = 0;
  for (let y = 0; y < scifield.h; y++) {
    for (let x = 0; x < scifield.w; x++) {
      if (shouldPlaceCobblePlaza(scifield, x, y)) sciPlazas++;
    }
  }
  assert.ok(sciPlazas >= 4, `Expected SciField shrine cobblestone plaza, got ${sciPlazas}`);
});

test('Pass 52 (M72): 4 Pieces of Heart progression, Save v2 additive validation, map placement & WorldMap dossier', () => {
  assert.equal(VALID_RELIC_IDS.length, 2, 'Frozen VALID_RELIC_IDS contract must stay 2');
  assert.equal(HEART_PIECES.length, 4);
  assert.deepEqual([...VALID_HEART_PIECE_IDS], ['hp_c3', 'hp_c5', 'hp_c7', 'hp_c9']);

  for (const chId of [3, 4, 5, 6]) {
    assert.ok(heartPieceForChapter(chId), `Chapter ${chId} must define a Piece of Heart`);
  }
  assert.equal(heartPieceForChapter(1), null, 'Village (Ch.1) must not have a Heart Piece');
  assert.equal(buildVillage(getChapter(1)).props.some((p) => p.type === 'heart_piece'), false, 'buildVillage must remain untouched');
  for (const chId of [3, 4, 5, 6]) {
    const field = buildField(getChapter(chId));
    assert.equal(
      field.props.filter((p) => p.type === 'heart_piece').length,
      1,
      `${field.key} must spawn 1 heart_piece prop`,
    );
  }

  // Collecting 1..3 heals; 4th completes full Heart Container (+1 maxHearts)
  const st = { hearts: 4, maxHearts: 6, hardcore: false, heartPieces: new Set(), chestsOpened: new Set(), relics: new Set() };
  const r1 = collectHeartPiece(st, 'hp_c3');
  assert.equal(r1.ok, true);
  assert.equal(r1.count, 1);
  assert.equal(r1.completedContainer, false);
  assert.equal(st.hearts, 5);
  assert.equal(st.maxHearts, 6);

  // Duplicate collection rejected
  assert.equal(collectHeartPiece(st, 'hp_c3').ok, false);

  collectHeartPiece(st, 'hp_c5');
  collectHeartPiece(st, 'hp_c7');
  const r4 = collectHeartPiece(st, 'hp_c9');
  assert.equal(r4.ok, true);
  assert.equal(r4.count, 4);
  assert.equal(r4.completedContainer, true);
  assert.equal(st.maxHearts, 7);
  assert.equal(st.hearts, 7);
  assert.equal(getHeartPieceStatus(st).completedContainers, 1);

  // Additive Save v2 validation
  const legacyV2 = { v: 2, hearts: 6, maxHearts: 6, current: 1, progress: {} };
  assert.equal(isValidSavePayload(legacyV2), true);
  assert.equal(isValidSavePayload({ ...legacyV2, heartPieces: ['hp_c3', 'hp_c7'] }), true);
  assert.equal(isValidSavePayload({ ...legacyV2, heartPieces: ['hp_bogus'] }), false);

  // WorldMap explorer stats & chapter dossier + Minimap heartPiece marker
  const exp = buildWorldMapExplorerStats(st);
  assert.equal(exp.chestsTotal, 5);
  assert.equal(exp.relicsTotal, 2);
  assert.equal(exp.heartPiecesFound, 4);
  assert.equal(exp.heartPiecesTotal, 4);

  const ch3Dossier = buildWorldMapChapterDossier(3, st, { lang: 'en' });
  assert.equal(ch3Dossier.heartPiece.hasHeartPiece, true);
  assert.equal(ch3Dossier.heartPiece.collected, true);

  const markers = computeMinimapMarkers({
    mapW: 20, mapH: 20,
    interactables: [{ kind: 'heart_piece', alive: true, x: 1000, y: 800 }],
  });
  assert.ok(markers.some((m) => m.kind === 'heartPiece'));
});
