// ============================================================
// WorldScene Hazards & Interactive Combat Runtime (Milestone 23)
// Deep module extracted from WorldScene.js (zero top-level Phaser import
// so plain Node unit tests exercise projectile/barrel/spike/crate logic):
//   - Enemy projectiles (wave flight, zero-alloc AABB pillar/wall stop, shield parry)
//   - Barrel lift / parabolic throw / splash detonation
//   - Rhythmic 3-phase dungeon floor spike traps
//   - Pushable dungeon crates & pressure-plate snapping
// ============================================================
import { eachGroupMember, groupMembers } from '../core/groupIter.js';
import { G, cp } from '../core/state.js';
import { unlockBounty } from '../core/bounties.js';
import { hardcoreModifiers } from '../core/combat.js';
import {
  isWithinShieldArc,
  stepPushCrate,
  evaluateSpikeTrap,
  findNearestLiftableBarrel,
  computeThrownArc,
  BARREL_THROW_DURATION_MS,
  BARREL_SPLASH_RADIUS,
  BARREL_THROW_DMG,
} from '../core/dungeonPuzzles.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import { transitionRunning } from '../ui/wipe.js';
import { t } from '../core/i18n.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import {
  spawnGroundImpact,
  spawnHitSparks,
  spawnSmokePoof,
  spawnRunDust,
  spawnBreakableFlipbook,
} from '../display/softVfx.js';
import { pulseCameraImpact } from '../display/phaser4Fx.js';
import { spawnPaintedLeafBurst } from '../display/worldReactivity.js';

const dist2d = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

/** Zero-allocation AABB containment check for a Phaser Arcade physics body */
export function pointInBody(wx, wy, body) {
  if (!body) return false;
  return (
    wx >= body.x &&
    wx <= body.x + body.width &&
    wy >= body.y &&
    wy <= body.y + body.height
  );
}

/** Step pushable dungeon crates and snap/trigger floor pressure plates */
export function stepWorldPushCrates(scene, delta) {
  if (!scene.pushCrates?.length || !scene.player || scene.player.dying || scene.settling || transitionRunning()) return;
  const p = scene.player;
  if (p.shielding) return;
  const now = scene.time?.now || 0;
  const dtSec = (delta || 16) / 1000;
  const def = scene.def;
  const canOccupy = (nx, ny) => {
    const pts = [
      [nx - 40, ny - 26], [nx + 40, ny - 26],
      [nx - 40, ny + 26], [nx + 40, ny + 26],
    ];
    for (const [cx, cy] of pts) {
      const tx = Math.floor(cx / 128);
      const ty = Math.floor(cy / 128);
      const tile = def?.grid?.[ty]?.[tx];
      if (tile === undefined || def.colliding.includes(tile)) return false;
    }
    return true;
  };

  for (const crate of scene.pushCrates) {
    if (crate.locked) continue;
    const res = stepPushCrate(crate, {
      playerX: p.x,
      playerY: p.y,
      intentX: p.moveIntentX || 0,
      intentY: p.moveIntentY || 0,
      dtSec,
      plates: scene.pressurePlates || [],
      canOccupy,
    });
    if (!res.moved) continue;
    crate.x = res.x;
    crate.y = res.y;
    crate.sprite?.setPosition(res.x, res.y + 22).setDepth(res.y);
    crate.shadow?.setPosition(res.x, res.y + 24).setDepth(res.y - 1);
    if (crate.hitbox) {
      crate.hitbox.setPosition(res.x, res.y);
      crate.hitbox.body?.updateFromGameObject();
    }
    p.pushingUntil = now + 130;
    if (now > (crate.nextDustAt || 0)) {
      crate.nextDustAt = now + 220;
      spawnRunDust(scene, res.x, res.y + 22, res.y - 0.6, 126);
      sfx.pushScrape?.();
    }
    if (res.snappedPlate) {
      const pl = res.snappedPlate;
      crate.locked = true;
      pl.pressed = true;
      if (pl.sprite?.active && scene.textures?.exists('sf_pressure_plate_pressed')) {
        pl.sprite.setTexture('sf_pressure_plate_pressed').setDisplaySize(108, 92);
      }
      scene.pointLightRig?.addLight({
        id: `plate:${pl.id}`,
        x: pl.x,
        y: pl.y - 8,
        preset: 'crystal_blue',
        radius: 190,
        intensity: 0.24,
      });
      p.empowerUntil = Math.max(p.empowerUntil || 0, now + 8000);
      if (!hardcoreModifiers(G.hardcore).healRunesSealed) {
        scene.spawnHeartDrop?.(pl.x, pl.y + 82);
      }
      sfx.resonance();
      sfx.secretDiscover?.();
      spawnGroundImpact(scene, pl.x, pl.y, { tint: 0x80f0ff, size: 280 });
      spawnHitSparks(scene, pl.x, pl.y - 24, { tint: 0xffe066, size: 230, duration: 460 });
      scene.floatText?.(
        pl.x,
        pl.y - 120,
        t('⚙️ 机关触发！星光赋能！', '⚙️ Plate Activated! Starlight Empowered!'),
        '#8cf5ff',
      );
      if (unlockBounty(G, 'crystal_spark')) saveGame();
    }
  }
}

