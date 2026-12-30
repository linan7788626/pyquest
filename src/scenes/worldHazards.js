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
import { computeWorldStereoPan } from '../audio/foley.js';
import { G, cp, addCoins } from '../core/state.js';
import { computeGrowthModifiers, addBoostPoints } from '../core/growth.js';
import { getRelicModifiers } from '../core/relics.js';
import { unlockBounty } from '../core/bounties.js';
import { hardcoreModifiers } from '../core/combat.js';
import {
  isWithinShieldArc,
  stepPushCrate,
  evaluateSpikeTrap,
  findNearestLiftableBarrel,
  computeThrownArc,
  stepCrackedFloorTile,
  evaluateTimedSwitch,
  BARREL_THROW_DURATION_MS,
  BARREL_SPLASH_RADIUS,
  BARREL_THROW_DMG,
} from '../core/dungeonPuzzles.js';
import {
  computeArrowSpec,
  doesTileBlockArrow,
  igniteBrazierState,
  computeBoomerangPose,
  BOOMERANG_FLIGHT_MS,
  BOOMERANG_RANGE,
  BOOMERANG_STUN_MS,
} from '../core/zeldaActions.js';
import { evaluateSouthLedgeHop, stepLedgeHop } from '../core/elevationLedges.js';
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
      const relicMods = getRelicModifiers(G);
      p.empowerUntil = Math.max(p.empowerUntil || 0, now + 8000 + relicMods.empowerBonusMs);
      addCoins(3);
      if (!hardcoreModifiers(G.hardcore).healRunesSealed) {
        scene.spawnHeartDrop?.(pl.x, pl.y + 82);
      }
      sfx.resonance();
      sfx.puzzleSecret?.();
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
  const isPot = b.kind === 'clay_pot';
  const tex = isPot && scene.textures?.exists('sf_clay_pot') ? 'sf_clay_pot' : 'sf_prop_barrel';
  const carried = scene.add.image(p.x, p.y - 186, tex)
    .setOrigin(0.5, 0.5)
    .setDisplaySize(isPot ? 80 : 96, isPot ? 88 : 100)
    .setDepth(p.y + 3);
  p.carryingProp = { kind: isPot ? 'clay_pot' : 'barrel', sprite: carried };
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
  const propKind = p.carryingProp.kind || 'barrel';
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
    kind: propKind,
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
  const isPot = tb.kind === 'clay_pot';
  const pan = computeWorldStereoPan(gx, scene.player?.x);
  if (isPot) sfx.potSmash?.(pan);
  else sfx.hitEnemy(pan);
  spawnBreakableFlipbook(scene, gx, gy - 12, isPot ? 'clay_pot' : 'barrel');
  spawnSmokePoof(scene, gx, gy - 10, 195);
  spawnGroundImpact(scene, gx, gy, { tint: 0xe6a95c, size: 270 });
  spawnHitSparks(scene, gx, gy - 20, { tint: 0xffe066, size: 230, duration: 420 });
  if (scene.textures?.exists('sf_vfx_fire_burst')) {
    const fb = scene.add.image(gx, gy - 24, 'sf_vfx_fire_burst')
      .setDisplaySize(165, 165).setAlpha(0.92).setDepth(fixedFxDepth(scene, 1915));
    scene.tweens?.add({
      targets: fb, scaleX: fb.scaleX * 1.45, scaleY: fb.scaleY * 1.45, alpha: 0,
      duration: 320, ease: 'Cubic.easeOut', onComplete: () => fb.destroy(),
    });
  }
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
  for (const br of (scene.braziers || [])) {
    if (br.lit || !br.sprite?.active) continue;
    if (dist2d(gx, gy, br.x, br.y) <= 150) {
      igniteWorldBrazier(scene, br);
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
        if (p.clearsFloorHazards?.(now)) {
          if (now > (tr._vaultToastCd || 0)) {
            tr._vaultToastCd = now + 900;
            scene.floatText?.(p.x, p.y - 135, t('🪶 飞羽越刺！', '🪶 Vaulted Spikes!'), '#8cf5ff');
            if (unlockBounty(G, 'sky_vaulter')) saveGame();
          }
        } else {
          p.takeDamage(1, tr.x, tr.y);
        }
      }
    }
  }
}

