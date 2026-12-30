// ============================================================
// Walkable Nova Village Cottage Interior Scene (M17 · P2.3)
// - Extends WorldScene with honey-oak/half-timber diorama interior
// - Preserves Ch. 1 progress & save v2 integrity cleanly
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { WorldScene } from './WorldScene.js';
import { bgm } from '../audio/bgm.js';
import { t } from '../core/i18n.js';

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
    this.observatory = !!data?.observatory;
    this.spawnPointOverride = null;
    this.spawnFacing = 'up';
    this.returnPos = (data && Number.isFinite(data.returnX) && Number.isFinite(data.returnY))
      ? { x: data.returnX, y: data.returnY }
      : this.cottageDef.defaultReturn;
  }

  create() {
    this.mapDef = this.cottageDef.buildMap(this.returnPos);
    this.suppressAreaBanner = this.observatory;
    if (this.observatory) {
      this.mapDef.props = this.mapDef.props.filter(p => p.type !== 'town_npc');
      for (const exit of [...this.mapDef.props, ...this.mapDef.portals]) {
        if (exit.to === 'Village') {
          exit.spawnX = 1792;
          exit.spawnY = 2624;
        }
      }
    }
    super.create();
    const cam = this.cameras?.main;
    if (cam) {
      this.logicalZoom = 1;
      const cottageZoom = this.scale.height / 1280;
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
    if (this.observatory) this.openTelescope();
  }

  openTelescope() {
    const panel = document.createElement('dialog');
    panel.id = 'nova-observatory';
    panel.innerHTML = `<h2>${t('诺瓦观星室 · 黎明前', 'Nova Observatory · Before dawn')}</h2>
      <p>${t('你被钟声惊醒。北天有一颗星消失了。转动望远镜，找到星图中缺失的位置。', 'A bell wakes you. A northern star has vanished. Turn the telescope to find the gap in the chart.')}</p>
      <div class="nova-chart" aria-hidden="true"><span>✦</span><span>✧</span><span>✦</span><span>◌</span><span>✧</span></div>
      <label>${t('方位角', 'Azimuth')} <output></output><input type="range" min="0" max="4" value="1"></label>
      <p role="status"></p><button class="btn primary" id="nova-observe">${t('观测', 'Observe')}</button>
      <button class="btn" id="nova-skip">${t('直接前往村庄', 'Skip to village')}</button>`;
    document.body.append(panel);
    const dial = panel.querySelector('input');
    panel.onkeydown = event => event.stopPropagation();
    panel.onkeyup = event => event.stopPropagation();
    const report = panel.querySelector('[role=status]');
    const observe = panel.querySelector('#nova-observe');
    const leave = () => {
      panel.remove();
      this.scene.start('Village', { spawn: 'start' });
    };
    dial.oninput = () => {
      panel.querySelector('output').textContent = `${dial.valueAsNumber * 15}°`;
      panel.querySelectorAll('span').forEach((el, i) => el.classList.toggle('aim', i === dial.valueAsNumber));
      dial.setAttribute('aria-valuetext', `${dial.valueAsNumber * 15}°`);
      report.textContent = '';
    };
    dial.oninput();
    observe.onclick = () => {
      if (dial.valueAsNumber !== 3) {
        report.textContent = t('这颗星仍在发光。试试空心圆所在的位置。', 'Still shining. Aim at the empty circle.');
        return;
      }
      dial.disabled = true;
      report.textContent = t('45° · 星光落在西池。找回星镜，追踪它的去向。', '45° · The light fell into the western pond. Recover the lens to follow its trail.');
      observe.textContent = t('走出观星室', 'Step outside');
      observe.onclick = leave;
    };
    dial.setAttribute('aria-label', t('望远镜方位角，空缺在45度', 'Telescope azimuth, gap at 45 degrees'));
    panel.querySelector('#nova-skip').onclick = leave;
    panel.oncancel = e => { e.preventDefault(); leave(); };
    this.input.keyboard.enabled = false;
    this.events.once('shutdown', () => { panel.remove(); this.input.keyboard.enabled = true; });
    panel.showModal();
    dial.focus();
  }
}

export function makeCottageScene(cottageDef) {
  return class extends CottageScene {
    constructor() { super(cottageDef); }
  };
}
