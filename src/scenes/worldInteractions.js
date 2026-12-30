// ============================================================
// WorldScene Interactions, Chests, Cracked Walls & Town NPCs (Pass 7 / M27)
// Extracted from WorldScene to keep scene orchestration concise while
// keeping every interaction radius, prompt badge, and invariant identical.
// ============================================================
import Phaser from 'phaser';
import { G, updateHud, healHearts, addCoins, cp } from '../core/state.js';
import { openSecretChest } from '../core/treasures.js';
import { collectHeartPiece } from '../core/heartPieces.js';
import { DUNGEON_ITEMS, unlockDungeonItem, grantDungeonSmallKey, tryUnlockKeyDoor } from '../core/dungeonGear.js';
import { purchaseRelic, getRelicModifiers, resolveCoinDropTier } from '../core/relics.js';
import { purchaseFairyBottle, purchaseStarforgedTemper } from '../core/fairyBottle.js';
import { unlockBounty } from '../core/bounties.js';
import { findNearestLiftableBarrel } from '../core/dungeonPuzzles.js';
import { createDojoState, buildDojoSignLines } from '../core/trainingDojo.js';
import { resolveTownNpcDialogueLines } from '../core/graduationFinale.js';
import { isConfirmOpen } from '../ui/confirmModal.js';
import { isTaConsoleOpen } from '../ui/TaConsole.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import { computeWorldStereoPan } from '../audio/foley.js';
import { transitionRunning } from '../ui/wipe.js';
import { TOWN_DIALOGUES, COTTAGE_INSPECTABLES, stepTownNpc } from '../data/cottageInteriors.js';
import { t, getLang, localizeDoorLabel } from '../core/i18n.js';
import { fixedFxDepth } from '../display/nliDisplay.js';
import { spawnGroundImpact, spawnHitSparks, spawnPickupFlipbook, spawnBreakableFlipbook, spawnSmokePoof } from '../display/softVfx.js';
import { spawnPaintedLeafBurst } from '../display/worldReactivity.js';
import { hardcoreModifiers } from '../core/combat.js';
import { pulseCameraImpact, retireObjectGpuFx } from '../display/phaser4Fx.js';
import { buildTownDialogueChoices } from '../core/dialogueChoices.js';
import { getOwlStatueLines, findNearestOwlStatue } from '../core/astronomyCodex.js';
export { findNearestOwlStatue };
import { evaluateContextualRibbon, loadSeenRibbons, markRibbonSeen } from '../core/actionRibbons.js';
import { eachGroupMember } from '../core/groupIter.js';

// ---------- 交互判定半径（玩法冻结：数值即原字面量，勿改） ----------
export const INTERACT_RUNE_RADIUS = 260;
export const INTERACT_GATE_RADIUS = 340;

