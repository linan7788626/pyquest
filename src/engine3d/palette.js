// ============================================================
// Link's Awakening (Switch) 3D Toy-Diorama Palette & Materials
// Tuned against prototypes/godot-toy-village/art/soft-fantasy-palette.json
// ============================================================
import * as THREE from 'three';

export const TOY_COLORS = Object.freeze({
  lawnHigh: 0xbfd038,
  lawnMid: 0xaac032,
  pathSand: 0xe6c790,
  pathBorder: 0xcfa96e,
  cliffClay: 0xb78252,
  cliffDark: 0x875c3a,
  waterSurface: 0x35addb,
  waterDeep: 0x1b74a8,
  waterFoam: 0xeaf9ff,
  roofBlue: 0x3b8ce0,
  roofBlueDark: 0x2a69b3,
  houseWall: 0xf4d2a6,
  houseWood: 0xb06930,
  houseStone: 0xd2b38c,
  windowGlow: 0xffe494,
  treeCrownHigh: 0xd4e24f,
  treeCrownMid: 0x7ab052,
  treeCrownShadow: 0x26595b,
  treeTrunk: 0xa6663a,
  roomFloor: 0xf0cc96,
  roomFloorAlt: 0xe5be84,
  roomWall: 0xeec48c,
  roomCap: 0x8a93a2,
  doorBlue: 0x2e5ca4,
  doorGold: 0xe0a538,
  heroBlue: 0x3867b6,
  heroEnamel: 0xfcf3d2,
  heroGold: 0xfddc57,
  runeStone: 0x9aa4b2,
  runeShard: 0xffd147,
  runeHeal: 0x4ae39e,
  runeBoss: 0xff5a8a,
  portalCyan: 0x3de2d8,
  portalGold: 0xffd257,
  slimeRed: 0xe64c5a,
  slimeCrimson: 0x9a3bc9,
  slimeMint: 0x52cc7a,
  bossObsidian: 0x2b2d42,
  bossGold: 0xf4c44e,
});

