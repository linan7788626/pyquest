// ============================================================
// WorldScene Prop Spawner Deep Module (Pass 7 / M27)
// Extracted from WorldScene.spawnProp(p) to keep WorldScene concise
// without altering a single prop hitbox, depth, shadow, or invariant.
// ============================================================
import Phaser from 'phaser';
import { G, cp, meetsRequires } from '../core/state.js';
import { TOWN_NPC_SPECS } from '../data/cottageInteriors.js';
import { addVillageCastle, createDoorlinkImage, registerDoorOcclusion, framePoint, torchFlamePoint } from '../display/nliDisplay.js';
import { attachRuneAura, attachPortalVortex, attachTorchHalo } from '../display/softVfx.js';
import { attachFloorLightPool, attachToySway, attachDioramaShadow, attachPlantedGrounding, attachChimneySmoke } from '../display/dioramaVfx.js';
import { attachRuneGpuGlow, attachChestGpuShine } from '../display/phaser4Fx.js';

export function staggerSpriteAnim(sprite, seedX = 0, seedY = 0) {
  const frames = sprite?.anims?.currentAnim?.frames;
  if (!frames || frames.length <= 1) return;
  const idx = Math.abs(Math.round(seedX * 7 + seedY * 13)) % frames.length;
  sprite.anims.setCurrentFrame?.(frames[idx]);
}

function attachHearthOrSmokeAnim(scene, x, y, { animKey, w, h, depth, alpha = 1 }) {
  if (!scene.textures?.exists('sf_hearth_flame_smoke_4f') || !scene.anims?.exists(animKey)) return null;
  const sp = scene.add.sprite(x, y, 'sf_hearth_flame_smoke_4f')
    .setOrigin(0.5, 0.9)
    .setDisplaySize(w, h)
    .setAlpha(alpha)
    .setDepth(depth);
  sp.play(animKey);
  staggerSpriteAnim(sp, x / 64, y / 64);
  return sp;
}