export function tryWorldInteract(scene) {
  if (transitionRunning() || scene.settling || scene.quiz.isOpen || scene.dialogue.isOpen || scene.pauseMenu?.isOpen || scene.worldmap?.isOpen || isConfirmOpen() || isTaConsoleOpen() || scene.player.dying) return;
  const px = scene.player.x, py = scene.player.y;
  const dist = (x, y) => Phaser.Math.Distance.Between(px, py, x, y);

  if (scene.npc && dist(scene.npc.x, scene.npc.y) < 300) {
    scene.talkToElder();
    return;
  }
  // Prioritize living Town NPCs over adjacent counters/bars so players can talk across a shop/tavern bar
  for (const it of scene.interactables) {
    if (it.kind === 'town_npc' && it.alive && dist(it.x, it.y) < 240) {
      const dlg = TOWN_DIALOGUES[it.dialogId];
      if (!dlg) return;
      scene._activeTownNpc = it;
      if (it.sprite?.active) {
        it.sprite.setFlipX(false);
        if (scene.anims?.exists(it.talkAnim)) it.sprite.play(it.talkAnim, true);
      }
      const isEn = getLang() === 'en';
      const rawChoices = buildTownDialogueChoices(it.dialogId, getLang(), G);
      const choices = rawChoices ? rawChoices.map((c) => {
        if (c.effect && c.effect.startsWith('buy_relic:')) {
          const relicId = c.effect.slice('buy_relic:'.length);
          return {
            ...c,
            onSelect: () => {
              const res = purchaseRelic(G, relicId);
              if (res.ok && res.relic) {
                updateHud();
                saveGame();
                sfx.chestOpen?.();
                spawnGroundImpact(scene, it.x, it.y + 12, { tint: 0xffe066, size: 280 });
                spawnPickupFlipbook(scene, it.x, it.y - 46, { tint: 0xffe066, size: 210 });
                scene.triggerHeroHoist?.(res.relic.iconKey);
                scene.floatText?.(
                  it.x,
                  it.y - 175,
                  t(`✨ 获得遗物：${res.relic.nameZh}！`, `✨ Acquired ${res.relic.nameEn}!`),
                  '#ffe066',
                );
              } else if (res.reason === 'insufficient') {
                sfx.wrong?.();
              }
            },
          };
        }
        if (c.effect === 'buy_fairy_bottle') {
          return {
            ...c,
            onSelect: () => {
              const res = purchaseFairyBottle(G);
              if (res.ok) {
                updateHud();
                saveGame();
                sfx.chestOpen?.();
                spawnGroundImpact(scene, it.x, it.y + 12, { tint: 0x7ef2ff, size: 260 });
                spawnPickupFlipbook(scene, it.x, it.y - 46, { tint: 0x8cf5ff, size: 210 });
                scene.triggerHeroHoist?.(res.iconKey || 'sf_item_potion_blue');
                scene.floatText?.(
                  it.x,
                  it.y - 175,
                  t('🧚 获得星光复苏瓶！(致命伤自动复苏 +3 ❤)', '🧚 Starlight Fairy Bottled! (Auto-Revive +3 ❤)'),
                  '#8cf5ff',
                );
              } else {
                sfx.wrong?.();
              }
            },
          };
        }
        if (c.effect === 'buy_star_temper') {
          return {
            ...c,
            onSelect: () => {
              const res = purchaseStarforgedTemper(G);
              if (res.ok && scene.player) {
                updateHud();
                saveGame();
                scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + res.durationMs);
                sfx.shieldBlock?.();
                spawnHitSparks(scene, it.x, it.y - 36, { tint: 0xffe066, size: 220, duration: 420 });
                scene.floatText?.(
                  it.x,
                  it.y - 165,
                  t('⚒️ 星铁精淬！25秒星光赋能！', '⚒️ Starforged Blade! 25s Empower!'),
                  '#ffe066',
                );
              } else {
                sfx.wrong?.();
              }
            },
          };
        }
        if (c.effect !== 'cider_heal') return c;
        return {
          ...c,
          onSelect: () => {
            const hcSealed = hardcoreModifiers(G.hardcore).healRunesSealed;
            if (hcSealed && scene.player) {
              scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 6000);
              sfx.innRest?.();
              spawnHitSparks(scene, it.x, it.y - 40, { tint: 0xffd27a, size: 200, duration: 380 });
              scene.floatText(it.x, it.y - 165, t('🍵 星光苹果饮 · 疾风赋能！', '🍵 Starlight Cider · Surge!'), '#ffd257');
            } else {
              if (G.hearts < G.maxHearts) healHearts(2);
              sfx.innRest?.();
              spawnPickupFlipbook(scene, it.x, it.y - 40, { tint: 0xffc88a, size: 190 });
              scene.floatText(it.x, it.y - 165, t('🍵 热星光苹果饮 +2 ❤', '🍵 Starlight Cider +2 ❤'), '#ff9eb5');
            }
          },
        };
      }) : null;
      scene.dialogue.say({
        name: isEn ? dlg.nameEn : dlg.nameZh,
        lines: resolveTownNpcDialogueLines(dlg, it.dialogId, G, getLang()),
        choices,
      });
      if (dlg.healsOneHeart && G.hearts < G.maxHearts && !hardcoreModifiers(G.hardcore).healRunesSealed) {
        healHearts(1);
        sfx.heal();
        scene.floatText(it.x, it.y - 170, t('+1 ❤ 星光花茶', '+1 ❤ Starlight Tea'), '#ff8aa0');
      }
      return;
    }
  }
  for (const it of scene.interactables) {
    if (it.kind === 'gear_chest' && it.alive && dist(it.x, it.y) < 240) {
      const res = unlockDungeonItem(G, it.itemId);
      if (res.ok && res.item) {
        it.alive = false;
        G.chestsOpened?.add?.(it.id);
        if (it.swayTween) { it.swayTween.stop(); it.swayTween = null; }
        if (it.gpuFx) { retireObjectGpuFx(it.gpuFx); it.gpuFx = null; }
        if (it.glow?.active) it.glow.destroy();
        if (it.sprite?.active) {
          const openKey = scene.textures?.exists('sf_chest_open') ? 'sf_chest_open' : 'chest_open';
          it.sprite.setTexture(openKey);
          it.sprite.setAngle(0);
          if (it.baseScaleX) it.sprite.setScale(it.baseScaleX, it.baseScaleY);
        }
        updateHud();
        saveGame();
        sfx.chestOpen?.();
        spawnGroundImpact(scene, it.x, it.y + 12, { tint: 0xffe066, size: 340 });
        spawnPickupFlipbook(scene, it.x, it.y - 46, { tint: 0xffe066, size: 240 });
        scene.triggerHeroHoist?.(res.item.iconKey);
        scene.dialogue.say({
          name: t(`✨ 获得秘宝 · ${res.item.nameZh}！`, `✨ ITEM GET · ${res.item.nameEn}!`),
          lines: [
            t(res.item.descZh, res.item.descEn),
            t(`快捷键：${res.item.keyHint}（现在即可在迷宫中使用！）`, `Key: ${res.item.keyHint} — ready to use right now!`),
          ],
          mood: 'happy',
        });
      }
      return;
    }
    if (it.kind === 'small_key_chest' && it.alive && dist(it.x, it.y) < 240) {
      const res = grantDungeonSmallKey(G, it.dungeonKey || scene.def?.key, it.id);
      if (res.ok) {
        it.alive = false;
        if (it.swayTween) { it.swayTween.stop(); it.swayTween = null; }
        if (it.glow?.active) it.glow.destroy();
        if (it.sprite?.active) {
          const openKey = scene.textures?.exists('sf_chest_open') ? 'sf_chest_open' : 'chest_open';
          it.sprite.setTexture(openKey);
          it.sprite.setAngle(0);
          if (it.baseScaleX) it.sprite.setScale(it.baseScaleX, it.baseScaleY);
        }
        saveGame();
        sfx.keyPickup?.();
        sfx.chestOpen?.();
        spawnPickupFlipbook(scene, it.x, it.y - 44, { tint: 0x7ef2ff, size: 220 });
        scene.triggerHeroHoist?.(scene.textures?.exists('sf_quest_key') ? 'sf_quest_key' : 'sf_ui_icon_boss_key');
        scene.floatText?.(it.x, it.y - 165, t(`🔑 获得地牢小钥匙！(当前 ${res.keys} 把)`, `🔑 Small Key Found! (${res.keys} held)`), '#ffe066');
      }
      return;
    }
    if (it.kind === 'key_door' && it.alive && dist(it.x, it.y + 40) < 230) {
      const res = tryUnlockKeyDoor(G, it.dungeonKey || scene.def?.key, it.id);
      if (res.ok) {
        it.alive = false;
        if (it.blocker?.body) it.blocker.body.enable = false;
        if (it.blocker?.active) it.blocker.destroy();
        if (it.keySeal?.active) it.keySeal.destroy();
        if (it.sprite?.active) {
          scene.tweens?.add({
            targets: it.sprite,
            alpha: 0,
            y: it.sprite.y - 36,
            duration: 360,
            ease: 'Cubic.easeOut',
            onComplete: () => it.sprite.destroy(),
          });
        }
        sfx.openGate?.();
        spawnGroundImpact(scene, it.x, it.y, { tint: 0xffe066, size: 320 });
        scene.shakeCamera?.('medium', 160, 0.004);
        scene.floatText?.(it.x, it.y - 120, t('🔓 小钥匙开启了首领前庭！', '🔓 Small Key unlocked the Boss Antechamber!'), '#ffe066');
      } else {
        sfx.shieldBlock?.();
        scene.dialogue.say({
          name: t('🔒 地牢锁门', '🔒 Locked Dungeon Door'),
          lines: [t(
            '这扇通往首领殿堂的石门被锁住了。先去东翼密室寻找「地牢小钥匙」宝箱吧！',
            'This gate to the Boss Chamber is locked. Explore the East Wing vault to find a Small Key!',
          )],
        });
      }
      return;
    }
    if (it.kind === 'chest' && it.alive && dist(it.x, it.y) < 240) {
      scene.openChest(it);
      return;
    }
    if (it.kind === 'heart_piece' && it.alive && dist(it.x, it.y) < 210) {
      collectWorldHeartPiece(scene, it);
      return;
    }
    if (it.kind === 'cracked_wall' && it.alive && !it.planting && dist(it.x, it.y + 42) < 210) {
      scene.plantBombOnCrackedWall(it);
      return;
    }
    if (it.kind === 'signpost' && dist(it.x, it.y) < 210) {
      scene.dialogue.say({
        name: t('🎯 诺瓦村演武木牌', '🎯 Village Training Post'),
        lines: buildDojoSignLines(scene.dojoState || createDojoState(), getLang()),
      });
      return;
    }
    if (it.kind === 'cottage_door' && it.alive && dist(it.x, it.y) < 155) {
      sfx.doorStep?.();
      scene.usePortal({ to: it.to, spawn: 'fromDoor', returnX: it.returnX, returnY: it.returnY });
      return;
    }
    if (it.kind === 'cottage_exit' && it.alive && dist(it.x, it.y) < 150) {
      sfx.doorStep?.();
      scene.usePortal({ to: it.to, spawn: 'start', spawnX: it.spawnX, spawnY: it.spawnY, facing: 'down' });
      return;
    }
    if (it.kind === 'inspectable' && it.alive && dist(it.x, it.y) < 215) {
      const spec = COTTAGE_INSPECTABLES[it.inspectId];
      if (!spec) return;
      const isEn = getLang() === 'en';
      const hcSealed = !!(spec.restFullHeal || spec.healsTwoHearts || spec.sanctumBlessing) && hardcoreModifiers(G.hardcore).healRunesSealed;
      scene.dialogue.say({
        name: isEn ? spec.nameEn : spec.nameZh,
        lines: hcSealed
          ? (isEn ? spec.hardcoreLinesEn : spec.hardcoreLinesZh)
          : (isEn ? spec.linesEn : spec.linesZh),
      });
      if (spec.sanctumBlessing) {
        saveGame();
        sfx.innRest?.();
        spawnGroundImpact(scene, it.x, it.y + 12, { tint: 0xffe494, size: 280 });
        spawnHitSparks(scene, it.x, it.y - 46, { tint: 0xfff0b0, size: 240, duration: 480 });
        if (hcSealed && scene.player) {
          scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 12000);
          scene.floatText(it.x, it.y - 170, t('✨ 存档完成 · 12秒星光赐福！', '✨ Saved · 12s Starlight Blessing!'), '#ffe066');
        } else {
          if (G.hearts < G.maxHearts) {
            healHearts(G.maxHearts);
          }
          scene.floatText(it.x, it.y - 170, t('✨ 旅途已保存 · 生命全满！', '✨ Journey Saved · HP Restored!'), '#ffe066');
        }
      }
      if (spec.restFullHeal && !hcSealed && G.hearts < G.maxHearts) {
        healHearts(G.maxHearts);
        sfx.innRest?.();
        scene.floatText(it.x, it.y - 160, t('💖 炉火小憩 · 生命全满！', '💖 Rested by the Hearth · HP Restored!'), '#ff9ec0');
      }
      if (spec.healsTwoHearts && scene.player) {
        if (hcSealed) {
          scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 6000);
          sfx.potionDrink?.();
          spawnHitSparks(scene, it.x, it.y - 40, { tint: 0xff7a9e, size: 200, duration: 380 });
          scene.floatText(it.x, it.y - 155, t('🧪 星芒红药 · 疾风赋能！', '🧪 Ruby Potion · Starlight Surge!'), '#ffd257');
        } else if (G.hearts < G.maxHearts) {
          healHearts(2);
          sfx.potionDrink?.();
          spawnPickupFlipbook(scene, it.x, it.y - 40, { tint: 0xff8ab0, size: 190 });
          scene.floatText(it.x, it.y - 155, t('🧪 红药水 +2 ❤', '🧪 Ruby Potion +2 ❤'), '#ff7a9e');
        }
      }
      if (spec.grantsEmpower && scene.player) {
        scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 12000);
        sfx.shieldBlock?.();
        spawnHitSparks(scene, it.x, it.y - 36, { tint: 0xffb84d, size: 220, duration: 420 });
        scene.floatText(it.x, it.y - 155, t('⚒️ 星铁淬火！攻击+1（12秒）', '⚒️ Starforged Blade! +1 DMG (12s)'), '#ffd257');
      }
      return;
    }
    if (it.kind === 'arena_portal' && it.alive && dist(it.x, it.y) < 220) {
      saveGame();
      sfx.doorStep?.();
      scene.scene.start('BossRush', {
        returnScene: scene.scene.key,
        returnSpawn: scene.spawnKey || 'fromPrev',
        hardcore: !!G.hardcore,
      });
      return;
    }
    if (it.kind === 'plaza_fountain' && it.alive && dist(it.x, it.y) < 210) {
      const hcSealed = hardcoreModifiers(G.hardcore).healRunesSealed;
      spawnPickupFlipbook(scene, it.x, it.y - 54, { tint: 0x7ef2ff, size: 210 });
      if (!it.blessed) {
        it.blessed = true;
        sfx.innRest?.();
        if (hcSealed && scene.player) {
          scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 10000);
          scene.floatText(it.x, it.y - 160, t('⛲ 星泉涌动 · 10秒星光赋能！', '⛲ Starlight Fountain · 10s Empower!'), '#7ef2ff');
        } else {
          if (G.hearts < G.maxHearts) healHearts(2);
          scene.floatText(it.x, it.y - 160, t('⛲ 掬饮星泉 · 恢复 2 颗红心！', '⛲ Starlight Fountain · +2 ❤ Restored!'), '#7ef2ff');
        }
      } else {
        sfx.heal?.();
      }
      scene.dialogue.say({
        name: t('⛲ 星泉石广场喷泉', '⛲ Starlight Plaza Fountain'),
        lines: [t(
          '清冽的星泉在石板广场中央轻声流淌，映照着天穹星图的倒影。整装待发后再向迷宫进军吧！',
          'Cool starlit water ripples across the cobblestone plaza, mirroring the constellations overhead. Take a breath before entering the lair!',
        )],
      });
      return;
    }
    if (it.kind === 'campfire' && it.alive && dist(it.x, it.y) < 185) {
      const hcSealed = hardcoreModifiers(G.hardcore).healRunesSealed;
      if (scene.textures?.exists('sf_vfx_fire_burst')) {
        const fb = scene.add.image(it.x, it.y - 26, 'sf_vfx_fire_burst')
          .setDisplaySize(136, 136).setAlpha(0.88).setBlendMode(1).setDepth(it.y + 8);
        scene.tweens?.add({ targets: fb, alpha: 0, scaleX: fb.scaleX * 1.25, scaleY: fb.scaleY * 1.25, duration: 320, onComplete: () => fb.destroy() });
      }
      if (!it.rested) {
        it.rested = true;
        sfx.innRest?.();
        if (hcSealed && scene.player) {
          scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 8000);
          scene.floatText(it.x, it.y - 140, t('🔥 篝火暖意 · 8秒星光赋能！', '🔥 Campfire Warmth · 8s Empower!'), '#ffba66');
        } else {
          if (G.hearts < G.maxHearts) healHearts(1);
          scene.floatText(it.x, it.y - 140, t('🔥 篝火小憩 · 恢复 1 颗红心！', '🔥 Campfire Rest · +1 ❤ Restored!'), '#ffba66');
        }
      } else {
        sfx.talk?.('elder');
      }
      scene.dialogue.say({
        name: t('🔥 观星野营篝火', '🔥 Stargazer Trail Campfire'),
        lines: [t(
          '松木噼啪作响，暖光驱散了山林寒气。观测前先检查代码边界条件与单位，能少走一半弯路！',
          'Pine logs crackle warmly against the mountain chill. Checking array shapes and physical units before running saves half the night!',
        )],
      });
      return;
    }
    if (it.kind === 'owl_statue' && it.alive && dist(it.x, it.y) < 190) {
      scene.dialogue.say({
        name: t('🦉 星枭石像铭文', '🦉 Koholint Owl Statue Inscription'),
        lines: getOwlStatueLines(scene.ch?.id, getLang()),
      });
      return;
    }
    if (it.kind === 'rune' && dist(it.x, it.y) < INTERACT_RUNE_RADIUS) {
      if (!it.alive) { scene.floatText(it.x, it.y - 300, t('咒语已领悟 ✓', 'Spell learned ✓'), '#3ddad7'); return; }
      scene.openRuneQuiz(it);
      return;
    }
    if (it.kind === 'doorlink' && it.locked && dist(it.x, it.y) < 280) {
      scene.onDoorLocked(it);
      return;
    }
  }
  if (scene.gate && !cp(scene.ch.id).gateOpen && dist(scene.gate.x, scene.gate.y + 140) < INTERACT_GATE_RADIUS) {
    scene.tryOpenGate();
    return;
  }
  if (!scene.player?.carryingProp) {
    const nearStatue = findNearestOwlStatue(scene.pushCrates, px, py);
    if (nearStatue) {
      scene.dialogue.say({
        name: t('🦉 星枭石像铭文', '🦉 Owl-Knight Astral Inscription'),
        lines: getOwlStatueLines(scene.ch?.id, getLang()),
      });
      return;
    }
  }
  if (scene.player?.carryingProp) {
    scene.throwCarriedBarrel();
    return;
  }
  const nearBarrel = findNearestLiftableBarrel(scene.breakables, px, py);
  if (nearBarrel) {
    scene.liftBarrel(nearBarrel);
  }
}