/** F key: lift nearest unbroken barrel overhead OR hurl currently carried barrel */
export function tryWorldLiftOrThrow(scene) {
  if (transitionRunning() || scene.settling || scene.player?.dying) return false;
  if (scene.player.carryingProp) {
    throwWorldBarrel(scene);
    return true;
  }
  const b = findNearestLiftableBarrel(scene.breakables, scene.player.x, scene.player.y);
  if (b) {
    liftWorldBarrel(scene, b);
    return true;
  }
  return false;
}

export function liftWorldBarrel(scene, b) {
  if (!b || b.broken || !scene.player || scene.player.carryingProp) return;
  b.broken = true;
  if (b.sprite?.body) b.sprite.body.enable = false;
  if (scene.solids && b.sprite) scene.solids.remove(b.sprite, true, true);
  else if (b.sprite?.active) b.sprite.destroy();
  if (b.shadows) {
    b.shadows.forEach((sh) => sh?.destroy?.());
    b.shadows = null;
  }
  const p = scene.player;
  p.shielding = false;
  p.celebrateUntil = 0;
  const carried = scene.add.image(p.x, p.y - 186, 'sf_prop_barrel')
    .setOrigin(0.5, 0.5)
    .setDisplaySize(96, 100)
    .setDepth(p.y + 3);
  p.carryingProp = { kind: 'barrel', sprite: carried };
  sfx.liftBarrel?.();
  spawnRunDust(scene, b.x, b.y + 12, b.y - 0.5, 118);
  if (p.use4Dir && scene.anims?.exists(`sf_hero_lift_${p._dirSuffix()}`)) {
    p.anims.play(`sf_hero_lift_${p._dirSuffix()}`, true);
  }
}

export function throwWorldBarrel(scene) {
  const p = scene.player;
  if (!p?.carryingProp) return;
  const carried = p.carryingProp.sprite;
  p.carryingProp = null;
  const now = scene.time?.now || 0;
  p.attackAnimUntil = now + 180;
  p.attackCdUntil = now + 240;
  sfx.throwBarrel?.();
  const shadow = scene.textures?.exists('ts_shadow')
    ? scene.add.image(p.x, p.y + 8, 'ts_shadow')
      .setDisplaySize(86, 36).setTint(0x1f160e).setAlpha(0.36).setDepth(p.y - 0.5)
    : null;
  scene.thrownBarrels.push({
    sprite: carried,
    shadow,
    startX: p.x,
    startY: p.y,
    facing: p.facing || 'down',
    bornAt: now,
    durationMs: BARREL_THROW_DURATION_MS,
  });
}