/** 生成可闪避的敌方投射物（Goblin 石子 sf_proj_rock / Mage 奥术球 sf_vfx_arcane_orb_3f / BossCaster 弹幕 sf_proj_orb） */
export function spawnWorldProjectile(scene, x, y, angle, { speed = 540, tint = 0xb78fff, radius = 24, lifeMs = 2000, waveAmp = 0, kind = 'orb' } = {}) {
  if (!scene.enemyProjectiles || scene.settling) return;
  const isRock = kind === 'rock';
  const isArcane = kind === 'arcane';
  let orb;
  if (isArcane && scene.textures?.exists('sf_vfx_arcane_orb_3f') && scene.anims?.exists('sf_fx_arcane_orb')) {
    orb = scene.add.sprite(x, y, 'sf_vfx_arcane_orb_3f')
      .setDisplaySize(radius * 3.0, radius * 3.0)
      .setDepth(fixedFxDepth(scene, 1820));
    orb.play('sf_fx_arcane_orb');
  } else {
    const texKey = isRock
      ? (scene.textures?.exists('sf_proj_rock') ? 'sf_proj_rock' : (scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle'))
      : (scene.textures?.exists('sf_proj_orb') ? 'sf_proj_orb' : (scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle'));
    orb = scene.add.image(x, y, texKey)
      .setDisplaySize(radius * (isRock ? 2.7 : 3.2), radius * (isRock ? 2.7 : 3.2))
      .setDepth(fixedFxDepth(scene, 1820));
    if (!isRock || texKey !== 'sf_proj_rock') orb.setTint(tint);
  }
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
  for (const ar of (scene.heroArrows || [])) {
    if (ar.sprite?.active) ar.sprite.destroy();
    if (ar.shadow?.active) ar.shadow.destroy();
  }
  scene.heroArrows = [];
  if (scene.heroBoomerang) {
    if (scene.heroBoomerang.sprite?.active) scene.heroBoomerang.sprite.destroy();
    if (scene.heroBoomerang.shadow?.active) scene.heroBoomerang.shadow.destroy();
    scene.heroBoomerang.active = false;
    scene.heroBoomerang = null;
  }
}

/** Ignite a Dungeon Brazier (sword, Astral Bow, Q skill, or thrown barrel) */
export function igniteWorldBrazier(scene, br) {
  if (!br || br.lit) return false;
  const now = scene.time?.now || 0;
  const res = igniteBrazierState(scene.braziers, br.id, now);
  if (!res.ignited) return false;

  if (br.sprite?.active) {
    if (scene.textures?.exists('sf_brazier_lit_3f') && scene.anims?.exists('sf_brazier_flame')) {
      const lit = scene.add.sprite(br.x, br.y + 18, 'sf_brazier_lit_3f')
        .setOrigin(0.5, 184 / 192)
        .setDisplaySize(188, 196)
        .setDepth(br.y + 3);
      lit.play('sf_brazier_flame');
      br.sprite.setVisible(false);
      br.litSprite = lit;
    } else {
      br.sprite.setTint(0xffc966);
    }
  }
  scene.torches?.push({ x: br.x, y: br.y, flameX: br.x, flameY: br.y - 42 });
  scene.dioramaLighting?.registerLantern?.(br.x, br.y - 16, 0xffb85c);
  scene.pointLightRig?.addLight?.({
    id: `brazier:${br.id}`,
    x: br.x,
    y: br.y - 34,
    preset: 'torch',
    radius: 295,
    intensity: 0.28,
  });
  sfx.brazierIgnite?.();
  spawnGroundImpact(scene, br.x, br.y + 10, { tint: 0xffb84d, size: 240 });
  spawnHitSparks(scene, br.x, br.y - 36, { tint: 0xffe066, size: 210, duration: 420 });
  if (scene.textures?.exists('sf_vfx_fire_burst')) {
    const fb = scene.add.image(br.x, br.y - 38, 'sf_vfx_fire_burst')
      .setDisplaySize(148, 148).setAlpha(0.90).setDepth(fixedFxDepth(scene, 1910));
    scene.tweens?.add({
      targets: fb, scaleX: fb.scaleX * 1.38, scaleY: fb.scaleY * 1.38, alpha: 0,
      duration: 300, ease: 'Cubic.easeOut', onComplete: () => fb.destroy(),
    });
  }

  if (res.allLit) {
    const relicMods = getRelicModifiers(G);
    sfx.puzzleSecret?.();
    if (scene.player) {
      scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, now + 10000 + relicMods.empowerBonusMs);
    }
    addCoins(3);
    scene.spawnPotionDrop?.(br.x, br.y + 84);
    scene.darknessMask?.onAllBraziersLit?.();
    scene.floatText?.(
      br.x,
      br.y - 135,
      t('🔥 火盆全燃！星光赋能与秘藏药水！', '🔥 All Braziers Lit! Starlight Empowered!'),
      '#ffe066',
    );
    if (unlockBounty(G, 'crystal_spark')) saveGame();
  } else {
    scene.floatText?.(
      br.x,
      br.y - 125,
      t(`🔥 火盆点燃 (${res.litCount}/${res.totalCount})`, `🔥 Brazier Lit (${res.litCount}/${res.totalCount})`),
      '#ffd27a',
    );
  }
  return true;
}

/** Fire an Astral Recurve Bow painted feathered arrow that crosses chasms & ignites braziers */
export function spawnWorldHeroArrow(scene, x, y, facing = 'down', empowered = false) {
  if (!scene.heroArrows || scene.settling) return;
  const now = scene.time?.now || 0;
  const spec = computeArrowSpec(facing, empowered);
  const relicMods = getRelicModifiers(G);
  const clarityMult = (scene.player && now < (scene.player.clarityUntil || 0)) ? 1.25 : 1;
  const spdMult = (relicMods.arrowSpeedMult || 1) * clarityMult;
  const startX = x + spec.dx * 48;
  const startY = y + spec.dy * 42;
  const hasPaintedArrow = !!scene.textures?.exists('sf_item_arrow');
  const texKey = hasPaintedArrow
    ? 'sf_item_arrow'
    : (scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle');
  const sprite = scene.add.image(startX, startY, texKey)
    .setDisplaySize(
      hasPaintedArrow ? (empowered ? 82 : 68) : (empowered ? 74 : 58),
      hasPaintedArrow ? (empowered ? 30 : 25) : (empowered ? 30 : 24),
    )
    .setAngle(spec.angleDeg)
    .setDepth(fixedFxDepth(scene, 1840));
  if (hasPaintedArrow) {
    if (empowered) sprite.setTint(0xfff0a8);
    else sprite.clearTint?.();
  } else {
    sprite.setTint(empowered ? 0xffe066 : 0x8cf5ff);
  }
  const shadow = scene.textures?.exists('ts_shadow')
    ? scene.add.image(startX, startY + 34, 'ts_shadow')
      .setDisplaySize(44, 16)
      .setTint(0x140d1e)
      .setAlpha(0.28)
      .setDepth(fixedFxDepth(scene, 1835))
    : null;
  scene.heroArrows.push({
    sprite,
    shadow,
    x: startX,
    y: startY,
    vx: spec.vx * spdMult,
    vy: spec.vy * spdMult,
    dmg: spec.dmg,
    empowered,
    expiresAt: now + spec.lifeMs,
    nextSparkAt: 0,
  });
}

export function stepWorldHeroArrows(scene, delta) {
  if (!scene.heroArrows?.length) return;
  const now = scene.time?.now || 0;
  const dt = Math.min(0.05, (delta || 16) / 1000);
  const def = scene.def;
  const destroyArrow = (ar) => {
    if (ar.sprite?.active) ar.sprite.destroy();
    if (ar.shadow?.active) ar.shadow.destroy();
  };
  for (let i = scene.heroArrows.length - 1; i >= 0; i--) {
    const ar = scene.heroArrows[i];
    if (!ar.sprite?.active || now >= ar.expiresAt || scene.settling) {
      destroyArrow(ar);
      scene.heroArrows.splice(i, 1);
      continue;
    }
    ar.x += ar.vx * dt;
    ar.y += ar.vy * dt;
    ar.sprite.setPosition(ar.x, ar.y);
    if (ar.shadow?.active) ar.shadow.setPosition(ar.x, ar.y + 34);
    if (now > ar.nextSparkAt) {
      ar.nextSparkAt = now + 75;
      spawnHitSparks(scene, ar.x, ar.y, { tint: ar.empowered ? 0xffe066 : 0x8cf5ff, size: 70, duration: 150 });
    }

    // Arrows cross T.VOID chasms & water freely; stop only on solid walls / map bounds
    const tx = Math.floor(ar.x / 128);
    const ty = Math.floor(ar.y / 128);
    const tile = def?.grid?.[ty]?.[tx];
    if (doesTileBlockArrow(def, tile)) {
      spawnHitSparks(scene, ar.x, ar.y, { tint: 0xffe066, size: 120, duration: 220 });
      destroyArrow(ar);
      scene.heroArrows.splice(i, 1);
      continue;
    }

    let consumed = false;
    // 1. Ignite unlit Dungeon Braziers from range (including across chasms!)
    for (const br of (scene.braziers || [])) {
      if (br.lit) continue;
      if (dist2d(ar.x, ar.y, br.x, br.y - 24) < 76) {
        igniteWorldBrazier(scene, br);
        if (unlockBounty(G, 'sharpshooter')) saveGame();
        consumed = true;
        break;
      }
    }
    // 2. Activate Crystal Beacons & Timed Hourglass Switches from range
    if (!consumed) {
      for (const sw of (scene.crystalSwitches || [])) {
        if (!sw.sprite?.active || now < sw.cdUntil) continue;
        if (dist2d(ar.x, ar.y, sw.x, sw.y - 24) < 74) {
          scene.applyAttackBox?.(sw.x - 60, sw.y - 60, 120, 120, 1);
          consumed = true;
          break;
        }
      }
    }
    if (!consumed) {
      for (const ts of (scene.timedSwitches || [])) {
        if (!ts.sprite?.active || ts.completed) continue;
        if (dist2d(ar.x, ar.y, ts.x, ts.y) < 66) {
          triggerTimedSwitch(scene, ts);
          consumed = true;
          break;
        }
      }
    }
    // 3. Damage enemies / unshielded bosses
    if (!consumed) {
      const gMods = computeGrowthModifiers(G);
      const arrowDmg = ar.dmg + gMods.arrowBonusDmg;
      if (!ar.hitSet) ar.hitSet = new Set();
      eachGroupMember(scene.slimeGroup, (s) => {
        if (consumed || !s || !s.active || s.dead || ar.hitSet.has(s)) return;
        if (dist2d(ar.x, ar.y, s.x, s.y - 36) < 74) {
          ar.hitSet.add(s);
          if (s === scene.boss) {
            const shielded = scene.ch && cp(scene.ch.id).bossShielded;
            if (!shielded) s.hurt(arrowDmg, ar.x, ar.y, { isArrow: true });
            else scene.floatText?.(s.x, s.y - 160, t('🛡️ 护盾免疫！先解符文', '🛡️ Shielded! Solve rune first'), '#9fb8ff');
          } else {
            s.hurt(arrowDmg, ar.x, ar.y, { isArrow: true });
          }
          if (gMods.eagleEye && !s.isClone) addBoostPoints(G, 1);
          spawnHitSparks(scene, ar.x, ar.y, { tint: gMods.jobAuraTint || 0xffe066, size: 185, duration: 300 });
          if (!gMods.arrowPierce || ar.hitSet.size >= 2) consumed = true;
        } else if (s.tryHitTailWeakpointPoint?.(ar.x, ar.y, 26, arrowDmg, { isArrow: true })) {
          ar.hitSet.add(s);
          consumed = true;
        }
      });
    }
    // 4. Training Dummy & Breakables
    if (!consumed && scene.trainingDummy?.sprite?.active) {
      if (dist2d(ar.x, ar.y, scene.trainingDummy.x, scene.trainingDummy.y - 36) < 74) {
        scene._hitTrainingDummy?.(ar.dmg, { comboStep: 1 });
        consumed = true;
      }
    }
    if (!consumed) {
      for (const b of (scene.breakables || [])) {
        if (b.broken || !b.sprite?.active) continue;
        if (dist2d(ar.x, ar.y, b.x, b.y) < 62) {
          scene._shatterBreakable?.(b);
          consumed = true;
          break;
        }
      }
    }
    if (consumed) {
      destroyArrow(ar);
      scene.heroArrows.splice(i, 1);
    }
  }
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

export function stepWorldCliffLedges(scene, delta) {
  const p = scene?.player;
  if (!p || p.dying || scene.settling || !scene.cliffLedges?.length) return;
  const dtMs = Math.min(50, Math.max(0, Number(delta) || 16));

  if (scene._activeLedgeHop) {
    const hop = scene._activeLedgeHop;
    const st = stepLedgeHop(hop, dtMs);
    p.setVelocity(0, 0);
    p.setPosition(st.x, st.y);
    p.facing = 'down';
    p.setOrigin(0.5, (136 + st.liftPx / 2) / 192);
    p.body?.setOffset?.(66, 132 + st.liftPx / 2);
    p.setDepth(p.y);
    p.shadow?.setPosition(p.x, p.y + 4)?.setDisplaySize(124 * st.shadowScale, 58 * st.shadowScale)?.setDepth(p.y - 0.5);
    if (p.use4Dir && scene.anims?.exists?.('sf_hero_jump_south')) {
      p.anims.play('sf_hero_jump_south', true);
    }
    if (st.done) {
      scene._activeLedgeHop = null;
      p.setOrigin(0.5, 136 / 192);
      p.body?.setOffset?.(66, 132);
      if (hop.ledge?.hitbox?.body) hop.ledge.hitbox.body.enable = true;
      spawnRunDust(scene, p.x, p.y + 8, p.y - 0.4, 148);
      sfx.step?.(false);
      p._playToyScalePulse?.(1.09, 0.90, 60);
    }
    return;
  }

  if (p.carryingProp || p.isSwimming || p.isJumping?.()) {
    scene._ledgeHoldMs = 0;
    return;
  }
  const res = evaluateSouthLedgeHop({
    heroX: p.x,
    heroY: p.y,
    moveY: p.moveIntentY || 0,
    ledges: scene.cliffLedges,
    prevHoldMs: scene._ledgeHoldMs || 0,
    dtMs,
  });
  scene._ledgeHoldMs = res.holdMs;
  if (res.triggered && res.hop) {
    scene._activeLedgeHop = res.hop;
    if (res.ledge?.hitbox?.body) res.ledge.hitbox.body.enable = false;
    sfx.jumpFeather?.();
    spawnRunDust(scene, p.x, p.y + 8, p.y - 0.4, 140);
  }
}

/** Pass 28 (M48): Classic Zelda Gale Boomerang — stuns foes, flips switches, smashes pots, fetches loot */
export function spawnWorldBoomerang(scene, x, y, facing = 'down') {
  if (!scene || scene.settling || scene.heroBoomerang?.active) return;
  const spec = computeArrowSpec(facing, false);
  const now = scene.time?.now || 0;
  const tex = scene.textures?.exists('sf_item_boomerang') ? 'sf_item_boomerang' : 'shard';
  const sprite = scene.add.image(x, y, tex)
    .setOrigin(0.5, 0.5)
    .setDisplaySize(76, 76)
    .setDepth(fixedFxDepth(scene, 1845));
  const shadow = scene.textures?.exists('ts_shadow')
    ? scene.add.image(x, y + 32, 'ts_shadow')
      .setDisplaySize(54, 24).setTint(0x1f160e).setAlpha(0.32).setDepth(fixedFxDepth(scene, 1810))
    : null;
  scene.heroBoomerang = {
    active: true,
    sprite,
    shadow,
    originX: x,
    originY: y,
    dirX: spec.dx,
    dirY: spec.dy,
    range: BOOMERANG_RANGE,
    bornAt: now,
    hitTargets: new Set(),
    carriedPickups: [],
  };
}

export function stepWorldBoomerang(scene, _delta) {
  const bm = scene?.heroBoomerang;
  if (!bm || !bm.active) return;
  const p = scene.player;
  const now = scene.time?.now || 0;
  const destroyBm = () => {
    if (bm.sprite?.active) bm.sprite.destroy();
    if (bm.shadow?.active) bm.shadow.destroy();
    bm.active = false;
    scene.heroBoomerang = null;
  };
  if (!bm.sprite?.active || !p || p.dying || scene.settling) {
    destroyBm();
    return;
  }

  const elapsedMs = now - bm.bornAt;
  const pose = computeBoomerangPose({
    originX: bm.originX,
    originY: bm.originY,
    heroX: p.x,
    heroY: p.y - 36,
    dirX: bm.dirX,
    dirY: bm.dirY,
    elapsedMs,
    durationMs: BOOMERANG_FLIGHT_MS,
    range: bm.range,
  });

  // Solid wall stops outbound flight and immediately snaps into the return arc
  const tx = Math.floor(pose.x / 128);
  const ty = Math.floor(pose.y / 128);
  const tile = scene.def?.grid?.[ty]?.[tx];
  if (!pose.returning && doesTileBlockArrow(scene.def, tile)) {
    const distTravelled = Math.max(48, Math.hypot(pose.x - bm.originX, pose.y - bm.originY));
    bm.range = distTravelled;
    bm.bornAt = now - BOOMERANG_FLIGHT_MS * 0.5;
    spawnHitSparks(scene, pose.x, pose.y, { tint: 0x8cf5ff, size: 120, duration: 200 });
    sfx.shieldBlock?.();
  } else {
    bm.sprite.setPosition(pose.x, pose.y).setAngle(pose.angleDeg);
    bm.shadow?.setPosition(pose.x, pose.y + 34);
  }

  const bx = bm.sprite.x;
  const by = bm.sprite.y;

  // 1. Stun enemies & chip unshielded bosses
  eachGroupMember(scene.slimeGroup, (s) => {
    if (!s || !s.active || s.dead || bm.hitTargets.has(s)) return;
    if (dist2d(bx, by, s.x, s.y - 34) < 78) {
      bm.hitTargets.add(s);
      if (s === scene.boss) {
        const shielded = scene.ch && cp(scene.ch.id).bossShielded;
        if (!shielded) s.hurt(1, bx, by);
      } else {
        s.stunnedUntil = Math.max(s.stunnedUntil || 0, now + BOOMERANG_STUN_MS);
        s.hurt(1, bx, by);
        scene.floatText?.(s.x, s.y - 125, t('💫 眩晕！', '💫 Stunned!'), '#8cf5ff');
        if (unlockBounty(G, 'gale_boomerang')) saveGame();
      }
      spawnHitSparks(scene, bx, by, { tint: 0x8cf5ff, size: 175, duration: 280 });
    } else if (s.tryHitTailWeakpointPoint?.(bx, by, 34, 1, { isBoomerang: true })) {
      bm.hitTargets.add(s);
      spawnHitSparks(scene, bx, by, { tint: 0xffe066, size: 190, duration: 280 });
    }
  });

  // 2. Flip Crystal Switches & Timed Hourglass Switches across chasms
  for (const sw of (scene.crystalSwitches || [])) {
    if (!sw.sprite?.active || now < sw.cdUntil || bm.hitTargets.has(sw)) continue;
    if (dist2d(bx, by, sw.x, sw.y - 20) < 76) {
      bm.hitTargets.add(sw);
      scene.applyAttackBox?.(sw.x - 60, sw.y - 60, 120, 120, 1);
      if (unlockBounty(G, 'gale_boomerang')) saveGame();
    }
  }
  for (const ts of (scene.timedSwitches || [])) {
    if (!ts.sprite?.active || ts.completed || bm.hitTargets.has(ts)) continue;
    if (dist2d(bx, by, ts.x, ts.y) < 72) {
      bm.hitTargets.add(ts);
      triggerTimedSwitch(scene, ts);
      if (unlockBounty(G, 'gale_boomerang')) saveGame();
    }
  }

  // 3. Shatter bushes & terracotta clay pots
  for (const b of (scene.breakables || [])) {
    if (b.broken || !b.sprite?.active || (b.kind !== 'bush' && b.kind !== 'clay_pot')) continue;
    if (dist2d(bx, by, b.x, b.y) < 68) {
      scene._shatterBreakable?.(b);
    }
  }

  // 4. Collectibles use a gentle, visible magnet so players do not need pixel-perfect alignment.
  const magnetRadius = Math.max(132, Number(getRelicModifiers(G).pickupRadius) || 0);
  for (const it of (scene.interactables || [])) {
    if (it.kind === 'heart_piece' && it.alive && dist2d(bx, by, it.x, it.y) < magnetRadius) {
      if (!it._magnetFx) {
        it._magnetFx = true;
        spawnHitSparks(scene, it.x, it.y - 24, { tint: 0xff9eb5, size: 150, duration: 260 });
        scene.tweens?.add({ targets: it.sprite, scaleX: it.sprite.scaleX * 1.18, scaleY: it.sprite.scaleY * 1.18, duration: 130, yoyo: true, ease: 'Quad.easeOut' });
      }
      scene.collectHeartPiece?.(it);
      if (unlockBounty(G, 'gale_boomerang')) saveGame();
    }
  }
  for (const pk of (scene.worldPickups || [])) {
    if (!pk.sprite?.active) continue;
    if (!bm.carriedPickups.includes(pk) && dist2d(bx, by, pk.sprite.x, pk.sprite.y) < magnetRadius) {
      bm.carriedPickups.push(pk);
      spawnHitSparks(scene, pk.sprite.x, pk.sprite.y - 18, { tint: pk.tint ?? 0xffe066, size: 120, duration: 220 });
      scene.tweens?.add({ targets: pk.sprite, scaleX: pk.sprite.scaleX * 1.16, scaleY: pk.sprite.scaleY * 1.16, duration: 120, yoyo: true, ease: 'Quad.easeOut' });
      if (unlockBounty(G, 'gale_boomerang')) saveGame();
    }
  }
  for (const pk of bm.carriedPickups) {
    if (!pk.sprite?.active) continue;
    pk.sprite.setPosition(bx, by);
    pk.sprite.body?.updateFromGameObject?.();
    pk.sprite.setRotation?.((pk.sprite.rotation || 0) + 0.08);
  }
  if (pose.done) {
    for (const pk of bm.carriedPickups) {
      if (!pk.sprite?.active) continue;
      pk.sprite.setPosition(p.x, p.y - 12);
      pk.sprite.body?.updateFromGameObject?.();
    }
    destroyBm();
  }
}

/** Pass 29 (M49): Timed Hourglass Switch trigger & Collapsing Cracked Floor stepper */
export function triggerTimedSwitch(scene, sw) {
  if (!scene || !sw || sw.completed) return false;
  const now = scene.time?.now || 0;
  sw.activatedAt = now;
  sw.nextTickAt = now + 1000;
  sfx.switchTick?.();
  sw.sprite?.setTint?.(0x96f7ff);
  scene.pointLightRig?.setLightColor?.(sw.lightId, 0xffe066);
  spawnHitSparks(scene, sw.x, sw.y - 14, { tint: 0x8cf5ff, size: 175, duration: 320 });
  scene.floatText?.(sw.x, sw.y - 105, t('⏳ 时之开关启动！速触中厅符文或机关！', '⏳ Hourglass Active! Reach Rune or Switch!'), '#8cf5ff');
  return true;
}

export function stepWorldDungeonGadgets(scene, delta, now = 0) {
  const p = scene?.player;
  if (!p || p.dying || scene.settling || transitionRunning()) return;
  const dtMs = Math.min(60, Math.max(0, Number(delta) || 16));
  const airborne = !!p.clearsFloorHazards?.(now);
  const dashing = now < (p.dashUntil || 0);

  // 0. Walk-over collection for floating Link's Awakening Pieces of Heart
  for (const it of (scene.interactables || [])) {
    if (it.kind === 'heart_piece' && it.alive && dist2d(p.x, p.y, it.x, it.y) < 92) {
      scene.collectHeartPiece?.(it);
    }
  }

  // 1. Collapsing Cracked Dungeon Floor Slabs
  for (const cf of (scene.crackedFloors || [])) {
    if (!cf.sprite?.active) continue;
    const d = dist2d(p.x, p.y, cf.x, cf.y);
    const res = stepCrackedFloorTile(cf, { heroDist: d, heroAirborne: airborne, heroDashing: dashing, dtMs });
    if (res.justCracked) {
      sfx.floorCrumble?.(computeWorldStereoPan(cf.x, p.x));
      cf.sprite.setTint(0xffcf88);
      scene.tweens?.add({
        targets: cf.sprite,
        x: { from: cf.x - 4, to: cf.x + 4 },
        duration: 55,
        yoyo: true,
        repeat: 4,
        onComplete: () => { if (cf.sprite?.active) cf.sprite.x = cf.x; },
      });
    } else if (res.justCollapsed) {
      cf.sprite.setTint(0x160f24).setAlpha(0.86);
      spawnSmokePoof(scene, cf.x, cf.y, 130);
    } else if (res.justReformed) {
      cf.sprite.clearTint().setAlpha(1);
      spawnHitSparks(scene, cf.x, cf.y, { tint: 0xcfe8ff, size: 110, duration: 220 });
    }
    if (res.pitHazard) {
      p.takeDamage(1, cf.x, cf.y);
    } else if (cf.phase === 'collapsed' && d <= 48 && airborne && now > (cf._vaultToastCd || 0)) {
      cf._vaultToastCd = now + 900;
      scene.floatText?.(p.x, p.y - 135, t('🪶 飞羽跃塌陷！', '🪶 Vaulted Pitfall!'), '#8cf5ff');
      if (unlockBounty(G, 'sky_vaulter')) saveGame();
    }
  }

  // 2. Timed Hourglass Switches
  for (const sw of (scene.timedSwitches || [])) {
    if (!sw.sprite?.active || sw.completed) continue;
    const ev = evaluateTimedSwitch({ activatedAt: sw.activatedAt, nowMs: now });
    if (!ev.active) {
      if (sw.activatedAt > 0) {
        sw.activatedAt = 0;
        sw.sprite.clearTint();
        scene.pointLightRig?.setLightColor?.(sw.lightId, 0x5be6ff);
      }
      if (dist2d(p.x, p.y, sw.x, sw.y) <= 58 && !airborne) {
        triggerTimedSwitch(scene, sw);
      }
      continue;
    }
    if (ev.urgent && now >= (sw.nextTickAt || 0)) {
      sw.nextTickAt = now + 520;
      sfx.switchTick?.();
    }
    sw.sprite.setAlpha(ev.urgent ? (0.72 + 0.28 * Math.sin(now * 0.025)) : 1);
    const hitCenterPedestal = (scene.interactables || []).some(
      (it) => it.kind === 'rune' && dist2d(p.x, p.y, it.x, it.y) <= 185,
    );
    const hitSwitchOrPlate = (scene.pressurePlates || []).some((pl) => pl.pressed)
      || (scene.crystalSwitches || []).some((cs) => cs.activatedAt >= sw.activatedAt);
    if (hitCenterPedestal || hitSwitchOrPlate) {
      sw.completed = true;
      sw.sprite.setAlpha(1).setTint(0xffe066);
      scene.pointLightRig?.setLightColor?.(sw.lightId, 0xffe066);
      const relicMods = getRelicModifiers(G);
      p.empowerUntil = Math.max(p.empowerUntil || 0, now + 10000 + relicMods.empowerBonusMs);
      sfx.puzzleSecret?.();
      spawnGroundImpact(scene, p.x, p.y + 8, { tint: 0xffe066, size: 280 });
      scene.spawnCoinDrop?.(p.x, p.y - 16, 3);
      scene.floatText?.(p.x, p.y - 148, t('⏳ 时之机关破解！星光赐福 +3 🪙！', '⏳ Chronos Switch Solved! +3 🪙!'), '#ffe066');
      if (unlockBounty(G, 'crystal_spark')) saveGame();
    }
  }
}
