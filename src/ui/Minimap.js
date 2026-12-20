// ============================================================
// Zelda-Style Corner Minimap (toggleable with N key)
// - Renders a clean scaled terrain overview once per scene entry
// - Overlays live markers for runes, portals, boss, and player
// - Pure computeMinimapMarkers() exported for headless Node unit tests
// ============================================================
import { T } from '../data/maps.js';
import { meetsRequires } from '../core/state.js';

let minimapVisible = true;

/** Pure helper: extract normalized [0..1] marker positions for a scene snapshot */
export function computeMinimapMarkers({
  mapW, mapH, player, boss, interactables = [], portals = [], gate = null, gateOpen = false,
}) {
  const worldW = Math.max(1, mapW * 128);
  const worldH = Math.max(1, mapH * 128);
  const norm = (x, y) => ({
    nx: Math.max(0, Math.min(1, x / worldW)),
    ny: Math.max(0, Math.min(1, y / worldH)),
  });
  const markers = [];

  for (const p of portals) {
    if (!p?.rect) continue;
    const unlocked = !p.requires || meetsRequires(p.requires);
    if (!unlocked) continue;
    const cx = p.rect.x + p.rect.w / 2;
    const cy = p.rect.y + p.rect.h / 2;
    markers.push({ kind: 'portal', ...norm(cx, cy) });
  }
  if (gate && gateOpen) {
    markers.push({ kind: 'portal', ...norm(gate.x, gate.y) });
  }
  for (const it of interactables) {
    if (it.kind === 'cottage_door' && it.alive) {
      markers.push({ kind: 'portal', ...norm(it.x, it.y) });
      continue;
    }
    if (it.kind === 'chest' && it.alive) {
      markers.push({ kind: 'chest', ...norm(it.x, it.y) });
      continue;
    }
    if (it.kind !== 'rune' || !it.alive) continue;
    const kind = it.bossRune ? 'bossRune' : it.healRune ? 'healRune' : 'shardRune';
    markers.push({ kind, ...norm(it.x, it.y) });
  }
  if (boss && !boss.dead && boss.active !== false) {
    markers.push({ kind: 'boss', ...norm(boss.x, boss.y) });
  }
  if (player) {
    markers.push({ kind: 'player', ...norm(player.x, player.y) });
  }
  return markers;
}

const TILE_COLOR = {
  [T.GRASS]: '#4f703d',
  [T.GRASS2]: '#4a6b38',
  [T.GRASS3]: '#557843',
  [T.GRASS4]: '#456634',
  [T.FLOWER]: '#6a8748',
  [T.PATH]: '#b89b6a',
  [T.WATER]: '#2c7699',
  [T.WATER2]: '#3685a8',
  [T.WATER3]: '#246585',
  [T.DFLOOR]: '#625651',
  [T.DWALL]: '#2a2236',
  [T.VOID]: '#14101d',
};

export class Minimap {
  constructor(scene) {
    this.scene = scene;
    this.wrap = document.getElementById('minimap-wrap');
    this.canvas = document.getElementById('minimap');
    this.ctx = this.canvas?.getContext?.('2d') || null;
    this.bgCanvas = null;
    this._lastDraw = 0;

    this._onKey = (e) => {
      if (e.key !== 'n' && e.key !== 'N') return;
      const tag = document.activeElement?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      const s = this.scene;
      if (s.quiz?.isOpen || s.dialogue?.isOpen || s.worldmap?.isOpen || s.pauseMenu?.isOpen || s.spellbook?.isOpen) return;
      minimapVisible = !minimapVisible;
      this._syncVis();
    };
    document.addEventListener('keydown', this._onKey);

    this._bakeTerrain();
    this._syncVis();
    this.update(true);
  }

  _syncVis() {
    if (!this.wrap) return;
    this.wrap.classList.toggle('show', minimapVisible);
  }

  _bakeTerrain() {
    const def = this.scene?.def;
    if (!def || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const bg = document.createElement('canvas');
    bg.width = w;
    bg.height = h;
    const bctx = bg.getContext('2d');
    bctx.fillStyle = '#1b1626';
    bctx.fillRect(0, 0, w, h);
    const tw = w / def.w;
    const th = h / def.h;
    const isCottage = def.interiorStyle === 'cottage';
    const isForgeFloor = def.floorTexture === 'sf_tile_interior_stone';
    const isSanctumFloor = def.floorTexture === 'sf_tile_sanctum_marble';
    for (let y = 0; y < def.h; y++) {
      const row = def.grid[y];
      for (let x = 0; x < def.w; x++) {
        const cell = row[x];
        bctx.fillStyle = isSanctumFloor
          ? (cell === T.DWALL ? '#7b6a52' : (cell === T.VOID ? TILE_COLOR[T.VOID] : '#dfd4be'))
          : isCottage
            ? (cell === T.DWALL ? '#4a301d' : (isForgeFloor ? '#9c7355' : '#9c7147'))
            : (TILE_COLOR[cell] || '#4f703d');
        bctx.fillRect(Math.floor(x * tw), Math.floor(y * th), Math.ceil(tw), Math.ceil(th));
      }
    }
    this.bgCanvas = bg;
  }

  update(force = false) {
    if (!minimapVisible || !this.ctx || !this.bgCanvas || !this.scene?.def) return;
    const now = this.scene.time?.now || 0;
    if (!force && now - this._lastDraw < 110) return;
    this._lastDraw = now;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.drawImage(this.bgCanvas, 0, 0);

    const s = this.scene;
    const markers = computeMinimapMarkers({
      mapW: s.def.w,
      mapH: s.def.h,
      player: s.player,
      boss: s.boss,
      interactables: s.interactables,
      portals: s.def.portals || [],
      gate: s.gate,
      gateOpen: !!s.ch && !!s.gate && !s.gate.sprite?.body?.enable,
    });

    for (const m of markers) {
      const x = Math.round(m.nx * w);
      const y = Math.round(m.ny * h);
      if (m.kind === 'portal') {
        ctx.fillStyle = '#46e8e0';
        ctx.fillRect(x - 3, y - 3, 6, 6);
      } else if (m.kind === 'shardRune') {
        ctx.fillStyle = '#ffd257';
        ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
      } else if (m.kind === 'healRune') {
        ctx.fillStyle = '#75e894';
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      } else if (m.kind === 'bossRune') {
        ctx.fillStyle = '#ff7ac6';
        ctx.beginPath(); ctx.arc(x, y, 3.8, 0, Math.PI * 2); ctx.fill();
      } else if (m.kind === 'chest') {
        ctx.fillStyle = '#ffb82e';
        ctx.fillRect(x - 3, y - 2.5, 6, 5);
        ctx.strokeStyle = '#5c330d';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 3, y - 2.5, 6, 5);
      } else if (m.kind === 'boss') {
        ctx.fillStyle = '#ff4b5c';
        ctx.beginPath();
        ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y);
        ctx.closePath(); ctx.fill();
      } else if (m.kind === 'player') {
        ctx.fillStyle = '#53b7ff';
        ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  destroy() {
    document.removeEventListener('keydown', this._onKey);
    if (this.wrap) this.wrap.classList.remove('show');
  }
}