export function openWorldChest(scene, it) {
  if (!it?.alive) return;
  const chest = openSecretChest(G, it.id);
  if (!chest) return;
  it.alive = false;
  if (it.swayTween) { it.swayTween.stop(); it.swayTween = null; }
  if (it.gpuFx) { retireObjectGpuFx(it.gpuFx); it.gpuFx = null; }
  scene.pointLightRig?.removeLight(`chest:${it.id}`);
  if (it.sprite?.active) {
    const openKey = scene.textures?.exists('sf_chest_open') ? 'sf_chest_open' : 'chest_open';
    it.sprite.setTexture(openKey);
    it.sprite.setDisplaySize(132, 118);
    if (scene.textures?.exists('sf_chest_open_seq_3f') && scene.anims?.exists('sf_chest_open_seq')) {
      it.sprite.setVisible(false);
      const seq = scene.add.sprite(it.sprite.x, it.sprite.y, 'sf_chest_open_seq_3f')
        .setOrigin(0.5, 0.9)
        .setDisplaySize(136, 128)
        .setDepth((it.sprite.depth || it.y) + 0.2);
      seq.play('sf_chest_open_seq');
      seq.once('animationcomplete', () => {
        if (it.sprite?.active) it.sprite.setVisible(true);
        seq.destroy();
      });
    }
  }
  if (it.glow?.active) { it.glow.destroy(); it.glow = null; }
  sfx.chestOpen();
  spawnGroundImpact(scene, it.x, it.y + 12, { tint: 0xffd257, size: 320 });
  spawnPickupFlipbook(scene, it.x, it.y - 42, { tint: 0xfff0a8, size: 220 });
  spawnHitSparks(scene, it.x, it.y - 36, { tint: 0xfff0a8, size: 280, duration: 580 });
  scene.shakeCamera('medium', 150, 0.003);
  const label = chest.reward === 'heart'
    ? t('💖 获得心之容器！最大生命 +1', '💖 Heart Container! Max HP +1')
    : t(`🧥 解锁披风：${chest.nameZh}！`, `🧥 Cloak Unlocked: ${chest.nameEn}!`);
  scene.floatText(it.x, it.y - 160, label, '#ffe066');
  if (chest.reward === 'heart') {
    sfx.itemFanfare?.();
    const hcTex = scene.textures?.exists('sf_item_heart_container') ? 'sf_item_heart_container' : 'sf_hud_heart_full';
    scene.triggerHeroHoist(hcTex);
  } else {
    scene.triggerHeroHoist('sf_quest_key');
  }
  addCoins(5);
  unlockBounty(G, 'treasure_hunter');
  updateHud();
  saveGame();
}

