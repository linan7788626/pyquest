// ============================================================
// Zelda-Style Corner Minimap (toggleable with N key)
// - Renders a clean scaled terrain overview once per scene entry
// - Overlays live markers for runes, portals, boss, and player
// - Pure computeMinimapMarkers() exported for headless Node unit tests
// ============================================================
import { T } from '../data/maps.js';
import { meetsRequires } from '../core/state.js';
import {
  shouldPlaceAlpineSnow,
  shouldPlaceAlpineSlate,
  shouldPlaceCobblePlaza,
  isAstralObsidianSuperCell,
  isVolcanicBasaltSuperCell,
  isSanctumMarbleSuperCell,
  isCottageStoneSuperCell,
} from '../textures/softTerrain.js';

let minimapVisible = true;

const WATER_CODES = new Set([T.WATER, T.WATER2, T.WATER3]);

/**
 * Pure biome-accurate minimap cell color resolver (Pass 44 / M64).
 * Mirrors v1.1–v1.4 Wang terrain palettes (Alpine Snowcaps/Slate, Coastal Sand,
 * Astral Obsidian Ritual Lairs, Royal Marble Sanctums, Cottage Wood/Stone, Forge).
 */
export function resolveMinimapCellColor(def, x, y) {
  const cell = def?.grid?.[y]?.[x];
  if (cell === T.VOID) return TILE_COLOR[T.VOID];
  const key = def?.key || '';
  const superW = Math.ceil((def?.w || 1) / 2);
  const superH = Math.ceil((def?.h || 1) / 2);
  const sx = Math.floor(x / 2);
  const sy = Math.floor(y / 2);

  if (key === 'VillageSanctum' || key === 'C11L' || key === 'MasterTrial' || key === 'BossRush' || def?.floorTexture === 'sf_tile_sanctum_marble') {
    if (cell === T.DWALL) return '#7b6a52';
    return isSanctumMarbleSuperCell(key, superW, superH, sx, sy) ? '#e8dec6' : '#cfc3aa';
  }
  if (key === 'C8L' || key === 'C9L' || key === 'C10L') {
    if (cell === T.DWALL) return '#28213a';
    return isAstralObsidianSuperCell(key, superW, superH, sx, sy) ? '#282546' : '#595164';
  }
  if (def?.interiorStyle === 'cottage') {
    if (cell === T.DWALL) return '#4a301d';
    const isStone = def.floorTexture === 'sf_tile_interior_stone' || isCottageStoneSuperCell(key, sx, sy);
    return isStone ? '#9e7e67' : '#9c7147';
  }
  if (key === 'C4L' || key === 'C5L') {
    if (cell === T.DWALL) return '#3a2124';
    return isVolcanicBasaltSuperCell(key, superW, superH, sx, sy) ? '#4a241e' : '#6e4e47';
  }
  if ((key === 'C4F' || key === 'C7F') && cell !== T.PATH && !WATER_CODES.has(cell)) {
    if (shouldPlaceAlpineSnow(def, x, y)) return '#eaf4ff';
    if (shouldPlaceAlpineSlate(def, x, y)) return '#78899c';
    return '#507348';
  }
  if ((key === 'C9F' || key === 'C11F') && cell !== T.PATH && !WATER_CODES.has(cell)) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (WATER_CODES.has(def?.grid?.[y + dy]?.[x + dx])) return '#dfc78e';
      }
    }
  }
  if (!def?.ambient && cell !== T.PATH && !WATER_CODES.has(cell) && shouldPlaceCobblePlaza(def, x, y)) {
    return '#c8b596';
  }
  return TILE_COLOR[cell] || '#4f703d';
}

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
    if (it.kind === 'heart_piece' && it.alive) {
      markers.push({ kind: 'heartPiece', ...norm(it.x, it.y) });
      continue;
    }
    if (it.kind === 'cracked_wall' && it.alive) {
      markers.push({ kind: 'crackedWall', ...norm(it.x, it.y) });
      continue;
    }
    if (it.kind === 'arena_portal' && it.alive) {
      markers.push({ kind: 'arenaPortal', ...norm(it.x, it.y) });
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

  _isBossRoom() {
    return Boolean(this.scene?.isLair || this.scene?.isBossRush);
  }

  _syncVis() {
    if (!this.wrap) return;
    this.wrap.classList.toggle('show', minimapVisible && !this._isBossRoom());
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
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        bctx.fillStyle = resolveMinimapCellColor(def, x, y);
        bctx.fillRect(Math.floor(x * tw), Math.floor(y * th), Math.ceil(tw), Math.ceil(th));
      }
    }
    this.bgCanvas = bg;
  }

  update(force = false) {
    if (!minimapVisible || this._isBossRoom() || !this.ctx || !this.bgCanvas || !this.scene?.def) return;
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
      } else if (m.kind === 'heartPiece') {
        ctx.fillStyle = '#ff6b98';
        ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (m.kind === 'crackedWall') {
        ctx.fillStyle = '#f0a85c';
        ctx.fillRect(x - 2, y - 2, 4, 4);
      } else if (m.kind === 'arenaPortal') {
        ctx.fillStyle = '#c792ff';
        ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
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