export function spawnWorldProp(scene, p) {
  switch (p.type) {
    case 'tree': {
      // Biome-matched high-res Soft-Fantasy diorama trees (fallback to frozen TS tree1..4)
      const chId = scene.ch?.id || 1;
      const mapKey = scene.def?.key || '';
      const hasPalm = scene.textures?.exists('sf_palm_tree');
      const sfTrees = ((mapKey === 'C9F' || mapKey === 'C11F' || [7, 9, 11].includes(chId)) && hasPalm)
        ? ['sf_palm_tree', 'sf_tree_canopy']
        : (mapKey === 'C4F' || mapKey === 'C7F')
          ? ['sf_tree_snow', 'sf_tree_canopy']
          : (chId === 3 || mapKey === 'C6F')
            ? ['sf_tree_autumn', 'sf_tree_large']
            : ['sf_tree_canopy', 'sf_tree_large'];
      const useSf = scene.textures?.exists(sfTrees[0]);
      const isBorder = p.x < 192 || p.x > scene.def.w * 128 - 192 || p.y < 192 || p.y > scene.def.h * 128 - 192;
      if (useSf) {
        const tex = sfTrees[Math.abs(Math.round(p.x / 128) * 7 + Math.round(p.y / 128) * 13) % sfTrees.length];
        const isLarge = tex === 'sf_tree_large';
        const w = isLarge ? 276 : 256;
        const h = isLarge ? 286 : 256;
        const useWindSway = tex === 'sf_tree_canopy'
          && scene.textures?.exists('sf_tree_wind_sway_3f')
          && scene.anims?.exists('sf_tree_wind_sway');
        const t = useWindSway
          ? scene.add.sprite(p.x, p.y + h * 0.30, 'sf_tree_wind_sway_3f').setOrigin(0.5, 0.92).setDisplaySize(w, h)
          : scene.add.image(p.x, p.y + h * 0.30, tex).setOrigin(0.5, 0.92).setDisplaySize(w, h);
        if (useWindSway) {
          t.play('sf_tree_wind_sway');
          staggerSpriteAnim(t, p.x / 128, p.y / 128);
        }
        scene.solids.add(t);
        t.body.setSize(104, 60).setOffset((w - 104) / 2, h - 72);
        t.setDepth(p.y + 4);
        attachDioramaShadow(scene, p.x, p.y + h * 0.24, w * 0.72, 74, { depth: p.y - 1.5, indoor: !!scene.def?.ambient });
        if (!isBorder) {
          attachPlantedGrounding(scene, p.x, p.y + h * 0.26, 62, { depth: p.y + 4.4, def: scene.def, size: 42 });
          scene.nliOccluders?.push({ image: t, footY: p.y + h * 0.22, faded: false });
          scene.treeProps?.push({ sprite: t, x: p.x, y: p.y + h * 0.16, tex, rustleCd: 0 });
        }
      } else {
        const variants = [
          ['tree1', 256, 256], ['tree2', 256, 256], ['tree3', 256, 192], ['tree4', 256, 192],
        ];
        const [tex, w, h] = variants[Phaser.Math.Between(0, 3)];
        const t = scene.add.image(p.x, p.y + h * 0.32, tex, 0).setOrigin(0.5, 0.92).setDisplaySize(w, h);
        scene.solids.add(t);
        t.body.setSize(104, 60).setOffset((w - 104) / 2, h - 72);
        t.setDepth(p.y + 4);
        attachDioramaShadow(scene, p.x, p.y + h * 0.24, w * 0.68, 70, { depth: p.y - 1.5, indoor: !!scene.def?.ambient });
      }
      break;
    }
    case 'house': {
      // Monastery (192×320, ×2 → 384×640 display)
      const h = scene.add.image(p.x, p.y + 100, 'castle').setOrigin(0.5, 1).setScale(2);
      scene.solids.add(h);
      h.body.setSize(160, 180).setOffset(16, 140); // 纹素坐标（底部主体，×scale 生效）
      h.setDepth(p.y);
      addVillageCastle(scene, p, h);
      if (scene.def?.key === 'Village') {
        const doorX = p.x;
        const doorY = p.y + 118;
        if (scene.textures?.exists('sf_interior_doormat')) {
          scene.add.image(doorX, doorY, 'sf_interior_doormat')
            .setOrigin(0.5, 0.5).setDisplaySize(134, 78).setAlpha(0.92).setDepth(p.y - 2);
        }
        scene.interactables.push({
          kind: 'cottage_door',
          to: 'VillageSanctum',
          doorLabelZh: '星辰圣殿',
          doorLabelEn: 'Royal Astral Sanctum',
          x: doorX,
          y: doorY,
          returnX: p.x,
          returnY: p.y + 164,
          alive: true,
        });
      }
      break;
    }
    case 'npc': {
      if (p.id === 'tablet') {
        // Guidance tablet -> indoor travertine Scholar Lectern (zero ferns!) or outdoor Royal Banner Spire
        const isIndoor = !!scene.def?.ambient;
        const useLectern = isIndoor && scene.textures?.exists('sf_scholar_lectern');
        const useBanner = !isIndoor && scene.textures?.exists('sf_banner_tower');
        const e = useLectern
          ? scene.add.image(p.x, p.y + 22, 'sf_scholar_lectern').setOrigin(0.5, 0.92).setDisplaySize(138, 180)
          : useBanner
            ? scene.add.image(p.x, p.y + 24, 'sf_banner_tower').setOrigin(0.5, 0.94).setDisplaySize(148, 228)
            : scene.add.image(p.x, p.y + 24, 'tower').setOrigin(0.5, 0.94).setScale(2);
        e.setDepth(p.y);
        attachDioramaShadow(scene, p.x, p.y + 22, 136, 56, { depth: p.y - 1, indoor: isIndoor });
        attachPlantedGrounding(scene, p.x, p.y + 20, 62, { depth: p.y + 0.4, def: scene.def, size: 42 });
        const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const aura = scene.add.image(p.x, p.y - 102, glowKey)
          .setTint(0x3ddad7).setAlpha(0.20).setDisplaySize(260, 260).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.5);
        scene.tweens.add({ targets: aura, alpha: 0.32, scaleX: aura.scaleX * 1.14, scaleY: aura.scaleY * 1.14, duration: 1000, yoyo: true, repeat: -1, ease: 'sine.inout' });
        const wispKey = scene.textures?.exists('vfx_star_sparks') ? 'vfx_star_sparks' : 'particle';
        const wispA = scene.add.image(p.x - 86, p.y - 154, wispKey)
          .setTint(0xffe066).setAlpha(0.84).setDisplaySize(48, 48).setDepth(p.y + 4);
        const wispB = scene.add.image(p.x + 86, p.y - 120, wispKey)
          .setTint(0x7af2ff).setAlpha(0.80).setDisplaySize(44, 44).setDepth(p.y + 4);
        scene.tweens.add({ targets: wispA, x: p.x + 86, y: p.y - 105, angle: 120, duration: 2400, yoyo: true, repeat: -1, ease: 'sine.inout' });
        scene.tweens.add({ targets: wispB, x: p.x - 86, y: p.y - 170, angle: -120, duration: 2600, yoyo: true, repeat: -1, ease: 'sine.inout' });
        // Companion animated 4-frame Astral Scholar beside the field tablet (Village monk_idle stays 100% untouched!)
        if (scene.textures?.exists('sf_npc_elder_4f') && scene.anims?.exists('sf_elder_idle')) {
          const schX = p.x + 108;
          const schY = p.y + 38;
          const sch = scene.add.sprite(schX, schY, 'sf_npc_elder_4f')
            .setOrigin(0.5, 136 / 192).setScale(1.82).setDepth(p.y + 8);
          sch.play('sf_elder_idle');
          const shadows = attachDioramaShadow(scene, schX, schY + 4, 110, 50, { depth: p.y + 6.5, indoor: isIndoor });
          scene.mentorScholar = sch;
          scene.mentorScholarPatrol = {
            x: schX,
            y: schY - 42,
            sprite: sch,
            shadows,
            idleAnim: 'sf_elder_idle',
            talkAnim: 'sf_elder_talk',
            walkPrefix: scene.anims?.exists('sf_elder_walk_side') ? 'sf_elder_walk' : null,
            waypoints: [[schX, schY - 42], [schX + 106, schY - 42], [schX + 106, schY + 18], [schX, schY + 18]],
            waypointIdx: 1,
            pauseTimer: 1.4,
            pauseDuration: 1.8,
            speed: 86,
            politeRadius: 210,
            facing: 'south',
            moving: false,
          };
        }
        scene.npc = { x: p.x, y: p.y, id: p.id, sprite: e };
        scene.pointLightRig?.addLight({ id: 'npc:tablet', x: p.x, y: p.y - 72, preset: 'shrine' });
      } else {
        // Elder: NLI NPC Elder (preserve monk_idle texture key contract; add gentle breathing & diorama shadow)
        const e = scene.add.sprite(p.x, p.y + 72, 'monk_idle').setOrigin(0.5, 136 / 192).setScale(2);
        e.play('ts_monk_idle');
        e.setDepth(p.y);
        attachToySway(scene, e, { amp: 0.018, dur: 2200 });
        attachDioramaShadow(scene, p.x, p.y + 76, 120, 56, { depth: p.y - 1, indoor: !!scene.def?.ambient });
        scene.npc = { x: p.x, y: p.y, id: p.id, sprite: e };
      }
      break;
    }
    case 'rune': {
      // Prominent Link's Awakening Rune Shrine: enlarged outdoor mossy monolith / indoor travertine pedestal
      const isIndoor = !!scene.def?.ambient;
      const runeKey = isIndoor
        ? (scene.textures?.exists('sf_rune_indoor') ? 'sf_rune_indoor' : 'tower')
        : (scene.textures?.exists('sf_rune_outdoor') ? 'sf_rune_outdoor' : 'tower');
      const runeW = isIndoor ? (p.bossRune ? 192 : 176) : (p.bossRune ? 198 : 184);
      const runeH = isIndoor ? (p.bossRune ? 248 : 228) : (p.bossRune ? 264 : 246);
      const s = runeKey === 'tower'
        ? scene.add.image(p.x, p.y + 16, 'tower').setOrigin(0.5, 0.94)
        : scene.add.image(p.x, p.y + 22, runeKey).setOrigin(0.5, 0.92).setDisplaySize(runeW, runeH);
      s.setDepth(p.y);
      attachDioramaShadow(scene, p.x, p.y + 18, isIndoor ? 158 : 172, isIndoor ? 66 : 72, { depth: p.y - 1, indoor: isIndoor });
      attachPlantedGrounding(scene, p.x, p.y + 18, 72, { depth: p.y + 0.3, def: scene.def, size: 46 });
      const it = {
        kind: 'rune', x: p.x, y: p.y, qid: p.qid,
        bossRune: !!p.bossRune, healRune: !!p.healRune, sprite: s, alive: true,
      };
      if (G.answered.has(p.qid)) {
        it.alive = false;
        s.setTint(0x928ca0); // 已破解：柔和石色
      } else {
        // 软绘魔法光环、地面光池与浮空星芒（答对后随符文破解清除）
        it.auraHandles = attachRuneAura(scene, p.x, p.y, {
          bossRune: !!p.bossRune, healRune: !!p.healRune, depth: p.y,
        });
        it.gpuFx = attachRuneGpuGlow(scene, s, {
          bossRune: !!p.bossRune, healRune: !!p.healRune,
        });
        scene.pointLightRig?.addLight({
          id: `rune:${p.qid}`,
          x: p.x,
          y: p.y - 54,
          preset: p.bossRune ? 'rune_boss' : p.healRune ? 'rune_heal' : 'rune_gold',
        });
        scene.tweens.add({
          targets: s, scaleX: s.scaleX * 1.015, scaleY: s.scaleY * 0.985,
          duration: 1600, yoyo: true, repeat: -1, ease: 'sine.inout',
        });
      }
      scene.interactables.push(it);
      break;
    }
    case 'gate': {
      const isOpen = !!cp(scene.ch.id).gateOpen;
      const useSfGate = scene.textures?.exists('sf_stone_gate');
      if (useSfGate) {
        const gx = p.x;
        const gy = p.y + 8;
        const gateSize = 384;
        attachDioramaShadow(scene, p.x, p.y + 184, 368, 76, { depth: p.y - 1.5, indoor: !!scene.def?.ambient });
        if (scene.textures?.exists('sf_gate_recess')) {
          scene.add.image(gx, gy, 'sf_gate_recess').setDisplaySize(gateSize, gateSize).setDepth(p.y + 14);
        }
        const g = scene.add.image(gx, gy, 'sf_stone_gate').setDisplaySize(gateSize, gateSize);
        g.setDepth(p.y + 16);
        let barrierSprite = null;
        const hasMatchedDoor = scene.textures?.exists('sf_gate_door');
        const doorLeafKey = hasMatchedDoor
          ? 'sf_gate_door'
          : (scene.textures?.exists('sf_door_boss')
            ? 'sf_door_boss'
            : (scene.textures?.exists('sf_door_closed') ? 'sf_door_closed' : null));
        if (!isOpen && doorLeafKey) {
          barrierSprite = hasMatchedDoor
            ? scene.add.image(gx, gy, doorLeafKey).setDisplaySize(gateSize, gateSize).setDepth(p.y + 15)
            : scene.add.image(p.x, p.y + 52, doorLeafKey).setDisplaySize(180, 220).setDepth(p.y + 15);
        }
        if (isOpen) {
          attachPortalVortex(scene, p.x, p.y + 154, p.y + 14.3);
        }
        scene.gate = { x: p.x, y: p.y, sprite: g, barrierSprite, useSfGate: true };
        if (!isOpen) {
          scene.solids.add(g);
          g.body.setSize(360, 320).setOffset(12, 32);
        }
      } else {
        const g = scene.add.image(p.x, p.y, isOpen ? 'gate_open' : 'gate_closed').setDisplaySize(384, 384);
        g.setDepth(p.y + 16);
        scene.gate = { x: p.x, y: p.y, sprite: g, barrierSprite: null, useSfGate: false };
        if (!isOpen) {
          scene.solids.add(g);
          g.body.setSize(360, 340).setOffset(12, 20);
        }
      }
      if (isOpen) {
        scene.pointLightRig?.addLight({ id: 'gate:open', x: p.x, y: p.y + 36, preset: 'shrine' });
      }
      break;
    }
    case 'torch': {
      const useLitSheet = scene.textures?.exists('sf_wall_torch_lit_4f') && scene.anims?.exists('sf_wall_torch_flicker');
      const useSfTorch = !useLitSheet && scene.textures?.exists('sf_wall_torch');
      let t;
      if (useLitSheet) {
        t = scene.add.sprite(p.x, p.y + 72, 'sf_wall_torch_lit_4f')
          .setOrigin(0.5, 0.90)
          .setDisplaySize(164, 178);
        t.play('sf_wall_torch_flicker');
        staggerSpriteAnim(t, p.x, p.y);
      } else if (useSfTorch) {
        t = scene.add.image(p.x, p.y + 72, 'sf_wall_torch').setOrigin(0.5, 0.88).setDisplaySize(86, 196);
      } else {
        t = scene.add.image(p.x, p.y + 80, 'torch_0').setOrigin(0.5, 0.9).setDisplaySize(112, 224);
      }
      t.setDepth(p.y - 6);
      const flame = (useLitSheet || useSfTorch) ? { x: p.x, y: p.y - 72 } : torchFlamePoint(scene, t);
      scene.torches.push({ x: p.x, y: p.y, flameX: flame.x, flameY: flame.y });
      if (!useLitSheet && !useSfTorch) {
        const fire = scene.add.sprite(p.x, p.y - 60, 'fire').setDisplaySize(144, 144).setDepth(p.y - 5);
        fire.play('ts_fire');
        staggerSpriteAnim(fire, p.x, p.y);
      }
      attachTorchHalo(scene, flame.x, flame.y, p.y - 5.5);
      scene.pointLightRig?.addLight({ x: flame.x, y: flame.y, preset: 'torch' });
      attachFloorLightPool(scene, p.x, p.y + 44, { tint: 0xffc66e, size: 300, alpha: 0.28 });
      const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
      const glow = scene.add.image(flame.x, flame.y, glowKey)
        .setDisplaySize(220, 220).setAlpha(0.22).setTint(0xffb84d).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 7);
      const phaseDelay = Math.abs(Math.round(p.x * 7 + p.y * 13)) % 420;
      scene.tweens.add({ targets: glow, alpha: 0.34, scaleX: glow.scaleX * 1.14, scaleY: glow.scaleY * 1.14, duration: 520, delay: phaseDelay, yoyo: true, repeat: -1 });
      break;
    }
    case 'bush': {
      const useSfBush = scene.textures?.exists('sf_moss_bush');
      const tex = useSfBush ? 'sf_moss_bush' : `bush${Phaser.Math.Between(1, 4)}`;
      const bush = useSfBush
        ? scene.add.image(p.x, p.y + 54, tex).setOrigin(0.5, 0.90).setDisplaySize(108, 80).setDepth(p.y - 0.5)
        : scene.add.image(p.x, p.y + 64, tex, 0).setOrigin(0.5, 0.92).setDisplaySize(128, 128).setDepth(p.y - 0.5);
      attachDioramaShadow(scene, p.x, p.y + 52, 98, 42, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      attachToySway(scene, bush, { amp: 0.032, dur: 2200 });
      scene.breakables.push({ kind: 'bush', sprite: bush, x: p.x, y: p.y + 24, broken: false });
      break;
    }
    case 'crystal': {
      const useSfCrystal = scene.textures?.exists('sf_crystal_cluster');
      if (useSfCrystal) {
        const k = scene.def?.key || '';
        const crysTint = (k === 'C4L' || k === 'C5F' || k === 'C5L') ? 0xffb48a
          : (k === 'Cave' || k === 'C6F' || k === 'C6L') ? 0x92ffe6
            : (k === 'C8F' || k === 'C8L') ? 0xa6bcff
              : k === 'C11L' ? 0xffe7a0 : 0xffffff;
        const c = scene.add.image(p.x, p.y + 14, 'sf_crystal_cluster').setOrigin(0.5, 0.90).setDisplaySize(156, 134);
        if (crysTint !== 0xffffff) c.setTint(crysTint);
        c.setDepth(p.y);
        scene.solids.add(c);
        c.body.setSize(112, 62).setOffset((156 - 112) / 2, 134 - 72);
        attachDioramaShadow(scene, p.x, p.y + 14, 144, 56, { depth: p.y - 1, indoor: !!scene.def?.ambient });
        const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const glow = scene.add.image(p.x, p.y - 36, glowKey)
          .setDisplaySize(196, 176).setAlpha(0.22).setTint(crysTint === 0xffffff ? 0x57d9d0 : crysTint)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.6);
        scene.tweens.add({ targets: glow, alpha: 0.34, scaleX: glow.scaleX * 1.12, scaleY: glow.scaleY * 1.12, duration: 1100, yoyo: true, repeat: -1, ease: 'sine.inout' });
        scene.pointLightRig?.addLight({
          x: p.x,
          y: p.y - 30,
          preset: (k === 'C4L' || k === 'C5F' || k === 'C5L') ? 'crystal_warm' : 'crystal_blue',
          color: crysTint === 0xffffff ? undefined : crysTint,
        });
      } else {
        const c = scene.add.image(p.x, p.y, 'crystal').setOrigin(0.5, 0.95).setDisplaySize(176, 198);
        c.setDepth(p.y);
        scene.solids.add(c);
        c.body.setSize(120, 68).setOffset(28, 116);
        const foot = framePoint(c, 20, 37);
        scene.add.image(foot.x, foot.y + 4, 'ts_shadow').setDisplaySize(160, 80).setAlpha(0.45).setDepth(p.y - 1);
        const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        const glow = scene.add.image(p.x, p.y - 68, glowKey)
          .setDisplaySize(210, 210).setAlpha(0.20).setTint(0x57d9d0).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.6);
        scene.tweens.add({ targets: glow, alpha: 0.32, scaleX: glow.scaleX * 1.12, scaleY: glow.scaleY * 1.12, duration: 1100, yoyo: true, repeat: -1, ease: 'sine.inout' });
      }
      break;
    }
    case 'shroom': {
      const isIndoor = !!scene.def?.ambient;
      const k = scene.def?.key || '';
      const hasGlowShroom = scene.textures?.exists('sf_forest_glow_shrooms');
      if (hasGlowShroom && (['Cave', 'C6F', 'C6L', 'Forest', 'SciField'].includes(k))) {
        const s = scene.add.image(p.x, p.y + 8, 'sf_forest_glow_shrooms')
          .setOrigin(0.5, 0.90).setDisplaySize(96, 96).setDepth(p.y - 0.4);
        attachDioramaShadow(scene, p.x, p.y + 10, 84, 34, { depth: p.y - 0.8, indoor: isIndoor });
        attachToySway(scene, s, { amp: 0.036, dur: 1950 });
        if (isIndoor) attachFloorLightPool(scene, p.x, p.y + 4, { tint: 0x74f5e8, size: 170, alpha: 0.22 });
        scene.pointLightRig?.addLight({ x: p.x, y: p.y - 12, preset: 'mushroom_glow' });
      } else if (isIndoor && scene.textures?.exists('sf_crystal_cluster')) {
        const s = scene.add.image(p.x, p.y + 8, 'sf_crystal_cluster')
          .setOrigin(0.5, 0.90).setDisplaySize(78, 66).setTint(0x8af7e4).setDepth(p.y - 0.4);
        scene.tweens.add({ targets: s, alpha: 0.78, duration: 1300, yoyo: true, repeat: -1, ease: 'sine.inout' });
        attachToySway(scene, s, { amp: 0.036, dur: 1900 });
        scene.pointLightRig?.addLight({ x: p.x, y: p.y - 12, preset: 'mushroom_glow' });
      } else {
        if (scene.textures?.exists('sf_flowers_sway_3f') && scene.anims?.exists('sf_flowers_wind_sway')) {
          const s = scene.add.sprite(p.x, p.y, 'sf_flowers_sway_3f')
            .setOrigin(0.5, 0.90).setDisplaySize(86, 86).setDepth(p.y - 0.4);
          s.play('sf_flowers_wind_sway');
          staggerSpriteAnim(s, p.x / 64, p.y / 64);
        } else {
          const flowerKeys = ['sf_flower_pink', 'sf_flower_yellow', 'sf_flower_white'].filter((k2) => scene.textures?.exists(k2));
          const key = flowerKeys.length
            ? flowerKeys[Math.abs(Math.round(p.x / 64) * 5 + Math.round(p.y / 64) * 11) % flowerKeys.length]
            : 'shroom';
          const sz = key === 'shroom' ? 112 : 78;
          const s = scene.add.image(p.x, p.y, key).setOrigin(0.5, 0.9).setDisplaySize(sz, sz).setDepth(p.y - 0.4);
          attachToySway(scene, s, { amp: 0.04, dur: 1900 });
        }
      }
      break;
    }
    case 'door': {
      const isIndoor = !!scene.def?.ambient;
      if (isIndoor && scene.textures?.exists('sf_stairs_down')) {
        const d = scene.add.image(p.x, p.y - 18, 'sf_stairs_down').setOrigin(0.5, 0.5).setDisplaySize(168, 168);
        d.setDepth(-6.5);
        attachPortalVortex(scene, p.x, p.y - 10, -6);
      } else if (scene.textures?.exists('portal_blue_gold')) {
        const d = scene.add.image(p.x, p.y + 38, 'portal_blue_gold').setOrigin(0.5, 0.92).setDisplaySize(268, 268);
        d.setDepth(p.y - 1);
        attachDioramaShadow(scene, p.x, p.y + 36, 212, 58, { depth: p.y - 1.5, indoor: isIndoor });
        scene.nliOccluders?.push({ image: d, footY: d.y, faded: false });
        attachPortalVortex(scene, p.x, p.y - 8, p.y - 1);
      } else {
        const d = scene.add.image(p.x, p.y + 48, 'portal_door').setOrigin(0.5, 1).setDisplaySize(300, 300);
        d.setDepth(p.y - 1);
        registerDoorOcclusion(scene, d);
        attachPortalVortex(scene, p.x, p.y, p.y - 1);
      }
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 10, preset: 'portal' });
      break;
    }
    case 'doorlink': {
      // 带封印状态的传送门：巢穴入口使用 100% 透视匹配的正面石门+铁栅双门板，解锁后向上收起并点亮传送漩涡
      const locked = !meetsRequires(p.requires);
      const d = createDoorlinkImage(scene, p);
      const gateLayout = d.getData?.('frontalGateLayout') || null;
      const it = { kind: 'doorlink', x: p.x, y: p.y, locked, prop: p, sprite: d, sealSprite: null, alive: true };
      if (locked) {
        if (gateLayout && scene.textures?.exists('sf_gate_door')) {
          it.sealSprite = scene.add.image(gateLayout.x, gateLayout.y, 'sf_gate_door')
            .setOrigin(0.5, 0.92)
            .setDisplaySize(gateLayout.size, gateLayout.size)
            .setDepth(gateLayout.baseDepth + 1);
        } else {
          d.setTint(0xb8b2c8);
          const sealKey = p.unlockOnShards
            ? (scene.textures?.exists('sf_door_boss') ? 'sf_door_boss' : null)
            : (scene.textures?.exists('sf_door_locked') ? 'sf_door_locked' : null);
          if (sealKey && !(scene.def.key === 'Village' && p.x === 4288 && p.y === 1344)) {
            it.sealSprite = scene.add.image(p.x, p.y - 72, sealKey)
              .setOrigin(0.5, 0.5).setDisplaySize(116, 146).setDepth(p.y + 5);
          }
        }
        const body = scene.add.rectangle(p.x, p.y - 80, 220, 160).setVisible(false);
        scene.physics.add.existing(body, true);
        scene.tileBodies.push(body);
        it.body = body;
      } else {
        if (gateLayout) {
          attachPortalVortex(scene, gateLayout.x, gateLayout.y - Math.round(gateLayout.size * 0.24) + 82, gateLayout.baseDepth + 0.4);
        } else {
          attachPortalVortex(scene, p.x, p.y, p.y - 1);
        }
        scene.pointLightRig?.addLight({ id: `doorlink:${p.x}:${p.y}`, x: p.x, y: p.y - 12, preset: 'portal' });
      }
      scene.interactables.push(it);
      break;
    }
    case 'lantern': {
      const key = scene.textures?.exists('sf_prop_lantern') ? 'sf_prop_lantern' : 'torch_0';
      const l = scene.add.image(p.x, p.y + 40, key).setOrigin(0.5, 0.92).setDisplaySize(116, 132);
      l.setDepth(p.y);
      attachDioramaShadow(scene, p.x, p.y + 40, 96, 42, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      scene.dioramaLighting?.registerLantern(p.x, p.y, 0xffe299);
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 36, preset: 'lantern' });
      if (scene.def?.ambient) attachFloorLightPool(scene, p.x, p.y + 26, { tint: 0xffe299, size: 240, alpha: 0.24 });
      const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
      const glow = scene.add.image(p.x, p.y - 44, glowKey)
        .setDisplaySize(210, 210).setAlpha(0.24).setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.5);
      scene.tweens.add({ targets: glow, alpha: 0.36, scaleX: glow.scaleX * 1.14, scaleY: glow.scaleY * 1.14, duration: 860, yoyo: true, repeat: -1, ease: 'sine.inout' });
      break;
    }
    case 'banner_red': {
      if (!scene.textures?.exists('sf_prop_banner_red')) break;
      scene.add.image(p.x, p.y + 20, 'sf_prop_banner_red').setOrigin(0.5, 0.85).setDisplaySize(116, 128).setDepth(p.y - 4);
      break;
    }
    case 'banner_blue': {
      if (!scene.textures?.exists('sf_prop_banner_blue')) break;
      scene.add.image(p.x, p.y + 20, 'sf_prop_banner_blue').setOrigin(0.5, 0.85).setDisplaySize(116, 136).setDepth(p.y - 4);
      break;
    }
    case 'armor_stand': {
      const tex = p.variant === 'dark' ? 'sf_item_armor_dark' : 'sf_item_armor_white';
      if (!scene.textures?.exists(tex)) break;
      const w = 122, h = 136;
      const ar = scene.add.image(p.x, p.y + 18, tex).setOrigin(0.5, 0.90).setDisplaySize(w, h);
      ar.setDepth(p.y + 2);
      scene.solids.add(ar);
      ar.body.setSize(84, 50).setOffset((w - 84) / 2, h - 62);
      attachDioramaShadow(scene, p.x, p.y + 18, 114, 48, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 18, sprite: ar, alive: true });
      }
      break;
    }
    case 'coin_pile': {
      const tex = p.variant === 'jackpot' ? 'sf_loot_coins_stack_2' : 'sf_loot_coins_stack_1';
      if (!scene.textures?.exists(tex)) break;
      const sz = p.variant === 'jackpot' ? 74 : 62;
      scene.add.image(p.x, p.y, tex)
        .setOrigin(0.5, 0.85)
        .setDisplaySize(sz, sz)
        .setDepth(p.y + 5);
      break;
    }
    case 'tree_sapling': {
      if (!scene.textures?.exists('sf_tree_sapling')) break;
      const sp = scene.add.image(p.x, p.y + 16, 'sf_tree_sapling')
        .setOrigin(0.5, 0.92)
        .setDisplaySize(144, 162)
        .setDepth(p.y + 2);
      attachDioramaShadow(scene, p.x, p.y + 16, 118, 46, { depth: p.y - 1.2, indoor: false });
      attachToySway(scene, sp, { amp: 0.022, dur: 2200 });
      break;
    }
    case 'barrel': {
      if (!scene.textures?.exists('sf_prop_barrel')) break;
      const b = scene.add.image(p.x, p.y + 22, 'sf_prop_barrel').setOrigin(0.5, 0.88).setDisplaySize(102, 108);
      b.setDepth(p.y);
      scene.solids.add(b);
      b.body.setSize(68, 42).setOffset(17, 56);
      const shadows = attachDioramaShadow(scene, p.x, p.y + 22, 96, 42, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      scene.breakables.push({ kind: 'barrel', sprite: b, shadows, x: p.x, y: p.y, broken: false });
      break;
    }
    case 'pillar': {
      const key = scene.textures?.exists('sf_prop_pillar') ? 'sf_prop_pillar' : 'crystal';
      const col = scene.add.image(p.x, p.y + 28, key).setOrigin(0.5, 0.92).setDisplaySize(134, 154);
      col.setDepth(p.y);
      scene.solids.add(col);
      col.body.setSize(82, 54).setOffset(26, 88);
      attachDioramaShadow(scene, p.x, p.y + 28, 126, 54, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      break;
    }
    case 'crystal_switch': {
      const key = scene.textures?.exists('sf_prop_crystal_switch') ? 'sf_prop_crystal_switch' : 'crystal';
      const sw = scene.add.image(p.x, p.y + 18, key).setOrigin(0.5, 0.9).setDisplaySize(108, 108);
      sw.setDepth(p.y - 0.2);
      attachDioramaShadow(scene, p.x, p.y + 18, 98, 42, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      scene.tweens.add({ targets: sw, alpha: 0.78, duration: 1100, yoyo: true, repeat: -1, ease: 'sine.inout' });
      const lightId = `cswitch:${scene.crystalSwitches.length}`;
      scene.pointLightRig?.addLight({ id: lightId, x: p.x, y: p.y - 20, preset: 'crystal_blue' });
      scene.crystalSwitches.push({ sprite: sw, x: p.x, y: p.y, cdUntil: 0, activatedAt: 0, lightId });
      break;
    }
    case 'chest': {
      const opened = !!G.chestsOpened?.has(p.id);
      const useSf = scene.textures?.exists('sf_chest_closed') && scene.textures?.exists('sf_chest_open');
      const key = useSf
        ? (opened ? 'sf_chest_open' : 'sf_chest_closed')
        : (opened ? 'chest_open' : 'chest_closed');
      const c = scene.add.image(p.x, p.y + 18, key).setOrigin(0.5, 0.9).setDisplaySize(132, 118);
      c.setDepth(p.y);
      scene.solids.add(c);
      c.body.setSize(96, 56).setOffset(18, 54);
      attachDioramaShadow(scene, p.x, p.y + 22, 138, 62, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      let glow = null;
      let swayTween = null;
      let gpuFx = null;
      const baseScaleX = c.scaleX;
      const baseScaleY = c.scaleY;
      if (!opened) {
        const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        glow = scene.add.image(p.x, p.y - 36, glowKey)
          .setDisplaySize(190, 190).setAlpha(0.28).setTint(0xffd257).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.4);
        scene.tweens.add({ targets: glow, alpha: 0.46, scaleX: glow.scaleX * 1.18, scaleY: glow.scaleY * 1.18, duration: 920, yoyo: true, repeat: -1, ease: 'sine.inout' });
        swayTween = attachToySway(scene, c, { amp: 0.036, dur: 1750 });
        gpuFx = attachChestGpuShine(scene, c);
        scene.pointLightRig?.addLight({ id: `chest:${p.id}`, x: p.x, y: p.y - 22, preset: 'shrine', radius: 175 });
      }
      scene.interactables.push({ kind: 'chest', id: p.id, x: p.x, y: p.y, alive: !opened, sprite: c, glow, swayTween, gpuFx, baseScaleX, baseScaleY });
      break;
    }
    case 'gear_chest': {
      const opened = !!G.unlockedGear?.has?.(p.itemId) || !!G.chestsOpened?.has?.(p.id);
      const closedKey = scene.textures?.exists('sf_chest_red') ? 'sf_chest_red'
        : (scene.textures?.exists('sf_chest_closed') ? 'sf_chest_closed' : 'chest_closed');
      const openKey = scene.textures?.exists('sf_chest_open') ? 'sf_chest_open' : 'chest_open';
      const c = scene.add.image(p.x, p.y + 18, opened ? openKey : closedKey).setOrigin(0.5, 0.9).setDisplaySize(144, 128);
      c.setDepth(p.y);
      scene.solids.add(c);
      c.body.setSize(102, 58).setOffset(20, 58);
      attachDioramaShadow(scene, p.x, p.y + 22, 148, 66, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      let glow = null;
      let swayTween = null;
      let gpuFx = null;
      const baseScaleX = c.scaleX;
      const baseScaleY = c.scaleY;
      if (!opened) {
        const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        glow = scene.add.image(p.x, p.y - 38, glowKey)
          .setDisplaySize(220, 220).setAlpha(0.36).setTint(0xffe066).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.4);
        scene.tweens.add({ targets: glow, alpha: 0.56, scaleX: glow.scaleX * 1.2, scaleY: glow.scaleY * 1.2, duration: 860, yoyo: true, repeat: -1, ease: 'sine.inout' });
        swayTween = attachToySway(scene, c, { amp: 0.04, dur: 1600 });
        gpuFx = attachChestGpuShine(scene, c);
        scene.pointLightRig?.addLight({ id: `gear_chest:${p.id}`, x: p.x, y: p.y - 24, preset: 'shrine', radius: 210 });
      }
      scene.interactables.push({ kind: 'gear_chest', id: p.id, itemId: p.itemId, x: p.x, y: p.y, alive: !opened, sprite: c, glow, swayTween, gpuFx, baseScaleX, baseScaleY });
      break;
    }
    case 'small_key_chest': {
      const opened = !!G.chestsOpened?.has?.(p.id);
      const closedKey = scene.textures?.exists('sf_chest_closed') ? 'sf_chest_closed' : 'chest_closed';
      const openKey = scene.textures?.exists('sf_chest_open') ? 'sf_chest_open' : 'chest_open';
      const c = scene.add.image(p.x, p.y + 18, opened ? openKey : closedKey).setOrigin(0.5, 0.9).setDisplaySize(126, 112);
      c.setDepth(p.y);
      scene.solids.add(c);
      c.body.setSize(92, 52).setOffset(18, 52);
      attachDioramaShadow(scene, p.x, p.y + 22, 132, 58, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      let glow = null;
      let swayTween = null;
      if (!opened) {
        const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
        glow = scene.add.image(p.x, p.y - 32, glowKey)
          .setDisplaySize(176, 176).setAlpha(0.30).setTint(0x7ef2ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.4);
        scene.tweens.add({ targets: glow, alpha: 0.48, duration: 920, yoyo: true, repeat: -1, ease: 'sine.inout' });
        swayTween = attachToySway(scene, c, { amp: 0.03, dur: 1750 });
        scene.pointLightRig?.addLight({ id: `key_chest:${p.id}`, x: p.x, y: p.y - 20, preset: 'shrine', radius: 165 });
      }
      scene.interactables.push({ kind: 'small_key_chest', id: p.id, dungeonKey: p.dungeonKey, x: p.x, y: p.y, alive: !opened, sprite: c, glow, swayTween, baseScaleX: c.scaleX, baseScaleY: c.scaleY });
      break;
    }
    case 'key_door': {
      const opened = !!G.openedKeyDoors?.has?.(p.id);
      if (opened) break;
      const tex = scene.textures?.exists('sf_door_locked') ? 'sf_door_locked'
        : (scene.textures?.exists('sf_door_boss') ? 'sf_door_boss'
          : (scene.textures?.exists('sf_door_closed') ? 'sf_door_closed' : 'sf_stone_gate'));
      const d = scene.add.image(p.x, p.y + 20, tex).setOrigin(0.5, 0.85).setDisplaySize(232, 178).setDepth(p.y + 2);
      const blocker = scene.add.rectangle(p.x, p.y - 4, 240, 96, 0x000000, 0);
      scene.solids.add(blocker);
      let keySeal = null;
      const keyIcon = scene.textures?.exists('sf_quest_key') ? 'sf_quest_key'
        : (scene.textures?.exists('sf_ui_icon_boss_key') ? 'sf_ui_icon_boss_key' : null);
      if (keyIcon) {
        keySeal = scene.add.image(p.x, p.y - 26, keyIcon).setDisplaySize(54, 54).setDepth(p.y + 6);
        scene.tweens.add({ targets: keySeal, y: p.y - 34, duration: 860, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      scene.interactables.push({ kind: 'key_door', id: p.id, dungeonKey: p.dungeonKey, x: p.x, y: p.y, alive: true, sprite: d, blocker, keySeal });
      break;
    }
    case 'training_sign': {
      const key = scene.textures?.exists('sf_sign_wood') ? 'sf_sign_wood' : 'training_sign';
      const sign = scene.add.image(p.x, p.y + 18, key).setOrigin(0.5, 0.92).setDisplaySize(120, 136);
      sign.setDepth(p.y);
      scene.solids.add(sign);
      sign.body.setSize(68, 40).setOffset(26, 88);
      attachDioramaShadow(scene, p.x, p.y + 22, 118, 52, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      attachPlantedGrounding(scene, p.x, p.y + 20, 44, { depth: p.y + 0.4, def: scene.def, size: 36 });
      attachToySway(scene, sign, { amp: 0.020, dur: 2400 });
      scene.interactables.push({ kind: 'signpost', x: p.x, y: p.y, sprite: sign, alive: true });
      break;
    }
    case 'training_dummy': {
      const key = scene.textures?.exists('sf_training_dummy') ? 'sf_training_dummy' : 'training_dummy';
      const d = scene.add.image(p.x, p.y + 20, key).setOrigin(0.5, 0.92).setDisplaySize(142, 170);
      d.setDepth(p.y);
      scene.solids.add(d);
      d.body.setSize(76, 46).setOffset(33, 116);
      attachDioramaShadow(scene, p.x, p.y + 24, 136, 60, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      scene.trainingDummy = {
        sprite: d,
        x: p.x,
        y: p.y,
        baseScaleX: d.scaleX,
        baseScaleY: d.scaleY,
        wobbleTween: null,
        hits: 0,
      };
      break;
    }
    case 'cottage': {
      const tex = p.variant === 'blue' ? 'sf_house_blue' : p.variant === 'orange' ? 'sf_house_orange' : 'sf_cottage';
      if (!scene.textures?.exists(tex)) break;
      const w = 360, h = 330;
      const c = scene.add.image(p.x, p.y + 36, tex).setOrigin(0.5, 0.92).setDisplaySize(w, h);
      c.setDepth(p.y + 20);
      scene.solids.add(c);
      c.body.setSize(244, 128).setOffset((w - 244) / 2, h - 144);
      attachDioramaShadow(scene, p.x, p.y + 26, 340, 108, { depth: p.y - 1.5, indoor: false });
      attachPlantedGrounding(scene, p.x, p.y + 26, 152, { depth: p.y + 20.5, def: scene.def, size: 54 });
      scene.nliOccluders?.push({ image: c, footY: p.y + 20, faded: false });
      const chimneyX = p.x + (p.variant === 'blue' ? -92 : p.variant === 'orange' ? -38 : 88);
      attachHearthOrSmokeAnim(scene, chimneyX, p.y - 252, {
        animKey: 'sf_chimney_smoke_puff',
        w: 76,
        h: 92,
        depth: p.y + 21,
        alpha: 0.76,
      });
      attachChimneySmoke(scene, chimneyX, p.y - 264, p.y + 22);
      if (p.enterTo) {
        const doorX = p.x + (p.doorOffsetX ?? (p.variant === 'blue' ? -56 : p.variant === 'orange' ? 56 : 0));
        const doorY = p.y + 48;
        if (scene.textures?.exists('sf_interior_doormat')) {
          scene.add.image(doorX, doorY, 'sf_interior_doormat')
            .setOrigin(0.5, 0.5).setDisplaySize(82, 50).setDepth(p.y - 0.8);
        }
        scene.pointLightRig?.addLight({ x: doorX, y: p.y + 18, preset: 'lantern', radius: 148, intensity: 0.14 });
        scene.interactables.push({
          kind: 'cottage_door',
          x: doorX,
          y: doorY,
          to: p.enterTo,
          returnX: doorX,
          returnY: p.y + 108,
          labelZh: p.doorLabelZh || '村民小屋',
          labelEn: p.doorLabelEn || 'Village Cottage',
          alive: true,
        });
      }
      break;
    }
    case 'market_stall': {
      if (!scene.textures?.exists('sf_market_stall')) break;
      const w = 276, h = 258;
      const m = scene.add.image(p.x, p.y + 28, 'sf_market_stall').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      m.setDepth(p.y + 12);
      scene.solids.add(m);
      m.body.setSize(192, 92).setOffset((w - 192) / 2, h - 108);
      attachDioramaShadow(scene, p.x, p.y + 22, 250, 84, { depth: p.y - 1.5, indoor: false });
      attachPlantedGrounding(scene, p.x, p.y + 22, 118, { depth: p.y + 12.5, def: scene.def, size: 46 });
      scene.nliOccluders?.push({ image: m, footY: p.y + 12, faded: false });
      break;
    }
    case 'well': {
      if (!scene.textures?.exists('sf_well')) break;
      const w = 164, h = 184;
      const well = scene.add.image(p.x, p.y + 20, 'sf_well').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      well.setDepth(p.y + 6);
      scene.solids.add(well);
      well.body.setSize(108, 60).setOffset((w - 108) / 2, h - 74);
      attachDioramaShadow(scene, p.x, p.y + 18, 156, 62, { depth: p.y - 1.5, indoor: false });
      attachPlantedGrounding(scene, p.x, p.y + 18, 64, { depth: p.y + 6.5, def: scene.def, size: 40 });
      break;
    }
    case 'bench': {
      if (!scene.textures?.exists('sf_bench')) break;
      const w = 160, h = 132;
      const b = scene.add.image(p.x, p.y + 16, 'sf_bench').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      b.setDepth(p.y + 2);
      scene.solids.add(b);
      b.body.setSize(118, 46).setOffset((w - 118) / 2, h - 60);
      attachDioramaShadow(scene, p.x, p.y + 16, 152, 54, { depth: p.y - 1.5, indoor: false });
      break;
    }
    case 'fence': {
      if (!scene.textures?.exists('sf_fence')) break;
      const w = 186, h = 76;
      const f = scene.add.image(p.x, p.y + 10, 'sf_fence').setOrigin(0.5, 0.88).setDisplaySize(w, h);
      f.setDepth(p.y);
      scene.solids.add(f);
      f.body.setSize(160, 34).setOffset((w - 160) / 2, h - 42);
      attachDioramaShadow(scene, p.x, p.y + 12, 174, 38, { depth: p.y - 1.5, indoor: false });
      break;
    }
    case 'flowers_crates': {
      if (!scene.textures?.exists('sf_flowers_crates')) break;
      const w = 152, h = 132;
      const fc = scene.add.image(p.x, p.y + 16, 'sf_flowers_crates').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      fc.setDepth(p.y + 2);
      scene.solids.add(fc);
      fc.body.setSize(108, 52).setOffset((w - 108) / 2, h - 66);
      attachDioramaShadow(scene, p.x, p.y + 16, 146, 56, { depth: p.y - 1.5, indoor: false });
      break;
    }
    case 'rock_cluster': {
      if (!scene.textures?.exists('sf_stone_cluster')) break;
      const w = 148, h = 126;
      const r = scene.add.image(p.x, p.y + 16, 'sf_stone_cluster').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      r.setDepth(p.y);
      scene.solids.add(r);
      r.body.setSize(106, 54).setOffset((w - 106) / 2, h - 66);
      attachDioramaShadow(scene, p.x, p.y + 16, 142, 58, { depth: p.y - 1.5, indoor: false });
      break;
    }
    case 'stump': {
      if (!scene.textures?.exists('sf_stump')) break;
      const w = 128, h = 144;
      const st = scene.add.image(p.x, p.y + 16, 'sf_stump').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      st.setDepth(p.y);
      scene.solids.add(st);
      st.body.setSize(88, 50).setOffset((w - 88) / 2, h - 64);
      attachDioramaShadow(scene, p.x, p.y + 16, 122, 54, { depth: p.y - 1.5, indoor: false });
      break;
    }
    case 'ruins': {
      const useArch = Math.abs(Math.round(p.x / 128) + Math.round(p.y / 128)) % 2 === 1
        && scene.textures?.exists('sf_ruins_arch');
      const tex = useArch ? 'sf_ruins_arch' : 'sf_ruins';
      if (!scene.textures?.exists(tex)) break;
      const w = 216, h = 178;
      const ru = scene.add.image(p.x, p.y + 20, tex).setOrigin(0.5, 0.90).setDisplaySize(w, h);
      ru.setDepth(p.y + 4);
      scene.solids.add(ru);
      ru.body.setSize(166, 70).setOffset((w - 166) / 2, h - 84);
      attachDioramaShadow(scene, p.x, p.y + 20, 206, 72, { depth: p.y - 1.5, indoor: false });
      attachPlantedGrounding(scene, p.x, p.y + 18, 92, { depth: p.y + 4.5, def: scene.def, size: 46 });
      break;
    }
    case 'cliff_plateau': {
      if (!scene.textures?.exists('sf_autotile_cliff')) break;
      const w = p.w || 310;
      const h = p.h || 256;
      const cl = scene.add.image(p.x, p.y + 26, 'sf_autotile_cliff').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      cl.setDepth(p.y + 10);
      scene.solids.add(cl);
      cl.body.setSize(Math.round(w * 0.84), Math.round(h * 0.68)).setOffset(Math.round(w * 0.08), Math.round(h * 0.24));
      attachDioramaShadow(scene, p.x, p.y + 26, Math.round(w * 0.98), 86, { depth: p.y - 2, indoor: false });
      attachPlantedGrounding(scene, p.x, p.y + 24, Math.round(w * 0.44), { depth: p.y + 10.6, def: scene.def, size: 52 });
      if (p.stairs && scene.textures?.exists('sf_cliff_stairs')) {
        scene.add.image(p.x, p.y + 22, 'sf_cliff_stairs')
          .setOrigin(0.5, 0.90)
          .setDisplaySize(128, 122)
          .setDepth(p.y + 10.4);
      }
      break;
    }
    case 'wood_bridge': {
      if (!scene.textures?.exists('sf_wood_bridge')) break;
      const w = p.w || 224;
      const h = p.h || 116;
      const br = scene.add.image(p.x, p.y, 'sf_wood_bridge').setOrigin(0.5, 0.5).setDisplaySize(w, h);
      br.setDepth(-4.2);
      scene.add.image(p.x + 4, p.y + 24, 'ts_shadow')
        .setDisplaySize(w * 0.94, 48).setTint(0x0b2c3d).setAlpha(0.32).setDepth(-4.6);
      break;
    }
    case 'forest_hollow_log': {
      if (!scene.textures?.exists('sf_forest_hollow_log')) break;
      const w = 212, h = 178;
      const log = scene.add.image(p.x, p.y + 20, 'sf_forest_hollow_log').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      log.setDepth(p.y);
      scene.solids.add(log);
      log.body.setSize(156, 62).setOffset((w - 156) / 2, h - 76);
      attachDioramaShadow(scene, p.x, p.y + 20, 198, 68, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      attachPlantedGrounding(scene, p.x, p.y + 20, 88, { depth: p.y + 0.5, def: scene.def, size: 46 });
      break;
    }
    case 'forest_shrine': {
      if (!scene.textures?.exists('sf_forest_shrine')) break;
      const w = 166, h = 216;
      const sh = scene.add.image(p.x, p.y + 24, 'sf_forest_shrine').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      sh.setDepth(p.y + 4);
      scene.solids.add(sh);
      sh.body.setSize(102, 56).setOffset((w - 102) / 2, h - 70);
      attachDioramaShadow(scene, p.x, p.y + 22, 152, 60, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      attachPlantedGrounding(scene, p.x, p.y + 22, 64, { depth: p.y + 4.4, def: scene.def, size: 44 });
      scene.nliOccluders?.push({ image: sh, footY: p.y + 20, faded: false });
      scene.dioramaLighting?.registerLantern(p.x, p.y - 44, 0xffd27a);
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 48, preset: 'shrine' });
      const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
      const aura = scene.add.image(p.x, p.y - 54, glowKey)
        .setDisplaySize(190, 190).setAlpha(0.24).setTint(0xffcf6e).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y + 4.8);
      scene.tweens.add({ targets: aura, alpha: 0.36, scaleX: aura.scaleX * 1.12, scaleY: aura.scaleY * 1.12, duration: 960, yoyo: true, repeat: -1, ease: 'sine.inout' });
      break;
    }
    case 'mountain_cave_arch': {
      if (!scene.textures?.exists('sf_mountain_cave_arch')) break;
      const w = 248, h = 192;
      const arch = scene.add.image(p.x, p.y + 22, 'sf_mountain_cave_arch').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      arch.setDepth(p.y + 6);
      scene.solids.add(arch);
      arch.body.setSize(188, 72).setOffset((w - 188) / 2, h - 84);
      attachDioramaShadow(scene, p.x, p.y + 22, 232, 74, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      attachPlantedGrounding(scene, p.x, p.y + 22, 98, { depth: p.y + 6.4, def: scene.def, size: 46 });
      scene.nliOccluders?.push({ image: arch, footY: p.y + 20, faded: false });
      scene.pointLightRig?.addLight({ x: p.x - 42, y: p.y - 54, preset: 'lantern' });
      const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
      const glow = scene.add.image(p.x - 42, p.y - 58, glowKey)
        .setDisplaySize(170, 170).setAlpha(0.22).setTint(0xffc96b).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y + 6.8);
      scene.tweens.add({ targets: glow, alpha: 0.34, duration: 880, yoyo: true, repeat: -1, ease: 'sine.inout' });
      break;
    }
    case 'mountain_minecart': {
      if (!scene.textures?.exists('sf_mountain_minecart')) break;
      // Pass 29 (M49): Lay connected 3-segment iron-and-oak railway siding beneath Alpine minecarts
      if (scene.textures?.exists('sf_minecart_track_curve')) {
        scene.add.image(p.x - 118, p.y + 16, 'sf_minecart_track_curve')
          .setOrigin(0.5, 0.5).setDisplaySize(134, 134).setDepth(-3.9);
      }
      if (scene.textures?.exists('sf_minecart_track_h')) {
        scene.add.image(p.x, p.y + 18, 'sf_minecart_track_h')
          .setOrigin(0.5, 0.5).setDisplaySize(134, 86).setDepth(-3.9);
        scene.add.image(p.x + 118, p.y + 18, 'sf_minecart_track_h')
          .setOrigin(0.5, 0.5).setDisplaySize(134, 86).setDepth(-3.9);
      }
      const w = 178, h = 158;
      const cart = scene.add.image(p.x, p.y + 18, 'sf_mountain_minecart').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      cart.setDepth(p.y);
      scene.solids.add(cart);
      cart.body.setSize(124, 58).setOffset((w - 124) / 2, h - 70);
      attachDioramaShadow(scene, p.x, p.y + 18, 166, 62, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 36, preset: 'crystal_blue' });
      const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
      const aura = scene.add.image(p.x, p.y - 42, glowKey)
        .setDisplaySize(175, 160).setAlpha(0.22).setTint(0x7ae8ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y + 0.6);
      scene.tweens.add({ targets: aura, alpha: 0.34, duration: 1120, yoyo: true, repeat: -1, ease: 'sine.inout' });
      break;
    }
    case 'minecart_track': {
      const tex = p.curve ? 'sf_minecart_track_curve' : 'sf_minecart_track_h';
      if (!scene.textures?.exists(tex)) break;
      const tr = scene.add.image(p.x, p.y, tex)
        .setOrigin(0.5, 0.5)
        .setDisplaySize(p.w || 134, p.h || (p.curve ? 134 : 86))
        .setDepth(-3.9);
      if (p.angle) tr.setAngle(p.angle);
      break;
    }
    case 'beach_driftwood': {
      if (!scene.textures?.exists('sf_beach_driftwood')) break;
      const w = 172, h = 134;
      const dw = scene.add.image(p.x, p.y + 16, 'sf_beach_driftwood').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      dw.setDepth(p.y);
      scene.solids.add(dw);
      dw.body.setSize(124, 52).setOffset((w - 124) / 2, h - 62);
      attachDioramaShadow(scene, p.x, p.y + 16, 160, 56, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      break;
    }
    case 'interior_hearth': {
      if (!scene.textures?.exists('sf_interior_hearth')) break;
      const w = 212, h = 226;
      const hrt = scene.add.image(p.x, p.y + 32, 'sf_interior_hearth').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      hrt.setDepth(p.y + 4);
      scene.solids.add(hrt);
      hrt.body.setSize(160, 74).setOffset((w - 160) / 2, h - 86);
      attachDioramaShadow(scene, p.x, p.y + 30, 206, 68, { depth: p.y - 1.2, indoor: true });
      scene.torches.push({ x: p.x, y: p.y, flameX: p.x, flameY: p.y - 38 });
      scene.dioramaLighting?.registerLantern(p.x, p.y + 18, 0xffb866);
      attachFloorLightPool(scene, p.x, p.y + 62, { tint: 0xffba66, size: 360, alpha: 0.30 });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 24, preset: 'torch', radius: 268, intensity: 0.24 });
      attachHearthOrSmokeAnim(scene, p.x, p.y + 16, {
        animKey: 'sf_hearth_flame_flicker',
        w: 82,
        h: 90,
        depth: p.y + 4.5,
      });
      break;
    }
    case 'interior_bookshelf': {
      if (!scene.textures?.exists('sf_interior_bookshelf')) break;
      const w = 148, h = 212;
      const bk = scene.add.image(p.x, p.y + 26, 'sf_interior_bookshelf').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      bk.setDepth(p.y + 2);
      scene.solids.add(bk);
      bk.body.setSize(124, 58).setOffset((w - 124) / 2, h - 70);
      attachDioramaShadow(scene, p.x, p.y + 26, 146, 52, { depth: p.y - 1.2, indoor: true });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 24, sprite: bk, alive: true });
      }
      break;
    }
    case 'interior_counter': {
      if (!scene.textures?.exists('sf_interior_counter')) break;
      const w = 232, h = 132;
      const cnt = scene.add.image(p.x, p.y + 18, 'sf_interior_counter').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      cnt.setDepth(p.y + 2);
      scene.solids.add(cnt);
      cnt.body.setSize(206, 62).setOffset((w - 206) / 2, h - 72);
      attachDioramaShadow(scene, p.x, p.y + 18, 224, 58, { depth: p.y - 1.2, indoor: true });
      scene.pointLightRig?.addLight({ x: p.x - 56, y: p.y - 24, preset: 'crystal_blue', radius: 136, intensity: 0.11 });
      if (scene.textures?.exists('sf_item_potion')) {
        scene.add.image(p.x + 68, p.y - 42, 'sf_item_potion')
          .setOrigin(0.5, 0.9)
          .setDisplaySize(46, 56)
          .setDepth(p.y + 4);
      }
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x + 76, y: p.y + 18, sprite: cnt, alive: true });
      }
      break;
    }
    case 'interior_bed': {
      if (!scene.textures?.exists('sf_interior_bed')) break;
      const w = 142, h = 212;
      const bed = scene.add.image(p.x, p.y + 24, 'sf_interior_bed').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      bed.setDepth(p.y + 2);
      scene.solids.add(bed);
      bed.body.setSize(118, 136).setOffset((w - 118) / 2, h - 150);
      attachDioramaShadow(scene, p.x, p.y + 26, 148, 72, { depth: p.y - 1.2, indoor: true });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 18, sprite: bed, alive: true });
      }
      break;
    }
    case 'interior_table_set': {
      if (!scene.textures?.exists('sf_interior_table_set')) break;
      const w = 184, h = 134;
      const tbl = scene.add.image(p.x, p.y + 16, 'sf_interior_table_set').setOrigin(0.5, 0.88).setDisplaySize(w, h);
      tbl.setDepth(p.y + 2);
      scene.solids.add(tbl);
      tbl.body.setSize(146, 66).setOffset((w - 146) / 2, h - 78);
      attachDioramaShadow(scene, p.x, p.y + 16, 178, 60, { depth: p.y - 1.2, indoor: true });
      break;
    }
    case 'interior_doormat': {
      if (scene.textures?.exists('sf_interior_doormat')) {
        scene.add.image(p.x, p.y, 'sf_interior_doormat')
          .setOrigin(0.5, 0.5).setDisplaySize(148, 92).setDepth(-7.4);
      }
      if (p.to) {
        scene.interactables.push({
          kind: 'cottage_exit',
          x: p.x,
          y: p.y,
          to: p.to,
          spawnX: p.spawnX,
          spawnY: p.spawnY,
          alive: true,
        });
      }
      break;
    }
    case 'forge_furnace': {
      if (!scene.textures?.exists('sf_forge_furnace')) break;
      const w = 236, h = 210;
      const fn = scene.add.image(p.x, p.y + 30, 'sf_forge_furnace').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      fn.setDepth(p.y + 4);
      scene.solids.add(fn);
      fn.body.setSize(184, 78).setOffset((w - 184) / 2, h - 92);
      attachDioramaShadow(scene, p.x, p.y + 28, 224, 72, { depth: p.y - 1.2, indoor: true });
      scene.torches.push({ x: p.x, y: p.y, flameX: p.x, flameY: p.y - 26 });
      scene.dioramaLighting?.registerLantern(p.x, p.y + 18, 0xff9a42);
      attachFloorLightPool(scene, p.x, p.y + 66, { tint: 0xff9e44, size: 390, alpha: 0.34 });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 18, preset: 'torch', color: 0xff9438, radius: 290, intensity: 0.27 });
      attachHearthOrSmokeAnim(scene, p.x, p.y + 8, {
        animKey: 'sf_hearth_flame_flicker',
        w: 92,
        h: 98,
        depth: p.y + 4.5,
      });
      break;
    }
    case 'forge_anvil': {
      if (!scene.textures?.exists('sf_forge_anvil')) break;
      const w = 136, h = 156;
      const av = scene.add.image(p.x, p.y + 20, 'sf_forge_anvil').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      av.setDepth(p.y + 2);
      scene.solids.add(av);
      av.body.setSize(102, 58).setOffset((w - 102) / 2, h - 70);
      attachDioramaShadow(scene, p.x, p.y + 20, 132, 56, { depth: p.y - 1.2, indoor: true });
      scene.pointLightRig?.addLight({ x: p.x + 14, y: p.y - 46, preset: 'torch', color: 0xff8c36, radius: 138, intensity: 0.14 });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 18, sprite: av, alive: true });
      }
      break;
    }
    case 'weapon_rack': {
      if (!scene.textures?.exists('sf_weapon_rack')) break;
      const w = 154, h = 160;
      const wr = scene.add.image(p.x, p.y + 22, 'sf_weapon_rack').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      wr.setDepth(p.y + 2);
      scene.solids.add(wr);
      wr.body.setSize(124, 58).setOffset((w - 124) / 2, h - 70);
      attachDioramaShadow(scene, p.x, p.y + 22, 148, 56, { depth: p.y - 1.2, indoor: true });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 18, sprite: wr, alive: true });
      }
      break;
    }
    case 'inn_stove': {
      if (!scene.textures?.exists('sf_inn_stove')) break;
      const w = 148, h = 172;
      const st = scene.add.image(p.x, p.y + 24, 'sf_inn_stove').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      st.setDepth(p.y + 3);
      scene.solids.add(st);
      st.body.setSize(118, 64).setOffset((w - 118) / 2, h - 76);
      attachDioramaShadow(scene, p.x, p.y + 24, 144, 58, { depth: p.y - 1.2, indoor: true });
      scene.torches.push({ x: p.x, y: p.y, flameX: p.x + 12, flameY: p.y - 38 });
      scene.dioramaLighting?.registerLantern(p.x, p.y + 14, 0xffb25c);
      attachFloorLightPool(scene, p.x, p.y + 52, { tint: 0xffb25c, size: 240, alpha: 0.22 });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 10, preset: 'torch', radius: 210, intensity: 0.18 });
      attachHearthOrSmokeAnim(scene, p.x + 8, p.y - 4, {
        animKey: 'sf_hearth_flame_flicker',
        w: 62,
        h: 68,
        depth: p.y + 3.5,
      });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 20, sprite: st, alive: true });
      }
      break;
    }
    case 'inn_bar': {
      if (!scene.textures?.exists('sf_inn_bar')) break;
      const w = 248, h = 142;
      const bar = scene.add.image(p.x, p.y + 18, 'sf_inn_bar').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      bar.setDepth(p.y + 2);
      scene.solids.add(bar);
      bar.body.setSize(216, 64).setOffset((w - 216) / 2, h - 74);
      attachDioramaShadow(scene, p.x, p.y + 18, 240, 62, { depth: p.y - 1.2, indoor: true });
      scene.pointLightRig?.addLight({ x: p.x + 56, y: p.y - 24, preset: 'lantern', radius: 164, intensity: 0.14 });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x + 28, y: p.y + 22, sprite: bar, alive: true });
      }
      break;
    }
    case 'inn_banquet_table': {
      if (!scene.textures?.exists('sf_inn_banquet_table')) break;
      const w = 256, h = 166;
      const tbl = scene.add.image(p.x, p.y + 20, 'sf_inn_banquet_table').setOrigin(0.5, 0.88).setDisplaySize(w, h);
      tbl.setDepth(p.y + 2);
      scene.solids.add(tbl);
      tbl.body.setSize(218, 84).setOffset((w - 218) / 2, h - 98);
      attachDioramaShadow(scene, p.x, p.y + 20, 248, 72, { depth: p.y - 1.2, indoor: true });
      scene.dioramaLighting?.registerLantern(p.x, p.y - 14, 0xffd27a);
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 34, preset: 'lantern', radius: 180, intensity: 0.16 });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 24, sprite: tbl, alive: true });
      }
      break;
    }
    case 'inn_cask_rack': {
      if (!scene.textures?.exists('sf_inn_cask_rack')) break;
      const w = 168, h = 176;
      const cr = scene.add.image(p.x, p.y + 22, 'sf_inn_cask_rack').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      cr.setDepth(p.y + 2);
      scene.solids.add(cr);
      cr.body.setSize(134, 66).setOffset((w - 134) / 2, h - 76);
      attachDioramaShadow(scene, p.x, p.y + 22, 160, 62, { depth: p.y - 1.2, indoor: true });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 24, sprite: cr, alive: true });
      }
      break;
    }
    case 'inn_chandelier': {
      if (!scene.textures?.exists('sf_inn_chandelier')) break;
      const ch = scene.add.image(p.x, p.y - 96, 'sf_inn_chandelier')
        .setOrigin(0.5, 0.5).setDisplaySize(196, 174)
        .setAlpha(0.92).setDepth((scene.def?.h || 11) * 128 + 3);
      attachToySway(scene, ch, { amp: 0.014, dur: 2900 });
      attachFloorLightPool(scene, p.x, p.y + 18, { tint: 0xffcf78, size: 420, alpha: 0.28 });
      scene.dioramaLighting?.registerLantern(p.x, p.y, 0xffd27a);
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 76, preset: 'lantern', radius: 310, intensity: 0.24 });
      break;
    }
    case 'potted_plant': {
      if (!scene.textures?.exists('sf_potted_plant')) break;
      const w = 104, h = 120;
      const pl = scene.add.image(p.x, p.y + 16, 'sf_potted_plant').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      pl.setDepth(p.y + 2);
      scene.solids.add(pl);
      pl.body.setSize(74, 44).setOffset((w - 74) / 2, h - 54);
      attachDioramaShadow(scene, p.x, p.y + 16, 98, 44, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      attachToySway(scene, pl, { amp: 0.018, dur: 2600 });
      break;
    }
    case 'sanctum_altar': {
      if (!scene.textures?.exists('sf_sanctum_altar')) break;
      const w = 248, h = 182;
      const alt = scene.add.image(p.x, p.y + 22, 'sf_sanctum_altar').setOrigin(0.5, 0.90).setDisplaySize(w, h);
      alt.setDepth(p.y + 3);
      if (p.solid !== false) {
        scene.solids.add(alt);
        alt.body.setSize(196, 70).setOffset((w - 196) / 2, h - 82);
      }
      attachDioramaShadow(scene, p.x, p.y + 22, 240, 68, { depth: p.y - 1.2, indoor: true });
      attachFloorLightPool(scene, p.x, p.y + 42, { tint: 0xffe49c, size: 390, alpha: 0.30 });
      scene.dioramaLighting?.registerLantern(p.x, p.y, 0xffe092);
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 26, preset: 'shrine', color: 0xffe49c, radius: 295, intensity: 0.24 });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 26, sprite: alt, alive: true });
      }
      break;
    }
    case 'sanctum_window': {
      if (!scene.textures?.exists('sf_sanctum_window')) break;
      const win = scene.add.image(p.x, p.y, 'sf_sanctum_window')
        .setOrigin(0.5, 0.5).setDisplaySize(148, 188).setDepth(-6.2);
      attachFloorLightPool(scene, p.x + 28, p.y + 188, { tint: 0xfff0be, size: 340, alpha: 0.26 });
      scene.dioramaLighting?.registerLantern(p.x + 22, p.y + 150, 0xffe8a8);
      scene.pointLightRig?.addLight({ x: p.x + 12, y: p.y + 116, preset: 'shrine', color: 0xffe5a3, radius: 280, intensity: 0.20 });
      // Pass 21 (M41): Phaser 4.3 SDF/Linear-Gradient cathedral stained-glass sunbeam shaft
      let drewGradientBeam = false;
      if (typeof scene.add?.graphics === 'function') {
        const g = scene.add.graphics();
        if (g && typeof g.fillLinearGradient === 'function' && typeof g.fillPoints === 'function') {
          g.setDepth(p.y + 158).setBlendMode?.(Phaser.BlendModes.ADD);
          g.fillLinearGradient(p.x, p.y - 44, p.x + 68, p.y + 285, [
            { color: 0xfff6d2, alpha: 0.23 },
            { color: 0xffe39a, alpha: 0.11 },
            { color: 0xffd27a, alpha: 0 },
          ]);
          g.fillPoints([
            { x: p.x - 42, y: p.y - 36 },
            { x: p.x + 42, y: p.y - 36 },
            { x: p.x + 132, y: p.y + 285 },
            { x: p.x - 14, y: p.y + 285 },
          ], true);
          scene.tweens?.add({
            targets: g,
            alpha: { from: 0.78, to: 1.0 },
            duration: 2800,
            yoyo: true,
            repeat: -1,
            ease: 'sine.inout',
          });
          drewGradientBeam = true;
        } else {
          g?.destroy?.();
        }
      }
      if (!drewGradientBeam && (scene.textures?.exists('fx_light_pool') || scene.textures?.exists('fx_sunbeam'))) {
        const beamKey = scene.textures?.exists('fx_sunbeam') ? 'fx_sunbeam' : 'fx_light_pool';
        const beam = scene.add.image(p.x + 34, p.y + 170, beamKey)
          .setOrigin(0.5, 0.15)
          .setDisplaySize(196, 360)
          .setAngle(-16)
          .setTint(0xfff1bf)
          .setAlpha(0.22)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(p.y + 160);
        scene.tweens?.add({
          targets: beam,
          alpha: 0.30,
          duration: 2800,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inout',
        });
      }
      void win;
      break;
    }
    case 'sanctum_statue': {
      if (!scene.textures?.exists('sf_sanctum_statue')) break;
      const w = 148, h = 236;
      const st = scene.add.image(p.x, p.y + 24, 'sf_sanctum_statue').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      st.setDepth(p.y + 4);
      scene.solids.add(st);
      st.body.setSize(102, 58).setOffset((w - 102) / 2, h - 70);
      attachDioramaShadow(scene, p.x, p.y + 24, 146, 58, { depth: p.y - 1.2, indoor: true });
      attachFloorLightPool(scene, p.x, p.y + 28, { tint: 0xffe5a0, size: 280, alpha: 0.24 });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 54, preset: 'shrine', color: 0xffeaad, radius: 225, intensity: 0.20 });
      if (p.inspectId) {
        scene.interactables.push({ kind: 'inspectable', inspectId: p.inspectId, x: p.x, y: p.y + 24, sprite: st, alive: true });
      }
      break;
    }
    case 'sanctum_pillar': {
      if (!scene.textures?.exists('sf_sanctum_pillar')) break;
      const w = 114, h = 216;
      const pil = scene.add.image(p.x, p.y + 24, 'sf_sanctum_pillar').setOrigin(0.5, 0.92).setDisplaySize(w, h);
      pil.setDepth(p.y + 2);
      scene.solids.add(pil);
      pil.body.setSize(82, 54).setOffset((w - 82) / 2, h - 66);
      attachDioramaShadow(scene, p.x, p.y + 24, 114, 52, { depth: p.y - 1.2, indoor: true });
      break;
    }
    case 'town_npc': {
      const spec = TOWN_NPC_SPECS[p.npcType || 'villager'] || TOWN_NPC_SPECS.villager;
      if (!scene.textures?.exists(spec.sheet)) break;
      const sp = scene.add.sprite(p.x, p.y + 42, spec.sheet)
        .setOrigin(0.5, 136 / 192).setScale(1.86).setDepth(p.y + 1);
      if (scene.anims?.exists(spec.idleAnim)) sp.play(spec.idleAnim);
      attachToySway(scene, sp, { amp: 0.014, dur: 2300 });
      const shadows = attachDioramaShadow(scene, p.x, p.y + 46, 108, 48, { depth: p.y - 0.8, indoor: !!scene.def?.ambient });
      const entry = {
        kind: 'town_npc',
        npcType: p.npcType || 'villager',
        dialogId: p.dialogId || 'village_greeter',
        x: p.x,
        y: p.y,
        sprite: sp,
        shadows,
        idleAnim: spec.idleAnim,
        talkAnim: spec.talkAnim,
        walkPrefix: spec.walkPrefix || null,
        waypoints: Array.isArray(p.waypoints) ? p.waypoints.map(([wx, wy]) => [wx, wy]) : null,
        waypointIdx: 1,
        pauseTimer: p.initialPause ?? 0,
        pauseDuration: p.pauseDuration ?? 1.15,
        speed: p.speed ?? 136,
        politeRadius: p.politeRadius ?? 148,
        facing: p.facing || 'south',
        moving: false,
        alive: true,
      };
      scene.townNpcs.push(entry);
      scene.interactables.push(entry);
      break;
    }
    case 'pressure_plate': {
      const key = scene.textures?.exists('sf_pressure_plate') ? 'sf_pressure_plate' : 'crystal';
      const pl = scene.add.image(p.x, p.y, key)
        .setOrigin(0.5, 0.5).setDisplaySize(108, 92).setDepth(-6.8);
      scene.pressurePlates.push({
        id: p.id || `plate_${scene.pressurePlates.length}`,
        x: p.x,
        y: p.y,
        sprite: pl,
        pressed: false,
      });
      break;
    }
    case 'movable_statue':
    case 'push_crate': {
      const wantStatue = p.type === 'movable_statue' || p.variant === 'statue';
      const hasOwl = wantStatue && scene.textures?.exists('sf_owl_statue');
      const isStatue = wantStatue && (hasOwl || scene.textures?.exists('sf_movable_statue'));
      const tex = hasOwl ? 'sf_owl_statue' : (isStatue ? 'sf_movable_statue' : 'sf_crate_push');
      if (!scene.textures?.exists(tex)) break;
      const sprite = scene.add.image(p.x, p.y + 22, tex)
        .setOrigin(0.5, isStatue ? 0.90 : 0.88)
        .setDisplaySize(isStatue ? 116 : 116, isStatue ? 172 : 122)
        .setDepth(p.y);
      const shadow = scene.textures?.exists('ts_shadow')
        ? scene.add.image(p.x, p.y + 24, 'ts_shadow')
          .setDisplaySize(114, 48).setTint(0x140d1e).setAlpha(0.46).setDepth(p.y - 1)
        : null;
      // Dedicated unscaled static hitbox prevents updateFromGameObject() from overwriting displaySize
      const hitbox = scene.add.rectangle(p.x, p.y, 84, 58).setVisible(false);
      scene.solids.add(hitbox);
      scene.pushCrates.push({
        id: p.id || `crate_${scene.pushCrates.length}`,
        variant: isStatue ? 'statue' : 'crate',
        x: p.x,
        y: p.y,
        minX: p.minX,
        maxX: p.maxX,
        minY: p.minY,
        maxY: p.maxY,
        sprite,
        shadow,
        hitbox,
        locked: false,
        nextDustAt: 0,
      });
      break;
    }
    case 'clay_pot': {
      const tex = scene.textures?.exists('sf_clay_pot') ? 'sf_clay_pot' : 'sf_prop_barrel';
      if (!scene.textures?.exists(tex)) break;
      const pot = scene.add.image(p.x, p.y + 20, tex)
        .setOrigin(0.5, 0.88).setDisplaySize(86, 94).setDepth(p.y);
      scene.solids.add(pot);
      pot.body.setSize(58, 36).setOffset(14, 50);
      const shadows = attachDioramaShadow(scene, p.x, p.y + 20, 82, 36, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      scene.breakables.push({ kind: 'clay_pot', sprite: pot, shadows, x: p.x, y: p.y, broken: false });
      break;
    }
    case 'cracked_floor': {
      if (!scene.textures?.exists('sf_cracked_floor')) break;
      const cf = scene.add.image(p.x, p.y, 'sf_cracked_floor')
        .setOrigin(0.5, 0.5).setDisplaySize(124, 124).setDepth(-6.75);
      if (!scene.crackedFloors) scene.crackedFloors = [];
      scene.crackedFloors.push({
        id: p.id || `cracked_${scene.crackedFloors.length}`,
        x: p.x,
        y: p.y,
        sprite: cf,
        phase: 'intact',
        timerMs: 0,
        _vaultToastCd: 0,
      });
      break;
    }
    case 'timed_switch': {
      if (!scene.textures?.exists('sf_timed_switch')) break;
      const ts = scene.add.image(p.x, p.y, 'sf_timed_switch')
        .setOrigin(0.5, 0.5).setDisplaySize(108, 96).setDepth(-6.72);
      if (!scene.timedSwitches) scene.timedSwitches = [];
      const lightId = `tswitch:${p.id || scene.timedSwitches.length}`;
      scene.pointLightRig?.addLight({ id: lightId, x: p.x, y: p.y - 8, preset: 'crystal_blue', radius: 150, intensity: 0.14 });
      scene.timedSwitches.push({
        id: p.id || `tswitch_${scene.timedSwitches.length}`,
        x: p.x,
        y: p.y,
        sprite: ts,
        activatedAt: 0,
        completed: false,
        nextTickAt: 0,
        lightId,
      });
      break;
    }
    case 'cracked_wall': {
      if (!scene.textures?.exists('sf_wall_cracked')) break;
      const cw = scene.add.image(p.x, p.y, 'sf_wall_cracked')
        .setOrigin(0.5, 0.5).setDisplaySize(124, 104).setAlpha(0.94).setDepth(-6.6);
      const glowKey = scene.textures?.exists('fx_light_pool') ? 'fx_light_pool' : 'particle';
      const glint = scene.add.image(p.x, p.y + 4, glowKey)
        .setDisplaySize(124, 104).setAlpha(0.14).setTint(0xffd27a)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(-6.5);
      scene.tweens.add({
        targets: glint, alpha: 0.26, duration: 1200, yoyo: true, repeat: -1, ease: 'sine.inout',
      });
      scene.interactables.push({
        kind: 'cracked_wall',
        id: p.id || `crack_${scene.interactables.length}`,
        x: p.x,
        y: p.y,
        sprite: cw,
        glint,
        alive: true,
        planting: false,
      });
      break;
    }
    case 'floor_spikes': {
      if (!scene.textures?.exists('sf_floor_spikes')) break;
      const sp = scene.add.image(p.x, p.y, 'sf_floor_spikes')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(108, 108)
        .setDepth(-6.7);
      scene.spikeTraps.push({
        id: p.id || `spikes_${scene.spikeTraps.length}`,
        x: p.x,
        y: p.y,
        phaseOffsetMs: p.phaseOffsetMs || 0,
        sprite: sp,
        baseScaleX: sp.scaleX,
        baseScaleY: sp.scaleY,
        phase: '',
      });
      break;
    }
    case 'brazier': {
      const tex = scene.textures?.exists('sf_brazier_unlit') ? 'sf_brazier_unlit' : 'sf_wall_torch';
      if (!scene.textures?.exists(tex)) break;
      const w = 118, h = 148;
      const br = scene.add.image(p.x, p.y + 18, tex).setOrigin(0.5, 0.90).setDisplaySize(w, h);
      br.setDepth(p.y + 2);
      scene.solids.add(br);
      br.body.setSize(80, 48).setOffset((w - 80) / 2, h - 58);
      attachDioramaShadow(scene, p.x, p.y + 18, 114, 48, { depth: p.y - 1.2, indoor: true });
      scene.braziers?.push({
        id: p.id || `brazier_${scene.braziers.length}`,
        x: p.x,
        y: p.y,
        sprite: br,
        litSprite: null,
        lit: false,
        litAt: 0,
      });
      break;
    }
    case 'arena_portal': {
      const tex = scene.textures?.exists('sf_arena_portal') ? 'sf_arena_portal' : 'portal_blue_gold';
      if (!scene.textures?.exists(tex)) break;
      const w = 216, h = 232;
      const ap = scene.add.image(p.x, p.y, tex).setOrigin(0.5, 0.88).setDisplaySize(w, h);
      ap.setDepth(p.decorative ? p.y - 40 : p.y);
      attachDioramaShadow(scene, p.x, p.y + 4, 196, 62, { depth: p.y - 42, indoor: !!scene.def?.ambient });
      scene.pointLightRig?.addLight({
        id: `arena_portal:${Math.round(p.x)}_${Math.round(p.y)}`,
        x: p.x,
        y: p.y - 78,
        preset: 'portal',
        radius: 310,
        intensity: 0.34,
      });
      if (!p.decorative) {
        scene.interactables.push({
          kind: 'arena_portal',
          x: p.x,
          y: p.y - 36,
          sprite: ap,
          alive: true,
        });
      }
      break;
    }
    case 'lamp_wall': {
      if (!scene.textures?.exists('sf_lamp_wall')) break;
      scene.add.image(p.x, p.y, 'sf_lamp_wall')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(64, 78)
        .setDepth(-6.1);
      scene.pointLightRig?.addLight({
        id: `lamp_wall:${Math.round(p.x)}_${Math.round(p.y)}`,
        x: p.x,
        y: p.y + 12,
        preset: 'lantern',
        radius: 220,
        intensity: 0.24,
      });
      scene.dioramaLighting?.registerLantern?.(p.x, p.y + 16, 0xffd27a);
      break;
    }
    case 'daisy_clump': {
      const useSway = Math.abs(Math.round(p.x / 64) + Math.round(p.y / 64)) % 2 === 0
        && scene.textures?.exists('sf_flowers_sway_3f')
        && scene.anims?.exists('sf_flowers_wind_sway');
      if (useSway) {
        const fl = scene.add.sprite(p.x, p.y, 'sf_flowers_sway_3f')
          .setOrigin(0.5, 0.90)
          .setDisplaySize(86, 86)
          .setDepth(p.y - 8);
        fl.play('sf_flowers_wind_sway');
        staggerSpriteAnim(fl, p.x / 64, p.y / 64);
        break;
      }
      if (!scene.textures?.exists('sf_daisy_clump')) break;
      scene.add.image(p.x, p.y, 'sf_daisy_clump')
        .setOrigin(0.5, 0.90)
        .setDisplaySize(68, 76)
        .setDepth(p.y - 8);
      break;
    }
    case 'astral_tower': {
      const tex = scene.textures?.exists('sf_astral_tower') ? 'sf_astral_tower' : 'ruins';
      if (!scene.textures?.exists(tex)) break;
      const w = 196, h = 340;
      const tw = scene.add.image(p.x, p.y + 8, tex).setOrigin(0.5, 0.92).setDisplaySize(w, h);
      tw.setDepth(p.y + 6);
      scene.solids.add(tw);
      tw.body.setSize(112, 54).setOffset((w - 112) / 2, h - 62);
      attachDioramaShadow(scene, p.x, p.y + 8, 184, 62, { depth: p.y - 1.5, indoor: !!scene.def?.ambient });
      scene.nliOccluders?.push({ image: tw, footY: tw.y, faded: false });
      scene.pointLightRig?.addLight({
        id: `astral_tower:${Math.round(p.x)}_${Math.round(p.y)}`,
        x: p.x,
        y: p.y - 128,
        preset: 'lantern',
        radius: 220,
        intensity: 0.24,
      });
      break;
    }
    case 'stone_pillars': {
      const tex = scene.textures?.exists('sf_stone_pillars') ? 'sf_stone_pillars' : 'ruins';
      if (!scene.textures?.exists(tex)) break;
      const w = 204, h = 228;
      const sp = scene.add.image(p.x, p.y + 8, tex).setOrigin(0.5, 0.90).setDisplaySize(w, h);
      sp.setDepth(p.y + 4);
      scene.solids.add(sp);
      sp.body.setSize(134, 48).setOffset((w - 134) / 2, h - 56);
      attachDioramaShadow(scene, p.x, p.y + 8, 192, 58, { depth: p.y - 1.5, indoor: !!scene.def?.ambient });
      scene.nliOccluders?.push({ image: sp, footY: sp.y, faded: false });
      break;
    }
    case 'pennant': {
      if (!scene.textures?.exists('sf_pennant')) break;
      const w = 96, h = 152;
      const pn = scene.add.image(p.x, p.y + 8, 'sf_pennant')
        .setOrigin(0.5, 0.92)
        .setDisplaySize(w, h)
        .setDepth(p.y + 4);
      if (p.flipX) pn.setFlipX(true);
      attachDioramaShadow(scene, p.x, p.y + 10, 88, 36, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      attachToySway(scene, pn, { amp: 0.022, dur: 1950 });
      break;
    }
    case 'supply_crates': {
      if (!scene.textures?.exists('sf_supply_crates')) break;
      const w = 148, h = 124;
      const sc = scene.add.image(p.x, p.y + 10, 'sf_supply_crates')
        .setOrigin(0.5, 0.90)
        .setDisplaySize(w, h)
        .setDepth(p.y + 2);
      scene.solids.add(sc);
      sc.body.setSize(112, 52).setOffset((w - 112) / 2, h - 60);
      attachDioramaShadow(scene, p.x, p.y + 12, 142, 52, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      break;
    }
    case 'gauntlet_chest': {
      const tex = scene.textures?.exists('sf_chest_red') ? 'sf_chest_red' : 'sf_chest_closed';
      if (!scene.textures?.exists(tex)) break;
      const w = 136, h = 122;
      const gc = scene.add.image(p.x, p.y + 6, tex)
        .setOrigin(0.5, 0.88)
        .setDisplaySize(w, h)
        .setDepth(p.y + 4);
      attachDioramaShadow(scene, p.x, p.y + 10, 128, 48, { depth: p.y - 1.2, indoor: !!scene.def?.ambient });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 28, preset: 'shrine', color: 0xffd86b, radius: 220, intensity: 0.24 });
      void gc;
      break;
    }
    case 'cliff_ledge_south': {
      // Skip legacy standalone floating cliff_ledge_south props on outdoor maps that use unified 2.5D elevationTiers
      if (scene.def?.elevation?.maxTier > 0) break;
      if (!scene.textures?.exists('sf_cliff_ledge_south')) break;
      const w = p.w || 256;
      const h = p.h || 116;
      const ledge = scene.add.image(p.x, p.y, 'sf_cliff_ledge_south')
        .setOrigin(0.5, 0.52)
        .setDisplaySize(w, h)
        .setDepth(-3.6);
      attachDioramaShadow(scene, p.x, p.y + 28, Math.round(w * 0.94), 48, { depth: -4.0, indoor: false });
      const hitbox = scene.add.rectangle(p.x, p.y + 8, Math.round(w * 0.86), 54).setVisible(false);
      scene.solids.add(hitbox);
      if (!scene.cliffLedges) scene.cliffLedges = [];
      scene.cliffLedges.push({
        id: p.id || `ledge_${scene.cliffLedges.length}`,
        x: p.x,
        y: p.y,
        w,
        sprite: ledge,
        hitbox,
      });
      break;
    }
    case 'cliff_face_segment': {
      const tex = p.corner ? 'sf_cliff_corner_sw' : 'sf_cliff_face';
      if (!scene.textures?.exists(tex)) break;
      const w = p.w || 256;
      const h = p.h || 168;
      const cf = scene.add.image(p.x, p.y + 16, tex)
        .setOrigin(0.5, 0.90)
        .setDisplaySize(w, h)
        .setDepth(p.y + 6);
      if (p.flipX) cf.setFlipX(true);
      scene.solids.add(cf);
      cf.body.setSize(Math.round(w * 0.86), Math.round(h * 0.62)).setOffset(Math.round(w * 0.07), Math.round(h * 0.30));
      attachDioramaShadow(scene, p.x, p.y + 18, Math.round(w * 0.95), 62, { depth: p.y - 1.5, indoor: false });
      break;
    }
    case 'cliff_waterfall_mouth': {
      if (!scene.textures?.exists('sf_cliff_waterfall')) break;
      const w = p.w || 268;
      const h = p.h || 198;
      const wf = scene.add.image(p.x, p.y + 12, 'sf_cliff_waterfall')
        .setOrigin(0.5, 0.76)
        .setDisplaySize(w, h)
        .setDepth(p.y - 4);
      attachDioramaShadow(scene, p.x, p.y + 18, Math.round(w * 0.92), 54, { depth: p.y - 6, indoor: false });
      if (scene.textures?.exists('sf_water_ripple')) {
        const mist = scene.add.image(p.x, p.y + 32, 'sf_water_ripple')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(132, 54)
          .setAlpha(0.45)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(p.y - 3);
        scene.tweens?.add({
          targets: mist,
          alpha: 0.78,
          scaleX: mist.scaleX * 1.16,
          scaleY: mist.scaleY * 1.12,
          duration: 860,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inout',
        });
      }
      scene.pointLightRig?.addLight({ x: p.x, y: p.y + 8, preset: 'crystal_blue', radius: 190, intensity: 0.14 });
      void wf;
      break;
    }
    case 'rope_bridge': {
      const tex = p.vertical ? 'sf_bridge_rope_v' : 'sf_bridge_rope_h';
      if (!scene.textures?.exists(tex)) break;
      const w = p.w || (p.vertical ? 166 : 320);
      const h = p.h || (p.vertical ? 320 : 152);
      const rb = scene.add.image(p.x, p.y, tex)
        .setOrigin(0.5, 0.5)
        .setDisplaySize(w, h)
        .setDepth(-3.8);
      if (scene.textures?.exists('ts_shadow')) {
        scene.add.image(p.x + 4, p.y + 22, 'ts_shadow')
          .setDisplaySize(Math.round(w * 0.92), Math.round(h * 0.42))
          .setTint(0x0b1626)
          .setAlpha(0.36)
          .setDepth(-4.2);
      }
      void rb;
      break;
    }
    case 'heart_piece': {
      if (G.heartPieces?.has?.(p.id)) break;
      const key = scene.textures?.exists('sf_item_heart_piece') ? 'sf_item_heart_piece' : 'sf_hud_heart_full';
      const sh = attachDioramaShadow(scene, p.x, p.y + 30, 84, 34, { depth: p.y - 1, indoor: !!scene.def?.ambient });
      const glow = scene.textures?.exists('fx_light_pool')
        ? scene.add.image(p.x, p.y + 18, 'fx_light_pool')
          .setDisplaySize(172, 172).setAlpha(0.30).setTint(0xff6b8b)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y - 0.6)
        : null;
      const sp = scene.add.image(p.x, p.y - 12, key)
        .setOrigin(0.5, 0.5)
        .setDisplaySize(86, 80)
        .setDepth(p.y + 4);
      const bobTween = scene.tweens?.add({
        targets: sp,
        y: p.y - 26,
        duration: 860,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      scene.pointLightRig?.addLight({
        id: `hp:${p.id}`,
        x: p.x,
        y: p.y - 10,
        preset: 'shrine',
        radius: 175,
        intensity: 0.22,
      });
      scene.interactables.push({
        kind: 'heart_piece',
        id: p.id,
        x: p.x,
        y: p.y,
        sprite: sp,
        shadow: sh,
        glow,
        bobTween,
        alive: true,
      });
      break;
    }
    case 'castle_tower': {
      if (!scene.textures?.exists('sf_castle_tower')) break;
      const w = 256, h = 292;
      const tw = scene.add.image(p.x, p.y + 30, 'sf_castle_tower')
        .setOrigin(0.5, 0.92)
        .setDisplaySize(w, h)
        .setDepth(p.y + 16);
      scene.solids.add(tw);
      tw.body.setSize(184, 108).setOffset((w - 184) / 2, h - 122);
      attachDioramaShadow(scene, p.x, p.y + 24, 248, 86, { depth: p.y - 1.5, indoor: false });
      attachPlantedGrounding(scene, p.x, p.y + 24, 114, { depth: p.y + 16.5, def: scene.def, size: 46 });
      scene.nliOccluders?.push({ image: tw, footY: p.y + 16, faded: false });
      break;
    }
    case 'plaza_fountain': {
      const hasSheet = scene.textures?.exists('sf_plaza_fountain_3f') && scene.anims?.exists('sf_plaza_fountain_flow');
      if (!hasSheet) break;
      const fn = scene.add.sprite(p.x, p.y + 20, 'sf_plaza_fountain_3f', 0)
        .setOrigin(0.5, 0.88)
        .setDisplaySize(212, 212)
        .setDepth(p.y + 4);
      fn.play('sf_plaza_fountain_flow');
      staggerSpriteAnim(fn, p.x, p.y);
      scene.solids.add(fn);
      fn.body.setSize(148, 70).setOffset(32, 128);
      attachDioramaShadow(scene, p.x, p.y + 16, 200, 74, { depth: p.y - 1.2, indoor: false });
      attachPlantedGrounding(scene, p.x, p.y + 16, 94, { depth: p.y + 4.5, def: scene.def, size: 40 });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 18, preset: 'crystal_blue', radius: 210, intensity: 0.20 });
      scene.interactables.push({ kind: 'plaza_fountain', x: p.x, y: p.y, sprite: fn, alive: true, blessed: false });
      break;
    }
    case 'campfire': {
      const hasSheet = scene.textures?.exists('sf_campfire_lit_4f') && scene.anims?.exists('sf_campfire_flicker');
      if (!hasSheet) break;
      const cf = scene.add.sprite(p.x, p.y + 16, 'sf_campfire_lit_4f', 0)
        .setOrigin(0.5, 0.86)
        .setDisplaySize(132, 132)
        .setDepth(p.y + 2);
      cf.play('sf_campfire_flicker');
      staggerSpriteAnim(cf, p.x, p.y);
      scene.solids.add(cf);
      cf.body.setSize(76, 40).setOffset(28, 82);
      attachDioramaShadow(scene, p.x, p.y + 12, 118, 46, { depth: p.y - 1.1, indoor: false });
      attachFloorLightPool(scene, p.x, p.y + 8, { tint: 0xffb85c, size: 250, alpha: 0.26 });
      scene.pointLightRig?.addLight({ x: p.x, y: p.y - 16, preset: 'torch', radius: 230, intensity: 0.24 });
      scene.interactables.push({ kind: 'campfire', x: p.x, y: p.y, sprite: cf, alive: true, rested: false });
      break;
    }
    case 'owl_statue': {
      const tex = scene.textures?.exists('sf_owl_statue') ? 'sf_owl_statue' : 'sf_movable_statue';
      if (!scene.textures?.exists(tex)) break;
      const ow = scene.add.image(p.x, p.y + 18, tex)
        .setOrigin(0.5, 0.90)
        .setDisplaySize(116, 172)
        .setDepth(p.y + 2);
      scene.solids.add(ow);
      ow.body.setSize(76, 48).setOffset(20, 114);
      attachDioramaShadow(scene, p.x, p.y + 18, 112, 46, { depth: p.y - 1.1, indoor: !!scene.def?.ambient });
      scene.interactables.push({ kind: 'owl_statue', x: p.x, y: p.y, sprite: ow, alive: true });
      break;
    }
    default: break;
  }
}