export function collectWorldHeartPiece(scene, it) {
  if (!it?.alive) return false;
  const res = collectHeartPiece(G, it.id);
  if (!res.ok) return false;
  it.alive = false;
  if (it.bobTween) { it.bobTween.stop(); it.bobTween = null; }
  if (it.sprite?.active) it.sprite.destroy();
  if (it.shadow?.active) it.shadow.destroy();
  if (it.glow?.active) it.glow.destroy();
  scene.pointLightRig?.removeLight(`hp:${it.id}`);
  sfx.itemFanfare?.();
  spawnGroundImpact(scene, it.x, it.y + 12, { tint: 0xff6b8b, size: 300 });
  spawnPickupFlipbook(scene, it.x, it.y - 36, { tint: 0xffd27a, size: 220 });
  spawnHitSparks(scene, it.x, it.y - 32, { tint: 0xffe066, size: 260, duration: 540 });
  scene.shakeCamera?.('medium', 150, 0.003);
  const hoistKey = res.completedContainer
    ? (scene.textures?.exists('sf_item_heart_container') ? 'sf_item_heart_container' : 'sf_hud_heart_full')
    : (scene.textures?.exists('sf_item_heart_piece') ? 'sf_item_heart_piece' : 'sf_hud_heart_full');
  scene.triggerHeroHoist?.(hoistKey);
  const msg = res.completedContainer
    ? t('💖 集齐 4 枚心之碎片！化为完整心之容器 (+1 最大生命)！', '💖 4/4 Pieces of Heart! Full Heart Container (+1 Max HP)!')
    : t(`💗 获得心之碎片 (${res.count} / ${res.total})！集齐 4 枚 +1 生命上限`, `💗 Piece of Heart (${res.count} / ${res.total})! Collect 4 for +1 Max HP`);
  scene.floatText?.(it.x, it.y - 165, msg, '#ff9eb5');
  addCoins(3);
  updateHud();
  saveGame();
  return true;
}

export function plantWorldBombOnCrackedWall(scene, it) {
  if (!it?.alive || it.planting) return;
  it.planting = true;
  const bombKey = scene.textures?.exists('sf_item_bomb') ? 'sf_item_bomb' : 'particle';
  const bomb = scene.add.image(it.x, it.y + 38, bombKey)
    .setOrigin(0.5, 0.85)
    .setDisplaySize(84, 96)
    .setDepth(it.y + 45);
  sfx.bombFuse?.();
  spawnHitSparks(scene, it.x + 12, it.y - 26, { tint: 0xffd257, size: 120, duration: 360 });
  scene.tweens?.add({
    targets: bomb,
    scaleX: bomb.scaleX * 1.18,
    scaleY: bomb.scaleY * 0.88,
    duration: 140,
    yoyo: true,
    repeat: 2,
    ease: 'Sine.easeInOut',
  });
  scene.time?.delayedCall(440, () => {
    if (!scene.sys?.isActive()) return;
    if (bomb?.active) bomb.destroy();
    if (it.glint?.active) { it.glint.destroy(); it.glint = null; }
    it.alive = false;
    it.planting = false;
    sfx.bombBlast?.(computeWorldStereoPan(it.x, scene.player?.x));
    sfx.secretDiscover?.();
    if (scene.anims?.exists('sf_fx_bomb_explosion') && scene.textures?.exists('sf_vfx_bomb_explosion')) {
      const exp = scene.add.sprite(it.x, it.y + 18, 'sf_vfx_bomb_explosion')
        .setDisplaySize(250, 250)
        .setDepth(fixedFxDepth(scene, 1920));
      exp.play('sf_fx_bomb_explosion');
      exp.once('animationcomplete', () => exp.destroy());
    }
    spawnGroundImpact(scene, it.x, it.y + 44, { tint: 0xffb84d, size: 320 });
    spawnHitSparks(scene, it.x, it.y + 16, { tint: 0xffe066, size: 260, duration: 520 });
    scene.shakeCamera('medium', 210, 0.0045);
    pulseCameraImpact(scene, { zoomBump: 0.015, bloomBump: 0.18, durationMs: 160 });
    if (it.sprite?.active) {
      it.sprite.setTint(0x22192e).setAlpha(0.95);
    }
    scene.pointLightRig?.addLight({
      id: `niche:${it.id}`,
      x: it.x,
      y: it.y + 12,
      preset: 'shrine',
      radius: 155,
      intensity: 0.18,
    });
    if (scene.player) {
      scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 8000);
    }
    if (!hardcoreModifiers(G.hardcore).healRunesSealed) {
      scene.spawnHeartDrop(it.x, it.y + 84);
    }
    scene.spawnCoinDrop?.(it.x + 26, it.y + 88, 5);
    scene.floatText(
      it.x,
      it.y - 84,
      t('💣 暗格炸开！发现秘藏祝福！', '💣 Secret Niche Blasted! Hidden Blessing!'),
      '#ffe066',
    );
  });
}

