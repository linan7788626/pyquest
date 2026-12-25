// ============================================================
// Walkable Nova Village Cottage Interior Scene (M17 · P2.3)
// - Extends WorldScene with honey-oak/half-timber diorama interior
// - Preserves Ch. 1 progress & save v2 integrity cleanly
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { WorldScene } from './WorldScene.js';
import { bgm } from '../audio/bgm.js';

export class CottageScene extends WorldScene {
  constructor(cottageDef) {
    super(cottageDef.key);
    this.cottageDef = cottageDef;
    this.ch = CHAPTERS[0];
    this.isCottageInterior = true;
    this.customAreaBanner = {
      nameZh: cottageDef.nameZh,
      nameEn: cottageDef.nameEn,
      subZh: cottageDef.subZh,
      subEn: cottageDef.subEn,
    };
  }

  init(data) {
    this.spawnKey = data?.spawn || 'fromDoor';
    this.spawnPointOverride = null;
    this.spawnFacing = 'up';
    this.returnPos = (data && Number.isFinite(data.returnX) && Number.isFinite(data.returnY))
      ? { x: data.returnX, y: data.returnY }
      : this.cottageDef.defaultReturn;
  }

  create() {
    this.mapDef = this.cottageDef.buildMap(this.returnPos);
    super.create();
    const cam = this.cameras?.main;
    if (cam) {
      const cottageZoom = 1.0;
      cam.setZoom(cottageZoom);
      if (this.phaser4CameraFx) this.phaser4CameraFx.baseZoom = cottageZoom;
      const worldW = this.mapDef.w * 128;
      const worldH = this.mapDef.h * 128;
      const vw = cam.width / cottageZoom;
      const vh = cam.height / cottageZoom;
      const padX = Math.max(0, (vw - worldW) / 2);
      const padY = Math.max(0, (vh - worldH) / 2);
      cam.setBounds(-padX, -padY, worldW + padX * 2, worldH + padY * 2);
      cam.centerOn(worldW / 2, worldH / 2);
    }
    bgm.setTrack('village');
  }
}

export function makeCottageScene(cottageDef) {
  return class extends CottageScene {
    constructor() { super(cottageDef); }
  };
}
