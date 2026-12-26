// 仅图像位置、遮挡和反馈层；不得在此更新body/交互锚点/判伤矩形。
export function fixedFxDepth(scene, legacyDepth) {
  const h = (scene.def || scene.mapDef).h;
  return Math.ceil((h * 128 + 1024) / 1024) * 1024 + legacyDepth;
}

export function framePoint(image, x, y) {
  return {
    x: image.x + (x - image.originX * image.width) * image.scaleX,
    y: image.y + (y - image.originY * image.height) * image.scaleY,
  };
}

export function torchFlamePoint(scene, image) {
  const sampling = scene.cache.json.get('nli_manifest').entries.find((e) => e.key === 'torch_0').sampling;
  return framePoint(image,
    sampling.translate_xy[0] + sampling.scale * 627,
    sampling.translate_xy[1] + sampling.scale * 300);
}

const intersects = (a, b, pad = 0) => a.x < b.x + b.width + pad && a.x + a.width > b.x - pad
  && a.y < b.y + b.height + pad && a.y + a.height > b.y - pad;

export function updateNliOcclusion(scene) {
  const enemies = scene.slimeGroup?.getChildren() || [];
  const subjects = [scene.player, ...enemies, ...enemies.flatMap((e) => e.segs || [])]
    .filter((s) => s?.active && !s.dead);
  for (const entry of scene.nliOccluders) {
    if (!entry.image.active) continue;
    const bounds = entry.image.getBounds();
    const obscures = subjects.some((s) => s.y < entry.footY + 4 && intersects(s.getBounds(), bounds));
    const retainFade = entry.faded && subjects.some((s) => s.y < entry.footY + 20 && intersects(s.getBounds(), bounds, 32));
    entry.faded = obscures || retainFade;
    entry.image.setAlpha(entry.faded ? 0.45 : 1);
  }
}

export function initNliDisplay(scene) {
  scene.nliOccluders = [];
  const timer = scene.time.addEvent({ delay: 100, loop: true, callback: () => updateNliOcclusion(scene) });
  scene.events.once('shutdown', () => {
    timer.remove(false);
    scene.nliOccluders = [];
  });
}

export function registerDoorOcclusion(scene, image) {
  scene.nliOccluders.push({ image, footY: framePoint(image, 36, 64).y, faded: false });
}

function landmarkShadow(scene, x, y, width, height) {
  scene.add.image(x + Math.round(width * 0.06), y + Math.round(height * 0.22), 'ts_shadow')
    .setDisplaySize(Math.round(width * 1.12), Math.round(height * 1.24))
    .setAngle(-10)
    .setTint(0x1b2b46)
    .setAlpha(0.26)
    .setDepth(-9.2)
    .setData('nliDisplayRole', 'landmark-shadow');
  scene.add.image(x, y, 'ts_shadow')
    .setDisplaySize(width, height)
    .setTint(0x141826)
    .setAlpha(0.42)
    .setDepth(-9)
    .setData('nliDisplayRole', 'landmark-shadow');
}

export function addVillageCastle(scene, p, carrier) {
  if (scene.def.key !== 'Village') return;
  // carrier的原构造、staticGroup.add、body配置已全部完成，不重算/refresh。
  carrier.setVisible(false);
  const image = scene.add.image(p.x, p.y + 100, 'castle_medium')
    .setOrigin(0.50, 0.94).setDisplaySize(680, 680).setDepth(p.y + 100);
  landmarkShadow(scene, p.x, p.y + 88, 560, 96);
  scene.nliOccluders.push({ image, footY: image.y, faded: false });
}

export function createDoorlinkImage(scene, p) {
  if (scene.def.key === 'Village' && p.x === 4288 && p.y === 1344) {
    const image = scene.add.image(p.x + 64, p.y + 48, 'portal_blue_gold')
      .setOrigin(0.50, 0.90).setDisplaySize(480, 480).setDepth(p.y + 48);
    landmarkShadow(scene, 4352, 1400, 320, 64);
    scene.nliOccluders.push({ image, footY: image.y, faded: false });
    return image;
  }
  // Ch. 2-11 Field North Lair Entrances: 100% perspective-matched frontal stone dungeon archway
  if (p.unlockOnShards && scene.textures?.exists('sf_stone_gate')) {
    const sz = p.y < 260 ? 284 : 308;
    const ay = Math.max(p.y + 38, 262);
    const baseDepth = p.y + 3;
    if (scene.textures?.exists('sf_gate_recess')) {
      scene.add.image(p.x, ay, 'sf_gate_recess')
        .setOrigin(0.5, 0.92).setDisplaySize(sz, sz).setDepth(baseDepth);
    }
    const image = scene.add.image(p.x, ay, 'sf_stone_gate')
      .setOrigin(0.5, 0.92).setDisplaySize(sz, sz).setDepth(baseDepth + 2);
    landmarkShadow(scene, p.x, ay + 12, Math.round(sz * 0.92), 62);
    image.setData?.('frontalGateLayout', { x: p.x, y: ay, size: sz, baseDepth });
    scene.nliOccluders.push({ image, footY: image.y, faded: false });
    return image;
  }
  if (scene.textures?.exists('portal_blue_gold')) {
    const image = scene.add.image(p.x, p.y + 38, 'portal_blue_gold')
      .setOrigin(0.5, 0.92).setDisplaySize(284, 284).setDepth(p.y + 4);
    landmarkShadow(scene, p.x, p.y + 38, 224, 58);
    scene.nliOccluders.push({ image, footY: image.y, faded: false });
    return image;
  }
  const image = scene.add.image(p.x, p.y + 48, 'portal_door')
    .setOrigin(0.5, 1).setDisplaySize(300, 300).setDepth(p.y + 4);
  registerDoorOcclusion(scene, image);
  return image;
}