export function detonateWorldBarrel(scene, tb, gx, gy) {
  if (tb.sprite?.active) tb.sprite.destroy();
  if (tb.shadow?.active) tb.shadow.destroy();
  sfx.hitEnemy();
  spawnBreakableFlipbook(scene, gx, gy - 12, 'barrel');
  spawnSmokePoof(scene, gx, gy - 10, 195);
  spawnGroundImpact(scene, gx, gy, { tint: 0xe6a95c, size: 270 });
  spawnHitSparks(scene, gx, gy - 20, { tint: 0xffe066, size: 230, duration: 420 });
  spawnPaintedLeafBurst(scene, gx, gy - 12, { count: 6, key: 'sf_petal_mote', tint: 0xc88a4b, spread: 145 });

  let hitEnemy = false;
  eachGroupMember(scene.slimeGroup, (s) => {
    if (!s || !s.active || s.dead) return;
    if (dist2d(gx, gy, s.x, s.y) <= BARREL_SPLASH_RADIUS) {
      if (s === scene.boss) {
        const shielded = scene.ch && cp(scene.ch.id).bossShielded;
        if (!shielded) {
          s.hurt(BARREL_THROW_DMG, gx, gy, { comboStep: 3 });
          hitEnemy = true;
        }
      } else {
        s.hurt(BARREL_THROW_DMG, gx, gy, { comboStep: 3 });
        hitEnemy = true;
      }
    }
  });
  if (scene.trainingDummy?.sprite?.active) {
    if (dist2d(gx, gy, scene.trainingDummy.x, scene.trainingDummy.y) <= BARREL_SPLASH_RADIUS) {
      scene._hitTrainingDummy?.(BARREL_THROW_DMG, { comboStep: 3 });
      hitEnemy = true;
    }
  }
  for (const it of (scene.interactables || [])) {
    if (it.kind === 'cracked_wall' && it.alive && !it.planting) {
      if (dist2d(gx, gy, it.x, it.y + 32) <= 140) {
        scene.plantBombOnCrackedWall?.(it);
      }
    }
  }
  const now = scene.time?.now || 0;
  for (const sw of (scene.crystalSwitches || [])) {
    if (!sw.sprite?.active || now < sw.cdUntil) continue;
    if (dist2d(gx, gy, sw.x, sw.y) <= 136) {
      scene.applyAttackBox?.(sw.x - 60, sw.y - 60, 120, 120, 1);
    }
  }
  for (const b of (scene.breakables || [])) {
    if (b.broken || !b.sprite?.active) continue;
    if (dist2d(gx, gy, b.x, b.y) <= 120) {
      scene._shatterBreakable?.(b);
    }
  }
  if (hitEnemy) {
    scene.hitstop?.(42);
    scene.shakeCamera?.('medium', 110, 0.0036);
    pulseCameraImpact(scene, { zoomBump: 0.012, bloomBump: 0.14, durationMs: 130 });
  } else {
    scene.shakeCamera?.('small', 70, 0.002);
  }
  const injured = G.hearts < G.maxHearts;
  if (hitEnemy || Math.random() < (injured ? 0.35 : 0.15)) {
    scene.spawnPotionDrop?.(gx, gy);
  }
  G.bushSlashCount = (G.bushSlashCount || 0) + 1;
  if (G.bushSlashCount >= 5 && unlockBounty(G, 'bush_harvester')) saveGame();
}