export function stepWorldTownNpcs(scene, delta) {
  if (!scene.townNpcs?.length) return;
  const dtSec = (delta || 16) / 1000;
  const def = scene.def;
  const heroX = scene.player?.x;
  const heroY = scene.player?.y;
  const canOccupy = (nx, ny) => {
    const tx = Math.floor(nx / 128);
    const ty = Math.floor((ny + 28) / 128);
    const tile = def?.grid?.[ty]?.[tx];
    return tile !== undefined && !def.colliding.includes(tile);
  };
  for (const npc of scene.townNpcs) {
    if (!npc.sprite?.active) continue;
    const talking = !!(scene.dialogue?.isOpen && scene._activeTownNpc === npc);
    const res = stepTownNpc(npc, { heroX, heroY, talking, dtSec, canOccupy });
    if (res.moved) {
      npc.sprite.setPosition(npc.x, npc.y + 42).setDepth(npc.y + 1);
      const sh = npc.shadows || [];
      if (sh.length >= 2) {
        sh[0]?.setPosition(npc.x + 15, npc.y + 54);
        sh[1]?.setPosition(npc.x, npc.y + 46).setDepth(npc.y - 0.8);
      } else if (sh.length === 1) {
        sh[0]?.setPosition(npc.x, npc.y + 46).setDepth(npc.y - 0.8);
      }
    }
    npc.sprite.setFlipX(!!res.flipX);
    if (res.animKey && scene.anims?.exists(res.animKey) && npc.sprite.anims?.currentAnim?.key !== res.animKey) {
      npc.sprite.play(res.animKey, true);
    }
  }
}

export function updateWorldInteractHint(scene) {
  const px = scene.player.x, py = scene.player.y;
  const dist = (x, y) => Phaser.Math.Distance.Between(px, py, x, y);
  let hint = null;
  let promptTarget = null;

  if (scene.npc && dist(scene.npc.x, scene.npc.y) < 300) {
    hint = scene.npc.id === 'elder' ? t('按 <kbd>E</kbd> 与长老对话', 'Press <kbd>E</kbd> to talk to the Elder') : t('按 <kbd>E</kbd> 阅读石碑', 'Press <kbd>E</kbd> to read the tablet');
    promptTarget = { x: scene.npc.x, y: scene.npc.y - 235, label: 'E', key: `npc:${scene.npc.id}` };
  } else {
    for (const it of scene.interactables) {
      if (it.kind === 'town_npc' && it.alive && dist(it.x, it.y) < 240) {
        const dlg = TOWN_DIALOGUES[it.dialogId];
        const label = dlg ? t(dlg.nameZh, dlg.nameEn) : t('村民', 'Villager');
        hint = t(`按 <kbd>E</kbd> 与${label}对话`, `Press <kbd>E</kbd> to talk to ${label}`);
        promptTarget = { x: it.x, y: it.y - 155, label: 'E', key: `town:${it.dialogId}` };
        break;
      }
    }
    if (!hint) for (const it of scene.interactables) {
      if (it.kind === 'gear_chest' && it.alive && dist(it.x, it.y) < 240) {
        const spec = DUNGEON_ITEMS[it.itemId];
        const lbl = spec ? t(spec.nameZh, spec.nameEn) : t('迷宫秘宝', 'Dungeon Item');
        hint = t(`按 <kbd>E</kbd> 开启宝箱 · 获得${lbl}`, `Press <kbd>E</kbd> to open ${lbl} Chest`);
        promptTarget = { x: it.x, y: it.y - 145, label: 'E', key: `gear:${it.id}` };
        break;
      }
      if (it.kind === 'small_key_chest' && it.alive && dist(it.x, it.y) < 240) {
        hint = t('按 <kbd>E</kbd> 开启小钥匙宝箱', 'Press <kbd>E</kbd> to open Small Key Chest');
        promptTarget = { x: it.x, y: it.y - 135, label: 'E', key: `keychest:${it.id}` };
        break;
      }
      if (it.kind === 'key_door' && it.alive && dist(it.x, it.y + 40) < 230) {
        const held = G.dungeonKeys?.[it.dungeonKey || scene.def?.key] || 0;
        hint = held > 0
          ? t('按 <kbd>E</kbd> 用小钥匙解锁石门', 'Press <kbd>E</kbd> to unlock with Small Key')
          : t('🔒 需要地牢小钥匙（东翼密室）', '🔒 Needs Small Key (East Wing)');
        promptTarget = { x: it.x, y: it.y - 125, label: 'E', key: `keydoor:${it.id}` };
        break;
      }
      if (it.kind === 'chest' && it.alive && dist(it.x, it.y) < 240) {
        hint = t('按 <kbd>E</kbd> 开启隐藏宝箱', 'Press <kbd>E</kbd> to open treasure chest');
        promptTarget = { x: it.x, y: it.y - 135, label: 'E', key: `chest:${it.id}` };
        break;
      }
      if (it.kind === 'cracked_wall' && it.alive && !it.planting && dist(it.x, it.y + 42) < 210) {
        hint = t('按 <kbd>E</kbd> 安放奥术炸弹', 'Press <kbd>E</kbd> to plant Arcane Bomb');
        promptTarget = { x: it.x, y: it.y - 72, label: 'E', key: `crack:${it.id}` };
        break;
      }
      if (it.kind === 'signpost' && dist(it.x, it.y) < 210) {
        hint = t('按 <kbd>E</kbd> 查看新手演武木牌', 'Press <kbd>E</kbd> to read Training Post');
        promptTarget = { x: it.x, y: it.y - 145, label: 'E', key: 'signpost:dojo' };
        break;
      }
      if (it.kind === 'cottage_door' && it.alive && dist(it.x, it.y) < 155) {
        hint = t(`按 <kbd>E</kbd> 进入${it.labelZh}`, `Press <kbd>E</kbd> to enter ${it.labelEn}`);
        promptTarget = { x: it.x, y: it.y - 125, label: 'E', key: `cottage:${it.to}` };
        break;
      }
      if (it.kind === 'cottage_exit' && it.alive && dist(it.x, it.y) < 150) {
        hint = t('按 <kbd>E</kbd> 离开小屋', 'Press <kbd>E</kbd> to step outside');
        promptTarget = { x: it.x, y: it.y - 96, label: 'E', key: 'cottage:exit' };
        break;
      }
      if (it.kind === 'inspectable' && it.alive && dist(it.x, it.y) < 215) {
        const spec = COTTAGE_INSPECTABLES[it.inspectId];
        const label = spec ? t(spec.nameZh, spec.nameEn) : t('物品', 'Object');
        hint = spec?.restFullHeal
          ? t(`按 <kbd>E</kbd> 在${label}小憩`, `Press <kbd>E</kbd> to rest on ${label}`)
          : spec?.grantsEmpower
            ? t(`按 <kbd>E</kbd> 在${label}淬炼剑刃`, `Press <kbd>E</kbd> to temper blade at ${label}`)
            : spec?.healsTwoHearts
              ? t(`按 <kbd>E</kbd> 品尝${label}`, `Press <kbd>E</kbd> to sample ${label}`)
              : t(`按 <kbd>E</kbd> 翻阅${label}`, `Press <kbd>E</kbd> to inspect ${label}`);
        promptTarget = { x: it.x, y: it.y - 140, label: 'E', key: `inspect:${it.inspectId}` };
        break;
      }
      if (it.kind === 'arena_portal' && it.alive && dist(it.x, it.y) < 220) {
        hint = t('按 <kbd>E</kbd> 踏入星辰斗技场（7 连 BOSS 车轮战）', 'Press <kbd>E</kbd> to enter Astral Boss Rush Arena (7-Stage)');
        promptTarget = { x: it.x, y: it.y - 175, label: 'E', key: 'arena_portal' };
        break;
      }
      if (it.kind === 'plaza_fountain' && it.alive && dist(it.x, it.y) < 210) {
        hint = t('按 <kbd>E</kbd> 掬饮星泉', 'Press <kbd>E</kbd> at Starlight Fountain');
        promptTarget = { x: it.x, y: it.y - 165, label: 'E', key: `fountain:${Math.round(it.x)}` };
        break;
      }
      if (it.kind === 'campfire' && it.alive && dist(it.x, it.y) < 185) {
        hint = t('按 <kbd>E</kbd> 篝火小憩', 'Press <kbd>E</kbd> to Warm by Campfire');
        promptTarget = { x: it.x, y: it.y - 120, label: 'E', key: `campfire:${Math.round(it.x)}` };
        break;
      }
      if (it.kind === 'owl_statue' && it.alive && dist(it.x, it.y) < 190) {
        hint = t('按 <kbd>E</kbd> 解读星枭石像铭文', 'Press <kbd>E</kbd> to read Koholint Owl Statue');
        promptTarget = { x: it.x, y: it.y - 148, label: 'E', key: `owl:${Math.round(it.x)}` };
        break;
      }
      if (it.kind === 'rune' && dist(it.x, it.y) < INTERACT_RUNE_RADIUS) {
        hint = it.alive ? t('按 <kbd>E</kbd> 解读符文石', 'Press <kbd>E</kbd> to read the rune stone') : null;
        if (it.alive) promptTarget = { x: it.x, y: it.y - 268, label: 'E', key: `rune:${it.qid}` };
        break;
      }
      if (it.kind === 'doorlink' && it.locked && dist(it.x, it.y) < 280) {
        hint = t(`按 <kbd>E</kbd> 检查${localizeDoorLabel(it.prop, scene.ch) || '封印之门'}`, `Press <kbd>E</kbd> to inspect the ${localizeDoorLabel(it.prop, scene.ch) || 'Sealed Gate'}`);
        promptTarget = { x: it.x, y: it.y - 230, label: 'E', key: `door:${it.x}` };
        break;
      }
    }
  }
  if (!hint && scene.gate && !cp(scene.ch.id).gateOpen && dist(scene.gate.x, scene.gate.y + 140) < INTERACT_GATE_RADIUS) {
    hint = t('按 <kbd>E</kbd> 检查石门', 'Press <kbd>E</kbd> to inspect the stone gate');
    promptTarget = { x: scene.gate.x, y: scene.gate.y - 140, label: 'E', key: 'gate' };
  }
  if (!hint && !scene.player?.carryingProp) {
    const statue = findNearestOwlStatue(scene.pushCrates, px, py);
    if (statue) {
      hint = t('按 <kbd>E</kbd> 解读星枭石像铭文', 'Press <kbd>E</kbd> to read Owl-Knight Statue');
      promptTarget = { x: statue.x, y: statue.y - 148, label: 'E', key: `statue:${statue.id}` };
    }
  }
  if (!hint && scene.player?.carryingProp) {
    hint = t('按 <kbd>F</kbd> / <kbd>J</kbd> 投掷木桶', 'Press <kbd>F</kbd> / <kbd>J</kbd> to hurl barrel');
  } else if (!hint) {
    const barrel = findNearestLiftableBarrel(scene.breakables, px, py);
    if (barrel) {
      hint = t('按 <kbd>F</kbd> 举起木桶', 'Press <kbd>F</kbd> to lift barrel');
      promptTarget = {
        x: barrel.x,
        y: barrel.y - 96,
        label: 'F',
        key: `barrel:${Math.round(barrel.x)}_${Math.round(barrel.y)}`,
      };
    }
  }
  const blocked = scene.quiz?.isOpen || scene.dialogue?.isOpen || scene.pauseMenu?.isOpen || scene.worldmap?.isOpen || scene.spellbook?.isOpen || isTaConsoleOpen() || scene.settling || scene.transitioning;
  scene.hud.hint(blocked ? null : hint);
  const interactKey = scene.inputMode?.promptBadge('interact') || 'E';
  const liftKey = scene.inputMode?.promptBadge('lift') || 'F';
  if (scene.worldPrompt) {
    if (promptTarget && !blocked) {
      const badge = promptTarget.label === 'F' ? liftKey : interactKey;
      scene.worldPrompt.show(promptTarget.x, promptTarget.y, badge, promptTarget.key);
    } else {
      scene.worldPrompt.hide();
    }
  }
}

