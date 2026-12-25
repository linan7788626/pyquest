import test from 'node:test';
import assert from 'node:assert/strict';
import { inferSpeakerPortrait } from '../src/ui/DialogueBox.js';
import { PORTRAIT_KEYS, portraitAssetUrl } from '../src/assets/animSheets.js';
import { VILLAGE_COTTAGES, TOWN_DIALOGUES, COTTAGE_INSPECTABLES } from '../src/data/cottageInteriors.js';
import { buildTownDialogueChoices } from '../src/core/dialogueChoices.js';
import { NLI_GROUND_PROFILES } from '../src/textures/nliGroundProfiles.js';
import { INDOOR_AMBIENT_RGB } from '../src/display/dioramaLighting.js';
import { buildLair } from '../src/data/maps.js';
import { CHAPTERS } from '../src/data/chapters.js';

test('inferSpeakerPortrait maps bilingual characters to painted bust portraits and hides frame on objects', () => {
  assert.equal(inferSpeakerPortrait('长老 賽璐'), 'sf_portrait_elder');
  assert.equal(inferSpeakerPortrait('Astral Curate Elowen'), 'sf_portrait_elder');
  assert.equal(inferSpeakerPortrait('星光旅店掌柜莱拉'), 'sf_portrait_shopkeeper');
  assert.equal(inferSpeakerPortrait('Shopkeeper Boli'), 'sf_portrait_shopkeeper');
  assert.equal(inferSpeakerPortrait('铁匠铁锤大叔'), 'sf_portrait_blacksmith');
  assert.equal(inferSpeakerPortrait('Blacksmith Doran'), 'sf_portrait_blacksmith');
  assert.equal(inferSpeakerPortrait('石门卫兵罗万'), 'sf_portrait_guard');
  assert.equal(inferSpeakerPortrait('Gate Guard Rowan'), 'sf_portrait_guard');
  assert.equal(inferSpeakerPortrait('花篮村民小葵'), 'sf_portrait_villager');
  assert.equal(inferSpeakerPortrait('Stargazer Patron Chen'), 'sf_portrait_villager');
  assert.equal(inferSpeakerPortrait('勇者'), 'sf_portrait_hero');

  // Non-character monuments/furniture must hide the portrait frame
  for (const objName of ['石门', 'Stone Gate', '函数石碑', 'Function Tablet', '精锻星铁砧', 'Winged Astral Statue', '星辉大理石圣坛']) {
    assert.equal(inferSpeakerPortrait(objName), null, `${objName} should not display a character portrait`);
  }
  // Explicit overrides respected
  assert.equal(inferSpeakerPortrait('石门', 'sf_portrait_hero'), 'sf_portrait_hero');
  assert.equal(inferSpeakerPortrait('长老', null), null);

  for (const key of PORTRAIT_KEYS) {
    assert.ok(portraitAssetUrl(key)?.includes('/anim/'), `missing portrait URL for ${key}`);
  }
});

test('VillageSanctum builds valid ivory-gold Royal Shrine Sanctum with Save Statue & branching Curate', () => {
  const sanctum = VILLAGE_COTTAGES.VillageSanctum.buildMap();
  assert.equal(sanctum.floorTexture, 'sf_tile_sanctum_marble');
  assert.equal(sanctum.wallFaceTexture, 'sf_tile_sanctum_wall_face');
  assert.ok(NLI_GROUND_PROFILES.VillageSanctum);
  assert.equal(NLI_GROUND_PROFILES.VillageSanctum.native, undefined);
  assert.ok(INDOOR_AMBIENT_RGB.VillageSanctum.every((c) => c >= 100));

  assert.ok(sanctum.props.some((p) => p.type === 'sanctum_altar'));
  assert.ok(sanctum.props.filter((p) => p.type === 'sanctum_window').length >= 2);
  assert.ok(sanctum.props.filter((p) => p.type === 'sanctum_pillar').length >= 4);
  assert.ok(sanctum.props.some((p) => p.type === 'sanctum_statue' && p.inspectId === 'sanctum_goddess_statue'));
  assert.ok(COTTAGE_INSPECTABLES.sanctum_goddess_statue.sanctumBlessing);
  assert.ok(TOWN_DIALOGUES.sanctum_curate);

  const zhChoices = buildTownDialogueChoices('sanctum_curate', 'zh');
  const enChoices = buildTownDialogueChoices('sanctum_curate', 'en');
  assert.equal(zhChoices.length, 3);
  assert.equal(enChoices.length, 3);
});

test('Capstone Sanctum (C11L) uses Royal Shrine Sanctum marble tiles, windows, and pillars', () => {
  const chFinal = CHAPTERS.find((c) => c.lairKey === 'C11L');
  const c11l = buildLair(chFinal);
  assert.equal(c11l.key, 'C11L');
  assert.equal(c11l.floorTexture, 'sf_tile_sanctum_marble');
  assert.equal(c11l.wallFaceTexture, 'sf_tile_sanctum_wall_face');
  assert.ok(c11l.props.filter((p) => p.type === 'sanctum_window').length >= 2);
  assert.ok(c11l.props.filter((p) => p.type === 'sanctum_pillar').length >= 4);
  assert.ok(c11l.props.some((p) => p.type === 'sanctum_altar'));
});