export function stepWorldThrownBarrels(scene, delta) {
  if (!scene.thrownBarrels?.length) return;
  const now = scene.time?.now || 0;
  const dt = Math.min(0.05, (delta || 16) / 1000);
  const def = scene.def;
  for (let i = scene.thrownBarrels.length - 1; i >= 0; i--) {
    const tb = scene.thrownBarrels[i];
    if (!tb.sprite?.active || scene.settling) {
      if (tb.sprite?.active) tb.sprite.destroy();
      if (tb.shadow?.active) tb.shadow.destroy();
      scene.thrownBarrels.splice(i, 1);
      continue;
    }
    const progress = (now - tb.bornAt) / tb.durationMs;
    const arc = computeThrownArc(tb.startX, tb.startY, tb.facing, progress);
    tb.sprite.setPosition(arc.drawX, arc.drawY).setDepth(arc.groundY + 12);
    tb.sprite.angle += (tb.facing === 'left' ? -1 : 1) * 520 * dt;
    tb.shadow?.setPosition(arc.groundX, arc.groundY + 8).setDepth(arc.groundY - 0.5);

    const tx = Math.floor(arc.groundX / 128);
    const ty = Math.floor(arc.groundY / 128);
    const tile = def?.grid?.[ty]?.[tx];
    const hitWall = tile === undefined || def.colliding.includes(tile);
    let hitFoe = false;
    if (!hitWall && progress > 0.12) {
      eachGroupMember(scene.slimeGroup, (s) => {
        if (hitFoe || !s || !s.active || s.dead) return;
        if (dist2d(arc.groundX, arc.groundY, s.x, s.y) < 92) hitFoe = true;
      });
      if (!hitFoe && scene.trainingDummy?.sprite?.active) {
        if (dist2d(arc.groundX, arc.groundY, scene.trainingDummy.x, scene.trainingDummy.y) < 92) {
          hitFoe = true;
        }
      }
    }
    if (hitWall || hitFoe || progress >= 1) {
      scene.thrownBarrels.splice(i, 1);
      detonateWorldBarrel(scene, tb, arc.groundX, arc.groundY);
    }
  }
}

/** Rhythmic 3-phase dungeon floor spike traps (retracted -> glint telegraph -> extended) */
export function stepWorldSpikeTraps(scene, now) {
  if (!scene.spikeTraps?.length) return;
  const p = scene.player;
  for (const tr of scene.spikeTraps) {
    if (!tr.sprite?.active) continue;
    const st = evaluateSpikeTrap(now, tr.phaseOffsetMs);
    if (st.phase !== tr.phase) {
      const prev = tr.phase;
      tr.phase = st.phase;
      if (st.phase === 'retracted') {
        tr.sprite.setScale(tr.baseScaleX * 0.88, tr.baseScaleY * 0.88).setAlpha(0.42).setTint(0x564e68);
      } else if (st.phase === 'telegraph') {
        tr.sprite.setScale(tr.baseScaleX * 0.95, tr.baseScaleY * 0.95).setAlpha(0.78).setTint(0xffcf70);
      } else {
        tr.sprite.clearTint().setScale(tr.baseScaleX, tr.baseScaleY).setAlpha(1);
        if (prev && p && dist2d(p.x, p.y, tr.x, tr.y) < 900) {
          sfx.spikeSnap?.();
          spawnHitSparks(scene, tr.x, tr.y - 6, { tint: 0xe6f2ff, size: 110, duration: 180 });
        }
      }
    }
    if (st.lethal && !scene.settling && !transitionRunning() && p && !p.dying) {
      if (dist2d(p.x, p.y, tr.x, tr.y) < 54) {
        p.takeDamage(1, tr.x, tr.y);
      }
    }
  }
}