/** Per-chapter 3D diorama biome theme (11 chapters = Part I + Part II) */
export const CHAPTER_BIOMES = Object.freeze({
  1: { // Basics Village & Data Dungeon
    field: { sky: 0xd8eef7, lawn: '#a8bf38', lawnAlt: '#9db532', path: '#e6c68e', water: 0x35addb, sun: 0xfff5dc, sunInt: 2.1, hemiSky: 0xdaf0ff, hemiGround: 0x7b9140, roof: 0x3b8ce0, treeTop: 0xd4e24f, treeMid: 0x7ab052, treeLow: 0x285a5c },
    lair:  { sky: 0x1d1b2c, floor: '#d6c3a5', floorAlt: '#c9b495', wall: 0x8f8299, cap: 0x5e5870, sun: 0xffdfa8, sunInt: 1.35, hemiSky: 0x9fa8d6, hemiGround: 0x453b54, ambient: 0x1d1b2c },
  },
  2: { // Forest of Functions & Control Flow Cave
    field: { sky: 0xcce8df, lawn: '#73a948', lawnAlt: '#679c3f', path: '#d5b982', water: 0x2d9ec4, sun: 0xfff3d4, sunInt: 1.95, hemiSky: 0xcbeee6, hemiGround: 0x4d733c, roof: 0x2f877a, treeTop: 0xb7d94a, treeMid: 0x559446, treeLow: 0x1d4d4a },
    lair:  { sky: 0x19232c, floor: '#b8c4bc', floorAlt: '#aab7ae', wall: 0x677978, cap: 0x435458, sun: 0xdbf0ff, sunInt: 1.25, hemiSky: 0x8eb8c7, hemiGround: 0x2d3f42, ambient: 0x19232c },
  },
  3: { // Scientific Computing Highlands & Chaos Lair
    field: { sky: 0xe6edd6, lawn: '#b8be44', lawnAlt: '#adb33d', path: '#e4c48a', water: 0x3ca5c8, sun: 0xfff4d6, sunInt: 2.15, hemiSky: 0xebf3dc, hemiGround: 0x868a42, roof: 0xd97336, treeTop: 0xe2db52, treeMid: 0x94af4b, treeLow: 0x3b6346 },
    lair:  { sky: 0x221933, floor: '#c5b8d4', floorAlt: '#b7a9c7', wall: 0x7b6a94, cap: 0x4d4163, sun: 0xf4d2ff, sunInt: 1.3, hemiSky: 0xb79de0, hemiGround: 0x3b2f52, ambient: 0x221933 },
  },
  4: { // Astro-Package Star Tower & FITS Temple
    field: { sky: 0xd5e4f5, lawn: '#89b368', lawnAlt: '#7ea85f', path: '#dcd1a8', water: 0x3792c9, sun: 0xfff7e6, sunInt: 2.05, hemiSky: 0xd2e4ff, hemiGround: 0x5c7c57, roof: 0x3f6ec9, treeTop: 0xc4de68, treeMid: 0x6ea662, treeLow: 0x26545f },
    lair:  { sky: 0x162436, floor: '#b8cad8', floorAlt: '#a9bccb', wall: 0x5c768f, cap: 0x3b526b, sun: 0xd9eeff, sunInt: 1.35, hemiSky: 0x8ab4de, hemiGround: 0x2c3f54, ambient: 0x162436 },
  },
  5: { // Acceleration Forge & Sluggish Abyss (indoor field + lair)
    field: { sky: 0x2b1d1a, floor: '#c9a68b', floorAlt: '#bc987d', wall: 0x876253, cap: 0x5c4036, sun: 0xffc68a, sunInt: 1.5, hemiSky: 0xe8a47b, hemiGround: 0x4d2f28, ambient: 0x2b1d1a },
    lair:  { sky: 0x241614, floor: '#b89480', floorAlt: '#aa8672', wall: 0x734f44, cap: 0x4d312a, sun: 0xffb873, sunInt: 1.35, hemiSky: 0xd98f6c, hemiGround: 0x40241e, ambient: 0x241614 },
  },
  6: { // Numerical Methods Temple & Optimization Labyrinth
    field: { sky: 0x252c28, floor: '#cfd1be', floorAlt: '#c1c4af', wall: 0x7d8a78, cap: 0x536052, sun: 0xfff0cc, sunInt: 1.45, hemiSky: 0xb7cfb8, hemiGround: 0x434f43, ambient: 0x252c28 },
    lair:  { sky: 0x1c2621, floor: '#bcc7bd', floorAlt: '#aeb9af', wall: 0x62786a, cap: 0x3e5246, sun: 0xe3ffea, sunInt: 1.3, hemiSky: 0x95bfa7, hemiGround: 0x2d3f35, ambient: 0x1c2621 },
  },
  7: { // Sanctum of Signals & Frequency-Domain Gallery
    field: { sky: 0xd2ebed, lawn: '#82b688', lawnAlt: '#76aa7c', path: '#dfd2a6', water: 0x34a8bf, sun: 0xfff7e2, sunInt: 2.05, hemiSky: 0xcdf0f2, hemiGround: 0x567d64, roof: 0x388fb5, treeTop: 0xbbe075, treeMid: 0x62a67a, treeLow: 0x235959 },
    lair:  { sky: 0x1b1730, floor: '#c2bad8', floorAlt: '#b4accb', wall: 0x706494, cap: 0x493f69, sun: 0xe0d6ff, sunInt: 1.35, hemiSky: 0xa496de, hemiGround: 0x332b52, ambient: 0x1b1730 },
  },
  8: { // Deep-Space Halo & Dark Matter Core
    field: { sky: 0x13192c, floor: '#a8b7d4', floorAlt: '#9aaac8', wall: 0x556487, cap: 0x364261, sun: 0xcce0ff, sunInt: 1.4, hemiSky: 0x829cd9, hemiGround: 0x242d47, ambient: 0x13192c },
    lair:  { sky: 0x0d1024, floor: '#9aa6c9', floorAlt: '#8c98bc', wall: 0x475278, cap: 0x2b3352, sun: 0xbdd4ff, sunInt: 1.3, hemiSky: 0x738ad1, hemiGround: 0x1b213b, ambient: 0x0d1024 },
  },
  9: { // Part II · Statistics Sanctuary & Posterior Temple
    field: { sky: 0xd4ece6, lawn: '#7ab88f', lawnAlt: '#6fac84', path: '#e3d0a0', water: 0x36a2ba, sun: 0xfff6de, sunInt: 2.05, hemiSky: 0xd0f0ea, hemiGround: 0x4e7c66, roof: 0x357ec2, treeTop: 0xb7e378, treeMid: 0x5ea67c, treeLow: 0x1f5957 },
    lair:  { sky: 0x181c30, floor: '#bcc6de', floorAlt: '#aeb8d2', wall: 0x5f6b8f, cap: 0x3d4769, sun: 0xdce6ff, sunInt: 1.35, hemiSky: 0x8ea3d9, hemiGround: 0x29304a, ambient: 0x181c30 },
  },
  10: { // Part II · Tower of Inspiration & Hallucination Maze
    field: { sky: 0x1c1a30, floor: '#c2bce0', floorAlt: '#b4aed4', wall: 0x6b6496, cap: 0x453f6e, sun: 0xebd9ff, sunInt: 1.4, hemiSky: 0x9f94db, hemiGround: 0x302b4f, ambient: 0x1c1a30 },
    lair:  { sky: 0x151326, floor: '#b4add4', floorAlt: '#a59ec7', wall: 0x5a5282, cap: 0x383259, sun: 0xe3ccff, sunInt: 1.3, hemiSky: 0x8e80cc, hemiGround: 0x241f40, ambient: 0x151326 },
  },
  11: { // Part II · Graduation Trial (Tri-Path Observatory & Sanctum)
    field: { sky: 0xe0f0dc, lawn: '#9cc246', lawnAlt: '#90b63e', path: '#e8cc92', water: 0x35acd8, sun: 0xfff8e2, sunInt: 2.15, hemiSky: 0xe2f5e6, hemiGround: 0x6e8c45, roof: 0x3b8ce0, treeTop: 0xdce858, treeMid: 0x7cb556, treeLow: 0x285c5c },
    lair:  { sky: 0x14182b, floor: '#d1c8b8', floorAlt: '#c4baaa', wall: 0x6d7591, cap: 0x454d69, sun: 0xffe9bd, sunInt: 1.4, hemiSky: 0xa2b1db, hemiGround: 0x2a2f47, ambient: 0x14182b },
  },
});

export function getBiome(chapterId, isLair) {
  const b = CHAPTER_BIOMES[chapterId] || CHAPTER_BIOMES[1];
  return isLair ? b.lair : b.field;
}

/**
 * Create a Link's Awakening–style glossy clay/plastic StandardMaterial.
 * Smooth specular highlights + low metalness give the signature miniature toy sheen.
 */
export function toyMat(color, {
  roughness = 0.42,
  metalness = 0.04,
  emissive = 0x000000,
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1,
  side = THREE.FrontSide,
} = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    transparent,
    opacity,
    side,
  });
}