/** World Pickups (Hearts, Ruby Potions, Sapphire Clarity Potions, Star Coins) + Lunar Magnet */
export function spawnWorldHeartDrop(scene, x, y) {
  const key = scene.textures?.exists('sf_loot_heart')
    ? 'sf_loot_heart'
    : (scene.textures?.exists('sf_hud_heart_full') ? 'sf_hud_heart_full' : 'heart_full');
  const h = scene.add.image(x, y, key).setDisplaySize(15, 13);
  scene.physics.add.existing(h, true);
  h.setDisplaySize(94, 94).setDepth(fixedFxDepth(scene, 1500));
  scene.worldPickups?.push({ sprite: h, kind: 'heart' });
  scene.tweens.add({ targets: h, y: h.y - 30, duration: 520, yoyo: true, repeat: -1 });
  scene.physics.add.overlap(scene.player, h, () => {
    if (G.hearts >= G.maxHearts) {
      const now = scene.time.now;
      if (now < (h._fullCd || 0)) return;
      h._fullCd = now + 1200;
      scene.floatText(h.x, h.y - 100, t('生命已满', 'HP Full'), '#9fb8ff');
      return;
    }
    healHearts(1);
    sfx.heal();
    spawnPickupFlipbook(scene, h.x, h.y - 20, { tint: 0xff9ec0, size: 170 });
    spawnHitSparks(scene, h.x, h.y - 24, { tint: 0xff8ab0, size: 190, duration: 420 });
    h.destroy();
  });
}