/** 生成可闪避的敌方投射物（Goblin 石子 sf_proj_rock / BossCaster 弹幕 sf_proj_orb） */
export function spawnWorldProjectile(scene, x, y, angle, { speed = 540, tint = 0xb78fff, radius = 24, lifeMs = 2000, waveAmp = 0, kind = 'orb' } = {}) {
  if (!scene.enemyProjectiles || scene.settling) return;
  const isRock = kind === 'rock';
  const texKey = isRock
    ? (scene.textures?.exists('sf_proj_rock') ? 'sf_proj_rock' : (scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle'))
    : (scene.textures?.exists('sf_proj_orb') ? 'sf_proj_orb' : (scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle'));
  const orb = scene.add.image(x, y, texKey)
    .setDisplaySize(radius * (isRock ? 2.7 : 3.2), radius * (isRock ? 2.7 : 3.2))
    .setDepth(fixedFxDepth(scene, 1820));
  if (!isRock || texKey !== 'sf_proj_rock') orb.setTint(tint);
  scene.enemyProjectiles.push({
    sprite: orb,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    px: -Math.sin(angle),
    py: Math.cos(angle),
    waveAmp,
    radius,
    bornAt: scene.time.now,
    expiresAt: scene.time.now + lifeMs,
  });
}

export function clearWorldProjectiles(scene) {
  for (const pr of (scene.enemyProjectiles || [])) {
    if (pr.sprite?.active) pr.sprite.destroy();
  }
  scene.enemyProjectiles = [];
}

export function stepWorldProjectiles(scene, delta) {
  if (!scene.enemyProjectiles?.length) return;
  const now = scene.time.now;
  const dt = Math.min(0.05, (delta || 16) / 1000);
  const p = scene.player;
  const def = scene.def;
  const solidList = groupMembers(scene.solids);
  for (let i = scene.enemyProjectiles.length - 1; i >= 0; i--) {
    const pr = scene.enemyProjectiles[i];
    if (!pr.sprite?.active || now >= pr.expiresAt || scene.settling) {
      if (pr.sprite?.active) pr.sprite.destroy();
      scene.enemyProjectiles.splice(i, 1);
      continue;
    }
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    const age = (now - pr.bornAt) / 1000;
    const wave = pr.waveAmp ? Math.sin(age * 9) * pr.waveAmp : 0;
    const wx = pr.x + pr.px * wave;
    const wy = pr.y + pr.py * wave;
    pr.sprite.setPosition(wx, wy);
    pr.sprite.angle += 240 * dt;

    // Wall / solid tile collision stops projectiles cleanly (zero-alloc AABB check!)
    const tx = Math.floor(wx / 128);
    const ty = Math.floor(wy / 128);
    const tile = def.grid[ty]?.[tx];
    const hitWall = tile === undefined || def.colliding.includes(tile);
    let hitPillar = false;
    if (!hitWall) {
      for (let sIdx = 0; sIdx < solidList.length; sIdx++) {
        const s = solidList[sIdx];
        if (s?.active && s.body && pointInBody(wx, wy, s.body)) {
          hitPillar = true;
          break;
        }
      }
    }
    if (hitWall || hitPillar) {
      spawnHitSparks(scene, wx, wy, { tint: pr.sprite.tintTopLeft || 0xffffff, size: 110, duration: 220 });
      pr.sprite.destroy();
      scene.enemyProjectiles.splice(i, 1);
      continue;
    }

    if (pr.reflected) {
      // Reflected golden orb damages enemies & unshielded bosses!
      let hitTarget = null;
      eachGroupMember(scene.slimeGroup, (s) => {
        if (hitTarget || !s || !s.active || s.dead) return;
        if (dist2d(wx, wy, s.x, s.y - 40) < pr.radius + 76) hitTarget = s;
      });
      if (hitTarget) {
        hitTarget.hurt(2, wx, wy);
        spawnHitSparks(scene, wx, wy, { tint: 0xffe066, size: 190, duration: 320 });
        pr.sprite.destroy();
        scene.enemyProjectiles.splice(i, 1);
      }
    } else if (p && !p.dying && dist2d(wx, wy, p.x, p.y - 36) < pr.radius + 46) {
      if (p.shielding && isWithinShieldArc(p.facing, p.x, p.y - 24, wx, wy)) {
        pr.reflected = true;
        pr.vx = -pr.vx * 1.45;
        pr.vy = -pr.vy * 1.45;
        pr.waveAmp = 0;
        pr.expiresAt = now + 2200;
        pr.sprite.setTint(0x8cf5ff).setScale(pr.sprite.scaleX * 1.25);
        sfx.shieldBlock?.();
        spawnHitSparks(scene, wx, wy, { tint: 0x8cf5ff, size: 220, duration: 340 });
        scene.hitstop?.(38);
        scene.shakeCamera?.('medium', 90, 0.003);
        scene.floatText?.(wx, wy - 70, t('🛡️ 盾反！', '🛡️ SHIELD PARRY!'), '#8cf5ff');
        if (unlockBounty(G, 'orb_parry')) saveGame();
        continue;
      }
      p.takeDamage(1, wx, wy);
      pr.sprite.destroy();
      scene.enemyProjectiles.splice(i, 1);
    }
  }
}
