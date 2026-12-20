import test from 'node:test';
import assert from 'node:assert/strict';
import {
  pointInBody,
  spawnWorldProjectile,
  clearWorldProjectiles,
  stepWorldProjectiles,
  stepWorldThrownBarrels,
} from '../src/scenes/worldHazards.js';

function makeSpriteStub(x = 0, y = 0) {
  return {
    x,
    y,
    angle: 0,
    scaleX: 1,
    scaleY: 1,
    active: true,
    tintTopLeft: 0xffffff,
    setDisplaySize() { return this; },
    setDepth() { return this; },
    setTint(c) { this.tintTopLeft = c; return this; },
    setScale(sx, sy = sx) { this.scaleX = sx; this.scaleY = sy; return this; },
    setPosition(nx, ny) { this.x = nx; this.y = ny; return this; },
    destroy() { this.active = false; },
  };
}

function makeOpenDef(w = 10, h = 10) {
  const grid = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (
    x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 9 : 0
  )));
  return { w, h, grid, colliding: [9] };
}

test('pointInBody checks AABB containment inclusively without allocating', () => {
  const body = { x: 100, y: 200, width: 64, height: 48 };
  assert.equal(pointInBody(100, 200, body), true);
  assert.equal(pointInBody(164, 248, body), true);
  assert.equal(pointInBody(132, 224, body), true);
  assert.equal(pointInBody(99.9, 224, body), false);
  assert.equal(pointInBody(132, 249, body), false);
  assert.equal(pointInBody(132, 224, null), false);
});

test('stepWorldProjectiles stops on pillar AABB and reflects off frontal shield arc back into enemies', () => {
  let enemyDamage = 0;
  let playerDamage = 0;
  const enemy = {
    x: 420,
    y: 300,
    active: true,
    dead: false,
    hurt(dmg) { enemyDamage += dmg; },
  };
  const scene = {
    def: makeOpenDef(),
    time: { now: 1000 },
    settling: false,
    textures: { exists: () => false },
    add: { image: (x, y) => makeSpriteStub(x, y) },
    solids: { getChildren: () => [{ active: true, body: { x: 600, y: 260, width: 60, height: 80 } }] },
    slimeGroup: { getChildren: () => [enemy] },
    enemyProjectiles: [],
    player: {
      x: 320,
      y: 300,
      facing: 'right',
      shielding: true,
      dying: false,
      takeDamage() { playerDamage++; },
    },
    hitstop() {},
    shakeCamera() {},
    floatText() {},
  };

  // Projectile moving left into shielding player -> reflected right toward enemy
  spawnWorldProjectile(scene, 360, 264, Math.PI, { speed: 600, radius: 24, lifeMs: 2000 });
  assert.equal(scene.enemyProjectiles.length, 1);
  stepWorldProjectiles(scene, 16);
  assert.equal(playerDamage, 0);
  assert.equal(scene.enemyProjectiles.length, 1);
  assert.equal(scene.enemyProjectiles[0].reflected, true);
  assert.ok(scene.enemyProjectiles[0].vx > 0);

  // Advance reflected orb into enemy -> deals 2 dmg & destroys projectile
  scene.time.now += 100;
  stepWorldProjectiles(scene, 50);
  assert.equal(enemyDamage, 2);
  assert.equal(scene.enemyProjectiles.length, 0);

  // Projectile moving right into solid pillar AABB -> destroyed cleanly
  spawnWorldProjectile(scene, 595, 290, 0, { speed: 400, radius: 20, lifeMs: 2000 });
  scene.time.now += 20;
  stepWorldProjectiles(scene, 50);
  assert.equal(scene.enemyProjectiles.length, 0);

  clearWorldProjectiles(scene);
  assert.deepEqual(scene.enemyProjectiles, []);
});

test('stepWorldThrownBarrels detonates cleanly on completion and splashes nearby enemies', () => {
  let splashed = 0;
  const foe = { x: 690, y: 300, active: true, dead: false, hurt(dmg) { splashed += dmg; } };
  const sprite = makeSpriteStub(300, 300);
  const shadow = makeSpriteStub(300, 308);
  const scene = {
    def: makeOpenDef(),
    time: { now: 1300 },
    settling: false,
    textures: { exists: () => false },
    slimeGroup: { getChildren: () => [foe] },
    interactables: [],
    crystalSwitches: [],
    breakables: [],
    thrownBarrels: [{
      sprite,
      shadow,
      startX: 300,
      startY: 300,
      facing: 'right',
      bornAt: 1000,
      durationMs: 270,
    }],
    hitstop() {},
    shakeCamera() {},
    spawnPotionDrop() {},
  };

  stepWorldThrownBarrels(scene, 16);
  assert.equal(scene.thrownBarrels.length, 0);
  assert.equal(sprite.active, false);
  assert.equal(shadow.active, false);
  assert.ok(splashed >= 3);
});