export function spawnWorldPotionDrop(scene, x, y) {
  const key = scene.textures?.exists('sf_item_potion')
    ? 'sf_item_potion'
    : (scene.textures?.exists('sf_hud_heart_full') ? 'sf_hud_heart_full' : 'heart_full');
  const pot = scene.add.image(x, y, key).setDisplaySize(15, 13);
  scene.physics.add.existing(pot, true);
  pot.setDisplaySize(84, 96).setDepth(fixedFxDepth(scene, 1510));
  scene.worldPickups?.push({ sprite: pot, kind: 'potion' });
  scene.tweens?.add({ targets: pot, y: pot.y - 26, duration: 540, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.physics.add.overlap(scene.player, pot, () => {
    if (!pot.active) return;
    if (hardcoreModifiers(G.hardcore).healRunesSealed) {
      if (scene.player) {
        const bonus = getRelicModifiers(G).empowerBonusMs || 0;
        scene.player.empowerUntil = Math.max(scene.player.empowerUntil || 0, scene.time.now + 5000 + bonus);
      }
      sfx.potionDrink?.();
      spawnPickupFlipbook(scene, pot.x, pot.y - 20, { tint: 0xffe066, size: 185 });
      spawnHitSparks(scene, pot.x, pot.y - 20, { tint: 0xff8ab0, size: 195, duration: 420 });
      scene.floatText(pot.x, pot.y - 110, t('🧪 星芒红药 · 疾风赋能！', '🧪 Ruby Potion · Starlight Surge!'), '#ffd257');
      pot.destroy();
      return;
    }
    if (G.hearts >= G.maxHearts) {
      const now = scene.time.now;
      if (now < (pot._fullCd || 0)) return;
      pot._fullCd = now + 1200;
      scene.floatText(pot.x, pot.y - 100, t('生命已满', 'HP Full'), '#9fb8ff');
      return;
    }
    healHearts(2);
    sfx.potionDrink?.();
    spawnPickupFlipbook(scene, pot.x, pot.y - 20, { tint: 0xff8ab0, size: 195 });
    spawnHitSparks(scene, pot.x, pot.y - 24, { tint: 0xff7a9e, size: 210, duration: 440 });
    scene.floatText(pot.x, pot.y - 110, t('🧪 红药水 +2 ❤', '🧪 Ruby Potion +2 ❤'), '#ff7a9e');
    pot.destroy();
  });
}

export function spawnWorldSapphirePotionDrop(scene, x, y) {
  const key = scene.textures?.exists('sf_item_potion_blue')
    ? 'sf_item_potion_blue'
    : (scene.textures?.exists('sf_item_potion') ? 'sf_item_potion' : 'shard');
  const pot = scene.add.image(x, y, key).setDisplaySize(15, 13);
  scene.physics.add.existing(pot, true);
  pot.setDisplaySize(80, 92).setDepth(fixedFxDepth(scene, 1512));
  scene.worldPickups?.push({ sprite: pot, kind: 'sapphire' });
  scene.tweens?.add({ targets: pot, y: pot.y - 24, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.physics.add.overlap(scene.player, pot, () => {
    if (!pot.active) return;
    const now = scene.time?.now || 0;
    if (scene.player) {
      scene.player.skillCdUntil = 0;
      scene.player.clarityUntil = Math.max(scene.player.clarityUntil || 0, now + 8000);
    }
    sfx.potionDrink?.();
    spawnPickupFlipbook(scene, pot.x, pot.y - 20, { tint: 0x7ae8ff, size: 195 });
    spawnHitSparks(scene, pot.x, pot.y - 24, { tint: 0x7ae8ff, size: 205, duration: 420 });
    scene.floatText(pot.x, pot.y - 115, t('💧 蓝晶澄明药水 · 战技瞬发！', '💧 Sapphire Clarity · Skill Ready!'), '#7ae8ff');
    pot.destroy();
  });
}

export function spawnWorldEmeraldPotionDrop(scene, x, y) {
  const key = scene.textures?.exists('sf_item_potion_green')
    ? 'sf_item_potion_green'
    : (scene.textures?.exists('sf_item_potion') ? 'sf_item_potion' : 'shard');
  const pot = scene.add.image(x, y, key).setDisplaySize(15, 13);
  scene.physics.add.existing(pot, true);
  pot.setDisplaySize(78, 92).setDepth(fixedFxDepth(scene, 1511));
  scene.worldPickups?.push({ sprite: pot, kind: 'emerald' });
  scene.tweens?.add({ targets: pot, y: pot.y - 24, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.physics.add.overlap(scene.player, pot, () => {
    if (!pot.active) return;
    const now = scene.time?.now || 0;
    if (scene.player) {
      scene.player.galeUntil = Math.max(scene.player.galeUntil || 0, now + 7500);
    }
    let healed = false;
    if (!hardcoreModifiers(G.hardcore).healRunesSealed && G.hearts < G.maxHearts) {
      healHearts(1);
      healed = true;
    }
    sfx.potionDrink?.();
    spawnPickupFlipbook(scene, pot.x, pot.y - 20, { tint: 0x6bffb8, size: 190 });
    spawnHitSparks(scene, pot.x, pot.y - 24, { tint: 0x6bffb8, size: 205, duration: 420 });
    scene.floatText(
      pot.x,
      pot.y - 115,
      healed
        ? t('🍃 翠风灵药 · 疾风步 +1 ❤！', '🍃 Emerald Gale · Swift Step +1 ❤!')
        : t('🍃 翠风灵药 · 疾风加速！', '🍃 Emerald Gale · Swift Step!'),
      '#7effbe',
    );
    pot.destroy();
  });
}

export function spawnWorldCoinDrop(scene, x, y, amount = 1) {
  const tier = resolveCoinDropTier(amount);
  const key = scene.textures?.exists(tier.textureKey)
    ? tier.textureKey
    : (scene.textures?.exists('sf_loot_coin') ? 'sf_loot_coin' : 'shard');
  const coin = scene.add.image(x, y, key).setDisplaySize(16, 16);
  scene.physics.add.existing(coin, true);
  coin.setDisplaySize(tier.size, tier.size).setDepth(fixedFxDepth(scene, 1505));
  scene.worldPickups?.push({ sprite: coin, kind: 'coin' });
  scene.tweens?.add({ targets: coin, y: coin.y - 20, duration: 460, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.physics.add.overlap(scene.player, coin, () => {
    if (!coin.active) return;
    addCoins(amount);
    sfx.pickup();
    spawnPickupFlipbook(scene, coin.x, coin.y - 14, { tint: tier.tint, size: 155 });
    scene.floatText(coin.x, coin.y - 92, `+${amount} 🪙`, tier.color);
    coin.destroy();
  });
}

export function stepWorldPickupMagnet(scene, delta) {
  const magnetR = getRelicModifiers(G).magnetRadius;
  if (magnetR <= 0 || !scene.worldPickups?.length || !scene.player || scene.player.dying) return;
  const dt = Math.min(0.05, (delta || 16) / 1000);
  for (let i = scene.worldPickups.length - 1; i >= 0; i--) {
    const pk = scene.worldPickups[i];
    if (!pk.sprite?.active) { scene.worldPickups.splice(i, 1); continue; }
    const dx = scene.player.x - pk.sprite.x;
    const dy = (scene.player.y - 24) - pk.sprite.y;
    const d = Math.hypot(dx, dy);
    if (d > 10 && d < magnetR) {
      const pull = 280 * dt;
      pk.sprite.x += (dx / d) * pull;
      pk.sprite.y += (dy / d) * pull;
      pk.sprite.body?.updateFromGameObject?.();
    }
  }
}

export function stepContextualActionRibbons(scene, now = 0) {
  if (!scene?.player || scene.player.dying || scene.isBossRush || scene.settling || transitionRunning()) return;
  if (scene.quiz?.isOpen || scene.dialogue?.isOpen || scene.pauseMenu?.isOpen || scene.spellbook?.isOpen || scene.worldmap?.isOpen) return;
  if (now < (scene._nextRibbonCheckAt || 0) || now < (scene._ribbonCooldownUntil || 0)) return;
  scene._nextRibbonCheckAt = now + 360;
  if (!scene._seenRibbons) scene._seenRibbons = loadSeenRibbons();
  if (scene._seenRibbons.size >= 5) return;

  const enemies = [];
  if (scene.slimeGroup) {
    eachGroupMember(scene.slimeGroup, (e) => { if (e && e.active && !e.dead) enemies.push(e); });
  }
  const shockwaveActive = Boolean(scene.boss?.shockwave || scene.boss?.hopShockwave);
  const hit = evaluateContextualRibbon({
    playerX: scene.player.x,
    playerY: scene.player.y,
    shielding: !!scene.player.shielding,
    spikeTraps: scene.spikeTraps || [],
    shockwaveActive,
    braziers: scene.braziers || [],
    enemies,
    projectiles: scene.enemyProjectiles || [],
    breakables: scene.breakables || [],
    timedSwitches: scene.timedSwitches || [],
    seenSet: scene._seenRibbons,
  });
  if (!hit) return;

  markRibbonSeen(hit.id, scene._seenRibbons);
  scene._ribbonCooldownUntil = now + 8500;
  const msg = t(hit.zh, hit.en);
  scene.hud?.hint?.(msg);
  scene.time?.delayedCall?.(3600, () => {
    if (scene.hud?.hintEl?.textContent === msg) scene.hud.hint(null);
  });
}

export function applyWorldSpinAttack(scene, cx, cy, radius = 236, dmg = 2) {
  if (!scene) return;
  sfx.spinSlash?.();
  if (scene.textures?.exists('sf_vfx_spin_ring')) {
    const ring = scene.add.image(cx, cy - 28, 'sf_vfx_spin_ring')
      .setDisplaySize(radius * 1.85, radius * 1.85)
      .setAlpha(0.92)
      .setTint(0xffe985)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(fixedFxDepth(scene, 1860));
    scene.tweens?.add({
      targets: ring,
      angle: 360,
      scaleX: ring.scaleX * 1.18,
      scaleY: ring.scaleY * 1.18,
      alpha: 0,
      duration: 280,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.active && ring.destroy(),
    });
  }
  spawnGroundImpact(scene, cx, cy + 6, { tint: 0xffe47a, size: Math.round(radius * 1.75) });
  spawnHitSparks(scene, cx, cy - 28, { tint: 0xffe985, size: 280, duration: 380 });
  scene.shakeCamera?.('medium', 120, 0.0032);
  const rect = new Phaser.Geom.Rectangle(cx - radius, cy - radius, radius * 2, radius * 2);
  scene.applyAttack?.(rect, dmg, null, { knockMult: 1.55, comboStep: 3 });
  scene.floatText?.(cx, cy - 155, t('🌪️ 旋风回旋斩！', '🌪️ Hurricane Spin!'), '#ffe066');
  if (unlockBounty(G, 'hurricane_spin')) saveGame();
}

/** Switch Link's Awakening "ITEM GET!" Spotlight Theatre (non-blocking golden beam, subtle zoom & confetti stars) */
export function triggerWorldHeroHoist(scene, texKey = 'sf_quest_key', tint = null) {
  const p = scene?.player;
  if (!p || p.dying) return;
  const now = scene.time?.now || 0;
  p.celebrateUntil = now + 780;
  if (!p.carryingProp && p.use4Dir) {
    if (scene.anims?.exists('sf_hero_item_get')) p.anims.play('sf_hero_item_get', true);
    else if (scene.anims?.exists('sf_hero_lift_south')) p.anims.play('sf_hero_lift_south', true);
  }
  // Gentle Nintendo "ITEM GET!" camera zoom & bloom swell (auto-returns cleanly to baseZoom)
  pulseCameraImpact(scene, { zoomBump: 0.055, bloomBump: 0.22, durationMs: 580 });

  // Soft theatrical room dim + golden overhead spotlight shaft centered on the hero
  if (typeof scene.add?.rectangle === 'function') {
    const cam = scene.cameras?.main;
    const vw = (cam?.worldView?.width || 2400) + 600;
    const vh = (cam?.worldView?.height || 1600) + 600;
    const dim = scene.add.rectangle(p.x, p.y, vw, vh, 0x0d091d, 0.34)
      .setDepth(fixedFxDepth(scene, 1940));
    scene.tweens?.add({
      targets: dim,
      alpha: 0,
      delay: 320,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => { if (dim.active) dim.destroy(); },
    });
  }
  if (scene.textures?.exists('fx_light_pool')) {
    const spot = scene.add.image(p.x, p.y - 120, 'fx_light_pool')
      .setDisplaySize(340, 440)
      .setTint(tint || 0xffe484)
      .setAlpha(0.46)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(fixedFxDepth(scene, 1948));
    scene.tweens?.add({
      targets: spot,
      scaleX: spot.scaleX * 1.18,
      alpha: 0,
      delay: 260,
      duration: 480,
      ease: 'Cubic.easeOut',
      onComplete: () => { if (spot.active) spot.destroy(); },
    });
  }

  const key = scene.textures?.exists(texKey) ? texKey : 'particle';
  const icon = scene.add.image(p.x, p.y - 186, key)
    .setOrigin(0.5, 0.5)
    .setDisplaySize(94, 100)
    .setDepth(fixedFxDepth(scene, 1960));
  if (tint) icon.setTint(tint);
  spawnPickupFlipbook(scene, p.x, p.y - 186, { tint: tint || 0xffe066, size: 220 });
  spawnHitSparks(scene, p.x, p.y - 186, { tint: tint || 0xffe888, size: 240, duration: 520 });
  scene.tweens?.add({
    targets: icon,
    y: p.y - 238,
    scaleX: icon.scaleX * 1.12,
    scaleY: icon.scaleY * 1.12,
    alpha: 0,
    delay: 180,
    duration: 580,
    ease: 'Cubic.easeOut',
    onComplete: () => { if (icon.active) icon.destroy(); },
  });
}

/** Breakable bush / barrel / terracotta clay pot shatter with v1.2 pot shards flipbook & loot drops */
export function shatterWorldBreakable(scene, b) {
  if (!scene || !b || b.broken) return;
  b.broken = true;
  const isPot = b.kind === 'clay_pot';
  const isSolidContainer = b.kind === 'barrel' || isPot;
  const pan = computeWorldStereoPan(b.x, scene.player?.x);
  if (isPot) sfx.potSmash?.(pan);
  else sfx.hitEnemy(pan);
  spawnBreakableFlipbook(scene, b.x, b.y - 16, b.kind);
  spawnSmokePoof(scene, b.x, b.y - 12, isSolidContainer ? 185 : 150);
  if (b.kind === 'bush') {
    spawnPaintedLeafBurst(scene, b.x, b.y - 16, { count: 6, key: 'sf_leaf_mote', spread: 135 });
  } else {
    spawnPaintedLeafBurst(scene, b.x, b.y - 16, { count: 5, key: 'sf_petal_mote', tint: isPot ? 0xd97d48 : 0xc88a4b, spread: 130 });
  }
  if (b.sprite?.body) b.sprite.body.enable = false;
  if (isSolidContainer && scene.solids && b.sprite) scene.solids.remove(b.sprite, true, true);
  else if (b.sprite?.active) b.sprite.destroy();
  if (b.shadows) {
    b.shadows.forEach((sh) => sh?.destroy?.());
    b.shadows = null;
  }

  const injured = G.hearts < G.maxHearts;
  const dropChance = injured ? (isSolidContainer ? 0.45 : 0.30) : (isSolidContainer ? 0.14 : 0.06);
  if (Math.random() < dropChance) scene.spawnHeartDrop?.(b.x, b.y);
  else if (isSolidContainer && Math.random() < (isPot ? 0.65 : 0.5)) scene.spawnCoinDrop?.(b.x, b.y, 1);
  G.bushSlashCount = (G.bushSlashCount || 0) + 1;
  if (G.bushSlashCount >= 5 && unlockBounty(G, 'bush_harvester')) saveGame();
}
